import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Environment, Html, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  DECOR, FISH, TANKS, bowlRadiusAt, clampDecor, clampToTank, groundHeight, keysOf, waterLevel,
  type DecorItem, type DecorKind, type Design, type FishKind, type Mood, type P2, type TankShape,
} from './design';
import {
  DECOR_MATERIAL, FISH_SPEC, STAND_HEIGHT, buildStand, buildTank, decorGeometry, disposeGroup, fishGeometry,
  radialTexture, underwaterMaterial, waterUniforms,
} from './models';

export type ViewId = 'front' | 'side' | 'top' | 'close' | 'room';

export interface StudioSceneProps {
  design: Design;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Gọi một lần khi bắt đầu kéo, để cả lần kéo là một bước hoàn tác. */
  onEditStart: () => void;
  onEdit: (item: DecorItem) => void;
  /** Món đang được kéo từ bảng chọn vào bể. */
  incoming: DecorKind | null;
  onDrop: (kind: DecorKind, at: P2 | null) => void;
  view: { id: ViewId; nonce: number };
  rulers: boolean;
  reducedMotion: boolean;
}

const MOOD: Record<Mood, {
  wall: [string, string]; floor: [string, string]; ambient: number; sky: string; key: number; keyColor: string; lamp: number; env: number; caustic: number;
}> = {
  warm: { wall: ['#efe4d2', '#b9a386'], floor: ['#a58864', '#6d5539'], ambient: 1.15, sky: '#fff3e0', key: 1.5, keyColor: '#ffe1b8', lamp: 2.0, env: 0.55, caustic: 0.55 },
  cool: { wall: ['#e6edef', '#98abb4'], floor: ['#98a2a5', '#58656b'], ambient: 1.25, sky: '#eef7ff', key: 1.4, keyColor: '#e6f2ff', lamp: 2.1, env: 0.55, caustic: 0.55 },
  cinematic: { wall: ['#22343e', '#04080b'], floor: ['#161b1c', '#040506'], ambient: 0.5, sky: '#a9cfe0', key: 0.2, keyColor: '#9cc2dc', lamp: 5.2, env: 0.14, caustic: 1.5 },
};

export function StudioScene(props: StudioSceneProps) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      camera={{ position: [2.5, 2, 7], fov: 35, near: 0.1, far: 60 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
      onPointerMissed={() => props.onSelect(null)}
      fallback={<p className="st-nogl">Trình duyệt này chưa bật WebGL nên không hiển thị được bể 3D.</p>}
    >
      <SceneContents {...props} />
    </Canvas>
  );
}

function SceneContents({
  design, selectedId, onSelect, onEditStart, onEdit, incoming, onDrop, view, rulers, reducedMotion,
}: StudioSceneProps) {
  const { shape, stand, backdrop, mood, intensity } = design;
  const m = MOOD[mood];
  const { W, D, H } = TANKS[shape];
  const floorY = stand === 'none' ? -0.015 : -STAND_HEIGHT;

  const tank = useMemo(() => buildTank(shape, backdrop), [shape, backdrop]);
  const standGroup = useMemo(() => buildStand(shape, stand), [shape, stand]);
  useEffect(() => () => disposeGroup(tank), [tank]);
  useEffect(() => () => disposeGroup(standGroup), [standGroup]);

  // Phông nền sáng/tối theo đèn bể
  useEffect(() => {
    tank.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.name === 'film') {
        o.material.color.setScalar((mood === 'cinematic' ? 0.95 : 0.78) * (0.55 + intensity * 0.42));
      }
    });
  }, [tank, mood, intensity]);

  useFrame((_, dt) => {
    waterUniforms.uTime.value += Math.min(dt, 0.05) * (reducedMotion ? 0.2 : 1);
    waterUniforms.uCaustic.value = m.caustic * intensity;
  });

  const lampTarget = useMemo(() => new THREE.Object3D(), []);

  return (
    <>
      <Room mood={mood} floorY={floorY} tankY={H / 2} footprint={Math.max(W, D * 1.4)} />
      <hemisphereLight args={[m.sky, '#6b5c4a', m.ambient]} />
      <directionalLight position={[-4, 5, 6]} intensity={m.key} color={m.keyColor} />
      {/* Đèn bể: chiếu thẳng từ trên xuống, tạo bóng của lũa và cá trên nền */}
      <primitive object={lampTarget} position={[0, 0, 0]} />
      <directionalLight
        castShadow
        target={lampTarget}
        position={[0.5, H + 3, 0.9]}
        intensity={m.lamp * intensity}
        color="#f4fbff"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1.9}
        shadow-camera-right={1.9}
        shadow-camera-top={1.9}
        shadow-camera-bottom={-1.9}
        shadow-camera-near={0.5}
        shadow-camera-far={8}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
      />
      <Environment resolution={128} environmentIntensity={m.env}>
        <Lightformer intensity={2.2} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[8, 5, 1]} />
        <Lightformer intensity={1.6} position={[-6, 2, 4]} rotation-y={Math.PI / 2.6} scale={[3, 5, 1]} />
        <Lightformer intensity={0.7} position={[6, 1, 3]} rotation-y={-Math.PI / 2.4} scale={[3, 4, 1]} />
      </Environment>

      <primitive object={tank} />
      <primitive object={standGroup} />

      {design.decor.map((item) => (
        <Decor
          key={item.id}
          item={item}
          shape={shape}
          selected={item.id === selectedId}
          onSelect={onSelect}
          onEditStart={onEditStart}
          onEdit={onEdit}
        />
      ))}
      {incoming && <Incoming kind={incoming} shape={shape} onDrop={onDrop} />}
      <School design={design} slow={reducedMotion} />
      <Bubbles shape={shape} />
      {rulers && <Rulers shape={shape} />}

      <CameraRig shape={shape} onFloor={stand === 'none'} view={view} instant={reducedMotion} />
    </>
  );
}

// ---------------------------------------------------------------- Căn phòng

function Room({ mood, floorY, tankY, footprint }: { mood: Mood; floorY: number; tankY: number; footprint: number }) {
  const { wall, floor } = MOOD[mood];
  const tex = useMemo(() => ({
    wall: radialTexture(wall[0], wall[1]),
    floor: radialTexture(floor[0], floor[1]),
    shadow: radialTexture('rgba(0,0,0,0.62)', 'rgba(0,0,0,0)'),
  }), [wall, floor]);
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex]);
  return (
    <group>
      <color attach="background" args={[wall[1]]} />
      <mesh position={[0, tankY + 0.4, -2.4]}>
        <planeGeometry args={[34, 22]} />
        <meshBasicMaterial map={tex.wall} toneMapped={false} />
      </mesh>
      <mesh position={[0, floorY, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[34, 34]} />
        <meshBasicMaterial map={tex.floor} toneMapped={false} />
      </mesh>
      <mesh position={[0, floorY + 0.09, -2.36]}>
        <boxGeometry args={[34, 0.18, 0.05]} />
        <meshBasicMaterial color={wall[0]} toneMapped={false} />
      </mesh>
      <mesh position={[0, floorY + 0.006, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[footprint * 1.7, footprint * 1.15]} />
        <meshBasicMaterial map={tex.shadow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- Kéo thả

/** Trả về hàm chiếu tọa độ chuột xuống một mặt phẳng nằm ngang. */
function usePlaneHit() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  return useCallback((clientX: number, clientY: number, y: number): THREE.Vector3 | null => {
    const rect = gl.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
  }, [camera, gl]);
}

interface Toggleable { enabled: boolean }

function Decor({ item, shape, selected, onSelect, onEditStart, onEdit }: {
  item: DecorItem;
  shape: TankShape;
  selected: boolean;
  onSelect: (id: string) => void;
  onEditStart: () => void;
  onEdit: (item: DecorItem) => void;
}) {
  const hit = usePlaneHit();
  const controls = useThree((s) => s.controls) as unknown as Toggleable | null;
  const canvas = useThree((s) => s.gl.domElement);
  const [hover, setHover] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const spec = DECOR[item.kind];
  const geometry = decorGeometry(item.kind, item.seed);
  const y = groundHeight(shape, item.x, item.z);

  const drag = (e: ThreeEvent<PointerEvent>, planeY: number, apply: (p: THREE.Vector3) => DecorItem) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    onSelect(item.id);
    if (controls) controls.enabled = false;
    canvas.style.cursor = 'grabbing';
    const { clientX, clientY, pointerId } = e.nativeEvent;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!moved) {
        if (Math.hypot(ev.clientX - clientX, ev.clientY - clientY) < 4) return;
        moved = true;
        onEditStart();
      }
      const p = hit(ev.clientX, ev.clientY, planeY);
      if (p) onEdit(apply(p));
    };
    const end = (ev?: PointerEvent) => {
      if (ev && ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (controls) controls.enabled = true;
      canvas.style.cursor = '';
      stop.current = null;
    };
    stop.current = () => end();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const startMove = (e: ThreeEvent<PointerEvent>) => {
    // Núm xoay luôn hiện trên cùng nên được ưu tiên hơn vùng bấm của món đồ che trước nó
    if (e.intersections.some((h) => h.object.name === 'turn-handle')) return;
    const planeY = e.point.y;
    const dx = item.x - e.point.x;
    const dz = item.z - e.point.z;
    drag(e, planeY, (p) => clampDecor(shape, { ...item, x: p.x + dx, z: p.z + dz }));
  };
  const startTurn = (e: ThreeEvent<PointerEvent>) => {
    const r0 = item.r;
    const a0 = Math.atan2(e.point.x - item.x, e.point.z - item.z);
    drag(e, e.point.y, (p) => ({ ...item, r: r0 + Math.atan2(p.x - item.x, p.z - item.z) - a0 }));
  };

  const ring = spec.radius * item.s + 0.07;
  return (
    <group position={[item.x, y, item.z]}>
      <group rotation-y={item.r} scale={item.s}>
        <mesh geometry={geometry} material={DECOR_MATERIAL[item.kind]} castShadow receiveShadow />
        {/* Vùng bấm rộng hơn hình thật để dễ chọn, nhất là trên cảm ứng */}
        <mesh
          visible={false}
          position-y={spec.height / 2}
          onPointerDown={startMove}
          onClick={(e) => e.stopPropagation()}
          onPointerOver={(e) => { e.stopPropagation(); setHover(true); canvas.style.cursor = 'grab'; }}
          onPointerOut={() => { setHover(false); canvas.style.cursor = ''; }}
        >
          <cylinderGeometry args={[spec.radius * 0.85, spec.radius * 0.95, spec.height, 12]} />
        </mesh>
      </group>
      {(selected || hover) && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.05} renderOrder={6}>
          <ringGeometry args={[ring, ring + (selected ? 0.022 : 0.012), 64]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={selected ? 0.95 : 0.55} depthTest={false} toneMapped={false} />
        </mesh>
      )}
      {selected && (
        <group position={[Math.sin(item.r) * ring, 0.05, Math.cos(item.r) * ring]}>
          <mesh renderOrder={7}>
            <sphereGeometry args={[0.045, 20, 14]} />
            <meshBasicMaterial color="#ffb13d" depthTest={false} transparent toneMapped={false} />
          </mesh>
          <mesh
            name="turn-handle"
            visible={false}
            onPointerDown={startTurn}
            onClick={(e) => e.stopPropagation()}
            onPointerOver={(e) => { e.stopPropagation(); canvas.style.cursor = 'grab'; }}
            onPointerOut={() => { canvas.style.cursor = ''; }}
          >
            <sphereGeometry args={[0.11, 10, 8]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** Bóng mờ đi theo chuột khi kéo một món từ bảng chọn vào bể. */
function Incoming({ kind, shape, onDrop }: { kind: DecorKind; shape: TankShape; onDrop: StudioSceneProps['onDrop'] }) {
  const hit = usePlaneHit();
  const canvas = useThree((s) => s.gl.domElement);
  const [at, setAt] = useState<P2 | null>(null);
  const s = TANKS[shape].decorScale;

  useEffect(() => {
    const locate = (e: PointerEvent): P2 | null => {
      if (e.target !== canvas) return null;
      const p = hit(e.clientX, e.clientY, 0.28);
      return p && clampToTank(shape, p.x, p.z, DECOR[kind].radius * s + 0.03);
    };
    const move = (e: PointerEvent) => setAt(locate(e));
    const up = (e: PointerEvent) => onDrop(kind, locate(e));
    const cancel = () => onDrop(kind, null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [canvas, hit, kind, onDrop, s, shape]);

  if (!at) return null;
  return (
    <group position={[at[0], groundHeight(shape, at[0], at[1]), at[1]]}>
      <mesh geometry={decorGeometry(kind, kind === 'd-drift' ? 34 : 12)} scale={s}>
        <meshStandardMaterial vertexColors transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.05} renderOrder={6}>
        <ringGeometry args={[DECOR[kind].radius * s + 0.05, DECOR[kind].radius * s + 0.075, 64]} />
        <meshBasicMaterial color="#ffb13d" depthTest={false} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- Đàn cá

const SWIM: Record<FishKind, {
  speed: number; low: number; high: number;
  /** Nửa chiều cao kể cả vây, so với chiều dài thân. */
  half: number; schooling: boolean;
}> = {
  'f-neon': { speed: 0.42, low: 0.3, high: 0.85, half: 0.2, schooling: true },
  'f-angel': { speed: 0.2, low: 0.35, high: 0.75, half: 0.95, schooling: false },
  'f-discus': { speed: 0.2, low: 0.3, high: 0.7, half: 0.5, schooling: false },
  'f-clown': { speed: 0.28, low: 0.1, high: 0.6, half: 0.32, schooling: false },
};

interface Swimmer {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  goal: THREE.Vector3;
  offset: THREE.Vector3;
  wait: number;
  phase: number;
}

function School({ design, slow }: { design: Design; slow: boolean }) {
  const { shape, fish } = design;
  const list = useMemo(
    () => keysOf(FISH).flatMap((kind) => Array.from({ length: fish[kind] }, (_, i) => ({ key: `${kind}-${i}`, kind }))),
    [fish],
  );
  const swimmers = useRef(new Map<string, Swimmer>());
  const meshes = useRef(new Map<string, THREE.Mesh>());
  const leader = useRef({ goal: new THREE.Vector3(), wait: 0 });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05) * (slow ? 0.3 : 1);
    const { W, D } = TANKS[shape];
    const top = waterLevel(shape) - 0.1;
    const bottom = groundHeight(shape, 0, -D / 2) + 0.06;
    const randomGoal = (out: THREE.Vector3, low: number, high: number) => out.set(
      (Math.random() - 0.5) * W * 0.74,
      bottom + (top - bottom) * (low + Math.random() * (high - low)),
      (Math.random() - 0.4) * D * 0.7,
    );
    const L = leader.current;
    L.wait -= dt;
    const newSchoolGoal = L.wait <= 0;
    if (newSchoolGoal) {
      randomGoal(L.goal, 0.35, 0.8);
      L.wait = 4 + Math.random() * 4;
    }

    const alive = list.map((f) => {
      const cfg = SWIM[f.kind];
      let s = swimmers.current.get(f.key);
      if (!s) {
        s = {
          pos: randomGoal(new THREE.Vector3(), cfg.low, cfg.high), vel: new THREE.Vector3(Math.random() - 0.5, 0, 0.05),
          goal: randomGoal(new THREE.Vector3(), cfg.low, cfg.high),
          offset: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7),
          wait: 2 + Math.random() * 5, phase: Math.random() * 6,
        };
        swimmers.current.set(f.key, s);
      }
      return { ...f, s, cfg, size: FISH_SPEC[f.kind].size };
    });

    const steer = new THREE.Vector3();
    const away = new THREE.Vector3();
    alive.forEach(({ key, s, cfg, size }) => {
      if (cfg.schooling) {
        steer.copy(L.goal).addScaledVector(s.offset, shape === 'bowl' ? 0.35 : 0.75);
      } else {
        s.wait -= dt;
        if (s.wait <= 0 || s.pos.distanceTo(s.goal) < 0.15) {
          randomGoal(s.goal, cfg.low, cfg.high);
          s.wait = 4 + Math.random() * 6;
        }
        steer.copy(s.goal);
      }
      steer.sub(s.pos);
      const far = steer.length();
      steer.normalize().multiplyScalar(cfg.speed * Math.min(1, 0.35 + far));
      alive.forEach((o) => {
        if (o.key === key) return;
        away.subVectors(s.pos, o.s.pos);
        const gap = away.length();
        const want = (size + o.size) * 0.72;
        if (gap > 0.001 && gap < want) steer.addScaledVector(away, ((want - gap) / gap) * 1.1);
      });
      steer.y *= 0.6;
      s.vel.lerp(steer, 1 - Math.exp(-dt * 1.4));
      s.pos.addScaledVector(s.vel, dt);
      // Chừa cả chiều cao vây để cá không xuyên kính, mặt nước hay nền
      const margin = size * 0.52 + 0.03;
      const half = size * cfg.half;
      const lowest = groundHeight(shape, s.pos.x, s.pos.z) + half * 0.75 + 0.03;
      s.pos.y = THREE.MathUtils.clamp(s.pos.y, lowest, Math.max(lowest, waterLevel(shape) - half * 0.9));
      const reach = shape === 'bowl' && bowlRadiusAt(s.pos.y - half) < bowlRadiusAt(s.pos.y + half) ? -half : half;
      const [x, z] = clampToTank(shape, s.pos.x, s.pos.z, margin, s.pos.y + reach * 0.8);
      s.pos.x = x;
      s.pos.z = z;

      const mesh = meshes.current.get(key);
      if (!mesh) return;
      const pace = s.vel.length();
      mesh.position.copy(s.pos);
      const yaw = Math.atan2(-s.vel.z, s.vel.x);
      const turn = Math.atan2(Math.sin(yaw - mesh.rotation.y), Math.cos(yaw - mesh.rotation.y));
      mesh.rotation.y += turn * (1 - Math.exp(-dt * 4));
      mesh.rotation.z = THREE.MathUtils.clamp(s.vel.y * 1.2, -0.35, 0.35);
      s.phase += dt * (3.5 + pace * 22);
      (mesh.userData.swim as { value: number }).value = s.phase;
    });
  });

  return list.map(({ key, kind }) => (
    <FishMesh key={key} kind={kind} register={(mesh) => {
      if (mesh) meshes.current.set(key, mesh);
      else {
        meshes.current.delete(key);
        swimmers.current.delete(key);
      }
    }} />
  ));
}

function FishMesh({ kind, register }: { kind: FishKind; register: (mesh: THREE.Mesh | null) => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const { material, swim } = useMemo(() => underwaterMaterial({ roughness: 0.38, side: THREE.DoubleSide }, 'swim'), []);
  const registerRef = useRef(register);
  useEffect(() => {
    const done = registerRef.current;
    done(ref.current);
    return () => done(null);
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh ref={ref} geometry={fishGeometry(kind)} material={material} scale={FISH_SPEC[kind].size} userData={{ swim }} castShadow />;
}

function Bubbles({ shape }: { shape: TankShape }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = 26;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    if (!ref.current) return;
    const { W, D } = TANKS[shape];
    const x0 = shape === 'bowl' ? 0.24 : W * 0.38;
    const z0 = -D * 0.24;
    const y0 = groundHeight(shape, x0, z0);
    const rise = waterLevel(shape) - y0;
    for (let i = 0; i < count; i++) {
      const p = (waterUniforms.uTime.value * 0.22 + i * 0.6180339) % 1;
      dummy.position.set(x0 + Math.sin(i * 2.1 + p * 9) * 0.035, y0 + p * rise, z0 + Math.cos(i * 1.7 + p * 7) * 0.035);
      dummy.scale.setScalar(0.006 + ((i * 7) % 5) * 0.0018 + p * 0.004);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial color="#ffffff" transparent opacity={0.6} roughness={0.1} />
    </instancedMesh>
  );
}

// ---------------------------------------------------------------- Thước đo & camera

function Rulers({ shape }: { shape: TankShape }) {
  const { W, D, H, cm } = TANKS[shape];
  const r = shape === 'bowl' ? bowlRadiusAt(0.6) : 0;
  const x = shape === 'bowl' ? r : W / 2;
  const z = D / 2;
  const lines: { pos: [number, number, number]; size: [number, number, number]; label: string }[] = [
    { pos: [0, -0.02, z + 0.12], size: [x * 2, 0.012, 0.012], label: `${cm[0]} cm` },
    { pos: [x + 0.12, H / 2, shape === 'bowl' ? 0 : z], size: [0.012, H, 0.012], label: `${cm[2]} cm` },
    { pos: [x + 0.12, -0.02, 0], size: [0.012, 0.012, z * 2], label: `${cm[1]} cm` },
  ];
  return lines.map((l) => (
    <group key={l.pos.join()} position={l.pos}>
      <mesh renderOrder={8}>
        <boxGeometry args={l.size} />
        <meshBasicMaterial color="#ffb13d" toneMapped={false} />
      </mesh>
      <Html center zIndexRange={[5, 0]} className="st-ruler">{l.label}</Html>
    </group>
  ));
}

const VIEWS: Record<ViewId, { dir: [number, number, number]; zoom: number; aim: number }> = {
  front: { dir: [0, 0.1, 1], zoom: 1, aim: 0.5 },
  side: { dir: [0.62, 0.3, 1], zoom: 1.06, aim: 0.48 },
  top: { dir: [0, 1.05, 0.72], zoom: 1.02, aim: 0.35 },
  close: { dir: [0.16, 0.06, 1], zoom: 0.56, aim: 0.45 },
  room: { dir: [0.34, 0.14, 1], zoom: 1.75, aim: -0.35 },
};

function CameraRig({ shape, onFloor, view, instant }: { shape: TankShape; onFloor: boolean; view: StudioSceneProps['view']; instant: boolean }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as (THREE.EventDispatcher<{ start: object }> & { target: THREE.Vector3; update: () => void }) | null;
  const moving = useRef(true);
  const { W, D, H } = TANKS[shape];
  const aspect = size.width / Math.max(1, size.height);

  const fit = useMemo(() => {
    const tan = Math.tan((35 / 2) * (Math.PI / 180));
    return Math.max((W * 1.22) / (2 * tan * aspect), (H * 1.75) / (2 * tan)) + D / 2;
  }, [W, D, H, aspect]);
  const goal = useMemo(() => {
    // Không có kệ thì góc "cả phòng" nhìn thẳng vào bể thay vì khoảng trống bên dưới
    const v = view.id === 'room' && onFloor ? { ...VIEWS.room, zoom: 1.3, aim: 0.4 } : VIEWS[view.id];
    const target = new THREE.Vector3(0, H * v.aim, 0);
    return { target, position: new THREE.Vector3(...v.dir).normalize().multiplyScalar(fit * v.zoom).add(target) };
  }, [view, H, fit, onFloor]);

  useEffect(() => { moving.current = true; }, [goal]);
  useEffect(() => {
    if (!controls) return;
    const stop = () => { moving.current = false; };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useFrame((_, dt) => {
    if (!moving.current || !controls) return;
    const k = instant ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 4.5);
    camera.position.lerp(goal.position, k);
    controls.target.lerp(goal.target, k);
    controls.update();
    if (camera.position.distanceTo(goal.position) < 0.01) moving.current = false;
  });

  return (
    <OrbitControls
      makeDefault
      enablePan={false}
      minDistance={fit * 0.35}
      maxDistance={fit * 2}
      minPolarAngle={0.35}
      maxPolarAngle={Math.PI * 0.53}
      minAzimuthAngle={-1.2}
      maxAzimuthAngle={1.2}
      dampingFactor={0.09}
    />
  );
}
