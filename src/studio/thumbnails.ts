import * as THREE from 'three';
import {
  DECOR, FISH, TANKS, TEMPLATES, groundHeight, keysOf, type Design,
} from './design';
import { DECOR_MATERIAL, FISH_SPEC, buildTank, decorGeometry, disposeGroup, fishGeometry, underwaterMaterial } from './models';

/*
 * Công cụ cho lập trình viên, không nằm trong bản build: chụp ảnh cho public/studio-thumbs/.
 * Chạy lại khi đổi mô hình, mẫu hoặc loại bể. Mở trang bằng `npm run dev`, dán vào console rồi chép các file tải về:
 *
 *   const { renderThumbnails } = await import('/src/studio/thumbnails.ts');
 *   for (const [k, href] of Object.entries(await renderThumbnails())) {
 *     Object.assign(document.createElement('a'), { href, download: `${k}.webp` }).click();
 *     await new Promise((r) => setTimeout(r, 200));
 *   }
 */

const nextFrame = () => new Promise<void>((resolve) => { window.setTimeout(resolve, 0); });

export async function renderThumbnails() {
  const out: Record<string, string> = {};
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(320, 220, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const camera = new THREE.PerspectiveCamera(28, 320 / 220, 0.01, 50);
  const fishMat = underwaterMaterial({ roughness: 0.4, side: THREE.DoubleSide }, 'swim').material;

  const shoot = (key: string, object: THREE.Object3D, dir: [number, number, number], pad = 1) => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight('#fff4e2', 3);
    sun.position.set(2, 4, 3);
    scene.add(new THREE.HemisphereLight('#ffffff', '#7c8a86', 1.9), sun, object);
    const box = new THREE.Box3().setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const half = Math.max(size.y, Math.max(size.x, size.z * 0.6) * (220 / 320)) / 2;
    const dist = (half / Math.tan((14 * Math.PI) / 180)) * 1.16 * pad + size.z / 2;
    camera.position.copy(new THREE.Vector3(...dir).normalize().multiplyScalar(dist)).add(center);
    camera.lookAt(center);
    renderer.render(scene, camera);
    out[key] = renderer.domElement.toDataURL('image/webp', 0.9);
    scene.remove(object);
  };

  const tankOf = (d: Design) => {
    const g = buildTank(d.shape, d.backdrop);
    const extras = new THREE.Group();
    d.decor.forEach((it) => {
      const m = new THREE.Mesh(decorGeometry(it.kind, it.seed), DECOR_MATERIAL[it.kind]);
      m.position.set(it.x, groundHeight(d.shape, it.x, it.z), it.z);
      m.rotation.y = it.r;
      m.scale.setScalar(it.s);
      extras.add(m);
    });
    const { W, H } = TANKS[d.shape];
    keysOf(FISH).forEach((k) => {
      for (let i = 0; i < d.fish[k]; i++) {
        const m = new THREE.Mesh(fishGeometry(k), fishMat);
        m.scale.setScalar(FISH_SPEC[k].size * 1.25);
        m.position.set(Math.sin(i * 2.4) * W * 0.3, H * (0.58 + Math.cos(i * 3.7) * 0.14), 0.15 + Math.sin(i) * 0.12);
        m.rotation.y = i % 3 === 0 ? Math.PI : 0.2;
        extras.add(m);
      }
    });
    const root = new THREE.Group();
    root.add(g, extras);
    return { root, tank: g };
  };

  for (const k of keysOf(DECOR)) {
    shoot(k, new THREE.Mesh(decorGeometry(k, k === 'd-drift' ? 34 : 12), DECOR_MATERIAL[k]), [0.4, 0.35, 1]);
  }
  for (const k of keysOf(FISH)) shoot(k, new THREE.Mesh(fishGeometry(k), fishMat), [0.25, 0.08, 1]);
  await nextFrame();
  for (const k of keysOf(TEMPLATES)) {
    const { root, tank } = tankOf(TEMPLATES[k].design);
    shoot(`t-${k}`, root, [0.12, 0.14, 1], 0.96);
    disposeGroup(tank);
    await nextFrame();
  }
  for (const k of keysOf(TANKS)) {
    const { root, tank } = tankOf({ ...TEMPLATES.empty.design, shape: k });
    shoot(`s-${k}`, root, [0.45, 0.3, 1]);
    disposeGroup(tank);
    await nextFrame();
  }
  fishMat.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
