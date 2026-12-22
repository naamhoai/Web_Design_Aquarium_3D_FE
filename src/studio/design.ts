/**
 * Mô hình dữ liệu của Studio 3D: danh mục linh kiện, kích thước bể, bản thiết kế và cách đọc/ghi bản lưu.
 * Đơn vị không gian: 1 đơn vị 3D = 30 cm. Gốc tọa độ nằm giữa đáy bể, +z hướng về người xem.
 */
import type { CartLine } from '../cart';

export type TankShape = 'rectangle' | 'hexagon' | 'bowl';
export type StandStyle = 'wood' | 'metal' | 'none';
export type Backdrop = 'deep-blue' | 'amazon-forest' | 'ancient-ruins';
export type Mood = 'warm' | 'cool' | 'cinematic';
export type DecorKind = 'd-drift' | 'd-stone' | 'd-plant';
export type FishKind = 'f-neon' | 'f-angel' | 'f-discus' | 'f-clown';

export interface DecorItem {
  id: string;
  kind: DecorKind;
  x: number;
  z: number;
  /** Góc xoay quanh trục đứng (radian). */
  r: number;
  /** Tỉ lệ so với cỡ gốc. */
  s: number;
  /** Hạt giống tạo hình: mỗi viên đá / khúc lũa có dáng riêng nhưng luôn giống nhau khi mở lại. */
  seed: number;
}

export interface Design {
  name: string;
  shape: TankShape;
  stand: StandStyle;
  backdrop: Backdrop;
  mood: Mood;
  intensity: number;
  decor: DecorItem[];
  fish: Record<FishKind, number>;
}

export const MAX_DECOR = 24;
export const MAX_FISH = 40;
export const MIN_SCALE = 0.35;
export const MAX_SCALE = 1.6;
export const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

export const TANKS: Record<TankShape, {
  label: string; note: string; sku: string; W: number; D: number; H: number;
  cm: [number, number, number]; liters: number; decorScale: number;
}> = {
  rectangle: { label: 'Bể chữ nhật', note: 'Rộng rãi, dễ sắp bố cục', sku: 'CFG-TANK-RECT-90', W: 3, D: 1.5, H: 1.5, cm: [90, 45, 45], liters: 180, decorScale: 0.9 },
  hexagon: { label: 'Bể lục giác', note: 'Cao, ngắm được nhiều phía', sku: 'CFG-TANK-HEX-70', W: 2.333, D: 2.02, H: 2, cm: [70, 70, 60], liters: 120, decorScale: 0.9 },
  bowl: { label: 'Bể tròn mini', note: 'Gọn, vừa bàn làm việc', sku: 'CFG-TANK-BOWL-40', W: 1.333, D: 1.333, H: 1.167, cm: [40, 40, 35], liters: 30, decorScale: 0.5 },
};

export const STANDS: Record<StandStyle, { label: string; note: string; sku: string | null }> = {
  wood: { label: 'Tủ gỗ sồi', note: 'Giấu được lọc và dây điện', sku: 'CFG-STAND-WOOD' },
  metal: { label: 'Khung sắt tĩnh điện', note: 'Thanh mảnh, thoáng', sku: 'CFG-STAND-METAL' },
  none: { label: 'Không lấy kệ', note: 'Bạn đã có chỗ đặt bể', sku: null },
};

export const BACKDROPS: Record<Backdrop, { label: string; note: string; sku: string }> = {
  'amazon-forest': { label: 'Rừng Amazon', note: 'Tán cây xanh mờ sau nước', sku: 'CFG-BG-AMAZON' },
  'deep-blue': { label: 'Thủy cung xanh', note: 'Xanh sâu, nổi màu cá', sku: 'CFG-BG-DEEP-BLUE' },
  'ancient-ruins': { label: 'Cổ trấn', note: 'Cột đá cổ, tông cát ấm', sku: 'CFG-BG-RUINS' },
};

export const MOODS: Record<Mood, { label: string; note: string; swatch: string }> = {
  warm: { label: 'Nắng ấm', note: 'Phòng khách ban ngày', swatch: 'linear-gradient(135deg,#f1e6d3,#bfa684)' },
  cool: { label: 'Trời trong', note: 'Ánh sáng trắng dịu', swatch: 'linear-gradient(135deg,#e6eef1,#92a7b1)' },
  cinematic: { label: 'Buổi tối', note: 'Tắt đèn phòng, chỉ còn bể sáng', swatch: 'linear-gradient(135deg,#2c414d,#0a1117)' },
};

export const DECOR: Record<DecorKind, { label: string; note: string; sku: string; radius: number; height: number }> = {
  'd-drift': { label: 'Lũa tự nhiên', note: 'Làm điểm nhấn chính', sku: 'CFG-DECOR-DRIFTWOOD', radius: 0.42, height: 1.0 },
  'd-stone': { label: 'Đá rêu phong', note: 'Tạo khối, giữ nền', sku: 'CFG-DECOR-STONE', radius: 0.4, height: 0.55 },
  'd-plant': { label: 'Cây ráy lùn', note: 'Che chân đá và lũa', sku: 'CFG-DECOR-PLANT', radius: 0.24, height: 0.5 },
};

/** minLiters / school khớp bảng biological_rules; việc đánh giá cuối cùng do server thực hiện. */
export const FISH: Record<FishKind, {
  label: string; sku: string; speciesId: number; minLiters: number; school: number; water: 'ngọt' | 'mặn';
}> = {
  'f-neon': { label: 'Cá neon xanh', sku: 'CFG-FISH-NEON', speciesId: 1, minLiters: 20, school: 6, water: 'ngọt' },
  'f-angel': { label: 'Cá thần tiên', sku: 'CFG-FISH-ANGEL', speciesId: 3, minLiters: 80, school: 2, water: 'ngọt' },
  'f-discus': { label: 'Cá đĩa', sku: 'CFG-FISH-DISCUS', speciesId: 4, minLiters: 200, school: 5, water: 'ngọt' },
  'f-clown': { label: 'Cá hề', sku: 'CFG-FISH-CLOWN', speciesId: 5, minLiters: 75, school: 1, water: 'mặn' },
};

/** Giá dự phòng khi chưa tải được bảng giá; khi lưu hoặc đặt hàng, server luôn tính lại. */
export const FALLBACK_PRICES: Record<string, number> = {
  'CFG-TANK-RECT-90': 1500000, 'CFG-TANK-HEX-70': 2200000, 'CFG-TANK-BOWL-40': 950000,
  'CFG-STAND-WOOD': 800000, 'CFG-STAND-METAL': 1200000,
  'CFG-BG-DEEP-BLUE': 150000, 'CFG-BG-AMAZON': 250000, 'CFG-BG-RUINS': 350000,
  'CFG-FISH-DISCUS': 250000, 'CFG-FISH-ANGEL': 90000, 'CFG-FISH-NEON': 15000, 'CFG-FISH-CLOWN': 80000,
  'CFG-DECOR-DRIFTWOOD': 180000, 'CFG-DECOR-STONE': 120000, 'CFG-DECOR-PLANT': 45000,
};

export const keysOf = <K extends string>(o: Record<K, unknown>): K[] => Object.keys(o) as K[];

// ---------------------------------------------------------------- Hình học của lòng bể

export type P2 = [number, number];

/** Các góc bể theo chiều trái-trước → phải-trước → vòng ra sau. Bể tròn không có góc. */
export function tankCorners(shape: TankShape, inset = 0): P2[] {
  const { W, D } = TANKS[shape];
  if (shape === 'rectangle') {
    const w = W / 2 - inset;
    const d = D / 2 - inset;
    return [[-w, d], [w, d], [w, -d], [-w, -d]];
  }
  const R = W / 2 - inset * 1.155;
  return [-30, 30, 90, 150, 210, 270].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [Math.sin(a) * R, Math.cos(a) * R];
  });
}

export const BOWL_R = 0.667;
export const BOWL_CY = 0.6;
export const bowlRadiusAt = (y: number) => Math.sqrt(Math.max(0.01, BOWL_R ** 2 - (y - BOWL_CY) ** 2));

export const waterLevel = (shape: TankShape) => TANKS[shape].H * (shape === 'bowl' ? 0.84 : 0.92);

/** Nền dốc: thấp ở mặt trước, cao dần ra sau để bố cục có chiều sâu. */
export function groundHeight(shape: TankShape, x: number, z: number): number {
  const { D } = TANKS[shape];
  const t = Math.min(1, Math.max(0, 0.5 - z / D));
  const [base, rise] = shape === 'rectangle' ? [0.15, 0.24] : shape === 'hexagon' ? [0.17, 0.24] : [0.16, 0.08];
  const ripple = shape === 'bowl' ? 0.006 : 0.018;
  return base + rise * t * t * (3 - 2 * t) + Math.sin(x * 3.1 + 0.6) * Math.cos(z * 3.7) * ripple;
}

/** Giữ một điểm nằm trong lòng bể, cách kính ít nhất `margin`. */
export function clampToTank(shape: TankShape, x: number, z: number, margin: number, bowlY = 0.22): P2 {
  if (shape === 'bowl') {
    const max = Math.max(0.02, bowlRadiusAt(bowlY) - margin);
    const len = Math.hypot(x, z);
    return len > max ? [(x / len) * max, (z / len) * max] : [x, z];
  }
  const corners = tankCorners(shape);
  let px = x;
  let pz = z;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / len;
      const nz = (b[0] - a[0]) / len;
      const over = px * nx + pz * nz - (a[0] * nx + a[1] * nz - margin);
      if (over > 0) {
        px -= nx * over;
        pz -= nz * over;
      }
    }
  }
  return [px, pz];
}

export function clampDecor(shape: TankShape, item: DecorItem): DecorItem {
  const [x, z] = clampToTank(shape, item.x, item.z, DECOR[item.kind].radius * item.s + 0.03);
  return { ...item, x, z };
}

// ---------------------------------------------------------------- Thao tác trên bản thiết kế

let idCounter = 0;
export const newId = () => `i${Date.now().toString(36)}${(idCounter++).toString(36)}`;
const newSeed = () => 1 + Math.floor(Math.random() * 9999);

/** Tìm chỗ thoáng nhất trong bể để đặt món mới khi khách bấm (thay vì kéo thả). */
export function placeNew(design: Design, kind: DecorKind, at?: P2): DecorItem {
  const { W, D, decorScale } = TANKS[design.shape];
  const draft: DecorItem = { id: newId(), kind, x: 0, z: 0, r: Math.random() * Math.PI * 2, s: decorScale, seed: newSeed() };
  if (at) return clampDecor(design.shape, { ...draft, x: at[0], z: at[1] });
  let best = draft;
  let bestGap = -Infinity;
  for (let i = 0; i < 40; i++) {
    const c = clampDecor(design.shape, { ...draft, x: (Math.random() - 0.5) * W, z: (Math.random() - 0.5) * D });
    const gap = design.decor.reduce(
      (min, o) => Math.min(min, Math.hypot(o.x - c.x, o.z - c.z) - DECOR[o.kind].radius * o.s), 1) - Math.abs(c.x) * 0.05;
    if (gap > bestGap) {
      bestGap = gap;
      best = c;
    }
  }
  return best;
}

/** Đổi bể nhưng giữ bố cục: co giãn vị trí và cỡ đồ theo bể mới. */
export function changeShape(design: Design, shape: TankShape): Design {
  const from = TANKS[design.shape];
  const to = TANKS[shape];
  const k = to.decorScale / from.decorScale;
  return {
    ...design,
    shape,
    decor: design.decor.map((it) => clampDecor(shape, {
      ...it,
      x: (it.x / from.W) * to.W,
      z: (it.z / from.D) * to.D,
      s: Math.min(MAX_SCALE, Math.max(MIN_SCALE, it.s * k)),
    })),
  };
}

export const fishTotal = (d: Design) => keysOf(FISH).reduce((n, k) => n + d.fish[k], 0);

export interface PriceLine { sku: string; label: string; quantity: number }

export function designLines(d: Design): PriceLine[] {
  const lines: PriceLine[] = [{ sku: TANKS[d.shape].sku, label: TANKS[d.shape].label, quantity: 1 }];
  const stand = STANDS[d.stand];
  if (stand.sku) lines.push({ sku: stand.sku, label: stand.label, quantity: 1 });
  lines.push({ sku: BACKDROPS[d.backdrop].sku, label: `Phông ${BACKDROPS[d.backdrop].label}`, quantity: 1 });
  keysOf(DECOR).forEach((k) => {
    const quantity = d.decor.filter((it) => it.kind === k).length;
    if (quantity) lines.push({ sku: DECOR[k].sku, label: DECOR[k].label, quantity });
  });
  keysOf(FISH).forEach((k) => {
    if (d.fish[k]) lines.push({ sku: FISH[k].sku, label: FISH[k].label, quantity: d.fish[k] });
  });
  return lines;
}

export const toCartLines = (d: Design): CartLine[] => designLines(d).map(({ sku, quantity }) => ({ sku, quantity }));

// ---------------------------------------------------------------- Mẫu có sẵn

const noFish: Record<FishKind, number> = { 'f-neon': 0, 'f-angel': 0, 'f-discus': 0, 'f-clown': 0 };
const at = (kind: DecorKind, x: number, z: number, r: number, s: number, seed: number): DecorItem => ({
  id: `p${kind}${seed}`, kind, x, z, r, s, seed,
});

export type TemplateId = 'amazon' | 'iwagumi' | 'garden' | 'desk' | 'empty';

export const TEMPLATES: Record<TemplateId, { label: string; note: string; design: Design }> = {
  amazon: {
    label: 'Rừng Amazon', note: 'Lũa lớn, cây rậm, đàn neon',
    design: {
      name: 'Rừng Amazon của tôi', shape: 'rectangle', stand: 'wood', backdrop: 'amazon-forest', mood: 'warm', intensity: 1.1,
      fish: { ...noFish, 'f-neon': 12 },
      decor: [
        at('d-drift', -0.55, -0.15, 0.4, 1.05, 21), at('d-drift', 0.75, -0.3, 2.5, 0.72, 34),
        at('d-stone', -1.0, 0.18, 0.7, 0.62, 5), at('d-stone', 0.42, 0.12, 2.1, 0.5, 9),
        at('d-plant', -1.18, -0.38, 0, 1.1, 3), at('d-plant', -0.2, 0.16, 1, 0.8, 4), at('d-plant', 0.3, -0.42, 2, 1.15, 6),
        at('d-plant', 1.18, -0.3, 3, 1.2, 7), at('d-plant', 1.05, 0.2, 4, 0.75, 8), at('d-plant', -0.66, 0.38, 5, 0.62, 11),
      ],
    },
  },
  iwagumi: {
    label: 'Iwagumi', note: 'Vài phiến đá, nhiều khoảng trống',
    design: {
      name: 'Vườn đá Iwagumi', shape: 'rectangle', stand: 'metal', backdrop: 'deep-blue', mood: 'cool', intensity: 1.2,
      fish: { ...noFish, 'f-neon': 8 },
      decor: [
        at('d-stone', -0.42, -0.12, 0.5, 1.35, 12), at('d-stone', 0.28, 0.08, 1.8, 0.8, 17), at('d-stone', -1.0, 0.16, 2.6, 0.6, 5),
        at('d-stone', 0.95, -0.12, 0.2, 0.58, 28), at('d-plant', 0.62, -0.32, 1, 0.65, 3), at('d-plant', -0.92, -0.34, 2, 0.7, 6),
      ],
    },
  },
  garden: {
    label: 'Vườn Hà Lan', note: 'Cây kín nền, cặp thần tiên',
    design: {
      name: 'Vườn nước Hà Lan', shape: 'hexagon', stand: 'wood', backdrop: 'amazon-forest', mood: 'cool', intensity: 1.3,
      fish: { ...noFish, 'f-angel': 4 },
      decor: [
        at('d-drift', 0.05, -0.15, 1.2, 1.15, 34), at('d-stone', 0.42, 0.34, 0.4, 0.6, 9), at('d-stone', -0.45, 0.4, 1.4, 0.48, 17),
        at('d-plant', -0.7, -0.05, 0, 1.2, 3), at('d-plant', 0.72, -0.1, 1, 1.25, 4), at('d-plant', -0.35, -0.6, 2, 1.4, 6),
        at('d-plant', 0.38, -0.6, 3, 1.4, 7), at('d-plant', -0.05, 0.5, 4, 0.7, 8), at('d-plant', 0.8, 0.28, 5, 0.75, 11), at('d-plant', -0.78, 0.34, 5, 0.8, 13),
      ],
    },
  },
  desk: {
    label: 'Bể bàn làm việc', note: 'Nhỏ gọn, sáng dịu ban đêm',
    design: {
      name: 'Góc nước trên bàn', shape: 'bowl', stand: 'none', backdrop: 'ancient-ruins', mood: 'cinematic', intensity: 1.2,
      fish: { ...noFish, 'f-neon': 6 },
      decor: [
        at('d-stone', -0.14, -0.06, 0.6, 0.6, 12), at('d-plant', 0.2, -0.16, 0, 0.75, 3), at('d-plant', 0.18, 0.18, 2, 0.5, 6), at('d-plant', -0.26, 0.2, 1, 0.42, 7),
      ],
    },
  },
  empty: {
    label: 'Bể trống', note: 'Tự dựng từ đầu',
    design: {
      name: 'Bể cá của tôi', shape: 'rectangle', stand: 'wood', backdrop: 'amazon-forest', mood: 'warm', intensity: 1.1, fish: { ...noFish }, decor: [],
    },
  },
};

export function fromTemplate(id: TemplateId): Design {
  const d = TEMPLATES[id].design;
  return { ...d, fish: { ...d.fish }, decor: d.decor.map((it) => ({ ...it, id: newId() })) };
}

// ---------------------------------------------------------------- Lưu / mở lại

export function serialize(d: Design): { tankDimensions: string; sceneData: string } {
  const [w, dep, h] = TANKS[d.shape].cm;
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return {
    tankDimensions: JSON.stringify({ shape: d.shape, stand: d.stand, size: `${w}x${dep}x${h} cm` }),
    sceneData: JSON.stringify({
      version: 2,
      backgroundTheme: d.backdrop,
      lightingPreset: d.mood,
      lightingIntensity: d.intensity,
      fish: d.fish,
      decor: d.decor.map((it) => ({ kind: it.kind, x: round(it.x), z: round(it.z), r: round(it.r), s: round(it.s), seed: it.seed })),
    }),
  };
}

const parse = (raw: unknown): Record<string, unknown> => {
  const v: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
};
const pick = <K extends string>(table: Record<K, unknown>, v: unknown, fallback: K): K =>
  typeof v === 'string' && Object.hasOwn(table, v) ? (v as K) : fallback;
const num = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

/** Đọc bản lưu (link chia sẻ, bản nháp). Bỏ qua mọi giá trị lạ; đọc được cả bản lưu kiểu cũ không có tọa độ. */
export function deserialize(name: string, tankDimensions: unknown, sceneData: unknown): Design {
  const dims = parse(tankDimensions);
  const sc = parse(sceneData);
  const shape = pick(TANKS, dims.shape, 'rectangle');
  let design: Design = {
    name: name.slice(0, 80),
    shape,
    stand: pick(STANDS, dims.stand, 'wood'),
    backdrop: pick(BACKDROPS, sc.backgroundTheme, 'amazon-forest'),
    mood: pick(MOODS, sc.lightingPreset, 'warm'),
    intensity: num(sc.lightingIntensity, 1.1, 0.5, 2),
    decor: [],
    fish: { ...noFish },
  };
  const addFish = (kind: FishKind, n: number) => {
    const room = MAX_FISH - fishTotal(design);
    design.fish[kind] += Math.max(0, Math.min(room, Math.floor(n)));
  };

  if (Array.isArray(sc.decor)) {
    const saved = parse(sc.fish);
    keysOf(FISH).forEach((k) => addFish(k, num(saved[k], 0, 0, MAX_FISH)));
    sc.decor.slice(0, MAX_DECOR).forEach((raw) => {
      const o = parse(raw);
      if (typeof o.kind !== 'string' || !Object.hasOwn(DECOR, o.kind)) return;
      design.decor.push(clampDecor(shape, {
        id: newId(), kind: o.kind as DecorKind,
        x: num(o.x, 0, -3, 3), z: num(o.z, 0, -3, 3), r: num(o.r, 0, -100, 100),
        s: num(o.s, TANKS[shape].decorScale, MIN_SCALE, MAX_SCALE), seed: Math.floor(num(o.seed, 1, 1, 99999)),
      }));
    });
  } else if (Array.isArray(sc.items)) {
    sc.items.slice(0, 40).forEach((raw) => {
      const o = parse(raw);
      const key = String(o.catalogId ?? '');
      if (Object.hasOwn(FISH, key)) addFish(key as FishKind, 1);
      else if (Object.hasOwn(DECOR, key)) {
        design = { ...design, decor: [...design.decor, placeNew(design, key as DecorKind)] };
      }
    });
  }
  return design;
}
