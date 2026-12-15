import * as THREE from 'three';
import type { BodyStyle } from './types';

export interface CarBuild {
  group: THREE.Group;
  paint: THREE.Mesh[];
  selectable: THREE.Mesh[];
  wheelGroups: THREE.Group[];
  rimMeshes: THREE.Mesh[];
}

interface Preset {
  length: number;
  width: number;
  wheelR: number;
  wheelW: number;
  wheelZf: number;
  wheelZr: number;
  ride: number;
  nose: number;
  tail: number;
  roof: [number, number][];
  belt: [number, number][];
  span: {
    frontWing: [number, number];
    frontDoor: [number, number];
    rearDoor: [number, number];
    rearQuarter: [number, number];
    sill: [number, number];
    bonnet: [number, number];
    roof: [number, number];
    boot: [number, number];
  };
}

function preset(style: BodyStyle): Preset {
  const hatch: Preset = {
    length: 4.2,
    width: 1.78,
    wheelR: 0.33,
    wheelW: 0.23,
    wheelZf: 1.32,
    wheelZr: -1.28,
    ride: 0.3,
    nose: 0.26,
    tail: 0.14,
    roof: [
      [0, 0.62], [0.08, 0.78], [0.16, 1.18], [0.24, 1.4], [0.58, 1.42],
      [0.68, 1.08], [0.8, 0.84], [0.94, 0.72], [1, 0.56],
    ],
    belt: [
      [0, 0.55], [0.1, 0.8], [0.2, 0.92], [0.72, 0.94], [0.84, 0.78], [1, 0.54],
    ],
    span: {
      frontWing: [0.62, 0.9],
      frontDoor: [0.4, 0.64],
      rearDoor: [0.2, 0.42],
      rearQuarter: [0.05, 0.22],
      sill: [0.18, 0.7],
      bonnet: [0.7, 0.97],
      roof: [0.24, 0.6],
      boot: [0.04, 0.18],
    },
  };
  if (style === 'hatchback') return hatch;
  if (style === 'saloon') {
    return {
      ...hatch,
      length: 4.7,
      wheelZf: 1.45,
      wheelZr: -1.4,
      nose: 0.22,
      tail: 0.18,
      roof: [
        [0, 0.7], [0.08, 0.78], [0.14, 0.84], [0.22, 0.86], [0.34, 1.38], [0.52, 1.4],
        [0.62, 1.08], [0.78, 0.82], [0.94, 0.72], [1, 0.56],
      ],
      belt: [
        [0, 0.62], [0.12, 0.78], [0.22, 0.9], [0.7, 0.92], [0.84, 0.76], [1, 0.54],
      ],
      span: { ...hatch.span, roof: [0.32, 0.54], boot: [0.06, 0.24], rearQuarter: [0.08, 0.28], rearDoor: [0.26, 0.46] },
    };
  }
  if (style === 'estate') {
    return {
      ...hatch,
      length: 4.65,
      wheelZr: -1.42,
      tail: 0.08,
      roof: [
        [0, 0.78], [0.06, 1.22], [0.12, 1.4], [0.62, 1.42], [0.72, 1.08], [0.86, 0.82], [1, 0.56],
      ],
      span: { ...hatch.span, roof: [0.14, 0.62], boot: [0.02, 0.14], rearQuarter: [0.04, 0.18] },
    };
  }
  if (style === 'suv') {
    return {
      ...hatch,
      length: 4.5,
      width: 1.9,
      wheelR: 0.38,
      wheelW: 0.26,
      wheelZf: 1.4,
      wheelZr: -1.35,
      ride: 0.4,
      nose: 0.16,
      tail: 0.1,
      roof: [
        [0, 0.78], [0.1, 1.15], [0.18, 1.58], [0.62, 1.62], [0.72, 1.28], [0.86, 1.02], [1, 0.78],
      ],
      belt: [
        [0, 0.7], [0.12, 1.0], [0.22, 1.12], [0.74, 1.14], [0.86, 0.98], [1, 0.74],
      ],
      span: { ...hatch.span, roof: [0.2, 0.64], bonnet: [0.72, 0.96] },
    };
  }
  return {
    ...hatch,
    length: 5.05,
    width: 1.98,
    wheelR: 0.36,
    wheelW: 0.24,
    wheelZf: 1.62,
    wheelZr: -1.55,
    ride: 0.38,
    nose: 0.08,
    tail: 0.05,
    roof: [
      [0, 1.15], [0.06, 1.85], [0.86, 1.88], [0.94, 1.15], [1, 0.78],
    ],
    belt: [
      [0, 0.85], [0.08, 1.15], [0.9, 1.18], [1, 0.72],
    ],
    span: {
      frontWing: [0.72, 0.94],
      frontDoor: [0.52, 0.74],
      rearDoor: [0.16, 0.54],
      rearQuarter: [0.04, 0.18],
      sill: [0.14, 0.78],
      bonnet: [0.78, 0.98],
      roof: [0.1, 0.84],
      boot: [0.01, 0.1],
    },
  };
}

function sample(stops: [number, number][], t: number): number {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i += 1) {
    if (t <= stops[i][0]) {
      const u = (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      const s = u * u * (3 - 2 * u);
      return stops[i - 1][1] + (stops[i][1] - stops[i - 1][1]) * s;
    }
  }
  return stops[stops.length - 1][1];
}

function buildSheet(
  nu: number,
  nv: number,
  sampleAt: (u: number, v: number) => THREE.Vector3,
  thickness = 0.016,
): THREE.BufferGeometry {
  const cols = nu + 1;
  const outer: THREE.Vector3[] = [];
  const uvs: number[] = [];
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const u = i / nu;
      const v = j / nv;
      outer.push(sampleAt(u, v));
      uvs.push(u, v);
    }
  }
  const at = (i: number, j: number) => j * cols + i;
  const normals = outer.map(() => new THREE.Vector3());
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = outer[at(i, j)];
      const b = outer[at(i + 1, j)];
      const c = outer[at(i, j + 1)];
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      if (n.lengthSq() < 1e-10) continue;
      n.normalize();
      normals[at(i, j)].add(n);
      normals[at(i + 1, j)].add(n);
      normals[at(i, j + 1)].add(n);
      normals[at(i + 1, j + 1)].add(n);
    }
  }
  normals.forEach((n) => (n.lengthSq() < 1e-8 ? n.set(0, 1, 0) : n.normalize()));
  const positions: number[] = [];
  const uvAll: number[] = [];
  const push = (v: THREE.Vector3, u: number, vv: number) => {
    positions.push(v.x, v.y, v.z);
    uvAll.push(u, vv);
  };
  outer.forEach((v, k) => push(v, uvs[k * 2], uvs[k * 2 + 1]));
  outer.forEach((v, k) => push(v.clone().addScaledVector(normals[k], -thickness), uvs[k * 2], uvs[k * 2 + 1]));
  const base = outer.length;
  const indices: number[] = [];
  const tri = (a: number, b: number, c: number) => indices.push(a, b, c);
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i, j + 1);
      const d = at(i + 1, j + 1);
      tri(a, b, d);
      tri(a, d, c);
      tri(base + a, base + d, base + b);
      tri(base + a, base + c, base + d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvAll, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  relaxSheet(geo, 0.22);
  return geo;
}

/** One neighbour-average pass so panel edges read as pressed metal rather than boxes. */
function relaxSheet(geo: THREE.BufferGeometry, amount: number): void {
  const pos = geo.getAttribute('position');
  const index = geo.getIndex();
  if (!index) return;
  const src = pos.array as Float32Array;
  const acc = new Float32Array(src.length);
  const n = new Uint16Array(pos.count);
  for (let i = 0; i < index.count; i += 3) {
    const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    for (let e = 0; e < 3; e += 1) {
      const u = tri[e];
      const v = tri[(e + 1) % 3];
      acc[u * 3] += src[v * 3];
      acc[u * 3 + 1] += src[v * 3 + 1];
      acc[u * 3 + 2] += src[v * 3 + 2];
      n[u] += 1;
    }
  }
  for (let i = 0; i < pos.count; i += 1) {
    if (!n[i]) continue;
    src[i * 3] = src[i * 3] * (1 - amount) + (acc[i * 3] / n[i]) * amount;
    src[i * 3 + 1] = src[i * 3 + 1] * (1 - amount) + (acc[i * 3 + 1] / n[i]) * amount;
    src[i * 3 + 2] = src[i * 3 + 2] * (1 - amount) + (acc[i * 3 + 2] / n[i]) * amount;
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function tag(mesh: THREE.Mesh, id: string, normal: THREE.Vector3, paint: THREE.Mesh[], selectable: THREE.Mesh[]) {
  mesh.userData.panelId = id;
  const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute);
  mesh.userData.center = box.getCenter(new THREE.Vector3());
  mesh.userData.normal = normal.clone().normalize();
  paint.push(mesh);
  selectable.push(mesh);
}

export function buildCar(style: BodyStyle): CarBuild {
  const p = preset(style);
  const group = new THREE.Group();
  group.name = style;
  const paint: THREE.Mesh[] = [];
  const selectable: THREE.Mesh[] = [];
  const zOf = (t: number) => -p.length / 2 + t * p.length;
  const halfW = (t: number, y: number) => {
    let edge = p.width / 2;
    if (t > 0.84) edge *= 1 - ((t - 0.84) / 0.16) ** 2 * p.nose;
    if (t < 0.08) edge *= 1 - ((0.08 - t) / 0.08) ** 2 * p.tail;
    const belt = sample(p.belt, t);
    const span = Math.max(0.05, belt - p.ride);
    const ny = Math.min(1, Math.max(0, (y - p.ride) / span));
    edge *= 0.9 + 0.1 * Math.sin(ny * Math.PI);
    return edge;
  };
  const side = (sign: number, t0: number, t1: number, y0at: (t: number) => number, y1at: (t: number) => number, archZ: number | null) =>
    buildSheet(28, 14, (u, v) => {
      const t = t0 + (t1 - t0) * u;
      const z = zOf(t);
      let y0 = y0at(t);
      const y1 = Math.max(y0 + 0.04, y1at(t));
      if (archZ != null) {
        const dz = z - archZ;
        const r = p.wheelR + 0.1;
        if (Math.abs(dz) < r) y0 = Math.max(y0, p.wheelR + Math.sqrt(r * r - dz * dz) * 0.9);
      }
      if (y0 > y1 - 0.03) y0 = y1 - 0.03;
      const y = y0 + (y1 - y0) * v;
      const crown = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * 0.012;
      const x = sign * (halfW(t, y) - 0.012 + crown);
      return new THREE.Vector3(x, y, z);
    });

  const addSide = (id: string, sign: number, span: [number, number], y0: (t: number) => number, y1: (t: number) => number, arch: number | null) => {
    const mesh = new THREE.Mesh(side(sign, span[0], span[1], y0, y1, arch));
    tag(mesh, id, new THREE.Vector3(sign, 0.15, 0), paint, selectable);
    group.add(mesh);
  };
  const beltAt = (t: number) => sample(p.belt, t);
  const low = () => p.ride + 0.02;
  const sillTop = () => p.ride + 0.12;
  ([-1, 1] as const).forEach((sign) => {
    const s = sign < 0 ? 'L' : 'R';
    addSide(`frontWing${s}`, sign, p.span.frontWing, low, beltAt, p.wheelZf);
    addSide(`frontDoor${s}`, sign, p.span.frontDoor, () => p.ride + 0.1, beltAt, null);
    addSide(`rearDoor${s}`, sign, p.span.rearDoor, () => p.ride + 0.1, beltAt, null);
    addSide(`rearQuarter${s}`, sign, p.span.rearQuarter, low, beltAt, p.wheelZr);
    addSide(`sill${s}`, sign, p.span.sill, low, sillTop, null);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 14));
    mirror.scale.set(1.45, 0.8, 0.65);
    const mt = p.span.frontDoor[1] - 0.02;
    mirror.position.set(sign * (halfW(mt, beltAt(mt)) + 0.06), beltAt(mt) + 0.04, zOf(mt));
    tag(mirror, `mirror${s}`, new THREE.Vector3(sign, 0, 0), paint, selectable);
    group.add(mirror);
    const handleZ = [p.span.frontDoor[0] + 0.08, p.span.rearDoor[0] + 0.08];
    handleZ.forEach((t) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.12));
      handle.position.set(sign * (halfW(t, beltAt(t) - 0.12) + 0.01), beltAt(t) - 0.12, zOf(t));
      handle.userData.paint = true;
      paint.push(handle);
      group.add(handle);
    });
  });

  const cap = (id: string, t0: number, t1: number, lift: number, normal: THREE.Vector3) => {
    const mesh = new THREE.Mesh(buildSheet(26, 14, (u, v) => {
      const t = t0 + (t1 - t0) * v;
      const yBase = sample(p.roof, t);
      const x = (u * 2 - 1) * halfW(t, yBase) * 0.92;
      const crown = (1 - (u * 2 - 1) ** 2) * lift;
      return new THREE.Vector3(x, yBase + crown, zOf(t));
    }));
    tag(mesh, id, normal, paint, selectable);
    group.add(mesh);
  };
  cap('bonnet', p.span.bonnet[0], p.span.bonnet[1], 0.028, new THREE.Vector3(0, 0.7, 0.6));
  cap('roof', p.span.roof[0], p.span.roof[1], 0.02, new THREE.Vector3(0, 1, 0));
  cap('bootTailgate', p.span.boot[0], p.span.boot[1], 0.018, new THREE.Vector3(0, 0.45, -0.85));

  const bumper = (id: string, front: boolean) => {
    const mesh = new THREE.Mesh(buildSheet(32, 12, (u, v) => {
      const s = u * 2 - 1;
      const wrap = s * s;
      const t = front ? 0.9 + 0.1 * (1 - wrap) : 0.02 + 0.08 * wrap;
      const y0 = p.ride - 0.02;
      const y1 = sample(p.belt, front ? 0.94 : 0.06) * (front ? 0.72 : 0.78);
      const y = y0 + (y1 - y0) * v;
      const x = s * halfW(Math.min(0.99, Math.max(0.01, t)), y) * 0.98;
      const z = zOf(Math.min(0.995, Math.max(0.005, t))) + (front ? 0.02 : -0.02);
      return new THREE.Vector3(x, y, z);
    }));
    tag(mesh, id, new THREE.Vector3(0, 0.1, front ? 1 : -1), paint, selectable);
    group.add(mesh);
  };
  bumper('frontBumper', true);
  bumper('rearBumper', false);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9bb4c9,
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 0.45,
    envMapIntensity: 1.4,
    clearcoat: 1,
    side: THREE.DoubleSide,
  });
  const glass = buildSheet(12, 6, (u, v) => {
    const t = 0.6 + 0.12 * v;
    const y = sample(p.belt, t) + 0.02 + (sample(p.roof, t) - sample(p.belt, t) - 0.04) * (0.15 + v * 0.8);
    const x = (u * 2 - 1) * halfW(t, y) * 0.78;
    return new THREE.Vector3(x, y, zOf(t));
  }, 0.01);
  const wind = new THREE.Mesh(glass, glassMat);
  group.add(wind);
  ([-1, 1] as const).forEach((sign) => {
    [p.span.frontDoor, p.span.rearDoor].forEach((span) => {
      const pane = new THREE.Mesh(buildSheet(8, 4, (u, v) => {
        const t = span[0] + 0.08 + (span[1] - span[0] - 0.14) * u;
        const y0 = beltAt(t) + 0.03;
        const y1 = sample(p.roof, t) - 0.08;
        const y = y0 + Math.max(0.05, y1 - y0) * v;
        const x = sign * (halfW(t, y) - 0.03);
        return new THREE.Vector3(x, y, zOf(t));
      }, 0.008), glassMat);
      group.add(pane);
    });
  });

  const lampMat = new THREE.MeshPhysicalMaterial({ color: 0xf7f4ea, emissive: 0xfff2cc, emissiveIntensity: 2, roughness: 0.15, metalness: 0, clearcoat: 1 });
  const tailMat = new THREE.MeshPhysicalMaterial({ color: 0xff2a2a, emissive: 0xe10600, emissiveIntensity: 2.2, roughness: 0.25, metalness: 0 });
  const drlMat = new THREE.MeshBasicMaterial({ color: 0xffc400 });
  ([-1, 1] as const).forEach((sign) => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), lampMat);
    lamp.scale.set(1.5, 0.55, 0.7);
    lamp.position.set(sign * p.width * 0.32, p.ride + 0.28, p.length / 2 - 0.04);
    group.add(lamp);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.06), tailMat);
    tail.position.set(sign * p.width * 0.32, p.ride + 0.48, -p.length / 2 + 0.02);
    group.add(tail);
  });
  const drl = new THREE.Mesh(new THREE.BoxGeometry(p.width * 0.7, 0.015, 0.02), drlMat);
  drl.position.set(0, p.ride + 0.22, p.length / 2);
  group.add(drl);
  for (let i = 0; i < 5; i += 1) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.02), new THREE.MeshStandardMaterial({ color: 0x111318, metalness: 0.6, roughness: 0.4 }));
    bar.position.set(-0.18 + i * 0.09, p.ride + 0.32, p.length / 2 - 0.01);
    group.add(bar);
  }

  const wheelGroups: THREE.Group[] = [];
  const rimMeshes: THREE.Mesh[] = [];
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.72, metalness: 0.05 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.8, roughness: 0.35 });
  const spots: [number, number][] = [[-1, p.wheelZf], [1, p.wheelZf], [-1, p.wheelZr], [1, p.wheelZr]];
  spots.forEach(([sign, z]) => {
    const g = new THREE.Group();
    g.position.set(sign * (p.width / 2 - 0.02), p.wheelR, z);
    g.userData.panelId = 'wheels';
    const tire = new THREE.Mesh(new THREE.TorusGeometry(p.wheelR * 0.74, p.wheelR * 0.24, 16, 36), rubber);
    tire.rotation.y = Math.PI / 2;
    g.add(tire);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(p.wheelR * 0.58, 0.016, 10, 32), discMat);
    lip.rotation.y = Math.PI / 2;
    lip.userData.rim = true;
    rimMeshes.push(lip);
    g.add(lip);
    for (let i = 0; i < 10; i += 1) {
      const pivot = new THREE.Group();
      pivot.rotation.x = (i / 10) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(p.wheelW * 0.28, p.wheelR * 0.46, 0.018), discMat);
      spoke.position.y = p.wheelR * 0.28;
      spoke.userData.rim = true;
      rimMeshes.push(spoke);
      pivot.add(spoke);
      g.add(pivot);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, p.wheelW * 0.32, 18), discMat);
    hub.rotation.z = Math.PI / 2;
    hub.userData.rim = true;
    rimMeshes.push(hub);
    g.add(hub);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(p.wheelR * 0.4, p.wheelR * 0.4, 0.02, 24), discMat);
    disc.rotation.z = Math.PI / 2;
    g.add(disc);
    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.userData.panelId = 'wheels';
    });
    wheelGroups.push(g);
    group.add(g);
  });

  paint.forEach((mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  return { group, paint, selectable, wheelGroups, rimMeshes };
}
