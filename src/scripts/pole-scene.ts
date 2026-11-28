/**
 * Hero scene: a chrome dance pole with a satin ribbon spiralling around it,
 * like the trail a spin leaves in the air. The ribbon draws itself in on load
 * and slowly unwinds as you scroll. Renders only while visible.
 */
import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function mountPoleScene(host: HTMLElement) {
  const canvas = host.querySelector('canvas')!;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = window.matchMedia('(max-width: 767px)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
  } catch {
    host.dataset.state = 'fallback';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0.1, 6.2);

  /* ---------- Pole ---------- */
  const rig = new Group();
  scene.add(rig);

  const pole = new Mesh(
    new CylinderGeometry(0.075, 0.075, 14, 48, 1, true),
    new MeshStandardMaterial({ color: new Color('#f6dde1'), metalness: 1, roughness: 0.14 }),
  );
  rig.add(pole);

  /* ---------- Ribbon ---------- */
  const SEG = small ? 360 : 640;
  const positions = new Float32Array((SEG + 1) * 2 * 3);
  const uvs = new Float32Array((SEG + 1) * 2 * 2);
  const index: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    uvs.set([i / SEG, 0, i / SEG, 1], i * 4);
    if (i < SEG) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      index.push(a, b, c, b, d, c);
    }
  }
  const ribbonGeo = new BufferGeometry();
  ribbonGeo.setAttribute('position', new BufferAttribute(positions, 3));
  ribbonGeo.setAttribute('uv', new BufferAttribute(uvs, 2));
  ribbonGeo.setIndex(index);

  const ribbonMat = new MeshPhysicalMaterial({
    color: new Color('#7d2a37'),
    roughness: 0.48,
    metalness: 0.05,
    sheen: 0.7,
    sheenRoughness: 0.35,
    sheenColor: new Color('#e7b4bc'),
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    side: DoubleSide,
  });
  const ribbon = new Mesh(ribbonGeo, ribbonMat);
  ribbon.frustumCulled = false; // geometry changes every frame
  rig.add(ribbon);

  /* A small glowing bead that leads the ribbon while it draws in */
  const bead = new Mesh(new SphereGeometry(0.028, 16, 16), new MeshStandardMaterial({ color: '#f3d6da', emissive: '#e7b4bc', emissiveIntensity: 1.6 }));
  rig.add(bead);

  /* ---------- Light ---------- */
  const key = new DirectionalLight('#fff1f3', 1.6);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new PointLight('#e7b4bc', 18, 12);
  rim.position.set(-2.5, 1.5, -2);
  scene.add(rim);

  /* ---------- Ribbon shape ---------- */
  const up = new Vector3(0, 1, 0);
  const P = new Vector3(), Pn = new Vector3(), T = new Vector3(), B = new Vector3(), N = new Vector3(), W = new Vector3();
  const TURNS = 3.2;
  const TOP = 1.95, BOTTOM = -2.6;

  const center = (t: number, phase: number, unwind: number, out: Vector3) => {
    const ang = t * TURNS * Math.PI * 2 + phase;
    const bulge = Math.sin(t * Math.PI);
    const r = 0.16 + 0.34 * bulge + unwind * (0.4 + 1.2 * t);
    const y = TOP + (BOTTOM - TOP) * t + unwind * 0.6 * Math.sin(t * Math.PI * 2);
    return out.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
  };

  /** progress: how much of the ribbon is drawn (0..1); unwind: scroll-driven 0..1 */
  const shape = (time: number, progress: number, unwind: number) => {
    const phase = time * 0.35 + unwind * 2.2;
    const last = Math.max(1, Math.floor(SEG * progress));
    for (let i = 0; i <= SEG; i++) {
      const k = Math.min(i, last);
      const t = k / SEG;
      center(t, phase, unwind, P);
      center(Math.min(1, t + 1 / SEG), phase, unwind, Pn);
      T.subVectors(Pn, P).normalize();
      B.copy(up).addScaledVector(T, -up.dot(T)).normalize();
      N.crossVectors(T, B);
      const twist = Math.sin(t * Math.PI * 5 + time * 0.6) * 0.9;
      W.copy(B).multiplyScalar(Math.cos(twist)).addScaledVector(N, Math.sin(twist));
      const taper = Math.pow(Math.sin(Math.min(1, t / Math.max(progress, 0.001)) * Math.PI), 0.55);
      const w = 0.13 * taper * (1 - unwind * 0.35);
      positions.set([P.x + W.x * w, P.y + W.y * w, P.z + W.z * w, P.x - W.x * w, P.y - W.y * w, P.z - W.z * w], i * 6);
      if (i === last) bead.position.copy(P);
    }
    ribbonGeo.attributes.position.needsUpdate = true;
    ribbonGeo.computeVertexNormals();
    (bead.material as MeshStandardMaterial).emissiveIntensity = progress < 1 ? 1.6 : Math.max(0, 1.6 - (time - drawEnd) * 1.2);
    bead.visible = progress < 1 || time - drawEnd < 1.4;
  };

  /* ---------- Layout ---------- */
  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Put the pole off-centre on wide screens so it crosses the headline
    const shift = w >= 1024 ? -0.16 : w >= 768 ? -0.26 : -0.36;
    camera.setViewOffset(w, h, shift * w, 0, w, h);
    camera.position.z = w < 768 ? 8.2 : 6.2;
    camera.updateProjectionMatrix();
  };
  resize();

  /* ---------- Loop ---------- */
  const t0 = performance.now();
  const DRAW = 2.6;
  let drawEnd = DRAW;
  let scrollP = 0;
  let pointerX = 0, pointerY = 0, tiltX = 0, tiltY = 0;
  let running = false;
  let frame = 0;

  const render = () => {
    const time = (performance.now() - t0) / 1000;
    const progress = reduced ? 1 : Math.min(1, easeOut(time / DRAW));
    if (reduced) drawEnd = -10;

    shape(reduced ? 0 : time, progress, scrollP);

    tiltX += (pointerX - tiltX) * 0.04;
    tiltY += (pointerY - tiltY) * 0.04;
    rig.rotation.y = (reduced ? 0 : time * 0.12) + tiltX * 0.25 + scrollP * 0.8;
    rig.rotation.z = tiltX * -0.04;
    rig.position.y = scrollP * 0.9;
    camera.position.y = 0.1 - tiltY * 0.15;
    camera.lookAt(0, camera.position.y * 0.5, 0);

    renderer.render(scene, camera);
  };

  const loop = () => {
    if (!running) return;
    render();
    frame = requestAnimationFrame(loop);
  };
  const start = () => {
    if (running || reduced) return;
    running = true;
    loop();
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(frame);
  };

  const onScroll = () => {
    const r = host.getBoundingClientRect();
    scrollP = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
    if (reduced) render();
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    resize();
    render();
  });
  if (fine && !reduced) {
    window.addEventListener('pointermove', (e) => {
      pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      pointerY = (e.clientY / window.innerHeight) * 2 - 1;
    });
  }

  new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  onScroll();
  render();
  host.dataset.state = 'ready';
}

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
