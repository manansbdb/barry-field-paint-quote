import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CarBuild } from './car';
import type { BodyStyle } from './types';

/**
 * Clean CC0 cars. Kenney Car Kit supplies the hatchback, saloon, SUV and van.
 * KayKit City Builder Bits supplies the estate. Each shell is one body mesh plus
 * separate wheels, so panels are cut from the body and the wheels stay whole.
 */
const FILES: Record<BodyStyle, string> = {
  hatchback: 'models/hatchback.glb',
  saloon: 'models/saloon.glb',
  estate: 'models/estate.glb',
  suv: 'models/suv.glb',
  van: 'models/van.glb',
};

const LENGTH: Record<BodyStyle, number> = {
  hatchback: 4.15,
  saloon: 4.65,
  estate: 4.7,
  suv: 4.55,
  van: 5.05,
};

interface Span {
  frontBumper: number;
  rearBumper: number;
  bonnet: [number, number];
  roof: [number, number];
  boot: [number, number];
  frontWing: [number, number];
  frontDoor: [number, number];
  rearDoor: [number, number];
  quarter: [number, number];
  wheelTop: number;
}

const SPANS: Record<BodyStyle, Span> = {
  hatchback: {
    frontBumper: 0.91, rearBumper: 0.08,
    bonnet: [0.62, 0.93], roof: [0.28, 0.64], boot: [0.07, 0.28],
    frontWing: [0.58, 0.93], frontDoor: [0.4, 0.62], rearDoor: [0.22, 0.42], quarter: [0.07, 0.26],
    wheelTop: 0.34,
  },
  saloon: {
    frontBumper: 0.92, rearBumper: 0.07,
    bonnet: [0.66, 0.94], roof: [0.34, 0.6], boot: [0.06, 0.3],
    frontWing: [0.6, 0.94], frontDoor: [0.42, 0.64], rearDoor: [0.26, 0.44], quarter: [0.06, 0.3],
    wheelTop: 0.34,
  },
  estate: {
    frontBumper: 0.92, rearBumper: 0.06,
    bonnet: [0.68, 0.94], roof: [0.2, 0.7], boot: [0.03, 0.18],
    frontWing: [0.64, 0.94], frontDoor: [0.46, 0.68], rearDoor: [0.24, 0.48], quarter: [0.06, 0.28],
    wheelTop: 0.32,
  },
  suv: {
    frontBumper: 0.9, rearBumper: 0.08,
    bonnet: [0.6, 0.92], roof: [0.24, 0.64], boot: [0.06, 0.24],
    frontWing: [0.56, 0.92], frontDoor: [0.4, 0.6], rearDoor: [0.22, 0.42], quarter: [0.07, 0.26],
    wheelTop: 0.3,
  },
  van: {
    frontBumper: 0.93, rearBumper: 0.05,
    bonnet: [0.76, 0.95], roof: [0.16, 0.8], boot: [0.0, 0.14],
    frontWing: [0.7, 0.95], frontDoor: [0.5, 0.76], rearDoor: [0.18, 0.52], quarter: [0.08, 0.24],
    wheelTop: 0.22,
  },
};

const loader = new GLTFLoader();

function assetUrl(file: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base}${file}`;
}

function between(v: number, span: [number, number]): boolean {
  return v >= span[0] && v <= span[1];
}

interface Bucket {
  pos: number[];
  nrm: number[];
}

function pushTri(bucket: Bucket, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, nax: number, nay: number, naz: number, nbx: number, nby: number, nbz: number, ncx: number, ncy: number, ncz: number) {
  bucket.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  bucket.nrm.push(nax, nay, naz, nbx, nby, nbz, ncx, ncy, ncz);
}

function meshFrom(bucket: Bucket, uvFor: (x: number, y: number, z: number) => [number, number]): THREE.Mesh | null {
  if (bucket.pos.length < 9) return null;
  let minX = Infinity; let minY = Infinity; let minZ = Infinity;
  let maxX = -Infinity; let maxY = -Infinity; let maxZ = -Infinity;
  for (let i = 0; i < bucket.pos.length; i += 3) {
    const x = bucket.pos[i]; const y = bucket.pos[i + 1]; const z = bucket.pos[i + 2];
    if (x < minX) minX = x; if (y < minY) minY = y; if (z < minZ) minZ = z;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (z > maxZ) maxZ = z;
  }
  const sx = Math.max(1e-4, maxX - minX);
  const sy = Math.max(1e-4, maxY - minY);
  const sz = Math.max(1e-4, maxZ - minZ);
  const uv = new Float32Array((bucket.pos.length / 3) * 2);
  let nx = 0; let ny = 0; let nz = 0;
  for (let i = 0, u = 0; i < bucket.pos.length; i += 3, u += 2) {
    const x = (bucket.pos[i] - minX) / sx;
    const y = (bucket.pos[i + 1] - minY) / sy;
    const z = (bucket.pos[i + 2] - minZ) / sz;
    const pair = uvFor(x, y, z);
    uv[u] = pair[0];
    uv[u + 1] = pair[1];
    nx += bucket.nrm[i];
    ny += bucket.nrm[i + 1];
    nz += bucket.nrm[i + 2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo);
  const len = Math.hypot(nx, ny, nz) || 1;
  mesh.userData.normal = new THREE.Vector3(nx / len, ny / len, nz / len);
  mesh.userData.center = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  return mesh;
}

/** Side panels: u rear→front, v bottom→top. The panel box is normalised, so z is 0 at the rear edge. */
function sideUv(_x: number, y: number, z: number): [number, number] {
  return [z, y];
}

/** Bonnet, roof and boot: u left→right, v rear→front. */
function deckUv(x: number, _y: number, z: number): [number, number] {
  return [x, z];
}

/** Bumpers: u left→right, v bottom→top. */
function capUv(x: number, y: number, _z: number): [number, number] {
  return [x, y];
}

function tag(mesh: THREE.Mesh, id: string, paint: boolean, paintList: THREE.Mesh[], selectable: THREE.Mesh[]) {
  mesh.userData.panelId = id;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  selectable.push(mesh);
  if (paint) paintList.push(mesh);
}

function meshLabel(mesh: THREE.Mesh): string {
  return `${mesh.name} ${mesh.parent?.name ?? ''}`.toLowerCase();
}

/** +Z is the nose. Named front wheels decide the flip when the file faces the other way. */
function facingSign(wheels: THREE.Mesh[]): number {
  const point = new THREE.Vector3();
  let front = 0;
  let rear = 0;
  let frontCount = 0;
  let rearCount = 0;
  for (const wheel of wheels) {
    point.setFromMatrixPosition(wheel.matrixWorld);
    const name = meshLabel(wheel);
    if (name.includes('front')) {
      front += point.z;
      frontCount += 1;
    } else if (name.includes('rear') || name.includes('back')) {
      rear += point.z;
      rearCount += 1;
    }
  }
  if (!frontCount || !rearCount) return 1;
  return front / frontCount >= rear / rearCount ? 1 : -1;
}

/**
 * Weld corners that meet at a shallow angle and keep a hard edge where the
 * faces turn sharply, so the clearcoat reads as a smooth shell.
 */
function creaseNormals(geo: THREE.BufferGeometry, degrees: number): THREE.BufferGeometry {
  const src = geo.toNonIndexed();
  const pos = src.getAttribute('position');
  const corners = pos.count;
  const faces = corners / 3;
  const faceN: THREE.Vector3[] = [];
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  for (let face = 0; face < faces; face += 1) {
    va.fromBufferAttribute(pos, face * 3);
    vb.fromBufferAttribute(pos, face * 3 + 1);
    vc.fromBufferAttribute(pos, face * 3 + 2);
    faceN.push(new THREE.Vector3().subVectors(vb, va).cross(new THREE.Vector3().subVectors(vc, va)).normalize());
  }
  const groups = new Map<string, number[]>();
  const keyOf = (index: number) => `${Math.round(pos.getX(index) * 400)},${Math.round(pos.getY(index) * 400)},${Math.round(pos.getZ(index) * 400)}`;
  for (let index = 0; index < corners; index += 1) {
    const key = keyOf(index);
    const list = groups.get(key);
    if (list) list.push(index);
    else groups.set(key, [index]);
  }
  const normals = new Float32Array(corners * 3);
  const limit = Math.cos(THREE.MathUtils.degToRad(degrees));
  const acc = new THREE.Vector3();
  for (let index = 0; index < corners; index += 1) {
    const own = faceN[Math.floor(index / 3)];
    acc.set(0, 0, 0);
    for (const other of groups.get(keyOf(index)) ?? []) {
      const normal = faceN[Math.floor(other / 3)];
      if (own.dot(normal) >= limit) acc.add(normal);
    }
    if (acc.lengthSq() < 1e-8) acc.copy(own);
    else acc.normalize();
    normals[index * 3] = acc.x;
    normals[index * 3 + 1] = acc.y;
    normals[index * 3 + 2] = acc.z;
  }
  src.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.dispose();
  return src;
}

export async function loadRealisticCar(style: BodyStyle): Promise<CarBuild> {
  const gltf = await loader.loadAsync(assetUrl(FILES[style]));
  gltf.scene.updateMatrixWorld(true);
  const found: THREE.Mesh[] = [];
  gltf.scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) found.push(obj as THREE.Mesh);
  });
  const wheelMeshes = found.filter((mesh) => meshLabel(mesh).includes('wheel'));
  const bodyCandidates = found.filter((mesh) => !meshLabel(mesh).includes('wheel'));
  const source = bodyCandidates.sort((left, right) => right.geometry.getAttribute('position').count - left.geometry.getAttribute('position').count)[0];
  if (!source) throw new Error('Car model has no mesh');
  const geometry = source.geometry;
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const index = geometry.getIndex();
  const matrix = source.matrixWorld;

  const read = (i: number, target: THREE.Vector3) => {
    target.fromBufferAttribute(position, i).applyMatrix4(matrix);
  };
  const readN = (i: number, target: THREE.Vector3) => {
    if (normal) target.fromBufferAttribute(normal, i).transformDirection(matrix);
    else target.set(0, 1, 0);
  };

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let min = new THREE.Vector3(Infinity, Infinity, Infinity);
  let max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const count = index ? index.count : position.count;
  const triCount = Math.floor(count / 3);
  for (let t = 0; t < triCount; t += 1) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    read(ia, a); read(ib, b); read(ic, c);
    min.min(a); min.min(b); min.min(c);
    max.max(a); max.max(b); max.max(c);
  }
  const size = new THREE.Vector3().subVectors(max, min);
  const zSign = facingSign(wheelMeshes);
  if (zSign < 0) {
    const z0 = min.z;
    const z1 = max.z;
    min = min.clone();
    max = max.clone();
    min.z = -z1;
    max.z = -z0;
  }

  const span = SPANS[style];
  const seeds = [
    { x: 0, y: 0, z: 0, n: 0 },
    { x: 0, y: 0, z: 0, n: 0 },
    { x: 0, y: 0, z: 0, n: 0 },
    { x: 0, y: 0, z: 0, n: 0 },
  ];
  for (let t = 0; t < triCount; t += 1) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    read(ia, a); read(ib, b); read(ic, c);
    a.z *= zSign; b.z *= zSign; c.z *= zSign;
    const cx = (a.x + b.x + c.x) / 3;
    const cy = (a.y + b.y + c.y) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    const s = (cx - min.x) / size.x;
    const h = (cy - min.y) / size.y;
    const along = (cz - min.z) / size.z;
    if (h > 0.14 || (s > 0.26 && s < 0.74) || (along > 0.3 && along < 0.7)) continue;
    const slot = (s < 0.5 ? 0 : 1) + (along < 0.5 ? 0 : 2);
    const seed = seeds[slot];
    seed.x += cx; seed.y += cy; seed.z += cz; seed.n += 1;
  }
  for (const seed of seeds) {
    if (!seed.n) continue;
    seed.x /= seed.n; seed.y /= seed.n; seed.z /= seed.n;
    seed.y += size.y * 0.11;
  }
  const wheelReach = size.y * 0.17;
  const buckets = new Map<string, Bucket>();
  const take = (id: string) => {
    let bucket = buckets.get(id);
    if (!bucket) {
      bucket = { pos: [], nrm: [] };
      buckets.set(id, bucket);
    }
    return bucket;
  };

  const na = new THREE.Vector3();
  const nb = new THREE.Vector3();
  const nc = new THREE.Vector3();
  const place = (v: THREE.Vector3) => {
    v.z *= zSign;
  };
  const placeN = (v: THREE.Vector3) => {
    v.z *= zSign;
  };

  for (let t = 0; t < triCount; t += 1) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    read(ia, a); read(ib, b); read(ic, c);
    readN(ia, na); readN(ib, nb); readN(ic, nc);
    place(a); place(b); place(c);
    placeN(na); placeN(nb); placeN(nc);
    const cx = (a.x + b.x + c.x) / 3;
    const cy = (a.y + b.y + c.y) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    const s = (cx - min.x) / size.x;
    const h = (cy - min.y) / size.y;
    const along = (cz - min.z) / size.z;
    const side = s < 0.5 ? 'L' : 'R';
    const fny = Math.abs(na.y + nb.y + nc.y) / 3;
    const fnz = Math.abs(na.z + nb.z + nc.z) / 3;
    let nearest = wheelReach;
    if (seeds[0].n) {
      for (const seed of seeds) {
        const dx = (cx - seed.x) * 0.85;
        const dy = cy - seed.y;
        const dz = cz - seed.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < nearest) nearest = dist;
      }
    }
    let id = 'body';
    if (wheelMeshes.length === 0 && nearest < wheelReach && h < 0.42) id = 'wheels';
    else if ((s < 0.08 || s > 0.92) && h > 0.42 && h < 0.8 && along > 0.32 && along < 0.76) id = `mirror${side}`;
    else if (along >= span.frontBumper) id = 'frontBumper';
    else if (along <= span.rearBumper) id = 'rearBumper';
    else if (h > 0.74 && between(along, span.roof) && s > 0.22 && s < 0.78 && fny > 0.45) id = 'roof';
    else if (h > 0.48 && between(along, span.bonnet) && s > 0.16 && s < 0.84 && fny > 0.35) id = 'bonnet';
    else if (h > 0.36 && between(along, span.boot) && s > 0.16 && s < 0.84 && (fny > 0.35 || fnz > 0.4)) id = 'bootTailgate';
    else if (h < 0.2 && along > 0.18 && along < 0.78) id = `sill${side}`;
    else if (between(along, span.frontDoor) && h > 0.22 && h < 0.78) id = `frontDoor${side}`;
    else if (between(along, span.rearDoor) && h > 0.22 && h < 0.78) id = `rearDoor${side}`;
    else if (between(along, span.frontWing)) id = `frontWing${side}`;
    else if (between(along, span.quarter)) id = `rearQuarter${side}`;
    else if (along > 0.62) id = `frontWing${side}`;
    else if (along < 0.28) id = `rearQuarter${side}`;
    else id = along > 0.45 ? `frontDoor${side}` : `rearDoor${side}`;
    pushTri(take(id), a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
  }

  geometry.dispose();

  const group = new THREE.Group();
  group.name = style;
  group.userData.realistic = true;
  const paint: THREE.Mesh[] = [];
  const selectable: THREE.Mesh[] = [];
  const wheelGroups: THREE.Group[] = [];
  const rimMeshes: THREE.Mesh[] = [];

  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x2a2d32, roughness: 0.55, metalness: 0.35 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc5c8cc, metalness: 0.85, roughness: 0.28 });

  const uvOf = (id: string) => {
    if (id === 'bonnet' || id === 'roof' || id === 'bootTailgate') return deckUv;
    if (id === 'frontBumper' || id === 'rearBumper') return capUv;
    return sideUv;
  };

  for (const [id, bucket] of buckets) {
    if (id === 'wheels') {
      splitWheels(bucket, group, wheelGroups, rimMeshes, selectable, tyreMat, rimMat);
      continue;
    }
    const mesh = meshFrom(bucket, uvOf(id));
    if (!mesh) continue;
    mesh.geometry = creaseNormals(mesh.geometry, 72);
    tag(mesh, id, true, paint, selectable);
    group.add(mesh);
  }

  for (const wheel of wheelMeshes) addNamedWheel(wheel, zSign, group, wheelGroups, rimMeshes, selectable, tyreMat);

  const fitted = new THREE.Box3().setFromObject(group);
  const fittedSize = fitted.getSize(new THREE.Vector3());
  const scale = LENGTH[style] / Math.max(0.001, fittedSize.z);
  group.scale.setScalar(scale);
  group.position.y = -fitted.min.y * scale + 0.02;
  group.position.x = -((fitted.min.x + fitted.max.x) / 2) * scale;
  group.position.z = -((fitted.min.z + fitted.max.z) / 2) * scale;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(fittedSize.x * scale * 0.92, fittedSize.z * scale * 0.88),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.renderOrder = -1;
  group.userData.shadow = shadow;

  return { group, paint, selectable, wheelGroups, rimMeshes };
}

function splitWheels(
  bucket: Bucket,
  group: THREE.Group,
  wheelGroups: THREE.Group[],
  rimMeshes: THREE.Mesh[],
  selectable: THREE.Mesh[],
  tyreMat: THREE.Material,
  rimMat: THREE.Material,
) {
  const corners: Bucket[] = [
    { pos: [], nrm: [] },
    { pos: [], nrm: [] },
    { pos: [], nrm: [] },
    { pos: [], nrm: [] },
  ];
  let sx = 0; let sz = 0; let n = 0;
  for (let i = 0; i < bucket.pos.length; i += 9) {
    sx += bucket.pos[i] + bucket.pos[i + 3] + bucket.pos[i + 6];
    sz += bucket.pos[i + 2] + bucket.pos[i + 5] + bucket.pos[i + 8];
    n += 3;
  }
  const mx = sx / Math.max(1, n);
  const mz = sz / Math.max(1, n);
  for (let i = 0; i < bucket.pos.length; i += 9) {
    const cx = (bucket.pos[i] + bucket.pos[i + 3] + bucket.pos[i + 6]) / 3;
    const cz = (bucket.pos[i + 2] + bucket.pos[i + 5] + bucket.pos[i + 8]) / 3;
    const slot = (cx < mx ? 0 : 1) + (cz < mz ? 0 : 2);
    const dest = corners[slot];
    for (let k = 0; k < 9; k += 1) {
      dest.pos.push(bucket.pos[i + k]);
      dest.nrm.push(bucket.nrm[i + k]);
    }
  }
  for (const corner of corners) {
    if (corner.pos.length < 9) continue;
    let cx = 0; let cy = 0; let cz = 0;
    const verts = corner.pos.length / 3;
    for (let i = 0; i < corner.pos.length; i += 3) {
      cx += corner.pos[i]; cy += corner.pos[i + 1]; cz += corner.pos[i + 2];
    }
    cx /= verts; cy /= verts; cz /= verts;
    let maxR = 0.001;
    for (let i = 0; i < corner.pos.length; i += 3) {
      const r = Math.hypot(corner.pos[i + 1] - cy, corner.pos[i + 2] - cz);
      if (r > maxR) maxR = r;
    }
    const tyre: Bucket = { pos: [], nrm: [] };
    const rim: Bucket = { pos: [], nrm: [] };
    for (let i = 0; i < corner.pos.length; i += 9) {
      const r = Math.hypot(
        (corner.pos[i + 1] + corner.pos[i + 4] + corner.pos[i + 7]) / 3 - cy,
        (corner.pos[i + 2] + corner.pos[i + 5] + corner.pos[i + 8]) / 3 - cz,
      );
      const dest = r > maxR * 0.62 ? tyre : rim;
      for (let k = 0; k < 9; k += 1) {
        dest.pos.push(corner.pos[i + k]);
        dest.nrm.push(corner.nrm[i + k]);
      }
    }
    const hub = new THREE.Group();
    hub.position.set(cx, cy, cz);
    hub.userData.panelId = 'wheels';
    const addPart = (part: Bucket, mat: THREE.Material, rimPart: boolean) => {
      const mesh = meshFrom(part, () => [0.5, 0.5]);
      if (!mesh) return;
      mesh.geometry.translate(-cx, -cy, -cz);
      mesh.material = mat;
      mesh.userData.panelId = 'wheels';
      mesh.castShadow = true;
      hub.add(mesh);
      selectable.push(mesh);
      if (rimPart) rimMeshes.push(mesh);
    };
    addPart(tyre, tyreMat, false);
    addPart(rim, rimMat, true);
    group.add(hub);
    wheelGroups.push(hub);
  }
}

function addNamedWheel(
  source: THREE.Mesh,
  zSign: number,
  group: THREE.Group,
  wheelGroups: THREE.Group[],
  rimMeshes: THREE.Mesh[],
  selectable: THREE.Mesh[],
  tyreMat: THREE.Material,
) {
  const geo = source.geometry.clone();
  geo.applyMatrix4(source.matrixWorld);
  if (zSign < 0) {
    const pos = geo.getAttribute('position');
    const nrm = geo.getAttribute('normal');
    for (let i = 0; i < pos.count; i += 1) {
      pos.setZ(i, -pos.getZ(i));
      if (nrm) nrm.setZ(i, -nrm.getZ(i));
    }
  }
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  if (!box) return;
  const center = box.getCenter(new THREE.Vector3());
  geo.translate(-center.x, -center.y, -center.z);
  const mesh = new THREE.Mesh(creaseNormals(geo, 40), tyreMat);
  mesh.userData.panelId = 'wheels';
  mesh.castShadow = true;
  const hub = new THREE.Group();
  hub.position.copy(center);
  hub.userData.panelId = 'wheels';
  hub.add(mesh);
  group.add(hub);
  wheelGroups.push(hub);
  rimMeshes.push(mesh);
  selectable.push(mesh);
}

export function studioUrl(): string {
  return assetUrl('env/studio.hdr');
}
