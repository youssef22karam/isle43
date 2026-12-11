import * as THREE from '../three';
import { getPaperTexture, WATERCOLOR_PRESETS, type WatercolorStyle } from './paper';
// @ts-ignore -- the isle engine is plain JavaScript modules
import { configureFishMaterial, configureFishInkMaterial } from '../FishMaterial.js';

/** Uniforms shared by every material of one fish (animation + live watercolor style state). */
export interface FishUniforms {
  uTime: { value: number };
  uReveal: { value: number };
  uRevealR: { value: number };
  uRevealC: { value: THREE.Vector3 };
  uRevealCol: { value: THREE.Color };
  uClock: { value: number };
  uFinT: { value: number };
  uFinAct: { value: number };
  uGape: { value: number };
  uMaxGape: { value: number };
  uProtrude: { value: number };
  uGular: { value: number };
  uBreath: { value: number };
  uBreathIn: { value: number };
  uBreathPhase: { value: number };
  uGillAmp: { value: number };
  uGillE: { value: THREE.Vector3 };
  uCaustic: { value: number };
  uFwd: { value: THREE.Vector2 };
  uHinge: { value: THREE.Vector2 };
  uAmp: { value: number };
  uWave: { value: number };
  uFreq: { value: number };
  uA0: { value: number };
  uPow: { value: number };
  uL: { value: number };
  uX0: { value: number };
  uFlap: { value: number };
  uFlapF: { value: number };
  uFinWave: { value: number };
  uWing: { value: number };
  uWingF: { value: number };
  uSpan: { value: number };
  uGazeR: { value: THREE.Vector3 };
  uGazeL: { value: THREE.Vector3 };
  uPupil: { value: number };
  uOrbitC: { value: THREE.Vector4[] };
  uOrbitN: { value: THREE.Vector4[] };
  /** buccal funnel of a sucker-disc mouth: xyz centre + w radius, xyz axis (outward) + w depth of the opening in the skin */
  uOralC: { value: THREE.Vector4 };
  uOralN: { value: THREE.Vector4 };
  uPairMap: { value: THREE.DataTexture | null };
  uPairRange: { value: THREE.Vector4 };
  uPairSize: { value: THREE.Vector3 };
  uLod: { value: THREE.Vector4 };
  uTurn: { value: THREE.Vector4 };
  // ── Watercolor illustration uniforms (live-tunable at zero rebuild cost) ──
  uPaperTex: { value: THREE.DataTexture };
  /** x: bleed, y: edgePool, z: granulation, w: paperTooth */
  uWcA: { value: THREE.Vector4 };
  /** x: ink, y: bloom, z: scaleInk, w: paperLift */
  uWcB: { value: THREE.Vector4 };
  /** 0 = bright cotton paper, 0.5 = underwater habitat wash, 1 = deep indigo / night */
  uStageDark: { value: number };
  /** Warm paper substrate highlight tint (linear) */
  uPaperCol: { value: THREE.Color };
  /** Chromatic shadow glaze tint (cool ultramarine/indigo wash) */
  uShadowCol: { value: THREE.Color };
  /** Calligraphic dip-pen ink tint (species-harmonized sepia/indigo) */
  uInkCol: { value: THREE.Color };
  /** World-space key light direction */
  uKeyDir: { value: THREE.Vector3 };
  /** Key light color tint */
  uKeyCol: { value: THREE.Color };
}

export function applyWatercolorStyle(u: FishUniforms, style: WatercolorStyle, inkScale = 1) {
  if (u.uWcA?.value) u.uWcA.value.set(style.bleed, style.edgePool, style.granulation, style.paperTooth);
  if (u.uWcB?.value) u.uWcB.value.set(style.ink * inkScale, style.bloom, style.scaleInk, style.paperLift);
}

export function makeUniforms(): FishUniforms {
  const st = WATERCOLOR_PRESETS.botanical;
  return {
    uTime: { value: 0 },
    uReveal: { value: 1 },
    uRevealR: { value: 1 },
    uRevealC: { value: new THREE.Vector3() },
    uRevealCol: { value: new THREE.Color('#8fe3d6') },
    uClock: { value: 0 },
    uFinT: { value: 0 },
    uFinAct: { value: 1 },
    uGape: { value: 0 },
    uMaxGape: { value: 0.5 },
    uProtrude: { value: 0 },
    uGular: { value: 0 },
    uBreath: { value: 0 },
    uBreathIn: { value: 0 },
    uBreathPhase: { value: 0 },
    uGillAmp: { value: 0 },
    uGillE: { value: new THREE.Vector3(0, 1, 1) },
    uCaustic: { value: 0.65 },
    uFwd: { value: new THREE.Vector2(1, 0) },
    uHinge: { value: new THREE.Vector2() },
    uAmp: { value: 0 },
    uWave: { value: 7 },
    uFreq: { value: 6 },
    uA0: { value: 0.15 },
    uPow: { value: 2 },
    uL: { value: 2 },
    uX0: { value: 1 },
    uFlap: { value: 0 },
    uFlapF: { value: 4 },
    uFinWave: { value: 0 },
    uWing: { value: 0 },
    uWingF: { value: 1.5 },
    uSpan: { value: 1 },
    uGazeR: { value: new THREE.Vector3(0.25, 0, 0.97).normalize() },
    uGazeL: { value: new THREE.Vector3(0.25, 0, 0.97).normalize() },
    uPupil: { value: 0 },
    uOrbitC: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
    uOrbitN: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uOralC: { value: new THREE.Vector4(0, 0, 0, 0) },
    uOralN: { value: new THREE.Vector4(0, 0, 1, 0) },
    uPairMap: { value: null },
    uPairRange: { value: new THREE.Vector4() },
    uPairSize: { value: new THREE.Vector3() },
    uLod: { value: new THREE.Vector4(1, 0, 0, 0) },
    uTurn: { value: new THREE.Vector4(0, 0, 0, 0) },
    uPaperTex: { value: getPaperTexture() },
    uWcA: { value: new THREE.Vector4(st.bleed, st.edgePool, st.granulation, st.paperTooth) },
    uWcB: { value: new THREE.Vector4(st.ink, st.bloom, st.scaleInk, st.paperLift) },
    uStageDark: { value: 0.25 },
    uPaperCol: { value: new THREE.Color('#fbf6ec') },
    uShadowCol: { value: new THREE.Color('#5a6b96') },
    uInkCol: { value: new THREE.Color('#232736') },
    uKeyDir: { value: new THREE.Vector3(0.32, 0.80, 0.51).normalize() },
    uKeyCol: { value: new THREE.Color('#fff9ed') },
  };
}

/** Articulation of one fin (per-material uniforms). kind: 1 median ribbon, 2 paired ball-joint, 3 caudal */
export interface Joint {
  kind: number;
  pivot?: THREE.Vector3;
  axis?: THREE.Vector3;
  axis2?: THREE.Vector3;
  amp?: number;
  amp2?: number;
  freq?: number;
  phase?: number;
}
export interface FinLook {
  rays: number;
  incise: number;
  membrane: number;
  base: THREE.Color;
  mid: THREE.Color;
  tip: THREE.Color;
  edge: THREE.Color;
  edgeW: number;
  spots: number;
  spotCol: THREE.Color;
  pattern: number;
  fray: number;
  root: number;
  marks: { range: THREE.Vector4; color: THREE.Color }[];
  ocel?: THREE.Vector4;
  ocelCol?: THREE.Color;
  ocelRing?: THREE.Color;
  livA?: THREE.Vector4;
  livB?: THREE.Vector4;
  livC?: THREE.Vector4;
  pig?: THREE.Color;
}
export interface EyeLook {
  iris: THREE.Color;
  iris2: THREE.Color;
  pupil: THREE.Color;
  globe: THREE.Color;
  parm: THREE.Vector4;
  geo: THREE.Vector4;
  shine: THREE.Color;
}
export interface EyeTurn { c: THREE.Vector3; ax: THREE.Vector3; ay: THREE.Vector3; az: THREE.Vector3; gain: number }
export interface SkinLook {
  n: number;
  rows: number;
  aspect: number;
  girth?: number[];
  kind: number;
  bump: number;
  head0: number;
  head1: number;
  edge: THREE.Color;
  edgeA: number;
  silver: number;
  speck: number;
  mottle: number;
  texBump: number;
  bumpTex: THREE.Texture | null;
  headMap: THREE.Texture | null;
  headU0: number;
  headU1: number;
  headK: THREE.Vector2;
  headScaleK: number;
}

const black = new THREE.Color(0, 0, 0);

/** Configure an isle Material with the fishes2 watercolor + deformation pipeline (shared WebGPU program). */
export function patchMaterial(
  mat: THREE.Material, u: FishUniforms, fin?: FinLook,
  opt: { joint?: Joint; eye?: EyeLook; skin?: SkinLook; glass?: boolean; glassAp?: number; gill?: boolean; mouth?: number; cover?: boolean; turn?: EyeTurn; cutSockets?: boolean; tag?: boolean } = {},
) {
  const j = opt.joint, e = opt.eye, k = opt.skin, tr = opt.turn;
  const hand = tr ? (new THREE.Vector3().crossVectors(tr.ax, tr.ay).dot(tr.az) >= 0 ? 1 : -1) : 1;
  const girthSrc = k?.girth ?? new Array(16).fill(k?.aspect ?? 0.3);
  const fu = {
    fRays: { value: fin?.rays ?? 0 },
    fIncise: { value: fin?.incise ?? 0 },
    fMembrane: { value: fin?.membrane ?? 1 },
    fEdgeW: { value: fin?.edgeW ?? 0 },
    fSpots: { value: fin?.spots ?? 0 },
    fFray: { value: fin?.fray ?? 0 },
    fPattern: { value: fin?.pattern ?? 0 },
    fRoot: { value: fin?.root ?? 0 },
    fOcel: { value: fin?.ocel ?? new THREE.Vector4(0, 0, 0, 0) },
    fLivA: { value: fin?.livA ?? new THREE.Vector4(0, 0, 0, 0) },
    fLivB: { value: fin?.livB ?? new THREE.Vector4(0, 0, 0, 0) },
    fLivC: { value: fin?.livC ?? new THREE.Vector4(0, 0, 0.5, 0) },
    fPig: { value: fin?.pig ?? new THREE.Color('#14110f') },
    fOcelCol: { value: fin?.ocelCol ?? black },
    fOcelRing: { value: fin?.ocelRing ?? black },
    fIsFin: { value: fin ? 1 : 0 },
    fIsEye: { value: e ? 1 : 0 },
    fIsGlass: { value: opt.glass ? 1 : 0 },
    fBase: { value: fin?.base ?? black },
    fMid: { value: fin?.mid ?? black },
    fTip: { value: fin?.tip ?? black },
    fEdge: { value: fin?.edge ?? e?.globe ?? black },
    fSpotCol: { value: fin?.spotCol ?? black },
    fMark: { value: Array.from({ length: 3 }, (_, i) => fin?.marks[i]?.range ?? new THREE.Vector4(0, 0, 0, 1)) },
    fMarkCol: { value: Array.from({ length: 3 }, (_, i) => fin?.marks[i]?.color ?? black) },
    eIris: { value: e?.iris ?? black },
    eIris2: { value: e?.iris2 ?? black },
    ePupil: { value: e?.pupil ?? black },
    eGlobe: { value: e?.globe ?? black },
    eParm: { value: e?.parm ?? new THREE.Vector4(0, 0.4, 0, 0.5) },
    eGeo: { value: e?.geo ?? new THREE.Vector4(opt.glassAp ?? 0, 0, 0, 0.4) },
    eShineC: { value: e?.shine ?? black },
    fIsGill: { value: opt.gill ? 1 : 0 },
    fIsMouth: { value: opt.mouth ?? 0 },
    fIsCover: { value: opt.cover ? 1 : 0 },
    fIsTag: { value: opt.tag ? 1 : 0 },
    eC: { value: tr?.c ?? new THREE.Vector3() },
    eAx: { value: tr?.ax ?? new THREE.Vector3(1, 0, 0) },
    eAy: { value: tr?.ay ?? new THREE.Vector3(0, 1, 0) },
    eAz: { value: tr?.az ?? new THREE.Vector3(0, 0, 1) },
    eRot: { value: new THREE.Vector3(tr ? 1 : 0, tr?.gain ?? 0, hand) },
    fIsSkin: { value: k ? 1 : 0 },
    sN: { value: k?.n ?? 40 },
    sRows: { value: k?.rows ?? 12 },
    sKind: { value: k?.kind ?? 0 },
    sBump: { value: k?.bump ?? 0 },
    sHead0: { value: k?.head0 ?? 0.2 },
    sHead1: { value: k?.head1 ?? 0.3 },
    sEdge: { value: k?.edge ?? black },
    sEdgeA: { value: k?.edgeA ?? 0 },
    sSilver: { value: k?.silver ?? 0 },
    sSpeck: { value: k?.speck ?? 0 },
    sMottle: { value: k?.mottle ?? 0 },
    sAspect: { value: k?.aspect ?? 0.3 },
    sGirthA: { value: Array.from({ length: 4 }, (_, i) => new THREE.Vector4(girthSrc[i * 4], girthSrc[i * 4 + 1], girthSrc[i * 4 + 2], girthSrc[i * 4 + 3])) },
    sTexBump: { value: k?.texBump ?? 0 },
    sHeadOn: { value: k?.headMap ? 1 : 0 },
    sHeadU: { value: new THREE.Vector2(k?.headU0 ?? 0, k?.headU1 ?? 1) },
    sHeadK: { value: k?.headK ?? new THREE.Vector2() },
    sHeadScaleK: { value: k?.headScaleK ?? 0.7 },
    jKind: { value: j?.kind ?? 0 },
    jP: { value: j?.pivot ?? new THREE.Vector3() },
    jA: { value: j?.axis ?? new THREE.Vector3(0, 1, 0) },
    jB: { value: j?.axis2 ?? new THREE.Vector3(1, 0, 0) },
    jAmp: { value: j?.amp ?? 0 },
    jAmp2: { value: j?.amp2 ?? 0 },
    jFreq: { value: j?.freq ?? 5 },
    jPh: { value: j?.phase ?? 0 },
  };
  const role = opt.glass ? 'glass' : e ? 'eye' : 'wc';
  configureFishMaterial(mat, u, fu, { cutSockets: !!opt.cutSockets, role });
  return mat;
}

/** Ultra-lightweight calligraphic dip-pen silhouette hull reusing bodyG directly (0 ms geometry build time). */
export function makeInkMaterial(u: FishUniforms, cutSockets = true): THREE.Material {
  const mat = new THREE.MeshLambertMaterial({
    side: THREE.BackSide,
    transparent: false,
    depthWrite: true,
  });
  configureFishInkMaterial(mat, u, { cutSockets });
  return mat;
}

/** Ensure a geometry carries all custom vertex attributes in the fish shader pipeline. */
export function ensureAttrs(g: THREE.BufferGeometry, jaw = 0, flap = 0, side = 0) {
  const n = g.getAttribute('position').count;
  if (!g.getAttribute('aJaw')) g.setAttribute('aJaw', new THREE.BufferAttribute(new Float32Array(n).fill(jaw), 1));
  if (!g.getAttribute('aFlap')) g.setAttribute('aFlap', new THREE.BufferAttribute(new Float32Array(n).fill(flap), 1));
  if (!g.getAttribute('aSide')) g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(n).fill(side), 1));
  if (!g.getAttribute('aGill')) g.setAttribute('aGill', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('aPlastic')) g.setAttribute('aPlastic', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aFin')) g.setAttribute('aFin', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aEye')) g.setAttribute('aEye', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAnc')) g.setAttribute('aAnc', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAncPl')) g.setAttribute('aAncPl', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAncW')) g.setAttribute('aAncW', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
