// ─────────────────────────────────────────────────────────────────────────────
//  SEAHORSE SKIN — pigment, relief, gloss and luminescence of the ring armour.
//  Evaluated per texel for the body and head maps and per root for every
//  outgrowth, so spines, cirri and fins wear exactly the skin they grow from.
//  Outputs per sample: sRGB colour · height (→ normal map) · glow · roughness.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from '../three';
import type { HorseGenome } from './types';

const PI = Math.PI, PI2 = PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const hsh = (x: number, y: number, s: number) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** value noise, periodic in y with period py (cells) */
function vn(x: number, y: number, py: number, s: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const y0 = ((iy % py) + py) % py, y1 = (y0 + 1) % py;
  return lerp(lerp(hsh(ix, y0, s), hsh(ix + 1, y0, s), ux), lerp(hsh(ix, y1, s), hsh(ix + 1, y1, s), ux), uy);
}
const fbm = (x: number, y: number, py: number, s: number) => vn(x, y, py, s) * 0.68 + vn(x * 2.1, y * 2, py * 2, s + 5) * 0.32;

// ridges: [angle from the dorsal midline, weight]; the trunk is a heptagon, the tail a square
export const RIDGE_T: [number, number][] = [[0.56, 1], [-0.56, 1], [1.57, 0.75], [-1.57, 0.75], [2.5, 0.8], [-2.5, 0.8], [PI, 0.6]];
export const RIDGE_C: [number, number][] = [[0.785, 1], [-0.785, 1], [2.356, 0.8], [-2.356, 0.8]];
const RN = 512, RT = new Float32Array(RN), RC = new Float32Array(RN);
for (let i = 0; i < RN; i++) {
  const phi = (i / RN) * PI2;
  const f = (set: [number, number][]) => { let m = 0; for (const [a, w] of set) { let d = Math.abs(phi - a) % PI2; if (d > PI) d = PI2 - d; m = Math.max(m, w * Math.exp(-(d * d) / 0.032)); } return m; };
  RT[i] = f(RIDGE_T); RC[i] = f(RIDGE_C);
}
export const ridgeW = (v: number, tw: number) => { const i = ((Math.floor(v * RN) % RN) + RN) % RN; return lerp(RT[i], RC[i], tw); };

type RGB = [number, number, number];
const rgb = (h: string): RGB => { const o = new THREE.Color(h).getHexString(); return [parseInt(o.slice(0, 2), 16), parseInt(o.slice(2, 4), 16), parseInt(o.slice(4, 6), 16)]; };
type Out = Float32Array | number[];
const mixTo = (o: Out, c: RGB, t: number) => { if (t <= 0) return; o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; };
const mul = (o: Out, k: number) => { o[0] *= k; o[1] *= k; o[2] *= k; };

/** where the head organs sit (texture space h ∈ [0, 1] snout tip → occiput, v around, 0 = dorsal) */
export interface HeadInfo { sn: number; eyeH: number; opH: number; phiE: number; skull: number; len: number; eye: number }

export interface Pigment {
  /** K ring coordinate · u arc fraction · tw tailness · v around → o = [r, g, b (0..255), height 0..1, glow 0..1, rough 0..1] */
  body: (K: number, u: number, tw: number, v: number, o: Out) => void;
  head: (h: number, v: number, o: Out) => void;
  rampAt: (u: number, o: Out) => void;
}

export function makePigment(g: HorseGenome, hi: HeadInfo): Pigment {
  const P = g.pal, T = g.pat, s0 = g.seed | 0;
  const ramp = P.ramp.map(rgb), belly = rgb(P.belly), ringC = rgb(P.ring), knobC = rgb(P.knob), spot = rgb(P.spot), spot2 = rgb(P.spot2), line = rgb(P.line);
  const dark: RGB = [14, 10, 16], white: RGB = [252, 250, 244];
  const chest = g.chest ? { c: rgb(g.chest.c), n: g.chest.n, w: g.chest.w } : null;
  const snoutTip = g.snoutTip ? rgb(g.snoutTip) : null;
  const orbit = g.orbit ? rgb(g.orbit) : null;
  const glowAmt = clamp(g.glow ?? 0), lines = T.lines ?? 0, net = T.net ?? 0;
  const lichenAmt = clamp(g.lichen ?? 0), striatAmt = clamp(g.striations ?? 0);
  const A = 8;
  const rampAt = (u: number, o: Out) => {
    if (ramp.length === 1) { o[0] = ramp[0][0]; o[1] = ramp[0][1]; o[2] = ramp[0][2]; return; }
    const x = clamp(u) * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(x)), f = sm(x - i);
    for (let k = 0; k < 3; k++) o[k] = lerp(ramp[i][k], ramp[i + 1][k], f);
  };
  /** jittered dots on a grid periodic around the body; returns the coverage of the core */
  const dots = (o: Out, x: number, y: number, py: number, seed: number, cover: number, rMax: number, ocel: number, cA: RGB, cB: RGB, pearl: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), yw = ((iy % py) + py) % py;
    if (hsh(ix, yw, seed) > cover) return 0;
    const rm = ocel > 0 ? Math.min(rMax, 0.2) : rMax;
    const cx = ix + 0.3 + 0.4 * hsh(ix, yw, seed + 1), cy = iy + 0.3 + 0.4 * hsh(ix, yw, seed + 2), rr = rm * (0.45 + 0.55 * hsh(ix, yw, seed + 3));
    const d = Math.hypot(x - cx, y - cy) / rr;
    if (d > 1.5) return 0;
    if (ocel > 0 && d > 0.82) { mixTo(o, dark, ocel * 0.85 * (1 - sm((d - 1.15) / 0.3))); return 0; }
    if (d > 1) return 0;
    const k = 1 - sm((d - 0.62) / 0.38);
    mixTo(o, hsh(ix, yw, seed + 4) < 0.5 ? cA : cB, k);
    if (pearl > 0) mixTo(o, white, pearl * (1 - sm(d / 0.42)));
    return k;
  };
  const body = (K: number, u: number, tw: number, v: number, o: Out) => {
    rampAt(u, o);
    const cd = Math.cos(v * PI2), flank = 1 - Math.abs(cd);
    mul(o, 1 - P.back * 0.5 * sm((cd - 0.05) / 0.9));
    mixTo(o, belly, 0.7 * sm((-cd - 0.25) / 0.7) * (1 - 0.6 * tw));
    const n1 = fbm(K * 0.42 + 7.3, v * 5, 5, s0 + 11);
    const n2 = (lichenAmt > 0 || striatAmt > 0) ? vn(K * 1.15 + 2.9, v * 12, 12, s0 + 83) : 0.5;
    if (T.mottle > 0) mixTo(o, ringC, T.mottle * 0.8 * sm((n1 - 0.49) / 0.14));
    const ki = Math.floor(K), kf = K - ki;
    const peak = 0.5 - 0.5 * Math.cos(PI2 * kf), groove = 1 - sm(Math.min(kf, 1 - kf) / 0.11);
    const rdg = ridgeW(v, tw);
    if (T.ringBand > 0 && ki % Math.max(1, T.bandEvery) === 0) mixTo(o, ringC, T.ringBand * (0.6 + 0.4 * sm(peak * 1.8)) * (0.86 + 0.14 * n1));
    if (T.saddle > 0 && ((ki % 4) + 4) % 4 === 1) mixTo(o, line, T.saddle * 0.75 * sm((cd - 0.15) / 0.5) * sm(peak * 1.5) * (0.65 + 0.35 * n1));
    if (T.bars > 0) mixTo(o, line, T.bars * groove * sm(flank * 1.6 + 0.2) * (1 - 0.7 * tw));
    if (striatAmt > 0) {
      // Crisp pale vertical flank striations across trunk plates (leafy & ruby seadragons)
      const sLine = Math.exp(-(((kf - 0.5) / 0.13) ** 2)) + 0.65 * Math.exp(-((Math.min(kf, 1 - kf) / 0.085) ** 2));
      const flankMask = sm(flank * 1.85 - 0.1) * (1 - 0.62 * tw);
      mixTo(o, line, clamp(striatAmt * sLine * flankMask * (0.78 + 0.22 * n2)));
    }
    if (chest && tw < 0.6) {
      // weedy seadragon: vivid bands across the chest and the front of the trunk
      for (let i = 0; i < chest.n; i++) {
        const k0 = 0.8 + i * (chest.w + 1.1), d = Math.abs(K - k0 - chest.w / 2) / (chest.w / 2);
        if (d < 1.25) mixTo(o, chest.c, 0.92 * (1 - sm((d - 0.75) / 0.5)) * sm((0.55 - cd) / 0.6) * (0.85 + 0.15 * n1));
      }
    }
    if (lichenAmt > 0) {
      // Organic coralline/algal camouflage crust patches (crimson maned & sargassum seahorses)
      const patch = sm((n1 * 0.65 + n2 * 0.35 - 0.56) / 0.12) * sm((0.68 - Math.abs(n2 - 0.52) * 2.2) / 0.35);
      const lacy = 0.55 + 0.45 * sm((vn(K * 4.5 + 1.2, v * 32, 32, s0 + 97) - 0.42) / 0.22);
      mixTo(o, line, clamp(lichenAmt * patch * lacy * 0.86));
      mixTo(o, white, clamp(lichenAmt * patch * Math.max(0, n2 - 0.64) * 1.8));
    }
    if (lines > 0) {
      const lv = v * 18 + 0.9 * (vn(K * 0.7, v * 6, 6, s0 + 51) - 0.5);
      mixTo(o, line, lines * 0.7 * (1 - sm(Math.abs((lv % 1 + 1) % 1 - 0.5) / 0.09)) * sm(flank * 2));
    }
    if (net > 0) {
      const nn = fbm(K * 0.9 + 3.1, v * 10, 10, s0 + 61);
      mixTo(o, ringC, net * 0.85 * (1 - sm(Math.abs(nn - 0.5) / 0.035)));
    }
    if (T.ridgeLine > 0) mixTo(o, ringC, T.ridgeLine * 0.65 * rdg * rdg);
    const tub = Math.pow(peak, 4) * rdg * rdg * rdg;
    mixTo(o, knobC, Math.min(1, g.knob * 1.4 + g.spine * 0.5) * tub);
    let glow = 0;
    if (T.spots > 0) glow += dots(o, (K * T.spotN) / A + 3.3, v * T.spotN, T.spotN, s0 + 21, T.spots, 0.29, T.ocel, spot, spot2, glowAmt * 0.5);
    if (T.speck > 0) glow += 0.55 * dots(o, (K * T.speckN) / A + 1.7, v * T.speckN, T.speckN, s0 + 31, T.speck, 0.22, 0, white, spot2, 0);
    mul(o, (1 - 0.34 * groove * g.ring) * (1 - 0.1 * (1 - peak) * g.ring));
    o[3] = 0.5;
    o[4] = clamp(glow * glowAmt);
    o[5] = 0.5;
  };

  const vE = hi.phiE / PI2, vOp = 1.75 / PI2;
  const head = (h: number, v: number, o: Out) => {
    rampAt(0, o);
    const cd = Math.cos(v * PI2);
    mul(o, 1 - P.back * 0.45 * sm((cd - 0.1) / 0.85));
    mixTo(o, belly, 0.62 * sm((-cd - 0.3) / 0.6) * sm((h - hi.sn * 0.6) / 0.3));
    const n1 = (T.mottle > 0 || lichenAmt > 0) ? fbm(h * 7 + 3, v * 5, 5, s0 + 13) : 0.5;
    const n2 = lichenAmt > 0 ? vn(h * 16 + 1.9, v * 12, 12, s0 + 89) : 0.5;
    if (T.mottle > 0) mixTo(o, ringC, T.mottle * 0.62 * sm((n1 - 0.52) / 0.15));
    if (lichenAmt > 0) {
      const lp = sm((n1 * 0.65 + n2 * 0.35 - 0.57) / 0.12) * sm((h - 0.08) / 0.22);
      mixTo(o, line, clamp(lichenAmt * lp * 0.72));
    }
    if (T.snoutBands > 0 && h < hi.sn) mixTo(o, ringC, T.snoutBands * 0.85 * sm((Math.cos(PI2 * (h / hi.sn) * 3.5 + 0.6) - 0.1) / 0.5) * sm(h / 0.05));
    if (lines > 0 && h < hi.sn * 1.1) mixTo(o, line, lines * 0.6 * (1 - sm(Math.abs(((v * 12) % 1) - 0.5) / 0.08)));
    if (net > 0) { const nn = fbm(h * 16 + 1.3, v * 10, 10, s0 + 63); mixTo(o, ringC, net * 0.8 * (1 - sm(Math.abs(nn - 0.5) / 0.035))); }
    const vv = v > 0.5 ? 1 - v : v, circ = PI2 * hi.skull * 0.86;
    // eye: radiating rays and the raised orbital ring
    const dx = (h - hi.eyeH) * hi.len, dy = (vv - vE) * circ, dd = Math.hypot(dx, dy);
    if (T.headRays > 0 && dd > hi.eye * 1.2) {
      const ang = Math.atan2(dy, dx), wav = 0.5 + 0.5 * Math.cos(ang * 9 + 0.6 * Math.sin(dd * 140) + 0.4);
      mixTo(o, line, T.headRays * 0.92 * Math.pow(wav, 5) * (1 - sm((dd - hi.eye * 1.3) / (hi.skull * 1.7))));
    }
    if (orbit) mixTo(o, orbit, 0.75 * Math.exp(-(((dd - hi.eye * 1.18) / (hi.eye * 0.26)) ** 2)));
    // operculum: a darker rim and radial striations fanning from the gill-cover hinge
    const ox = (h - hi.opH) * hi.len, oy = (vv - vOp) * circ;
    const oe = (ox / (hi.len * (ox < 0 ? 0.13 : 0.075))) ** 2 + (oy / (hi.skull * 0.95)) ** 2;
    const rim = Math.exp(-(((Math.sqrt(oe) - 1) / 0.12) ** 2));
    const striae = oe < 1 ? Math.pow(0.5 + 0.5 * Math.cos(Math.atan2(oy, ox + hi.len * 0.1) * 22), 3) * sm((1 - oe) * 3) : 0;
    mul(o, 1 - 0.19 * rim - 0.045 * striae);
    let glow = 0;
    if (T.spots > 0) glow += dots(o, h * 9 * (T.spotN / A) + 5.1, v * T.spotN, T.spotN, s0 + 22, T.spots * sm((h - 0.05) / 0.2), 0.27, T.ocel, spot, spot2, glowAmt * 0.5);
    if (T.speck > 0) glow += 0.55 * dots(o, h * 9 * (T.speckN / A) + 2.3, v * T.speckN, T.speckN, s0 + 32, T.speck, 0.21, 0, white, spot2, 0);
    if (snoutTip) mixTo(o, snoutTip, 1 - sm((h - 0.03) / 0.07));
    // gill slit: a short dark crescent high on the rear margin of the operculum
    const gx = (h - (hi.opH + 0.09)) * hi.len, gy = (vv - vOp + 0.07) * circ;
    mixTo(o, dark, 0.7 * Math.exp(-((gx / (hi.len * 0.012)) ** 2) - (gy / (hi.skull * 0.28)) ** 2));
    o[3] = 0.5;
    o[4] = clamp(glow * glowAmt);
    o[5] = 0.5;
  };
  return { body, head, rampAt };
}

export interface SkinMaps { map: THREE.DataTexture; normal: THREE.DataTexture; glow: THREE.DataTexture; rough: THREE.DataTexture }
function tex(data: Uint8Array, w: number, h: number, srgb: boolean) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
const b8 = (x: number) => (x <= 0 ? 0 : x >= 255 ? 255 : x | 0);
/**
 * Paints a W × H skin: `fn(x, y, o)` fills one texel; `texel(x)` gives the world size of a texel column
 * along x and around y, `hScale` the world height of the full height range – the normal map is then
 * physically consistent with the mesh it is wrapped on.
 */
let _flatNrm: THREE.DataTexture | null = null;
let _flatRgh: THREE.DataTexture | null = null;
export function paintMaps(W: number, H: number, fn: (x: number, y: number, o: Float32Array) => void, _texel: (x: number) => [number, number], _hScale: number): SkinMaps {
  const col = new Uint8Array(W * H * 4), glw = new Uint8Array(W * H * 4);
  const o = new Float32Array(6);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      fn(x, y, o);
      const q = (y * W + x) * 4, gm = clamp(o[4]);
      col[q] = b8(o[0]); col[q + 1] = b8(o[1]); col[q + 2] = b8(o[2]); col[q + 3] = 255;
      if (gm > 0) {
        glw[q] = b8(o[0] * gm); glw[q + 1] = b8(o[1] * gm); glw[q + 2] = b8(o[2] * gm);
      }
      glw[q + 3] = 255;
    }
  }
  if (!_flatNrm) { _flatNrm = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); _flatNrm.needsUpdate = true; }
  if (!_flatRgh) { _flatRgh = new THREE.DataTexture(new Uint8Array([160, 160, 160, 255]), 1, 1); _flatRgh.needsUpdate = true; }
  return { map: tex(col, W, H, true), normal: _flatNrm, glow: tex(glw, W, H, true), rough: _flatRgh };
}
