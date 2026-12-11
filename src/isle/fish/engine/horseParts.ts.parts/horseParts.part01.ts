// ─────────────────────────────────────────────────────────────────────────────
//  SEAHORSE & SEADRAGON OUTGROWTHS — seamlessly welded into the living skin.
//  Every spine, coral-polyp tubercle, mossy cirrus, fleshy skin-tag lappet,
//  feathered plume, sculptural coronet and multi-bladed seadragon frond starts
//  as a conformal skin skirt projected directly onto the curved body or head
//  surface, with its root vertex normals welded 100% to the underlying surface
//  normals and its root UVs sampling the exact patch of body/head skin it rises
//  from. Beyond the concave fillet, tissue smoothly transitions into bony tips,
//  luminous pearls, branching algal filaments, or translucent veined kelp blades.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from '../three';
import { Acc, type Anim } from './foliage';
import type { LeafStyle } from './types';

const V3 = THREE.Vector3;
type Vec = THREE.Vector3;
type Col = THREE.Color;
const PI = Math.PI, PI2 = PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
export type Rnd = () => number;

/** Exact point, outward analytical normal and texture UV sampled on the sculpted body or head surface. */
export interface RootHit { P: Vec; n: Vec; uv: [number, number] }
/** Conformal surface sampler: projects tangent offsets (dx along u1, dy along u2) directly onto the skin. */
export type RootSampler = (dx: number, dy: number) => RootHit;

export interface NormalWeld { idx: number; nx: number; ny: number; nz: number; w: number }

/** Accumulator with head-nod weight, glow, local dermal/fin coordinates, body UV, tip blend and root-normal welds. */
export class HAcc extends Acc {
  head: number[] = []; glow: number[] = []; fuv: number[] = []; uv: number[] = []; tip: number[] = [];
  welds: NormalWeld[] = [];
  curHead = 0; curGlow = 0; curU = 0; curV = 0;
  /** body/head skin UV (root wears exact skin texture) and distal colour blend (rgb + amount 0..1) */
  curUV: [number, number] = [0, 0]; curTip: [number, number, number, number] = [0, 0, 0, 0];

  v(p: Vec, c: Col, a: Anim, w = 0, lag = 0): number {
    this.head.push(this.curHead); this.glow.push(this.curGlow); this.fuv.push(this.curU, this.curV);
    this.uv.push(this.curUV[0], this.curUV[1]); this.tip.push(...this.curTip);
    return super.v(p, c, a, w, lag);
  }

  /** Record a target body/head surface normal to weld onto vertex `idx` with blend weight `w` (1 = exact skin normal). */
  weld(idx: number, n: Vec, w: number) {
    if (w > 0.001) this.welds.push({ idx, nx: n.x, ny: n.y, nz: n.z, w });
  }

  /** Blend computed normals toward welded body/head skin normals so root fillets have zero shading seams. */
  applyWelds(nAttr: THREE.BufferAttribute) {
    const cur = new V3(), tgt = new V3();
    for (let i = 0; i < this.welds.length; i++) {
      const wd = this.welds[i];
      if (wd.idx >= nAttr.count) continue;
      cur.fromBufferAttribute(nAttr, wd.idx);
      tgt.set(wd.nx, wd.ny, wd.nz);
      cur.lerp(tgt, wd.w).normalize();
      nAttr.setXYZ(wd.idx, cur.x, cur.y, cur.z);
    }
    nAttr.needsUpdate = true;
  }

  geometry(): THREE.BufferGeometry {
    const g = super.geometry();
    g.setAttribute('aHead', new THREE.Float32BufferAttribute(this.head, 1));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.setAttribute('aFuv', new THREE.Float32BufferAttribute(this.fuv, 2));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aTip', new THREE.Float32BufferAttribute(this.tip, 4));
    return g;
  }
}

/** Build an orthonormal surface-tangent frame (u1, u2) perpendicular to `n0`, aligned with preferred direction `pref`. */
function tangentFrame(n0: Vec, pref: Vec): [Vec, Vec] {
  const u1 = pref.clone().addScaledVector(n0, -pref.dot(n0));
  if (u1.lengthSq() < 1e-8) u1.set(1, 0, 0).addScaledVector(n0, -n0.x);
  if (u1.lengthSq() < 1e-8) u1.set(0, 1, 0).addScaledVector(n0, -n0.y);
  u1.normalize();
  const u2 = new V3().crossVectors(n0, u1).normalize();
  return [u1, u2];
}

/** Wrap-safe UV lerp along periodic v ∈ [0, 1]. */
function lerpUV(a: [number, number], b: [number, number], t: number): [number, number] {
  let dv = b[1] - a[1];
  if (dv > 0.5) dv -= 1;
  if (dv < -0.5) dv += 1;
  return [lerp(a[0], b[0], t), a[1] + dv * t];
}

interface TubeOpt {
  w0?: number; w1?: number; cap?: boolean; glow?: (t: number) => number;
  uvAt?: (t: number, an: number, e1: Vec, e2: Vec) => [number, number];
  tipA?: (t: number) => number;
  /** Optional cross-section shape multiplier (e.g. flattening, fluting, petal lobes). */
  radScale?: (t: number, an: number) => [number, number];
  /** Optional conformal root skirt: welds the base directly onto the curved body/head skin. */
  root?: {
    sample: RootSampler;
    u1: Vec; u2: Vec;
    rootR: number;
    tFillet: number;
    aspectX?: number; aspectY?: number;
    sink?: number;
  };
  /** Optional fuv encoding for shader micro-relief (e.g. dermal fiber / vein coordinates). */
  fuvAt?: (t: number, an: number) => [number, number];
  /** Reference vector to align e1 consistently (prevents frame twist). */
  alignE1?: Vec;
}

/**
 * A tapered, optionally conformally rooted tube along a polyline with parallel-transported frames.
 * When `o.root` is supplied, row 0 sits conformally on the curved body/head skin with 100% welded
 * surface normals and exact body/head UVs, flaring smoothly through a concave exponential fillet
 * into the shaft — completely eliminating intersection seams.
 */
export function htube(acc: HAcc, pts: Vec[], rad: (t: number) => number, col: (t: number, out: Col) => Col, sides: number, a: Anim, o: TubeOpt = {}) {
  const n = pts.length;
  if (n < 2) return;
  sides = Math.min(sides, 6);
  const w0 = o.w0 ?? 0, w1 = o.w1 ?? 1, g0 = acc.curGlow;
  const tg = new V3().subVectors(pts[1], pts[0]).normalize();
  let e1: Vec;
  if (o.alignE1) {
    e1 = o.alignE1.clone().addScaledVector(tg, -o.alignE1.dot(tg));
    if (e1.lengthSq() < 1e-8) e1.crossVectors(tg, Math.abs(tg.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0));
    e1.normalize();
  } else {
    e1 = new V3().crossVectors(tg, Math.abs(tg.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0)).normalize();
  }
  const e2 = new V3().crossVectors(tg, e1);
  const p = new V3(), c = new THREE.Color(), off = new V3();

  // Pre-sample the conformal skin ring if rooted on the body or head surface
  const rt = o.root;
  let seams: RootHit[] | null = null;
  let centerHit: RootHit | null = null;
  if (rt) {
    centerHit = rt.sample(0, 0);
    const ax = rt.aspectX ?? 1, ay = rt.aspectY ?? 1;
    seams = [];
    for (let j = 0; j < sides; j++) {
      const an = (j / sides) * PI2;
      // Project tube cross-section vector onto the skin's tangent plane -> natural elliptical footprint if raked
      off.copy(e1).multiplyScalar(Math.cos(an) * ax).addScaledVector(e2, Math.sin(an) * ay);
      const dx = off.dot(rt.u1) * rt.rootR;
      const dy = off.dot(rt.u2) * rt.rootR;
      const hit = rt.sample(dx, dy);
      // Unwrap periodic v around centerHit.uv[1] so dorsal midline (v = 0 ≡ 1) skirts never streak across wrapT
      let dv = hit.uv[1] - centerHit.uv[1];
      if (dv > 0.5) dv -= 1;
      if (dv < -0.5) dv += 1;
      hit.uv = [hit.uv[0], centerHit.uv[1] + dv];
      seams.push(hit);
    }
  }

  const start = acc.count;
  const sink = rt?.sink ?? 0.00022;
  const tFillet = rt?.tFillet ?? 0.24;

  // Pack rows near the fillet when rooted so the concave curve is silky smooth even under macro zoom
  const tList = new Float32Array(n);
  for (let i = 0; i < n; i++) tList[i] = rt ? Math.pow(i / (n - 1), 1.38) : i / (n - 1);

  for (let i = 0; i < n; i++) {
    if (i < n - 1) tg.subVectors(pts[i + 1], pts[i]).normalize();
    e1.addScaledVector(tg, -e1.dot(tg)).normalize();
    e2.crossVectors(tg, e1);
    const t = tList[i];
    const baseR = rad(t);
    const flare = rt ? Math.max(0, rt.rootR - rad(0)) * Math.exp(-t * (3.6 / Math.max(0.06, tFillet))) : 0;
    const r = baseR + flare;
    // Zero sway across the skin fillet so the root seam NEVER opens or slides
    const swayT = rt ? sm((t - tFillet * 0.72) / (1 - tFillet * 0.72)) : t;
    const w = lerp(w0, w1, swayT);
    const fade = rt ? sm(t / tFillet) : 1;
    const weldW = rt ? (i === 0 ? 1.0 : i === 1 ? 0.85 : i === 2 ? 0.55 : i === 3 ? 0.22 : 0) : 0;

    col(t, c);
    acc.curGlow = o.glow ? o.glow(t) : g0;
    const tipVal = o.tipA ? o.tipA(t) * (rt ? sm((t - tFillet * 0.65) / (tFillet * 0.85)) : 1) : 0;
    if (o.tipA) acc.curTip = [c.r, c.g, c.b, tipVal];

    for (let j = 0; j < sides; j++) {
      const an = (j / sides) * PI2;
      const [sx, sy] = o.radScale ? o.radScale(t, an) : [1, 1];
      p.copy(pts[i]).addScaledVector(e1, Math.cos(an) * r * sx).addScaledVector(e2, Math.sin(an) * r * sy);
      if (rt && seams && centerHit) {
        const hit = seams[j];
        // Blend smoothly from conformal skin point into the concave shaft
        const px = hit.P.x - hit.n.x * sink, py = hit.P.y - hit.n.y * sink, pz = hit.P.z - hit.n.z * sink;
        p.set(lerp(px, p.x, fade), lerp(py, p.y, fade), lerp(pz, p.z, fade));
        acc.curUV = lerpUV(hit.uv, centerHit.uv, fade * 0.82);
      } else if (o.uvAt) {
        acc.curUV = o.uvAt(t, an, e1, e2);
      }
      if (o.fuvAt) { const fv = o.fuvAt(t, an); acc.curU = fv[0]; acc.curV = fv[1]; }
      const vIdx = acc.v(p, c, a, Math.pow(w, 1.45), w * 2.1);
      if (weldW > 0 && seams) acc.weld(vIdx, seams[j].n, weldW);
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sides; j++) {
      const q = start + i * sides + j, b = start + i * sides + ((j + 1) % sides);
      acc.quad(q, b, q + sides, b + sides);
    }
  if (o.cap !== false) {
    col(1, c);
    acc.curGlow = o.glow ? o.glow(1) : g0;
    if (o.tipA) acc.curTip = [c.r, c.g, c.b, o.tipA(1)];
    if (rt && centerHit) acc.curUV = centerHit.uv;
    else if (o.uvAt) acc.curUV = o.uvAt(1, 0, e1, e2);
    if (o.fuvAt) { const fv = o.fuvAt(1, 0); acc.curU = fv[0]; acc.curV = fv[1]; }
    const tip = acc.v(pts[n - 1].clone().addScaledVector(tg, Math.max(0.00015, rad(1) * 0.65)), c, a, Math.pow(w1, 1.45), w1 * 2.1);
    const s = start + (n - 1) * sides;
    for (let j = 0; j < sides; j++) acc.idx.push(s + j, s + ((j + 1) % sides), tip);
  }
  acc.curGlow = g0;
  acc.curU = 0; acc.curV = 0;
  if (o.tipA) acc.curTip = [0, 0, 0, 0];
}

/** A smooth sphere (brood egg, polyp bead). */
export function hBall(acc: HAcc, c: Vec, r: number, col: Col, a: Anim, w = 0, nu = 6, nv = 4, glow?: number, squash = 1, uv?: [number, number], tipMix = 1) {
  const start = acc.count, p = new V3(), g0 = acc.curGlow, t0 = acc.curTip;
  if (glow !== undefined) acc.curGlow = glow;
  if (uv) acc.curUV = uv;
  acc.curTip = [col.r, col.g, col.b, tipMix];
  for (let j = 0; j <= nv; j++) {
    const th = (j / nv) * PI;
    for (let i = 0; i <= nu; i++) {
      const ph = (i / nu) * PI2;
      p.set(c.x + r * Math.sin(th) * Math.cos(ph), c.y + r * squash * Math.cos(th), c.z + r * Math.sin(th) * Math.sin(ph));
      acc.v(p, col, a, w, w * 2.2);
    }
  }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const q = start + j * (nu + 1) + i;
      acc.idx.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1);
    }
  acc.curGlow = g0;
  acc.curTip = t0;
}

export type SpineShape = 'thorn' | 'hook' | 'polyp' | 'lotus' | 'blade' | 'pearl';

export interface SpineOpt {
  hook?: Vec; curve?: Vec; bulb?: number; bulbCol?: Col; glow?: number;
  sides?: number; tipAmt?: number; tipFrom?: number; shape?: SpineShape;
  rootSampler: RootSampler; prefTan: Vec;
}

/**
 * A bony spine or coral-polyp tubercle seamlessly grown out of the skin:
 * conformal skin-hugging fillet welded to the exact body/head surface normals and UVs,
 * smoothly emerging into 6 organic profiles (thorn, hook, polyp, lotus, blade, pearl).
 */
export function hSpineRooted(acc: HAcc, root: Vec, n0: Vec, dir: Vec, len: number, r0: number, c0: Col, c1: Col, a: Anim, o: SpineOpt) {
  const N = 6;
  const shape: SpineShape = o.shape ?? ((o.bulb ?? 0) > 0.45 ? 'polyp' : 'thorn');
  const bulb = clamp(o.bulb ?? 0);
  const hookScale = shape === 'hook' ? 0.52 : shape === 'blade' ? 0.36 : shape === 'polyp' ? 0.14 : 0.28;
  const pts: Vec[] = [];
  for (let i = 0; i <= N; i++) {
    const t = Math.pow(i / N, 1.38);
    // Start flush with the skin at t = 0 and lift gently along n0 first before raking into dir
    const lift = len * t;
    const blendDir = n0.clone().lerp(dir, sm(t / 0.38)).normalize();
    const q = root.clone().addScaledVector(blendDir, lift);
    if (o.hook) q.addScaledVector(o.hook, t * t * len * hookScale);
    if (o.curve) q.addScaledVector(o.curve, Math.sin(PI * t) * len * 0.13);
    pts.push(q);
  }
  const [u1, u2] = tangentFrame(n0, o.prefTan);
  const gl = o.glow ?? 0;
  const tipAmt = clamp(o.tipAmt ?? (bulb > 0.35 ? 0.78 : 0.48));
  const t0 = clamp(o.tipFrom ?? 0.34, 0.22, 0.62);
  const isPolyp = shape === 'polyp' || shape === 'lotus' || shape === 'pearl';
  const rootR = r0 * (isPolyp ? 2.25 : shape === 'blade' ? 2.15 : 2.05);

  htube(acc, pts, (t) => {
    const roundCap = t < 0.88 ? 1 : Math.sqrt(Math.max(0.02, 1 - ((t - 0.88) / 0.12) ** 2));
    if (shape === 'polyp') {
      // Sculptural gorgonian coral-polyp knob: thick skin pedestal -> smooth waist -> plump rounded polyp dome
      const stalk = lerp(0.86, 0.48, sm(t / 0.52));
      const dome = (0.72 + 0.55 * bulb) * Math.exp(-(((t - 0.80) / 0.17) ** 2));
      return r0 * (stalk + dome) * roundCap;
    }
    if (shape === 'lotus') {
      // Flared sea-anemone / jewel chalice crown with gentle pinch and cupped apical rim
      const waist = lerp(0.90, 0.42, sm(t / 0.58));
      const cup = (0.65 + 0.5 * bulb) * Math.exp(-(((t - 0.84) / 0.14) ** 2));
      return r0 * (waist + cup) * roundCap;
    }
    if (shape === 'pearl') {
      // Slender silky neck crowned by an iridescent pearl tear-drop bead
      const neck = lerp(0.84, 0.34, sm(t / 0.58));
      const bead = (0.82 + 0.48 * bulb) * Math.exp(-(((t - 0.85) / 0.12) ** 2));
      return r0 * (neck + bead) * roundCap;
    }
    if (shape === 'blade') {
      // Compressed shark-fin / dragon-ridge dermal keel spine
      const taper = Math.pow(1 - t, 1.15) * 0.96 + 0.04;
      return r0 * taper * (1 + 0.12 * Math.sin(t * PI * 3) * sm(t * 3));
    }
    // Classic thorn / curved hook (with optional subtle club swell if bulb > 0)
    const thorn = Math.pow(1 - t, 1.32) * 0.94 + 0.04;
    const stalk = lerp(0.82, 0.42, sm(t / 0.65));
    const swell = 1.25 * bulb * Math.exp(-(((t - 0.84) / 0.13) ** 2)) * roundCap;
    return r0 * (lerp(thorn, stalk, bulb * 0.85) + swell);
  }, (t, out) => {
    out.copy(c0).lerp(c1, sm((t - t0) / (1 - t0)));
    if (o.bulbCol && (bulb > 0.15 || isPolyp)) out.lerp(o.bulbCol, Math.max(bulb, isPolyp ? 0.65 : 0) * sm((t - 0.56) / 0.36));
    return out;
  }, Math.min(o.sides ?? (isPolyp ? 8 : 6), isPolyp ? 8 : 7), a, {
    alignE1: o.prefTan,
    glow: (t) => gl * sm((t - 0.46) / 0.48) * (0.32 + 0.68 * Math.max(bulb, isPolyp ? 0.6 : 0)),
    tipA: (t) => clamp(Math.max(tipAmt * sm((t - t0) / (1 - t0)), Math.max(bulb, isPolyp ? 0.55 : 0) * 0.88 * sm((t - 0.52) / 0.38))),
    radScale: shape === 'blade'
      ? (t) => [lerp(1.0, 1.48, sm(t / 0.35)), lerp(1.0, 0.34, sm(t / 0.35))]
      : shape === 'lotus'
        ? (t, an) => { const flute = 1 + 0.16 * Math.cos(an * 5) * sm((t - 0.55) / 0.35); return [flute, flute]; }
        : shape === 'polyp'
          ? (t, an) => { const lobe = 1 + 0.08 * Math.cos(an * 6) * sm((t - 0.58) / 0.35); return [lobe, lobe]; }
          : undefined,
    fuvAt: (t, an) => [t, Math.abs(Math.cos(an))],
    root: { sample: o.rootSampler, u1, u2, rootR, tFillet: isPolyp ? 0.28 : 0.25, aspectX: shape === 'blade' ? 1.35 : 1, aspectY: shape === 'blade' ? 0.68 : 1, sink: Math.min(r0 * 0.14, 0.0003) },
  });
}

export type CirrusStyle = 'moss' | 'plume' | 'lappet';

export interface CirrusOpt {
  style: CirrusStyle;
  rootSampler: RootSampler;
  prefTan: Vec;
  droop: Vec;
  depth?: number;
  branch?: number;
  tipCol: Col;
  bandCol?: Col;
  glow?: number;
  aspect?: number;
}

/**
 * Seamless dermal skin-tags & filaments:
 *  - 'moss':   organic undulating branching algal tufts (Image 8) with flared smooth branch collars
 *  - 'plume':  graceful sea-fern rachis with delicate paired lateral pinnae
 *  - 'lappet': broad fleshy kelp-tab skin flap with ruffled scalloped margins & translucent edges
 * Every root is conformally projected onto the curved skin, welded to the exact skin normal,
 * and carries exact body/head skin UVs through the concave fillet.
 */
export function hCirrusRooted(acc: HAcc, root: Vec, n0: Vec, dir: Vec, len: number, r0: number, rnd: Rnd, c0: Col, a: Anim, o: CirrusOpt) {
  const [u1, u2] = tangentFrame(n0, o.prefTan);
  const hit0 = o.rootSampler(0, 0);
  const cTip = o.tipCol;
  const style = o.style;
  const gl = o.glow ?? 0;

  if (style === 'lappet') {
    // ── FLESHY KELP-TAB SKIN FLAP (broad skin fold pulled smoothly out of the body ridge) ──
    const N = 7, sides = 6;
    const pts: Vec[] = [];
    const d = n0.clone().lerp(dir, 0.55).normalize();
    const curveSide = new V3().crossVectors(d, o.prefTan);
    if (curveSide.lengthSq() < 1e-6) curveSide.copy(u2);
    curveSide.normalize();
    const curlAmt = (rnd() - 0.5) * 0.45, wavePh = rnd() * PI2;
    const lobes = 2 + Math.floor(rnd() * 3);
    const cur = root.clone();
    pts.push(cur.clone());
    for (let i = 1; i <= N; i++) {
      const t = Math.pow(i / N, 1.38);
      const dt = t - Math.pow((i - 1) / N, 1.38);
      const stepD = n0.clone().lerp(dir, sm(t / 0.35)).addScaledVector(o.droop, 0.42 * t).addScaledVector(curveSide, curlAmt * t + 0.14 * Math.sin(t * PI * 2.2 + wavePh)).normalize();
      cur.addScaledVector(stepD, len * dt);
      pts.push(cur.clone());
    }
    const wide = r0 * (2.6 + 1.6 * rnd());
    const rootR = r0 * 1.9;
    htube(acc, pts, (t) => {
      const env = 0.42 + 0.72 * Math.pow(Math.sin(PI * clamp(0.12 + 0.84 * t)), 0.72);
      const tipCap = t < 0.85 ? 1 : Math.sqrt(Math.max(0.03, 1 - ((t - 0.85) / 0.15) ** 2));
      const notch = 1 - 0.32 * Math.pow(0.5 + 0.5 * Math.cos(PI2 * lobes * t + wavePh), 1.6) * sm((t - 0.22) / 0.25);
      return lerp(r0 * 0.95, wide * env * notch, sm((t - 0.10) / 0.34)) * tipCap;
    }, (t, out) => {
      out.copy(c0).lerp(cTip, sm((t - 0.26) / 0.68) * 0.78);
      if (o.bandCol) out.lerp(o.bandCol, 0.34 * Math.sin(PI * t) ** 2 * (0.5 + 0.5 * Math.sin(PI2 * t * 2.4 + wavePh)) ** 2);
      return out;
    }, sides, a, {
      alignE1: o.prefTan,
      radScale: (t, an) => {
        const flat = lerp(0.86, 0.15, sm((t - 0.12) / 0.32));
        const ruffle = 1 + 0.16 * Math.sin(t * 15 + wavePh + an) * sm((t - 0.25) / 0.3);
        return [ruffle, flat];
      },
      tipA: (t) => sm((t - 0.22) / 0.64) * 0.78,
      glow: (t) => gl * sm((t - 0.45) / 0.55) * 0.45,
      fuvAt: (t, an) => [t, Math.abs(Math.cos(an))],
      root: { sample: o.rootSampler, u1, u2, rootR, tFillet: 0.26, aspectX: 1.32, aspectY: 0.72, sink: Math.min(r0 * 0.14, 0.00028) },
    });
    // Optional soft secondary fork lobe on larger kelp lappets (tucked smoothly into mid-blade)
    if (len > 0.015 && rnd() < 0.55) {
      const kIdx = Math.floor(N * 0.52);
      const forkStart = pts[kIdx].clone();
      const forkDir = dir.clone().addScaledVector(o.prefTan, (rnd() < 0.5 ? 1 : -1) * 0.62).addScaledVector(o.droop, 0.25).normalize();
      const fPts: Vec[] = [forkStart.clone()];
      const fCur = forkStart.clone();
      const fLen = len * (0.44 + 0.18 * rnd());
      for (let i = 1; i <= 10; i++) {
        const t = i / 10;
        const fd = forkDir.clone().addScaledVector(o.droop, 0.35 * t).normalize();
        fCur.addScaledVector(fd, fLen / 10);
        fPts.push(fCur.clone());
      }
      htube(acc, fPts, (t) => wide * 0.56 * (0.65 + 0.45 * Math.sin(PI * t)) * (1 - 0.72 * t * t),
        (t, out) => out.copy(c0).lerp(cTip, lerp(0.35, 0.85, t)), 10, a, {
          w0: 0.48, w1: 1,
          alignE1: o.prefTan,
          radScale: () => [1, 0.18],
          uvAt: () => hit0.uv,
          tipA: (t) => lerp(0.45, 0.82, t),
          fuvAt: (t, an) => [lerp(0.45, 1, t), Math.abs(Math.cos(an))],
        });
    }
    return;
  }

  // ── MOSS / ALGAL BRANCHING CIRRUS or FEATHERED SEA-FERN PLUME ──
  const N = style === 'plume' ? 6 : 5;
  const sides = 12;
  const d = n0.clone().lerp(dir, 0.45).normalize();
  const bendAx = new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
  bendAx.addScaledVector(d, -bendAx.dot(d));
  if (bendAx.lengthSq() < 1e-6) bendAx.copy(u2);
  bendAx.normalize();
  const curl = (style === 'plume' ? 0.38 : 0.45 + 0.65 * rnd()) / N;
  const pts: Vec[] = [root.clone()], dirs: Vec[] = [n0.clone()];
  const jit = new V3(), cur = root.clone(), curD = n0.clone();
  for (let i = 1; i <= N; i++) {
    const t = Math.pow(i / N, 1.38);
    const dt = t - Math.pow((i - 1) / N, 1.38);
    curD.lerp(d, i <= 3 ? 0.45 : 0.12).addScaledVector(bendAx, curl * (style === 'plume' ? 0.8 : 1.15));
    curD.addScaledVector(o.droop, 0.12 * t);
    if (style === 'moss') curD.addScaledVector(jit.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5), 0.14);
    curD.normalize();
    cur.addScaledVector(curD, len * dt);
    pts.push(cur.clone());
    dirs.push(curD.clone());
  }
  const ph = rnd() * PI2;
  const rootR = r0 * 2.2;
  const mainRad = (t: number) => {
    const tipCap = t < 0.9 ? 1 : Math.sqrt(Math.max(0.04, 1 - ((t - 0.9) / 0.1) ** 2));
    const bead = style === 'moss' ? 1 + 0.14 * Math.sin(t * 22 + ph) * sm((t - 0.25) / 0.25) : 1;
    return r0 * (Math.pow(1 - 0.74 * t, 0.95) * 0.92 + 0.08) * bead * tipCap;
  };
  htube(acc, pts, mainRad, (t, out) => {
    out.copy(c0).lerp(cTip, sm((t - 0.22) / 0.72) * 0.82);
    if (o.bandCol) out.lerp(o.bandCol, 0.28 * (0.5 + 0.5 * Math.sin(t * PI * 5 + ph)) * sm((t - 0.25) / 0.3));
    return out;
  }, sides, a, {
    alignE1: o.prefTan,
    radScale: style === 'plume' ? (t) => [1.15, lerp(0.9, 0.48, sm(t / 0.4))] : (t) => [1.05, lerp(0.95, 0.62, sm(t / 0.45))],
    tipA: (t) => sm((t - 0.20) / 0.65) * 0.82,
    glow: (t) => gl * sm((t - 0.45) / 0.55) * 0.5,
    fuvAt: (t, an) => [t, Math.abs(Math.cos(an))],
    root: { sample: o.rootSampler, u1, u2, rootR, tFillet: 0.27, sink: Math.min(r0 * 0.15, 0.00025) },
  });

  // Smooth organic sub-branching (every child branch starts INSIDE the parent shaft with a flared collar!)
  const growBranch = (startPt: Vec, parentDir: Vec, brDir: Vec, brLen: number, brR: number, depth: number, w0: number, cStart: Col, tStart: number) => {
    const bN = depth > 0 ? 10 : 8;
    const bSides = depth > 0 ? 9 : 7;
    const bPts: Vec[] = [startPt.clone()];
    const bDirs: Vec[] = [parentDir.clone()];
    const bCur = startPt.clone();
    const bd = parentDir.clone().lerp(brDir, 0.42).normalize();
    const bAx = new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
    bAx.addScaledVector(bd, -bAx.dot(bd)).normalize();
    for (let i = 1; i <= bN; i++) {
      const f = i / bN;
      bd.lerp(brDir, i <= 2 ? 0.55 : 0.12).addScaledVector(bAx, 0.12).addScaledVector(o.droop, 0.08 * f).normalize();
      bCur.addScaledVector(bd, brLen / bN);
      bPts.push(bCur.clone());
      bDirs.push(bd.clone());
    }
    const bRad = (t: number) => {
      // Flared base collar blends seamlessly inside parent shaft -> slender tapered algal filament
      const collar = 0.45 * Math.exp(-t * 9);
      const tipCap = t < 0.88 ? 1 : Math.sqrt(Math.max(0.05, 1 - ((t - 0.88) / 0.12) ** 2));
      return brR * (Math.pow(1 - 0.78 * t, 0.92) + collar) * tipCap;
    };
    htube(acc, bPts, bRad, (t, out) => out.copy(cStart).lerp(cTip, sm(t * 0.95) * 0.85), bSides, a, {
      w0, w1: clamp(w0 + (1 - w0) * 0.85),
      uvAt: () => hit0.uv,
      tipA: (t) => lerp(sm((tStart - 0.2) / 0.65) * 0.82, 0.88, sm(t)),
      glow: (t) => gl * lerp(tStart, 1, t) * 0.45,
      fuvAt: (t, an) => [lerp(tStart, 1, t), Math.abs(Math.cos(an))],
    });
    if (depth > 0) {
      const side = new V3();
      for (let i = 3; i < bN - 1; i += 2) {
        if (rnd() > 0.55) continue;
        const ft = i / bN;
        side.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).addScaledVector(bDirs[i], -side.dot(bDirs[i]));
        if (side.lengthSq() < 1e-6) continue;
        side.normalize();
        const sdDir = bDirs[i].clone().multiplyScalar(0.62).addScaledVector(side, 0.78).normalize();
        growBranch(bPts[i], bDirs[i], sdDir, brLen * lerp(0.56, 0.34, ft), brR * lerp(0.68, 0.46, ft), depth - 1,
          lerp(w0, 1, ft * 0.7), cStart.clone().lerp(cTip, ft * 0.6), lerp(tStart, 1, ft));
      }
    }
  };

  if (style === 'plume') {
    // Paired delicate sea-fern pinnae along both edges of the rachis
    const pairs = 4 + Math.floor(rnd() * 3);
    for (let k = 0; k < pairs; k++) {
      const frac = lerp(0.28, 0.86, k / Math.max(1, pairs - 1));
      const idx = Math.min(N - 1, Math.max(3, Math.round(Math.pow(frac, 1 / 1.38) * N)));
      const tPos = Math.pow(idx / N, 1.38);
      const lat = new V3().crossVectors(dirs[idx], n0);
      if (lat.lengthSq() < 1e-6) lat.copy(u2);
      lat.normalize();
      for (const sd of [1, -1]) {
        const pinDir = dirs[idx].clone().multiplyScalar(0.54).addScaledVector(lat, sd * 0.84).normalize();
        const pinLen = len * lerp(0.42, 0.18, k / Math.max(1, pairs - 1)) * (0.88 + 0.24 * rnd());
        const pinR = mainRad(tPos) * 0.66;
        growBranch(pts[idx], dirs[idx], pinDir, pinLen, pinR, 0, tPos * 0.72, c0.clone().lerp(cTip, tPos * 0.55), tPos);
      }
    }
  } else {
    // Mossy branching filaments (2–5 organic forks, 2 levels deep when lush)
    const depth = o.depth ?? (len > 0.014 ? 1 : 0);
    const brChance = o.branch ?? 0.52;
    const side = new V3();
    for (let i = 4; i < N - 1; i += 2) {
      if (rnd() > brChance) continue;
      const tPos = Math.pow(i / N, 1.38);
      side.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).addScaledVector(dirs[i], -side.dot(dirs[i]));
      if (side.lengthSq() < 1e-6) continue;
      side.normalize();
      const brDir = dirs[i].clone().multiplyScalar(0.64).addScaledVector(side, 0.76).normalize();
      growBranch(pts[i], dirs[i], brDir, len * lerp(0.58, 0.30, tPos) * (0.76 + 0.44 * rnd()),
        mainRad(tPos) * 0.76, depth, tPos * 0.75, c0.clone().lerp(cTip, tPos * 0.6), tPos);
    }
  }
}

export interface FrondOpt {
  root: Vec; n0: Vec; dir: Vec; normal: Vec; prefTan: Vec;
  rootSampler: RootSampler;
  length: number; baseR: number;
  skin: Col; leaf: LeafStyle;
  a: Anim; rnd: Rnd; glow?: number;
}

/**
 * One sculpted 3D botanical seaweed/kelp leaf blade attached seamlessly to a frond stalk.
 * Features a raised central vascular midrib, asymmetrically indented kelp lobes,
 * thin backlit margins, 3D cupping & ruffle undulation, and organic mottled pigment bands.
 */
function addLeafBlade(
  acc: HAcc, root: Vec, dir: Vec, bladeN: Vec, len: number, width: number,
  skin: Col, colA: Col, colB: Col, edgeC: Col, bandC: Col, veinC: Col,
  leaf: LeafStyle, a: Anim, w0: number, wSpan: number, uv: [number, number],
  rnd: Rnd, glow: number
) {
  const rows = 7, sides = 6, start = acc.count;
  const d = dir.clone().normalize();
  const side = new V3().crossVectors(bladeN, d);
  if (side.lengthSq() < 1e-6) side.crossVectors(Math.abs(d.z) < 0.8 ? new V3(0, 0, 1) : new V3(1, 0, 0), d);
  side.normalize();
  const z = new V3().crossVectors(d, side).normalize();

  const curl = (rnd() - 0.5) * 0.55;
  const twist = leaf.twist * (0.5 + 0.8 * rnd()) * (rnd() < 0.5 ? 1 : -1);
  const ruffle = clamp(leaf.ruffle + 0.08 * rnd(), 0.04, 0.55);
  const cup = leaf.cup * (0.6 + 0.8 * rnd());
  const ph = rnd() * PI2, ph2 = rnd() * PI2;
  const asymL = 0.85 + 0.35 * rnd(), asymR = 0.85 + 0.35 * rnd();
  const lobN = Math.max(2, Math.round(leaf.scallopN * (0.7 + 0.6 * rnd())));
