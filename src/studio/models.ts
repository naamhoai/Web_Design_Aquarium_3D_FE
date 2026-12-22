/**
 * Mô hình 3D của Studio, dựng hoàn toàn bằng code (không tải file ngoài).
 * Dùng chung cho cảnh chính và ảnh thu nhỏ trong bảng chọn, nên hình khách bấm luôn khớp thứ rơi vào bể.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BOWL_CY, BOWL_R, TANKS, bowlRadiusAt, groundHeight, tankCorners, waterLevel,
  type Backdrop, type DecorKind, type FishKind, type P2, type StandStyle, type TankShape,
} from './design';

export const STAND_HEIGHT = 2.1;

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const noise3 = (x: number, y: number, z: number) =>
  Math.sin(x * 5.1 + y * 2.3) * Math.cos(z * 4.7 - x * 1.9) * 0.5 + Math.sin(y * 7.3 + z * 3.1) * 0.5;

const C = (hex: string) => new THREE.Color(hex);

function makeGeometry(pos: number[], col: number[], index?: number[], uv?: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (index) g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Gộp các mảnh có cùng thuộc tính (position, normal, color). */
function merge(parts: THREE.BufferGeometry[]) {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(flat);
  parts.forEach((p) => p.dispose());
  g.computeBoundingSphere();
  return g;
}

function tint(g: THREE.BufferGeometry, color: THREE.Color) {
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}

// ---------------------------------------------------------------- Vật liệu có vân sáng dưới nước

/** Dùng chung cho mọi vật dưới nước; cảnh chính cập nhật thời gian mỗi khung hình. */
export const waterUniforms = { uTime: { value: 0 }, uCaustic: { value: 0.6 } };

export function underwaterMaterial(
  params: THREE.MeshStandardMaterialParameters,
  motion?: 'sway' | 'swim',
): { material: THREE.MeshStandardMaterial; swim: { value: number } } {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...params });
  const swim = { value: 0 };
  const move = motion === 'swim'
    ? 'float tail = 1.0 - smoothstep(-0.6, 0.3, position.x); transformed.z += sin(uSwim + position.x * 4.5) * tail * 0.11;'
    : motion === 'sway'
      ? 'transformed.x += sin(uTime * 1.1 + modelMatrix[3].x * 3.0 + position.z * 2.0) * 0.05 * position.y;'
      : '';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.uniforms.uCaustic = waterUniforms.uCaustic;
    shader.uniforms.uSwim = swim;
    shader.vertexShader = `varying vec3 vWet; uniform float uTime; uniform float uSwim;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n${move}\nvWet = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    shader.fragmentShader = `varying vec3 vWet; uniform float uTime; uniform float uCaustic;\n${shader.fragmentShader}`.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec2 p = vWet.xz * 5.0 + vWet.y * 0.8;
        float t = uTime * 0.7;
        p += 0.6 * vec2(sin(t + p.y * 1.2), cos(t * 0.8 + p.x * 1.1));
        p += 0.4 * vec2(sin(t * 1.3 + p.y * 2.1), cos(t * 1.1 + p.x * 1.9));
        float web = clamp(1.0 - abs(sin(p.x) + cos(p.y)) * 0.85, 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * web * web * web * uCaustic;
      }`,
    );
  };
  material.customProgramCacheKey = () => `studio-${motion ?? 'still'}`;
  return { material, swim };
}

// ---------------------------------------------------------------- Đồ trang trí

function stoneGeometry(seed: number) {
  const rand = rng(seed * 7919);
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 7);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const cuts = Array.from({ length: 13 }, () => ({
    n: new THREE.Vector3(rand() - 0.5, rand() - 0.42, rand() - 0.5).normalize(),
    d: 0.52 + rand() * 0.3,
  }));
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const lean = (rand() - 0.5) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    cuts.forEach(({ n, d }) => {
      const over = v.dot(n) - d;
      if (over > 0) v.addScaledVector(n, -over * 0.94);
    });
    v.multiplyScalar(1 + noise3(v.x * 2 + seed, v.y * 2, v.z * 2) * 0.035);
    pos.setXYZ(i, (v.x + v.y * lean) * 0.56, v.y * 0.5 + 0.2, v.z * 0.44);
  }
  g.computeVertexNormals();
  const normal = g.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const base = C(['#7d8283', '#6d7275', '#8a8378'][seed % 3]);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const n = noise3(pos.getX(i) * 6 + seed, pos.getY(i) * 6, pos.getZ(i) * 6);
    c.copy(base).multiplyScalar(0.82 + n * 0.22);
    const moss = THREE.MathUtils.smoothstep(normal.getY(i) + n * 0.35, 0.62, 0.95);
    c.lerp(C('#4f7a2c'), moss * 0.85).toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g.toNonIndexed();
}

function branch(points: THREE.Vector3[], r0: number, r1: number, seed: number, radial = 8, segments = 16) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segments, false);
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const knot = 1 + noise3(p.x * 4 + seed, p.y * 4 + j, p.z * 4) * 0.2;
      const r = THREE.MathUtils.lerp(r0, r1, t ** 0.8) * knot;
      const dir = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
      pos.push(p.x + dir.x * r, p.y + dir.y * r, p.z + dir.z * r);
      c.set('#6a4327').multiplyScalar(0.72 + 0.34 * Math.abs(Math.sin(j * 2.4 + seed + t * 3)));
      if (dir.y > 0.35) c.lerp(C('#55742f'), 0.55 * Math.max(0, noise3(p.x * 3, p.y * 3 + seed, p.z * 3) + 0.25));
      col.push(c.r, c.g, c.b);
      if (i < segments) {
        const k = (j + 1) % radial;
        const A = i * radial + j;
        const B = i * radial + k;
        index.push(A, B, A + radial, B, B + radial, A + radial);
      }
    }
  }
  return makeGeometry(pos, col, index);
}

function woodGeometry(seed: number) {
  const rand = rng(seed * 104729);
  const parts: THREE.BufferGeometry[] = [];
  const knot = new THREE.Vector3(0, 0.2, 0);
  const spin = rand() * Math.PI * 2;
  for (let i = 0; i < 5; i++) {
    const a = spin + (i / 5) * Math.PI * 2 + rand() * 0.5;
    const len = 0.27 + rand() * 0.15;
    const end = new THREE.Vector3(Math.cos(a) * len, -0.06, Math.sin(a) * len * 0.8);
    parts.push(branch([knot, new THREE.Vector3(end.x * 0.45, 0.17, end.z * 0.45), end], 0.085, 0.025, seed + i));
  }
  for (let i = 0; i < 5; i++) {
    const a = spin + 0.4 + (i / 5) * Math.PI * 2 + rand() * 0.6;
    const reach = 0.24 + rand() * 0.34;
    const top = 0.55 + rand() * 0.42;
    const mid = new THREE.Vector3(Math.cos(a + 0.5) * reach * 0.4, top * 0.52, Math.sin(a + 0.5) * reach * 0.35);
    const end = new THREE.Vector3(Math.cos(a) * reach, top, Math.sin(a) * reach * 0.75);
    parts.push(branch([knot, mid, end], 0.075, 0.012, seed + 20 + i));
    const b = a + 0.9 + rand();
    parts.push(branch([
      mid, mid.clone().lerp(end, 0.45).add(new THREE.Vector3(Math.cos(b) * 0.09, 0.03, Math.sin(b) * 0.09)),
      mid.clone().add(new THREE.Vector3(Math.cos(b) * 0.24, 0.2 + rand() * 0.14, Math.sin(b) * 0.22)),
    ], 0.035, 0.007, seed + 40 + i, 6, 10));
  }
  return merge(parts);
}

function plantGeometry(seed: number) {
  const rand = rng(seed * 15485863);
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const parts: THREE.BufferGeometry[] = [];
  const c = new THREE.Color();
  const leaves = 22;
  for (let l = 0; l < leaves; l++) {
    const age = l / leaves;
    const a = l * 2.4 + rand() * 0.4;
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-out.z, 0, out.x);
    const stemH = 0.1 + (1 - age) * 0.26 + rand() * 0.05;
    const start = out.clone().multiplyScalar(0.03 + age * 0.09).setY(stemH);
    parts.push(branch([new THREE.Vector3(out.x * 0.02, -0.03, out.z * 0.02), new THREE.Vector3(start.x * 0.4, stemH * 0.6, start.z * 0.4), start], 0.009, 0.006, seed, 4, 4));
    const L = 0.17 + rand() * 0.07;
    const Wd = L * (0.3 + rand() * 0.07);
    const lift = 0.75 - age * 0.75;
    const green = C('#246b30').lerp(C('#79ad3c'), (1 - age) * 0.5 + rand() * 0.2);
    const base = pos.length / 3;
    const steps = 7;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const width = Wd * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.05)) ** 0.75;
      const cx = start.clone().addScaledVector(out, L * u);
      cx.y += L * (lift * u - 0.75 * u * u);
      for (const s of [-1, 0, 1]) {
        const p = cx.clone().addScaledVector(side, s * width);
        p.y += Math.abs(s) * width * 0.22;
        pos.push(p.x, p.y, p.z);
        c.copy(green).multiplyScalar(s === 0 ? 1.25 : 0.86 + u * 0.12);
        col.push(c.r, c.g, c.b);
      }
      if (i < steps) {
        for (const k of [0, 1]) {
          const A = base + i * 3 + k;
          index.push(A, A + 1, A + 3, A + 1, A + 4, A + 3);
        }
      }
    }
  }
  parts.push(makeGeometry(pos, col, index));
  return merge(parts);
}

const geometryCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, build: () => THREE.BufferGeometry) {
  let g = geometryCache.get(key);
  if (!g) {
    g = build();
    geometryCache.set(key, g);
  }
  return g;
}

export const decorGeometry = (kind: DecorKind, seed: number) =>
  cached(`${kind}-${seed}`, () => (kind === 'd-stone' ? stoneGeometry(seed) : kind === 'd-drift' ? woodGeometry(seed) : plantGeometry(seed)));

export const DECOR_MATERIAL: Record<DecorKind, THREE.MeshStandardMaterial> = {
  'd-stone': underwaterMaterial({ roughness: 0.92 }).material,
  'd-drift': underwaterMaterial({ roughness: 0.95 }).material,
  'd-plant': underwaterMaterial({ roughness: 0.55, side: THREE.DoubleSide }, 'sway').material,
};

// ---------------------------------------------------------------- Cá (đầu hướng +x, thân dài khoảng 1 đơn vị)

interface FishSpec {
  /** Chiều dài thật trong bể (đơn vị 3D). */
  size: number;
  tall: number;
  thick: number;
  /** t: 0 = mũi, 1 = gốc đuôi; up: -1 = bụng, 1 = lưng. */
  paint: (t: number, up: number, out: THREE.Color) => void;
  fins: { color: string; points: P2[] }[];
}
const near = (t: number, c: number, w: number) => Math.abs(t - c) < w;

export const FISH_SPEC: Record<FishKind, FishSpec> = {
  'f-neon': {
    size: 0.19, tall: 0.125, thick: 0.075,
    paint: (t, up, o) => {
      if (up > 0.0 && up < 0.62 && t > 0.06 && t < 0.88) o.set('#19d3ff');
      else if (up <= 0.0 && t > 0.42) o.set('#ee1f2b');
      else if (up >= 0.62) o.set('#3f5a4a');
      else o.set('#e4ebe6');
    },
    fins: [
      { color: '#d98d8d', points: [[-0.36, 0.03], [-0.62, 0.15], [-0.52, 0], [-0.62, -0.15], [-0.36, -0.03]] },
      { color: '#b7c4bd', points: [[0.06, 0.1], [-0.06, 0.24], [-0.1, 0.09]] },
      { color: '#c9a5a1', points: [[-0.08, -0.09], [-0.2, -0.2], [-0.28, -0.05]] },
    ],
  },
  'f-angel': {
    size: 0.4, tall: 0.33, thick: 0.085,
    paint: (t, up, o) => {
      if (near(t, 0.17, 0.028) || near(t, 0.5, 0.04) || near(t, 0.9, 0.04)) o.set('#22282b');
      else o.set(up > 0.55 ? '#c9b98a' : '#e7ebea');
    },
    fins: [
      { color: '#cfd6d5', points: [[-0.36, 0.06], [-0.72, 0.24], [-0.62, 0], [-0.72, -0.24], [-0.36, -0.06]] },
      { color: '#b9c0be', points: [[0.12, 0.26], [-0.12, 0.62], [-0.42, 0.92], [-0.32, 0.5], [-0.32, 0.1]] },
      { color: '#b9c0be', points: [[0.1, -0.26], [-0.14, -0.62], [-0.46, -0.95], [-0.34, -0.5], [-0.32, -0.1]] },
      { color: '#dfe4e3', points: [[0.18, -0.24], [0.02, -0.62], [-0.08, -0.86], [0.08, -0.26]] },
    ],
  },
  'f-discus': {
    size: 0.46, tall: 0.41, thick: 0.095,
    paint: (t, up, o) => {
      const wave = Math.sin(up * 13 + Math.sin(t * 11) * 1.6);
      if (near(t, 0.13, 0.022)) o.set('#5a1d14');
      else o.set(wave > 0.15 ? '#2fb3b5' : '#d9531e');
    },
    fins: [
      { color: '#d9531e', points: [[-0.37, 0.06], [-0.58, 0.18], [-0.6, 0], [-0.58, -0.18], [-0.37, -0.06]] },
      { color: '#c03f1c', points: [[0.16, 0.34], [-0.05, 0.5], [-0.3, 0.44], [-0.42, 0.22], [-0.34, 0.08]] },
      { color: '#c03f1c', points: [[0.12, -0.36], [-0.08, -0.5], [-0.3, -0.44], [-0.42, -0.22], [-0.34, -0.08]] },
      { color: '#e98a3c', points: [[0.16, -0.36], [0.06, -0.62], [0.06, -0.38]] },
    ],
  },
  'f-clown': {
    size: 0.28, tall: 0.2, thick: 0.115,
    paint: (t, _up, o) => {
      if (near(t, 0.27, 0.05) || near(t, 0.58, 0.055) || near(t, 0.95, 0.04)) o.set('#ffffff');
      else if (near(t, 0.27, 0.08) || near(t, 0.58, 0.085) || near(t, 0.95, 0.07)) o.set('#1b1412');
      else o.set('#f7640f');
    },
    fins: [
      { color: '#f7640f', points: [[-0.36, 0.07], [-0.56, 0.15], [-0.63, 0], [-0.56, -0.15], [-0.36, -0.07]] },
      { color: '#ef5a0c', points: [[0.18, 0.17], [0.04, 0.3], [-0.1, 0.23], [-0.24, 0.29], [-0.32, 0.09]] },
      { color: '#ef5a0c', points: [[-0.04, -0.17], [-0.16, -0.31], [-0.3, -0.1]] },
      { color: '#ef5a0c', points: [[0.12, -0.17], [0.0, -0.33], [0.0, -0.16]] },
    ],
  },
};

function buildFish(kind: FishKind) {
  const spec = FISH_SPEC[kind];
  const rows = 56;
  const radial = 28;
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const x = 0.5 - t * 0.9;
    const swell = Math.sin(Math.PI * Math.min(1, t ** 0.72)) ** 0.8;
    const taper = THREE.MathUtils.smoothstep(t, 0, 0.12);
    const hy = Math.max(spec.tall * swell, 0.045 * taper);
    const hz = Math.max(spec.thick * swell, 0.018 * taper);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const up = Math.cos(a);
      pos.push(x, up * hy, Math.sin(a) * hz);
      spec.paint(t, up, c);
      c.multiplyScalar(0.86 + 0.14 * up);
      col.push(c.r, c.g, c.b);
      if (i < rows) {
        const k = (j + 1) % radial;
        const A = i * radial + j;
        const B = i * radial + k;
        index.push(A, A + radial, B, B, A + radial, B + radial);
      }
    }
  }
  const parts = [makeGeometry(pos, col, index)];
  spec.fins.forEach(({ color, points }) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    parts.push(tint(new THREE.ShapeGeometry(shape), C(color)));
  });
  for (const side of [-1, 1]) {
    // Mắt nằm sát mặt thân ở khoảng 1/8 chiều dài
    const swell = Math.sin(Math.PI * 0.13 ** 0.72) ** 0.8;
    const z = side * spec.thick * swell * 0.93;
    const y = spec.tall * swell * 0.22;
    const r = kind === 'f-neon' ? 0.034 : 0.03;
    parts.push(tint(new THREE.SphereGeometry(r, 12, 8).scale(1, 1, 0.5).translate(0.383, y, z), C('#e9d9a8')));
    parts.push(tint(new THREE.SphereGeometry(r * 0.68, 12, 8).scale(1, 1, 0.6).translate(0.388, y, z + side * r * 0.25), C('#0b0d0e')));
    const pec = new THREE.Shape([[0, 0.03], [-0.13, 0.05], [-0.15, -0.05], [0, -0.03]].map(([x, y2]) => new THREE.Vector2(x, y2)));
    parts.push(tint(new THREE.ShapeGeometry(pec).rotateY(side * 0.5).translate(0.14, -spec.tall * 0.25, side * spec.thick * 0.98), C(spec.fins[0].color)));
  }
  return merge(parts);
}
export const fishGeometry = (kind: FishKind) => cached(kind, () => buildFish(kind));

// ---------------------------------------------------------------- Bể, nền, phông, kệ

function perimeter(shape: TankShape, perSide: number, inset: number, y = 0.2): P2[] {
  if (shape === 'bowl') {
    const r = bowlRadiusAt(y) - inset;
    const n = perSide * 4;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 4;
      return [Math.sin(a) * r, Math.cos(a) * r];
    });
  }
  const corners = tankCorners(shape, inset);
  return corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length];
    return Array.from({ length: perSide }, (_, j): P2 => {
      const t = j / perSide;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    });
  });
}

const SOIL: Record<Backdrop, string> = { 'amazon-forest': '#5b4431', 'deep-blue': '#5d5f63', 'ancient-ruins': '#a88f69' };

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (g) draw(g);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function soilTexture() {
  return canvasTexture(256, 256, (g) => {
    const rand = rng(77);
    g.fillStyle = '#9a9a9a';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = 90 + Math.floor(rand() * 165);
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 1.6 + rand() * 2.6;
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.arc(x + 0.8, y + 1.1, r, 0, 7);
      g.fill();
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
  }, true);
}

function backdropTexture(theme: Backdrop) {
  return canvasTexture(1024, 512, (g) => {
    const rand = rng(theme.length * 31);
    const sky = g.createLinearGradient(0, 0, 0, 512);
    const stops: Record<Backdrop, [string, string, string]> = {
      'amazon-forest': ['#8fb99a', '#3f7259', '#173528'],
      'deep-blue': ['#58b7d8', '#1c6f9c', '#0b3558'],
      'ancient-ruins': ['#dcc79d', '#a08a64', '#57482f'],
    };
    stops[theme].forEach((s, i) => sky.addColorStop(i / 2, s));
    g.fillStyle = sky;
    g.fillRect(0, 0, 1024, 512);
    if (theme === 'amazon-forest') {
      for (let layer = 0; layer < 3; layer++) {
        g.filter = `blur(${9 - layer * 3}px)`;
        g.strokeStyle = g.fillStyle = ['#5f9276', '#34644b', '#1c4231'][layer];
        for (let i = 0; i < 26; i++) {
          const x = rand() * 1024;
          const h = 150 + rand() * (330 - layer * 60);
          g.lineWidth = 3 + rand() * 5;
          g.beginPath();
          g.moveTo(x, 512);
          g.quadraticCurveTo(x + (rand() - 0.5) * 80, 512 - h / 2, x + (rand() - 0.5) * 90, 512 - h);
          g.stroke();
          for (let k = 0; k < 9; k++) {
            g.beginPath();
            g.ellipse(x + (rand() - 0.5) * 70, 512 - h * rand(), 8 + rand() * 24, 4 + rand() * 7, rand() * 3, 0, 7);
            g.fill();
          }
        }
      }
    } else if (theme === 'ancient-ruins') {
      for (let layer = 0; layer < 2; layer++) {
        g.filter = `blur(${6 - layer * 3}px)`;
        g.fillStyle = ['#bba678', '#7d6a48'][layer];
        for (let i = 0; i < 7; i++) {
          const x = 30 + i * 150 + rand() * 60 + layer * 40;
          const h = 170 + rand() * 230;
          const w = 34 + rand() * 18;
          g.fillRect(x, 512 - h, w, h);
          g.fillRect(x - 10, 512 - h, w + 20, 18);
          if (rand() > 0.55) g.fillRect(x - 10, 512 - h - 26, 170, 26);
        }
        g.fillRect(0, 470 + layer * 14, 1024, 60);
      }
    } else {
      g.filter = 'blur(16px)';
      for (let i = 0; i < 7; i++) {
        const x = 60 + i * 150 + rand() * 60;
        g.fillStyle = 'rgba(190,235,250,0.2)';
        g.beginPath();
        g.moveTo(x, -20);
        g.lineTo(x + 60, -20);
        g.lineTo(x + 10, 480);
        g.lineTo(x - 110, 480);
        g.fill();
      }
    }
    g.filter = 'none';
  });
}

function groundGeometry(shape: TankShape) {
  const rings = 22;
  const edge = perimeter(shape, 22, 0.035, 0.2);
  const n = edge.length;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j <= n; j++) {
      const [ex, ez] = edge[j % n];
      const x = (ex * i) / rings;
      const z = (ez * i) / rings;
      pos.push(x, groundHeight(shape, x, z), z);
      const v = 0.92 + noise3(x * 2, 0, z * 2) * 0.14;
      col.push(v, v, v);
      uv.push(x * 1.3, z * 1.3);
      if (i < rings && j < n) {
        const a = i * (n + 1) + j;
        const b = a + n + 1;
        index.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  }
  const top = makeGeometry(pos, col, index, uv);
  const sp: number[] = [];
  const sc: number[] = [];
  const su: number[] = [];
  const si: number[] = [];
  const rows = 6;
  let run = 0;
  for (let j = 0; j <= n; j++) {
    const [ex, ez] = edge[j % n];
    if (j > 0) run += Math.hypot(ex - edge[j - 1][0], ez - edge[j - 1][1]);
    const h = groundHeight(shape, ex, ez);
    for (let i = 0; i <= rows; i++) {
      const y = h * (1 - i / rows) + 0.012;
      const k = shape === 'bowl' && i > 0 ? (bowlRadiusAt(y) - 0.035) / (bowlRadiusAt(0.2) - 0.035) : 1;
      sp.push(ex * k, y, ez * k);
      sc.push(0.8, 0.8, 0.8);
      su.push(run * 1.3, y * 1.3);
      if (i < rows && j < n) {
        const a = j * (rows + 1) + i;
        const b = a + rows + 1;
        si.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
  }
  const skirt = makeGeometry(sp, sc, si, su);
  const g = mergeGeometries([top, skirt]);
  top.dispose();
  skirt.dispose();
  return g;
}

/** Thanh nối hai điểm (mép kính, khung sắt). */
function bar(a: THREE.Vector3, b: THREE.Vector3, size: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, a.distanceTo(b) + size * 0.5), mat);
  m.position.copy(a).lerp(b, 0.5);
  m.lookAt(b);
  return m;
}
const V = (p: P2, y: number) => new THREE.Vector3(p[0], y, p[1]);

export function buildTank(shape: TankShape, theme: Backdrop): THREE.Group {
  const group = new THREE.Group();
  const { H } = TANKS[shape];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, order = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = order;
    group.add(m);
    return m;
  };

  const soil = add(groundGeometry(shape), underwaterMaterial({ color: SOIL[theme], map: soilTexture(), roughness: 1 }).material);
  soil.receiveShadow = true;

  const film = new THREE.MeshBasicMaterial({ map: backdropTexture(theme), side: THREE.DoubleSide });
  film.name = 'film';
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#dff3ec', transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.9,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: '#bfe5d8', transparent: true, opacity: 0.55, roughness: 0.15, depthWrite: false,
  });
  const tintMat = new THREE.MeshBasicMaterial({
    color: { 'amazon-forest': '#7fb8a2', 'deep-blue': '#5fb2d6', 'ancient-ruins': '#b9b590' }[theme],
    transparent: true, opacity: 0.1, depthWrite: false,
  });
  const surfaceMat = new THREE.MeshStandardMaterial({
    color: '#d5f1f1', transparent: true, opacity: 0.34, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3,
  });
  const water = waterLevel(shape);

  if (shape === 'bowl') {
    const theta = (y: number) => Math.acos(THREE.MathUtils.clamp((y - BOWL_CY) / BOWL_R, -1, 1));
    const shell = (r: number, y0: number, y1: number, phi0 = 0, phi = Math.PI * 2) =>
      new THREE.SphereGeometry(r, 64, 40, phi0, phi, theta(y1), theta(y0) - theta(y1)).translate(0, BOWL_CY, 0);
    add(shell(BOWL_R, 0.02, H), glass, 3);
    add(shell(BOWL_R * 1.006, 0.05, H * 0.93, Math.PI * 1.08, Math.PI * 0.84), film);
    add(shell(BOWL_R * 0.98, 0.15, water), tintMat, 1);
    add(new THREE.CircleGeometry(bowlRadiusAt(water) * 0.985, 48).rotateX(-Math.PI / 2).translate(0, water, 0), surfaceMat, 2);
    add(new THREE.TorusGeometry(bowlRadiusAt(H), 0.014, 10, 64).rotateX(Math.PI / 2).translate(0, H, 0), edgeMat, 4);
    add(new THREE.CylinderGeometry(bowlRadiusAt(0.02), bowlRadiusAt(0.02), 0.03, 48), edgeMat, 4);
    return group;
  }

  const outer = tankCorners(shape);
  const inner = tankCorners(shape, 0.03);
  const n = outer.length;
  const backSides = shape === 'rectangle' ? [2] : [2, 3, 4];
  // Phông nền liền mạch trên các mặt lưng
  const fp: number[] = [];
  const fu: number[] = [];
  const fi: number[] = [];
  [...backSides, backSides[backSides.length - 1] + 1].forEach((c, i) => {
    const p = tankCorners(shape, -0.008)[c % n];
    fp.push(p[0], 0.01, p[1], p[0], H - 0.03, p[1]);
    const u = 1 - i / backSides.length;
    fu.push(u, 0, u, 1);
    if (i < backSides.length) fi.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  });
  add(makeGeometry(fp, fp.map(() => 1), fi, fu), film);

  for (let i = 0; i < n; i++) {
    const a = outer[i];
    const b = outer[(i + 1) % n];
    const pane = new THREE.PlaneGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]), H);
    pane.rotateY(Math.atan2(-(b[1] - a[1]), b[0] - a[0])).translate((a[0] + b[0]) / 2, H / 2, (a[1] + b[1]) / 2);
    add(pane, glass, 3);
    for (const m of [
      bar(V(a, H), V(b, H), 0.026, edgeMat), bar(V(a, 0.01), V(b, 0.01), 0.022, edgeMat), bar(V(a, 0), V(a, H), 0.018, edgeMat),
    ]) {
      m.renderOrder = 4;
      group.add(m);
    }
  }
  const outline = new THREE.Shape(inner.map(([x, z]) => new THREE.Vector2(x, -z)));
  add(new THREE.ExtrudeGeometry(outline, { depth: water - 0.02, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.01, 0), tintMat, 1);
  add(new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2).translate(0, water, 0), surfaceMat, 2);
  return group;
}

export function buildStand(shape: TankShape, stand: StandStyle): THREE.Group {
  const group = new THREE.Group();
  if (stand === 'none') return group;
  const corners: P2[] = shape === 'bowl' ? [[-0.62, 0.62], [0.62, 0.62], [0.62, -0.62], [-0.62, -0.62]] : tankCorners(shape, -0.05);
  const n = corners.length;
  const h = STAND_HEIGHT;
  const outline = (k: number) => new THREE.Shape(corners.map(([x, z]) => new THREE.Vector2(x * k, -z * k)));
  const slab = (k: number, y0: number, y1: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(k), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0), mat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  if (stand === 'wood') {
    const grain = canvasTexture(256, 512, (g) => {
      const rand = rng(5);
      g.fillStyle = '#b98b5a';
      g.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = `rgba(${90 + rand() * 40},${55 + rand() * 25},25,${0.05 + rand() * 0.1})`;
        g.lineWidth = 0.6 + rand() * 2;
        const x = rand() * 256;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + rand() * 14, 170, x - rand() * 14, 340, x + rand() * 8, 512);
        g.stroke();
      }
    }, true);
    const oak = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.62 });
    const dark = new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.8 });
    slab(1, -0.09, -0.015, oak);
    slab(0.955, -h + 0.12, -0.09, dark);
    slab(0.93, -h, -h + 0.12, dark);
    for (let i = 0; i < n; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % n];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.96;
      const doors = Math.max(1, Math.round(len / 1.4));
      const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (let k = 0; k < doors; k++) {
        const w = len / doors - 0.025;
        const t = (k + 0.5) / doors;
        const door = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.27, 0.05), oak);
        const cx = (a[0] + (b[0] - a[0]) * t) * 0.965;
        const cz = (a[1] + (b[1] - a[1]) * t) * 0.965;
        door.position.set(cx, -h / 2 + 0.01, cz);
        door.rotation.y = ang;
        door.castShadow = door.receiveShadow = true;
        group.add(door);
      }
    }
  } else {
    const steel = new THREE.MeshStandardMaterial({ color: '#2b3135', roughness: 0.45, metalness: 0.5 });
    slab(1, -0.07, -0.015, steel);
    slab(0.94, -h * 0.72, -h * 0.72 + 0.05, steel);
    corners.forEach((c, i) => {
      const p: P2 = [c[0] * 0.965, c[1] * 0.965];
      const q: P2 = [corners[(i + 1) % n][0] * 0.965, corners[(i + 1) % n][1] * 0.965];
      const parts = [bar(V(p, -0.05), V(p, -h), 0.07, steel), bar(V(p, -h + 0.08), V(q, -h + 0.08), 0.05, steel)];
      parts.forEach((m) => { m.castShadow = true; });
      group.add(...parts);
    });
  }
  return group;
}

/** Tường có vầng sáng quanh bể, sàn tối dần; hai màu đầu là tâm và rìa. */
export function radialTexture(center: string, edge: string) {
  return canvasTexture(512, 512, (g) => {
    const grad = g.createRadialGradient(256, 256, 20, 256, 256, 256);
    grad.addColorStop(0, center);
    grad.addColorStop(1, edge);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
  });
}

export function disposeGroup(group: THREE.Object3D) {
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: THREE.Material & { map?: THREE.Texture | null }) => {
      m.map?.dispose();
      m.dispose();
    });
  });
}
