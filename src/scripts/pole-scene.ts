/**
 * The signature object: a chrome dance pole with a satin ribbon spiralling
 * around it, like the trail a spin leaves in the air. The ribbon draws itself
 * in on load. Everything else (camera, unwinding, colour, light sweep, spin)
 * is driven from outside through `state`, so the page can choreograph it.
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

export interface SceneState {
  /** Horizontal position of the pole on screen, -0.5 (left edge) .. 0.5 (right edge) */
  x: number;
  /** Camera height and distance */
  camY: number;
  camZ: number;
  /** 0 = tightly wound, 1 = ribbon drifting away from the pole */
  unwind: number;
  /** Ribbon colour, 0 = wine .. 1 = rose */
  color: number;
  /** Light sweep across the pole, 0..1 */
  sweep: number;
  /** Extra rotation of the pole, in turns */
  spin: number;
  /** Canvas opacity, 0..1 */
  opacity: number;
  /** 1 in dense sections: render less often */
  dense: number;
}

export const defaultState: SceneState = { x: 0, camY: 0.1, camZ: 6.2, unwind: 0, color: 0, sweep: 0, spin: 0, opacity: 1, dense: 0 };

export interface PoleScene {
  /** Target state; the scene eases towards it every frame */
  target: SceneState;
  renderOnce: () => void;
  setRunning: (on: boolean) => void;
}

export function mountPoleScene(host: HTMLElement, opts: { staticFrame?: boolean } = {}): PoleScene | null {
  const canvas = host.querySelector('canvas')!;
  const staticFrame = Boolean(opts.staticFrame);
  const small = window.matchMedia('(max-width: 767px)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
  } catch {
    host.dataset.state = 'fallback';
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0.1, 6.2);

  /* ---------- Pole on a plinth ---------- */
  const rig = new Group();
  scene.add(rig);

  const chrome = new MeshStandardMaterial({ color: new Color('#f6dde1'), metalness: 1, roughness: 0.14 });
  const pole = new Mesh(new CylinderGeometry(0.075, 0.075, 14, 48, 1, true), chrome);
  rig.add(pole);
  const plinth = new Mesh(new CylinderGeometry(0.55, 0.62, 0.16, 64), new MeshStandardMaterial({ color: '#2a1c1f', metalness: 0.6, roughness: 0.35 }));
  plinth.position.y = -2.95;
  rig.add(plinth);

  /* ---------- Ribbon ---------- */
  const SEG = small ? 320 : 600;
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

  const WINE = new Color('#7d2a37');
  const ROSE = new Color('#d98e9b');
  const ribbonMat = new MeshPhysicalMaterial({
    color: WINE.clone(),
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
  const sweepLight = new PointLight('#fff4f6', 0, 7);
  scene.add(sweepLight);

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

  let drawEnd = 2.6;
  /** progress: how much of the ribbon is drawn (0..1); unwind: 0..1 */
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

  /* ---------- State ---------- */
  const target: SceneState = { ...defaultState };
  const cur: SceneState = { ...defaultState, opacity: 0 }; // fades in on load

  let w = 1, h = 1;
  const resize = () => {
    w = host.clientWidth || window.innerWidth;
    h = host.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();

  /* ---------- Loop ---------- */
  const t0 = performance.now();
  const DRAW = 2.6;
  let pointerX = 0, pointerY = 0, tiltX = 0, tiltY = 0;
  let running = false;
  let raf = 0;
  let frameNo = 0;

  /** Ease towards the target state every frame: fast entries, slow settles */
  const ease = (immediate = false) => {
    const k = immediate ? 1 : 0.08;
    (Object.keys(target) as (keyof SceneState)[]).forEach((key) => (cur[key] += (target[key] - cur[key]) * k));
    host.style.opacity = cur.opacity.toFixed(3);
  };

  const render = (immediate = false) => {
    const time = staticFrame ? 0 : (performance.now() - t0) / 1000;
    const progress = staticFrame ? 1 : Math.min(1, easeOut(time / DRAW));
    if (staticFrame) drawEnd = -10;
    if (immediate) ease(true);

    shape(time, progress, cur.unwind);
    ribbonMat.color.copy(WINE).lerp(ROSE, cur.color);

    tiltX += (pointerX - tiltX) * 0.04;
    tiltY += (pointerY - tiltY) * 0.04;
    rig.rotation.y = time * 0.12 + tiltX * 0.25 + cur.spin * Math.PI * 2;
    rig.rotation.z = tiltX * -0.03;

    // Light sweep crosses the pole from left to right
    sweepLight.position.set(-3 + cur.sweep * 6, 0.6, 1.6);
    sweepLight.intensity = Math.sin(Math.min(1, Math.max(0, cur.sweep)) * Math.PI) * 26;

    // Phones: the pole stands to the right so it never sits under body text
    const shift = small ? 0.42 : cur.x;
    camera.setViewOffset(w, h, -shift * w, 0, w, h);
    camera.position.set(0, cur.camY - tiltY * 0.15, small ? cur.camZ + 3 : cur.camZ);
    camera.lookAt(0, cur.camY * 0.5, 0);
    camera.updateProjectionMatrix();

    if (cur.opacity > 0.01) renderer.render(scene, camera);
  };

  const loop = () => {
    if (!running) return;
    frameNo++;
    ease();
    // Dense sections: render every third frame; an invisible canvas is not rendered at all
    if (cur.opacity > 0.01 && (cur.dense < 0.5 || frameNo % 3 === 0)) render();
    raf = requestAnimationFrame(loop);
  };
  const setRunning = (on: boolean) => {
    if (staticFrame) return;
    if (on && !running) {
      running = true;
      loop();
    } else if (!on && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  };

  window.addEventListener('resize', () => {
    resize();
    render(true);
  });
  if (fine && !staticFrame) {
    window.addEventListener('pointermove', (e) => {
      pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      pointerY = (e.clientY / window.innerHeight) * 2 - 1;
    });
  }
  document.addEventListener('visibilitychange', () => setRunning(!document.hidden));

  render(true);
  host.dataset.state = 'ready';
  setRunning(true);

  return { target, renderOnce: () => render(true), setRunning };
}

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
