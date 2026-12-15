import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { buildCar, type CarBuild } from './car';
import { loadRealisticCar, studioUrl } from './realistic';
import type { BodyStyle, Finish, MarkTool, StageApi, Stroke, ViewPreset } from './types';

const PRESETS: Record<ViewPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  threeQuarter: { pos: new THREE.Vector3(-3.35, 1.45, 3.15), target: new THREE.Vector3(0, 0.62, 0) },
  side: { pos: new THREE.Vector3(-5.1, 1.15, 0.15), target: new THREE.Vector3(0, 0.62, 0) },
  front: { pos: new THREE.Vector3(0.15, 0.95, 4.8), target: new THREE.Vector3(0, 0.55, 0) },
  rear: { pos: new THREE.Vector3(-0.2, 1.1, -4.9), target: new THREE.Vector3(0, 0.6, 0) },
  top: { pos: new THREE.Vector3(0.2, 6.4, 0.2), target: new THREE.Vector3(0, 0, 0) },
};

function motionOK(): boolean {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function flakeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (!g) return new THREE.CanvasTexture(c);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i += 1) {
    const v = 110 + Math.random() * 145;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function gridTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  if (!g) return new THREE.CanvasTexture(c);
  g.clearRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(255,196,0,0.35)';
  g.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 512);
    g.moveTo(0, i);
    g.lineTo(512, i);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function paintMaterial(color: string, finish: Finish, flake: THREE.Texture): THREE.MeshPhysicalMaterial {
  const matte = finish === 'matte';
  const pearl = finish === 'pearl3';
  const metal = finish === 'metallic' || pearl;
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    metalness: matte ? 0.04 : metal ? 0.86 : 0.18,
    roughness: matte ? 0.62 : metal ? 0.22 : 0.34,
    clearcoat: matte ? 0 : 1,
    clearcoatRoughness: pearl ? 0.05 : 0.12,
    iridescence: pearl ? 0.85 : 0,
    iridescenceIOR: 1.4,
    iridescenceThicknessRange: [120, 420],
    sheen: pearl ? 0.35 : 0,
    envMapIntensity: 1.25,
    normalMap: metal ? flake : null,
    normalScale: new THREE.Vector2(0.07, 0.07),
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float holo = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.4);
       outgoingLight += vec3(1.0, 0.78, 0.2) * holo * 0.42;
       #include <opaque_fragment>`,
    );
  };
  return mat;
}

interface Overlay {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  mesh: THREE.Mesh;
}

export function mountWebGL(host: HTMLElement): StageApi {
  const mobile = window.matchMedia('(max-width: 800px)').matches;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  const lowPower = mobile || saveData || (navigator.hardwareConcurrency || 8) <= 4;
  const useBloom = !lowPower && motionOK();
  const renderer = new THREE.WebGLRenderer({
    antialias: !mobile,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x090b10, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'gl-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', host.dataset.canvasLabel || '3D car');
  host.appendChild(canvas);
  host.querySelector('.car-svg')?.remove();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.copy(PRESETS.threeQuarter.pos);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 2.2;
  controls.maxDistance = 9;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2.05;
  controls.target.copy(PRESETS.threeQuarter.target);
  controls.autoRotate = false;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  new RGBELoader().load(studioUrl(), (hdr) => {
    const env = pmrem.fromEquirectangular(hdr).texture;
    hdr.dispose();
    scene.environment = env;
    pmrem.dispose();
  });

  scene.add(new THREE.AmbientLight(0xffffff, 0.28));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.4);
  key.position.set(-4, 6, 4);
  key.castShadow = !mobile;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8ec5ff, 1.3);
  rim.position.set(4, 3, -4);
  scene.add(rim);
  const scan = new THREE.PointLight(0xffc400, 8, 4.5, 2);
  scan.position.set(0, 1.1, 1.4);
  scene.add(scan);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(7, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x10141b, roughness: 0.32, metalness: 0.18, envMapIntensity: 0.7 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.Mesh(
    new THREE.CircleGeometry(6.2, 48),
    new THREE.MeshBasicMaterial({ map: gridTexture(), transparent: true, opacity: 0.55, depthWrite: false }),
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = 0.004;
  scene.add(grid);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.012, 8, 80),
    new THREE.MeshBasicMaterial({ color: 0xffc400 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  const particles = new THREE.BufferGeometry();
  const count = 70;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 6;
    positions[i * 3 + 1] = Math.random() * 2.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 6;
  }
  particles.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(particles, new THREE.PointsMaterial({ color: 0xffc400, size: 0.025, transparent: true, opacity: 0.45 }));
  scene.add(points);

  const flake = flakeTexture();
  let body: BodyStyle = 'hatchback';
  let finish: Finish = 'metallic';
  let color = '#d01218';
  let car: CarBuild | null = null;
  const overlays = new Map<string, Overlay>();
  const marks: Record<string, Stroke[]> = {};
  let selected: string | null = null;
  let hovered: string | null = null;
  let highlights: string[] = [];
  let tool: MarkTool = 'orbit';
  let paused = !motionOK();
  let wheelDiamond = false;
  let wheelFinish = 'silver';
  let shadow: THREE.Object3D | null = null;
  let mountToken = 0;
  let viewScale = 1;
  let pickCb: (id: string) => void = () => {};
  let strokeCb: (id: string, stroke: Stroke) => void = () => {};
  let camAnim = 0;
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  let drawing: Stroke | null = null;

  const applyPaint = () => {
    if (!car) return;
    car.paint.forEach((mesh) => {
      const prev = mesh.material;
      const id = mesh.userData.panelId as string;
      mesh.material = paintMaterial(color, finish, flake);
      if (prev instanceof THREE.Material && prev !== mesh.material) prev.dispose();
      const hot = id === selected ? 0.4 : highlights.includes(id) ? 0.9 : id === hovered ? 0.32 : 0;
      if (mesh.material instanceof THREE.MeshPhysicalMaterial) {
        mesh.material.emissive = new THREE.Color(hot ? 0xffc400 : 0x000000);
        mesh.material.emissiveIntensity = hot;
      }
    });
  };

  const redrawOverlay = (id: string) => {
    const overlay = overlays.get(id);
    if (!overlay) return;
    const ctx = overlay.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.canvas.width, overlay.canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = overlay.canvas.width * 0.04;
    ctx.strokeStyle = 'rgba(255, 49, 58, 0.95)';
    ctx.fillStyle = 'rgba(255, 196, 0, 0.98)';
    for (const stroke of marks[id] ?? []) {
      if (stroke.tool === 'pin' || stroke.points.length < 2) {
        const p = stroke.points[0];
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.u * overlay.canvas.width, (1 - p.v) * overlay.canvas.height, overlay.canvas.width * 0.035, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      stroke.points.forEach((p, i) => {
        const x = p.u * overlay.canvas.width;
        const y = (1 - p.v) * overlay.canvas.height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    overlay.texture.needsUpdate = true;
  };

  const ensureOverlay = (mesh: THREE.Mesh) => {
    const id = mesh.userData.panelId as string;
    if (!id || id === 'wheels' || overlays.has(id)) return;
    const board = document.createElement('canvas');
    board.width = 256;
    board.height = 256;
    const texture = new THREE.CanvasTexture(board);
    texture.colorSpace = THREE.SRGBColorSpace;
    const layer = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      toneMapped: false,
    }));
    layer.raycast = () => {};
    layer.renderOrder = 2;
    mesh.add(layer);
    overlays.set(id, { canvas: board, texture, mesh: layer });
  };

  const disposeTree = (root: THREE.Object3D) => {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => m.dispose());
    });
  };

  const dropCar = (built: CarBuild) => {
    scene.remove(built.group);
    const contact = built.group.userData.shadow as THREE.Object3D | undefined;
    disposeTree(built.group);
    if (contact) {
      scene.remove(contact);
      if (shadow === contact) shadow = null;
      disposeTree(contact);
    }
  };

  const showCar = (built: CarBuild) => {
    if (car) {
      overlays.forEach((o) => o.texture.dispose());
      overlays.clear();
      dropCar(car);
    }
    car = built;
    scene.add(built.group);
    const contact = built.group.userData.shadow as THREE.Object3D | undefined;
    if (contact) {
      shadow = contact;
      scene.add(contact);
    }
    const realistic = built.group.userData.realistic === true;
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xffc400, transparent: true, opacity: lowPower ? 0.22 : 0.48 });
    built.paint.forEach((mesh) => {
      if (mesh.userData.panelId && mesh.userData.panelId !== 'wheels') {
        ensureOverlay(mesh);
        if (!realistic) {
          const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 32), edgeMat);
          lines.raycast = () => {};
          mesh.add(lines);
        }
      }
    });
    applyPaint();
    applyWheels();
    Object.keys(marks).forEach(redrawOverlay);
    const fitted = new THREE.Box3().setFromObject(built.group);
    const fittedSize = fitted.getSize(new THREE.Vector3());
    const radius = 0.5 * Math.hypot(fittedSize.x, fittedSize.y, fittedSize.z);
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov) / 2)) * 0.78;
    viewScale = Math.max(1, dist / PRESETS.threeQuarter.pos.length());
    const target = PRESETS.threeQuarter.target.clone();
    const eye = PRESETS.threeQuarter.pos.clone().multiplyScalar(viewScale);
    tweenCamera(eye, target);
  };

  const mountBody = (next: BodyStyle) => {
    body = next;
    const token = ++mountToken;
    void loadRealisticCar(next).then((built) => {
      if (token !== mountToken) {
        dropCar(built);
        return;
      }
      showCar(built);
    }).catch(() => {
      if (token !== mountToken) return;
      showCar(buildCar(next));
    });
  };

  const applyWheels = () => {
    if (!car) return;
    const mat = new THREE.MeshStandardMaterial({
      color: wheelDiamond ? 0xd5d7dc : wheelFinish.includes('black') ? 0x161616 : wheelFinish.includes('gunmetal') ? 0x4c5258 : 0xc0c4c8,
      metalness: wheelDiamond || wheelFinish.includes('satin') ? 1 : 0.7,
      roughness: wheelDiamond ? 0.12 : wheelFinish.includes('satin') ? 0.45 : 0.22,
    });
    car.rimMeshes.forEach((mesh) => {
      const prev = mesh.material;
      mesh.material = mat;
      if (prev instanceof THREE.Material && prev !== mat) prev.dispose();
    });
    if (wheelDiamond && motionOK() && !paused) spin = 0.8;
  };

  let composer: EffectComposer | null = null;
  const resize = () => {
    const w = host.clientWidth || 640;
    const h = host.clientHeight || 400;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  mountBody('hatchback');
  if (useBloom) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(host.clientWidth || 640, host.clientHeight || 400), 0.28, 0.32, 0.88));
    composer.addPass(new OutputPass());
    composer.setSize(host.clientWidth || 640, host.clientHeight || 400);
  }

  const tweenCamera = (pos: THREE.Vector3, target: THREE.Vector3) => {
    camAnim += 1;
    const token = camAnim;
    const fromP = camera.position.clone();
    const fromT = controls.target.clone();
    if (!motionOK() || paused) {
      camera.position.copy(pos);
      controls.target.copy(target);
      return;
    }
    const t0 = performance.now();
    const step = (now: number) => {
      if (token !== camAnim) return;
      const k = Math.min(1, (now - t0) / 700);
      const e = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
      camera.position.lerpVectors(fromP, pos, e);
      controls.target.lerpVectors(fromT, target, e);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  if (motionOK() && !paused) {
    const far = PRESETS.threeQuarter.pos.clone().multiplyScalar(1.25);
    camera.position.copy(far);
    tweenCamera(PRESETS.threeQuarter.pos.clone(), PRESETS.threeQuarter.target.clone());
  }

  const hitPanel = (event: PointerEvent): { id: string; uv: THREE.Vector2 } | null => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const roots = car ? [...car.paint, ...car.wheelGroups] : [];
    const hits = raycaster.intersectObjects(roots, true);
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj && !obj.userData.panelId) obj = obj.parent;
      if (obj?.userData.panelId && hit.uv) return { id: obj.userData.panelId as string, uv: hit.uv };
      if (obj?.userData.panelId) return { id: obj.userData.panelId as string, uv: new THREE.Vector2(0.5, 0.5) };
    }
    return null;
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (tool === 'orbit') return;
    const hit = hitPanel(event);
    if (!hit || hit.id === 'wheels') {
      if (hit?.id === 'wheels') pickCb('wheels');
      return;
    }
    if (hit.id !== selected) pickCb(hit.id);
    canvas.setPointerCapture(event.pointerId);
    drawing = {
      id: `s${Date.now()}`,
      tool: tool === 'pin' ? 'pin' : 'pen',
      points: [{ u: hit.uv.x, v: hit.uv.y }],
    };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drawing) {
      const hover = hitPanel(event);
      const next = hover && hover.id !== 'wheels' ? hover.id : null;
      if (next !== hovered) {
        hovered = next;
        applyPaint();
      }
    }
    if (!drawing || drawing.tool === 'pin') return;
    const hit = hitPanel(event);
    if (!hit || hit.id === 'wheels' || (selected && hit.id !== selected)) return;
    const last = drawing.points[drawing.points.length - 1];
    if (last && Math.hypot(last.u - hit.uv.x, last.v - hit.uv.y) < 0.008) return;
    drawing.points.push({ u: hit.uv.x, v: hit.uv.y });
    const overlay = overlays.get(selected || hit.id);
    const ctx = overlay?.canvas.getContext('2d');
    if (!overlay || !ctx || !last) return;
    ctx.strokeStyle = 'rgba(255, 49, 58, 0.95)';
    ctx.lineCap = 'round';
    ctx.lineWidth = overlay.canvas.width * 0.04;
    ctx.beginPath();
    ctx.moveTo(last.u * overlay.canvas.width, (1 - last.v) * overlay.canvas.height);
    ctx.lineTo(hit.uv.x * overlay.canvas.width, (1 - hit.uv.y) * overlay.canvas.height);
    ctx.stroke();
    overlay.texture.needsUpdate = true;
  });
  const finishStroke = () => {
    if (!drawing) return;
    const id = selected;
    drawing = drawing.points.length ? drawing : null;
    const done = drawing;
    drawing = null;
    if (!done || !id || id === 'wheels') return;
    strokeCb(id, done);
  };
  canvas.addEventListener('pointerup', finishStroke);
  canvas.addEventListener('pointercancel', finishStroke);

  canvas.addEventListener('keydown', (event) => {
    if (tool !== 'orbit') return;
    const step = 0.18;
    if (event.key === 'ArrowLeft') camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), step);
    else if (event.key === 'ArrowRight') camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), -step);
    else if (event.key === 'ArrowUp') camera.position.y += 0.12;
    else if (event.key === 'ArrowDown') camera.position.y = Math.max(0.4, camera.position.y - 0.12);
    else return;
    event.preventDefault();
  });

  let scanZ = 1.2;
  let spin = 0;
  const clock = new THREE.Clock();
  const frame = () => {
    const dt = clock.getDelta();
    if (host.hidden) {
      requestAnimationFrame(frame);
      return;
    }
    if (!paused && motionOK()) {
      scanZ -= dt * 0.85;
      if (scanZ < -1.6) scanZ = 1.6;
      scan.position.z = scanZ;
      ring.rotation.z += dt * 0.65;
      points.rotation.y += dt * 0.05;
      if (controls.autoRotate) controls.update();
    }
    controls.enabled = tool === 'orbit';
    controls.autoRotate = tool === 'orbit' && !paused && motionOK() && host.dataset.hero === 'true';
    controls.update();
    if (spin > 0) {
      spin = Math.max(0, spin - dt);
      car?.wheelGroups.forEach((g) => { g.rotation.x += dt * 8; });
    }
    if (composer) composer.render();
    else renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  return {
    kind: '3d',
    setBody(next) {
      if (next !== body) mountBody(next);
    },
    setPaint(nextColor, nextFinish, animate) {
      const from = new THREE.Color(color);
      color = nextColor;
      finish = nextFinish;
      applyPaint();
      if (!animate || !motionOK() || paused || from.getHexString() === nextColor.replace('#', '')) return;
      const to = new THREE.Color(nextColor);
      const start = performance.now();
      const tick = (now: number) => {
        const k = Math.min(1, (now - start) / 560);
        const mixed = from.clone().lerp(to, k);
        car?.paint.forEach((mesh) => {
          if (mesh.material instanceof THREE.MeshPhysicalMaterial) mesh.material.color.copy(mixed);
        });
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    setSelected(id) {
      selected = id;
      applyPaint();
    },
    setHighlights(ids) {
      highlights = ids;
      applyPaint();
    },
    setMarks(next) {
      Object.keys(marks).forEach((key) => { delete marks[key]; });
      Object.assign(marks, next);
      Object.keys(marks).forEach(redrawOverlay);
    },
    focus(id) {
      if (!car || !id) {
        tweenCamera(PRESETS.threeQuarter.pos.clone(), PRESETS.threeQuarter.target.clone());
        return;
      }
      const mesh = car.paint.find((m) => m.userData.panelId === id) || (id === 'wheels' ? car.wheelGroups[0] : null);
      if (!mesh) return;
      const box = new THREE.Box3().setFromObject(mesh);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const normal = (mesh.userData.normal as THREE.Vector3 | undefined)?.clone() || new THREE.Vector3(-1, 0.35, 0.4);
      if (id === 'wheels') normal.set(-1, 0.25, 0.45);
      const radius = Math.max(size.x, size.y, size.z) * 0.62;
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.6, camera.aspect));
      const dist = Math.max(radius / Math.sin(vFov / 2), radius / Math.sin(hFov / 2)) * 1.65;
      const eye = center.clone().addScaledVector(normal.normalize(), dist);
      eye.y += size.y * 0.22;
      tweenCamera(eye, center);
    },
    preset(name) {
      tweenCamera(PRESETS[name].pos.clone().multiplyScalar(viewScale), PRESETS[name].target.clone());
    },
    setTool(next) {
      tool = next;
      controls.enabled = next === 'orbit';
      canvas.style.touchAction = 'none';
    },
    setPaused(next) {
      paused = next;
    },
    setWheels(diamond, finishName) {
      wheelDiamond = diamond;
      wheelFinish = finishName;
      applyWheels();
    },
    async snapshot() {
      if (composer) composer.render();
      else renderer.render(scene, camera);
      const src = renderer.domElement;
      const shot = document.createElement('canvas');
      shot.width = 720;
      shot.height = Math.max(1, Math.round(720 * (src.height / Math.max(1, src.width))));
      shot.getContext('2d')?.drawImage(src, 0, 0, shot.width, shot.height);
      return shot.toDataURL('image/jpeg', 0.72);
    },
    onPick(fn) { pickCb = fn; },
    onStroke(fn) { strokeCb = fn; },
  };
}
