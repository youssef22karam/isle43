import * as THREE from '../three';
import { mergeGeometries } from '../three';
import type { CaudalSpec, FinMark, FinOcellus, FinPattern, FinShape, MedianFin, PairedFin } from './types';
import { clamp, curve, DEG, lerp, smooth } from './math';
import { finShell, mirrorZ, tubeAlong, type ShellSample } from './geom';
import { patchMaterial, type FinLook, type Joint } from './shader';
import type { Ctx } from './ctx';
import { finLivery, tailGenome, type FinLivery } from './tailgen';

// ── ichthyological fin outlines (normalised height along the base) ─────────
const SHAPES: Record<FinShape, [number, number][]> = {
  tri: [[0, 0.16], [0.06, 0.62], [0.17, 1], [0.48, 0.68], [0.82, 0.30], [1, 0.14]],
  falcate: [[0, 0.15], [0.05, 0.66], [0.13, 1], [0.28, 0.72], [0.54, 0.30], [0.84, 0.14], [1, 0.10]],
  round: [[0, 0.18], [0.14, 0.74], [0.38, 0.96], [0.58, 1], [0.82, 0.82], [0.95, 0.48], [1, 0.22]],
  even: [[0, 0.18], [0.09, 0.86], [0.28, 0.98], [0.68, 1], [0.90, 0.88], [1, 0.28]],
  spiny: [[0, 0.26], [0.10, 0.82], [0.24, 0.98], [0.42, 1], [0.68, 0.80], [0.90, 0.52], [1, 0.28]],
  sail: [[0, 0.22], [0.08, 0.84], [0.22, 1], [0.50, 0.94], [0.78, 0.58], [0.94, 0.28], [1, 0.14]],
  adipose: [[0, 0.05], [0.25, 0.56], [0.58, 0.96], [0.76, 1], [0.92, 0.74], [1, 0.18]],
  shark: [[0, 0.06], [0.12, 0.54], [0.27, 0.96], [0.36, 1], [0.54, 0.66], [0.74, 0.26], [0.88, 0.13], [1, 0.17]],
  lobe: [[0, 0.18], [0.18, 0.78], [0.48, 0.98], [0.68, 1], [0.86, 0.80], [1, 0.24]],
  flag: [[0, 0.20], [0.09, 1], [0.24, 0.76], [0.52, 0.36], [0.84, 0.22], [1, 0.16]],
  pennant: [[0, 0.22], [0.10, 0.82], [0.28, 1], [0.56, 0.88], [0.84, 0.66], [1, 0.38]],
  veil: [[0, 0.28], [0.22, 0.88], [0.58, 1.04], [0.84, 1.02], [0.95, 0.84], [1, 0.52]],
  fan: [[0, 0.30], [0.18, 0.86], [0.48, 1], [0.76, 0.92], [0.92, 0.70], [1, 0.40]],
  rect: [[0, 0.26], [0.11, 0.88], [0.35, 0.99], [0.75, 1], [0.92, 0.84], [1, 0.36]],
  low: [[0, 0.16], [0.09, 0.92], [0.50, 1], [0.91, 0.94], [1, 0.24]],
  leaf: [[0, 0.12], [0.28, 0.80], [0.58, 1], [0.84, 0.70], [1, 0.14]],
  squami: [[0, 0.20], [0.14, 0.60], [0.38, 0.80], [0.68, 0.98], [0.84, 1], [0.95, 0.76], [1, 0.24]],
  marlin: [[0, 0.20], [0.08, 1], [0.18, 0.48], [0.34, 0.20], [0.65, 0.11], [1, 0.06]],
  // filamentous feeler: fused rays drawn out into a sensory streamer (gourami & angelfish pelvics, oarfish oars)
  thread: [[0, 0.55], [0.35, 1], [0.65, 0.92], [1, 0.45]],
  // aerodynamic & hydrodynamic swept gliding wing (flying fishes, sea robins, hatchetfishes)
  wing: [[0, 0.28], [0.07, 0.86], [0.18, 1], [0.42, 0.96], [0.68, 0.76], [0.88, 0.46], [1, 0.20]],
  crest: [[0, 0.24], [0.09, 0.90], [0.20, 0.72], [0.32, 1], [0.45, 0.76], [0.58, 0.96], [0.72, 0.74], [0.85, 0.86], [1, 0.26]],
  scythe: [[0, 0.20], [0.06, 1], [0.15, 0.54], [0.30, 0.22], [0.62, 0.13], [1, 0.09]],
  notch: [[0, 0.24], [0.13, 0.96], [0.28, 0.88], [0.45, 0.26], [0.54, 0.68], [0.74, 0.86], [0.90, 0.60], [1, 0.22]],
  saddle: [[0, 0.26], [0.13, 0.96], [0.32, 0.62], [0.50, 0.44], [0.68, 0.62], [0.87, 0.94], [1, 0.26]],
  plume: [[0, 0.16], [0.24, 0.42], [0.52, 0.72], [0.78, 0.98], [0.89, 1], [1, 0.48]],
  streamer: [[0, 0.42], [0.045, 1], [0.11, 0.34], [0.30, 0.18], [0.70, 0.14], [1, 0.11]],
  comb: [[0, 0.30], [0.12, 0.94], [0.32, 1], [0.58, 0.88], [0.82, 0.66], [1, 0.32]],
};
const shapeFns: Partial<Record<FinShape, (u: number) => number>> = {};
export const shapeH = (s: FinShape, u: number) => (shapeFns[s] ??= curve(SHAPES[s] ?? SHAPES.tri))(u);

/** Evaluate a runtime-synthesized continuous parametric fin outline (no static shape table). */
export function evalFinCurve(c: import('./types').FinCurveSpec, uRaw: number): number {
  const u = clamp(uRaw, 0, 1);
  const pk = clamp(c.peakU, 0.03, 0.97);
  let h: number;
  if (u <= pk) {
    const t = clamp(u / pk);
    const rise = Math.pow(t, clamp(c.leadExp, 0.22, 3.6));
    h = lerp(c.base0, 1, rise);
  } else {
    const t = clamp((1 - u) / (1 - pk));
    const fall = Math.pow(t, clamp(c.trailExp, 0.22, 3.6));
    h = lerp(c.base1, 1, fall);
  }
  if (c.arch) {
    // Fullness/concavity modulation across mid-base
    const env = Math.sin(Math.PI * u);
    h = clamp(h + c.arch * 0.34 * env * (1 - Math.abs(h - 0.55)), 0.04, 1.35);
  }
  if (c.lobeFreq && c.lobeAmp) {
    const wave = 0.5 + 0.5 * Math.cos(2 * Math.PI * (c.lobeFreq * u) + (c.lobePhase ?? 0));
    const env = smooth(0, 0.1, u) * smooth(1, 0.9, u);
    h *= 1 - c.lobeAmp * env * (1 - wave);
  }
  if (c.notchDepth && c.notchDepth > 0.01 && c.notchU !== undefined) {
    const w = Math.max(0.03, c.notchW ?? 0.11);
    const dip = Math.exp(-Math.pow((u - c.notchU) / w, 2));
    h *= 1 - clamp(c.notchDepth, 0, 0.9) * dip;
  }
  if (c.streamerAmp && c.streamerAmp > 0.01 && c.streamerU !== undefined) {
    const w = Math.max(0.015, c.streamerW ?? 0.045);
    const sp = Math.exp(-Math.pow((u - c.streamerU) / w, 2));
    h += c.streamerAmp * sp;
  }
  return Math.max(0.03, h);
}

const finHeight = (f: { shape: FinShape; curveSpec?: import('./types').FinCurveSpec }, u: number) =>
  f.curveSpec ? evalFinCurve(f.curveSpec, u) : shapeH(f.shape, u);
const PATTERN: Record<FinPattern, number> = { none: 0, spots: 1, leopard: 2, bands: 3, reticulate: 4, rayspots: 5, mosaic: 6, marble: 7, sunburst: 8, butterfly: 9, lace: 10 };
const Z = new THREE.Vector3(0, 0, 1);

interface Look {
  color?: string; tip?: string; mid?: string; alpha?: number; rays?: number; incise?: number; edge?: string;
  spots?: number; spotCol?: string; pattern?: FinPattern; fray?: number; solid?: boolean; root?: number;
  edgeWidth?: number; marks?: FinMark[]; ocellus?: FinOcellus; liv?: FinLivery; pig?: string; }

/** Fin material: membrane colours/rays/patterns + the body skin texture for the fleshy root blend */
export function finMaterial(ctx: Ctx, o: Look, joint?: Joint, withSkin = true) {
  const fs = ctx.sp.fins;
  const c = (x: string) => new THREE.Color(x);
  const solid = o.solid ?? false;
  const base = c(o.color ?? fs.color);
  const tip = c(o.tip ?? o.color ?? fs.tip ?? fs.color);
  const oc = o.ocellus;
  const look: FinLook = {
    rays: o.rays ?? 14, incise: o.incise ?? 0, membrane: solid ? 1 : (o.alpha ?? fs.alpha),
    base, mid: o.mid ? c(o.mid) : base.clone().lerp(tip, 0.5), tip,
    edge: c(o.edge ?? '#000'), edgeW: o.edge ? (o.edgeWidth ?? 0.065) : 0,
    spots: o.spots ?? 0, spotCol: c(o.spotCol ?? '#111'),
    pattern: PATTERN[o.pattern ?? (o.spots ? 'spots' : 'none')], fray: o.fray ?? 0,
    root: withSkin ? (o.root ?? 0.17) : 0,
    marks: (o.marks ?? []).slice(0, 3).map((m) => ({
      range: new THREE.Vector4(m.v0, m.v1, m.u0 ?? 0, m.u1 ?? 1), color: c(m.c),
    })),
    ocel: oc ? new THREE.Vector4(oc.u, oc.v, oc.r, 1) : undefined,
    ocelCol: oc ? c(oc.col ?? '#0c0d10') : undefined,
    ocelRing: oc ? c(oc.ring ?? '#f8f6ec') : undefined, }; if (o.liv) { const lv = o.liv; look.livA = new THREE.Vector4(lv.rayPig, lv.streak, lv.lobeEdge, lv.stripe); look.livB = new THREE.Vector4(lv.submargin, lv.basal, lv.wear, lv.seed); look.livC = new THREE.Vector4(lv.bands, lv.bandK, lv.stripeU, solid ? 0 : lv.clear); look.pig = c(o.pig ?? '#14110f'); }
  const m = patchMaterial(
    new THREE.MeshLambertMaterial({
      color: '#ffffff', map: withSkin ? ctx.skinTex : null,
      transparent: !solid, depthWrite: solid,
      side: withSkin ? THREE.FrontSide : THREE.DoubleSide,
    }),
    ctx.u, look, { joint, skin: withSkin ? ctx.skinLook : undefined },
  );
  ctx.track(m);
  return m;
}

/** Bind-space skin envelope used by the vertex shader as a contact stop during each stroke. */
function pairedEnvelope(ctx: Ctx) {
  const { model, L, u } = ctx;
  const w = 33, h = 17;
  const wasRaw = model.rawMode;
  model.rawMode = true;
  const x0 = model.local(0, 0, 0).x;
  const bent = model.bent;
  let s0 = model.sMin, s1 = 1, low = 0, high = 0, scale = 0;
  const S = 28, P = 12;
  const curved = bent ? Array.from({ length: (S + 1) * (P + 1) }, (_, i) => {
    const s = lerp(model.sMin, 1, Math.floor(i / (P + 1)) / S);
    const q = model.surface(s, Math.PI * (i % (P + 1)) / P);
    q.x = (x0 - q.x) / L;
    s0 = Math.min(s0, q.x); s1 = Math.max(s1, q.x);
    low = Math.min(low, q.y); high = Math.max(high, q.y); scale = Math.max(scale, q.z);
    return q;
  }) : null;
  if (!curved) {
    for (let x = 0; x < w; x++) {
      const s = lerp(s0, s1, x / (w - 1));
      low = Math.min(low, -model.bot(s) * L);
      high = Math.max(high, model.top(s) * L);
      scale = Math.max(scale, model.hw(s) * L);
    }
  }
  low -= 0.002 * L; high += 0.002 * L; scale = Math.max(0.005, scale * 1.28);
  const widths = new Float32Array(w * h);
  if (curved) {
    for (const q of curved) { q.x = (q.x - s0) * (w - 1) / (s1 - s0); q.y = (q.y - low) * (h - 1) / (high - low); }
    const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      const dx = b.x - a.x, dy = b.y - a.y, ex = c.x - a.x, ey = c.y - a.y;
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-8) return;
      const minX = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) - 1e-6)), maxX = Math.min(w - 1, Math.floor(Math.max(a.x, b.x, c.x) + 1e-6));
      const minY = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y) - 1e-6)), maxY = Math.min(h - 1, Math.floor(Math.max(a.y, b.y, c.y) + 1e-6));
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const j = ((x - a.x) * ey - (y - a.y) * ex) / det;
        const k = (dx * (y - a.y) - dy * (x - a.x)) / det;
        if (j >= -1e-6 && k >= -1e-6 && j + k <= 1 + 1e-6) {
          const id = y * w + x;
          widths[id] = Math.max(widths[id], a.z * (1 - j - k) + b.z * j + c.z * k);
        }
      }
    };
    for (let s = 0; s < S; s++) for (let p = 0; p < P; p++) {
      const a = s * (P + 1) + p, b = a + 1, c = a + P + 1, d = c + 1;
      triangle(curved[a], curved[b], curved[c]); triangle(curved[b], curved[d], curved[c]);
    }
  } else for (let y = 0; y < h; y++) {
    const ySL = lerp(low, high, y / (h - 1)) / L;
    for (let x = 0; x < w; x++) widths[y * w + x] = model.skinWidthAt(lerp(s0, s1, x / (w - 1)), ySL) * L;
  }
  model.rawMode = wasRaw;
  const bytes = new Uint8Array(w * h * 4);
  for (let i = 0; i < widths.length; i++) {
    const code = Math.round(clamp(widths[i] / scale) * 65025);
    bytes[i * 4] = Math.floor(code / 255); bytes[i * 4 + 1] = code % 255; bytes[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(bytes, w, h);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  u.uPairMap.value = tex;
  u.uPairRange.value.set(s0, 1 / (s1 - s0), low, 1 / (high - low));
  u.uPairSize.value.set(w, h, scale);
  ctx.track(tex);
  return (p: THREE.Vector3) => {
    const x = ((x0 - p.x) / L - s0) * (w - 1) / (s1 - s0), y = (p.y - low) * (h - 1) / (high - low);
    if (x <= 0 || x >= w - 1 || y <= 0 || y >= h - 1) return 0;
    const ix = Math.floor(x), iy = Math.floor(y), i = iy * w + ix;
    return lerp(lerp(widths[i], widths[i + 1], x - ix), lerp(widths[i + w], widths[i + w + 1], x - ix), y - iy);
  };
}

export function buildFins(ctx: Ctx) {
  const { sp, model, L, addMesh } = ctx;
  const fs = sp.fins;
  const labriform = sp.swim.mode === 'labriform';
  const finSpots = sp.color.layers?.some((l) => l.k === 'spots' && (l.h1 ?? 1) > 0.3 && l.n > 40) ? 3 : 0;
  const isSpiny = (f: MedianFin) => f.shape === 'spiny' || f.shape === 'comb' || (f.incise ?? 0) >= 0.22;
  const hasSpinyDorsal = (fs.dorsal ?? []).some(isSpiny); // one chromatophore habit for the whole animal: the tail genome also tones the other fins
  const tg = tailGenome(sp, ctx.seed, fs.caudal, sp.skin.kind === 'placoid'); const pigOf = (finCol?: string, spotCol?: string) => { if (spotCol) return spotCol; const fc = new THREE.Color(finCol ?? fs.color); const hsl = { h: 0, s: 0, l: 0 }; fc.getHSL(hsl); // black fins carry pale leucophore marks, every other fin the melanin of the animal's back
  if (hsl.l < 0.12) return '#' + fc.clone().lerp(new THREE.Color('#cfd6d8'), 0.3).getHexString(); return '#' + new THREE.Color(sp.color.top).lerp(fc, 0.35).multiplyScalar(0.3).getHexString(); };
  const spineMat = (color: string | undefined, joint: Joint) => {
    const baseCol = new THREE.Color(color ?? fs.color).lerp(new THREE.Color('#f0eadb'), 0.26);
    const m = patchMaterial(
      new THREE.MeshPhysicalMaterial({
        color: baseCol,
        roughness: 0.28,
        clearcoat: 0.52,
        clearcoatRoughness: 0.2,
      }),
      ctx.u,
      undefined,
      { joint },
    );
    ctx.track(m);
    return m;
  };

  // ── 1. median fins: muscular pterygiophore fillet welded to skin, reclining rays, slender heteracanth spines ──
  let finIdx = 0;
  const median = (f: MedianFin, side: 1 | -1, leadSpines = 0) => {
    const idx = finIdx++;
    const squami = f.shape === 'squami';
    const sw = (f.sweep ?? (f.shape === 'shark' ? 28 : f.shape === 'falcate' || f.shape === 'marlin' || f.shape === 'scythe' ? 30 : squami ? 18 : f.shape === 'spiny' || f.shape === 'comb' ? 16 : 14)) * DEG;
    const bendBack = f.curve ?? (f.shape === 'falcate' || f.shape === 'marlin' || f.shape === 'scythe' || f.shape === 'streamer' || f.shape === 'veil' || f.shape === 'flag' || f.shape === 'pennant' ? 0.30 : f.shape === 'shark' || squami ? 0.20 : 0.15);
    const cart = f.shape === 'shark' || f.shape === 'adipose' || ((f.foil ?? 0) >= 1 && f.rays === 0);
    const lobe = f.shape === 'lobe';
    const spiny = isSpiny(f);
    const sail = f.shape === 'sail' || f.shape === 'marlin' || f.shape === 'flag' || f.shape === 'streamer';
    const sheath = f.sheath ?? (cart ? 0.30 : lobe ? 0.35 : squami ? 0.34 : sail ? 0.19 : 0.18);
    const lenS = Math.max(0.004, f.s1 - f.s0);
    // `spines` on a spiny fin is its spine count; on a soft fin (a perciform anal fin with II–IV spines) it is only the
    // number of LEADING spines. Reading that as the total ray count built whole fins from two giant rays: a smooth,
    // ray-less bag hanging under the belly.
    const autoRays = clamp(Math.round(lenS * (spiny ? 46 : 58)), 4, 38); const leadOnly = !spiny && f.spines !== undefined && f.spines <= 4; if (leadOnly) leadSpines = Math.max(leadSpines, f.spines!); const rays = cart ? 0 : Math.round(leadOnly ? Math.max(f.rays ?? autoRays, f.spines! + 3) : (f.spines ?? f.rays ?? autoRays));
    // Natural progressive ray inclination: anterior rays stand prouder, posterior rays recline smoothly toward the peduncle
    const sw0 = sw * 0.76;
    const sw1 = Math.min(64 * DEG, Math.max(sw * 1.38, sw + (cart ? 8 : 15) * DEG));
    const softRear = !cart && !spiny && !['marlin', 'scythe', 'streamer'].includes(f.shape);
    const ornate = sp.swim.mode === 'ornate';
    const ruf = clamp(f.curveSpec?.ruffle ?? (ornate && (f.shape === 'veil' || f.shape === 'plume') ? 0.32 : 0));
    const rufFreq = f.curveSpec?.ruffleFreq ?? 5.5;
    const mid = (uu: number, vv: number): ShellSample => {
      const s = lerp(f.s0, f.s1, uu);
      const B = model.local(s, side > 0 ? model.top(s) : -model.bot(s), 0);
      const fr = model.frame(s);
      const a = lerp(sw0, sw1, Math.pow(uu, 1.12));
      const dir = fr.N.clone().multiplyScalar(side * Math.cos(a)).addScaledVector(fr.T, Math.sin(a));
      const H = f.h * finHeight(f, uu) * L;
      // Soft-rayed posterior fin lobes sweep organically backward over the peduncle (fuller silk curtain on show fishes)
      const rearGain = squami ? 0.34 : ornate && softRear ? 0.26 : softRear ? 0.11 : 0;
      const rearCurtain = rearGain * Math.pow(smooth(0.52, 1, uu), 1.30) * Math.sin(Math.PI * Math.pow(clamp(vv), 0.72)) * H;
      const rise = vv * lerp(0.18, 1, smooth(0, cart || sail ? 0.20 : 0.15, vv));
      const p = B.addScaledVector(dir, rise * H).addScaledVector(fr.T, bendBack * vv * vv * H + rearCurtain);
      if (ruf > 0.01) {
        // Lush 3D pleated silk ruffling along the outer margin of ornamental dorsal & anal curtains
        const rEnv = Math.pow(smooth(0.28, 1, vv), 1.65) * Math.sin(Math.PI * clamp(uu));
        const wave = Math.sin(Math.PI * 2 * rufFreq * uu + idx * 1.7) + 0.42 * Math.sin(Math.PI * 2 * (rufFreq * 1.9 + 1) * uu + 0.9);
        p.z += ruf * H * 0.11 * rEnv * wave;
      }
      return { p, n: Z };
    };
    const rootPhiAt = (uu: number, tSL: number) => {
      const s = lerp(f.s0, f.s1, uu);
      return model.phiAtZ(s, Math.min(tSL, model.hw(s) * 0.92), side > 0);
    };
    const tRoot = (uu: number) => {
      const s = lerp(f.s0, f.s1, uu);
      const k = cart ? 0.30 : lobe ? 0.37 : sail ? 0.22 : 0.26;
      const cap = cart ? 0.098 : sail ? 0.074 : lobe ? 0.19 : 0.14;
      // absolute anatomical bound: the pterygiophore fillet of a tall fin on a deep body is still a thin wedge,
      // not a slab several percent of the body length thick
      return Math.min(model.hw(s) * k, f.h * cap, lenS * 0.125, cart ? 0.03 : lobe ? 0.02 : 0.0115) * L * Math.pow(Math.sin(Math.PI * clamp(uu)), 0.55); }; const filletV = cart || sail ? 0.22 : lobe ? 0.42 : 0.25;
    const thick = (uu: number, vv: number) => {
      const closeU = Math.pow(Math.max(0, Math.sin(Math.PI * uu)), 0.58);
      const blade = 1 - smooth(0.76, 1, vv);
      const root = tRoot(uu) * Math.pow(1 - smooth(0, filletV, vv), 1.65);
      if (cart) {
        // NACA-like hydrofoil thickness distribution along shark/adipose chord (rounded leading edge, sharp trailing edge)
        const chord = 1.56 * Math.sqrt(Math.max(0, uu)) * Math.pow(Math.max(0, 1 - uu), 1.28);
        const gauge = Math.min(f.h * 0.064, lenS * 0.045) * clamp(f.foil ?? 1, 0.55, 1.45);
        const core = L * gauge * chord * smooth(0, filletV, vv) * Math.pow(1 - vv, 1.02);
        return (root + core) * blade;
      }
      return (root + L * (sail ? 0.00046 : 0.00076) * closeU * smooth(0, filletV, vv)) * blade;
    };
    const projectSide = (uu: number, q: THREE.Vector3, sgn: 1 | -1) => {
      const s = model.bent ? lerp(f.s0, f.s1, uu) : clamp(0.5 - q.x / L, model.sMin + 0.0001, 0.999);
      const p0 = model.phiAtZ(s, Math.min(Math.abs(q.z) / L, model.hw(s) * 0.89), side > 0);
      return { s, phi: sgn > 0 ? p0 : 2 * Math.PI - p0 };
    };
    const finlet = lenS < 0.032 && f.h < 0.04;
    const spacing = (lenS * L) / Math.max(1, rays);
    const medNU = finlet ? 6 : clamp((rays || 12) * 2, 16, ruf > 0.15 ? 48 : 38);
    const medNV = finlet ? 4 : (ruf > 0.15 ? 9 : 7);
    // Pre-cache per-column root phi, pose, normal & root fillet offset ONCE per column
    const posePos: ReturnType<typeof model.poseAt>[] = new Array(medNU + 1);
    const poseNeg: ReturnType<typeof model.poseAt>[] = new Array(medNU + 1);
    const rootPh = new Float64Array(medNU + 1);
    const rootNPos: (THREE.Vector3 | null)[] = new Array(medNU + 1);
    const rootPPos: (THREE.Vector3 | null)[] = new Array(medNU + 1);
    for (let ci = 0; ci <= medNU; ci++) {
      const cu = ci / medNU, cs0 = lerp(f.s0, f.s1, cu), t0 = tRoot(cu) / L, cph = rootPhiAt(cu, t0);
      rootPh[ci] = cph;
      const p0 = model.poseAt(cs0, cph);
      posePos[ci] = p0;
      poseNeg[ci] = { ...p0, uv: [p0.uv[0], 1 - p0.uv[1]] };
      if (t0 >= 1e-5) {
        const n = model.normalAt(cs0, cph);
        rootNPos[ci] = n;
        rootPPos[ci] = model.surface(cs0, cph).addScaledVector(n, -0.00035 * L);
      } else {
        rootNPos[ci] = null; rootPPos[ci] = null;
      }
    }
    const g = finShell({
      nu: medNU, nv: medNV, rays, vPow: 1.48, mid, thick, sealSides: true,
      ridge: Math.min(0.14 * spacing, f.h * L * 0.024, 0.0022 * L) * (spiny ? 1.15 : 1),
      pleat: Math.min((spiny ? 0.16 : ruf > 0.15 ? 0.15 : 0.11) * spacing, (ruf > 0.15 ? 0.0045 : 0.0032) * L),
      shape: (uu, vv, sgn, q) => {
        if (vv >= filletV) return q;
        const at = projectSide(uu, q, sgn);
        const S = model.surface(at.s, at.phi);
        const base = model.local(at.s, side > 0 ? model.top(at.s) : -model.bot(at.s), 0);
        return q.addScaledVector(S.sub(base).setZ(0), 1 - smooth(0, filletV, vv));
      },
      root: (uu, sgn) => {
        const ci = Math.round(uu * medNU);
        const rp = rootPPos[ci], rn = rootNPos[ci];
        if (!rp || !rn) return null;
        if (sgn > 0) return { p: rp, n: rn };
        return { p: new THREE.Vector3(rp.x, rp.y, -rp.z), n: new THREE.Vector3(rn.x, rn.y, -rn.z) };
      },
      uv: (uu, vv, sgn) => {
        const ci = Math.round(uu * medNU);
        const tip = side > 0 ? (sgn > 0 ? 0.015 : 2 * Math.PI - 0.015) : Math.PI;
        const sU = model.uOf(lerp(f.s0, f.s1, uu));
        const rPhi = sgn > 0 ? rootPh[ci] : 2 * Math.PI - rootPh[ci];
        return [sU, lerp(rPhi, tip, smooth(0, Math.max(0.2, sheath), vv)) / (2 * Math.PI)];
      },
      pose: (uu, _vv, sgn) => {
        const idxU = Math.round(uu * medNU);
        return sgn > 0 ? posePos[idxU] : poseNeg[idxU];
      },
      weight: (_u, vv) => Math.pow(clamp(vv), lerp(1.25, 1.65, smooth(0.2, 0.65, sheath))),
      kind: 1, side: 0,
    });
    const joint: Joint = { kind: 1, amp: f.h * (spiny ? 0.065 : cart ? 0.028 : squami ? 0.11 : 0.15), freq: 5.2, phase: idx * 1.37 };
    addMesh(g, finMaterial(ctx, { ...f, rays, solid: cart, spots: f.spots ?? finSpots, root: sheath, liv: finLivery(tg.liv, 'median', f, idx), pig: pigOf(f.color, f.spotCol) }, joint), cart ? 2 : 4, true).name = `fin:${side > 0 ? 'dorsal' : 'anal'}:${idx}`;

    // Slender, sharp, curved heteracanth bony spines aligned exactly with ray centers uI = (i + 0.5) / rays
    const nSp = spiny ? rays : Math.min(leadSpines, rays);
    if (nSp > 0) {
      const parts: THREE.BufferGeometry[] = [];
      const r0 = clamp(0.145 * spacing, 0.00072 * L, 0.0036 * L);
      const K = 6;
      const tipExt = f.shape === 'comb' ? 1.055 : 1.028;
      for (let i = 0; i < nSp; i++) {
        const uI = (i + 0.5) / rays;
        const p1 = mid(uI, 1).p, p9 = mid(uI, 0.9).p;
        const rr = r0 * (1.12 - 0.28 * (i / Math.max(1, nSp)));
        const hetSign = i % 2 === 0 ? 1 : -1;
        const pts = Array.from({ length: K + 1 }, (_, k) => {
          const vk = (k / K) * tipExt;
          const pt = vk <= 1 ? mid(uI, vk).p : p1.clone().add(p1.clone().sub(p9).multiplyScalar((vk - 1) / 0.1));
          // Subtle perciform heteracanth spine offset so consecutive spines fold side-by-side naturally
          pt.z += hetSign * rr * 0.22 * smooth(0.15, 0.85, k / K);
          return pt;
        });
        const sUV = model.uOf(lerp(f.s0, f.s1, uI));
        parts.push(tubeAlong(pts, (k) => rr * Math.pow(1 - k / K, 1.18) + 0.00012 * L * (1 - k / K), 8,
          (k) => ({ fin: [Math.pow(clamp((k / K) * tipExt), 1.28), uI, Math.min(1, (k / K) * tipExt), 1], uv: [sUV, side > 0 ? 0.004 : 0.5] })));
      }
      addMesh(mergeGeometries(parts), spineMat(f.color, joint), 3, true);
      parts.forEach((p) => p.dispose());
    }
  };
  for (const f of fs.dorsal ?? []) median(f, 1);
  (fs.anal ?? []).forEach((f, i) => median(f, -1, i === 0 && hasSpinyDorsal && !isSpiny(f) ? 3 : 0));
  if (fs.finlets) {
    const fl = fs.finlets;
    const flGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < fl.n; i++) {
      const s0 = lerp(fl.s0, fl.s1, i / Math.max(1, fl.n - 1));
      const w = ((fl.s1 - fl.s0) / fl.n) * 0.76;
      const s1 = s0 + w;
      for (const sd of [1, -1] as const) {
        const midFl = (uu: number, vv: number): ShellSample => {
          const s = lerp(s0, s1, uu);
          const B = model.local(s, sd > 0 ? model.top(s) : -model.bot(s), 0);
          const fr = model.frame(s);
          const a = lerp(30 * DEG, 54 * DEG, uu);
          const dir = fr.N.clone().multiplyScalar(sd * Math.cos(a)).addScaledVector(fr.T, Math.sin(a));
          const H = fl.h * shapeH('falcate', uu) * L;
          const rise = vv * lerp(0.18, 1, smooth(0, 0.16, vv));
          return { p: B.addScaledVector(dir, rise * H).addScaledVector(fr.T, 0.28 * vv * vv * H), n: Z };
        };
        const tRootFl = (uu: number) => {
          const s = lerp(s0, s1, uu);
          return Math.min(model.hw(s) * 0.24, fl.h * 0.14, w * 0.12) * L * Math.pow(Math.sin(Math.PI * clamp(uu)), 0.55);
        };
        flGeos.push(finShell({
          nu: 7, nv: 5, rays: 4, vPow: 1.4, mid: midFl, sealSides: true,
          thick: (uu, vv) => (tRootFl(uu) * Math.pow(1 - smooth(0, 0.24, vv), 1.65) + L * 0.00045 * Math.sin(Math.PI * uu)) * (1 - smooth(0.76, 1, vv)),
          ridge: 0.0005 * L, pleat: 0.0004 * L,
          root: (uu, sgn) => {
            const t = tRootFl(uu) / L;
            if (t < 1e-5) return null;
            const s = lerp(s0, s1, uu);
            const ph = model.phiAtZ(s, Math.min(t, model.hw(s) * 0.9), sd > 0);
            const phi = sgn > 0 ? ph : 2 * Math.PI - ph;
            const n = model.normalAt(s, phi);
            return { p: model.surface(s, phi).addScaledVector(n, -0.0003 * L), n };
          },
          uv: (uu, _vv, sgn) => {
            const s = lerp(s0, s1, uu);
            return [model.uOf(s), sd > 0 ? (sgn > 0 ? 0.01 : 0.99) : 0.5];
          },
          weight: (_u, vv) => Math.pow(clamp(vv), 1.3),
          kind: 1, side: 0,
        }));
      }
    }
    if (flGeos.length) {
      const flJoint: Joint = { kind: 1, amp: fl.h * 0.14, freq: 6.2, phase: 0.8 };
      const flMat = finMaterial(ctx, { color: fl.color, rays: 4, alpha: 0.94, root: 0.16 }, flJoint);
      addMesh(mergeGeometries(flGeos), flMat, 4, true).name = 'fin:finlets';
      flGeos.forEach((g) => g.dispose());
    }
  }

  // ── 2. caudal fin: hypural fan radiation, procurrent wrist fillet, rounded hydrodynamic lobe tips ──
  const caudal = (cs: CaudalSpec) => {
    if (cs.span <= 0.01 || cs.type === 'none') return;
    const len = cs.len ?? cs.span * 0.6;
    const cc = cs.curve;
    // Guard against out-of-range `up` values so lobes are always anatomically proportioned
    const up = cc
      ? clamp(cc.up, 0.20, 0.84)
      : (cs.up !== undefined && cs.up <= 1.15
        ? clamp(cs.up, 0.25, 0.82)
        : (cs.type === 'hetero' ? 0.70 : cs.type === 'hypo' ? 0.44 : 0.5));
    const D: Record<string, { fork: number; p: number; lu: number; ld: number; tuft?: number }> = {
      forked: { fork: 0.38, p: 1.45, lu: 1, ld: 1 },
      lunate: { fork: 0.16, p: 1.08, lu: 1.04, ld: 1.04 },
      emarginate: { fork: 0.80, p: 1.65, lu: 1, ld: 1 },
      truncate: { fork: 0.96, p: 2.2, lu: 1, ld: 1 },
      rounded: { fork: 1, p: 2, lu: 0.52, ld: 0.52 },
      pointed: { fork: 1, p: 1, lu: 0.08, ld: 0.08 },
      hetero: { fork: 0.28, p: 1.2, lu: 1, ld: 0.46 },
      diphy: { fork: 0.8, p: 2, lu: 0.45, ld: 0.45, tuft: 0.45 },
      halfmoon: { fork: 1, p: 2.8, lu: 0.86, ld: 0.86 },
      lyre: { fork: 0.34, p: 1.35, lu: 1.08, ld: 1.08 },
      delta: { fork: 1, p: 1, lu: 1, ld: 1 },
      swallow: { fork: 0.22, p: 0.92, lu: 1.48, ld: 1.48 },
      hypo: { fork: 0.32, p: 1.18, lu: 0.78, ld: 1.38 },
      trilobe: { fork: 0.78, p: 2, lu: 0.52, ld: 0.52, tuft: 0.58 },
    };
    const d = D[cs.type] ?? D.forked;
    const lu = cc ? cc.lenUp : (cs.lenUp ?? d.lu * len);
    const ld = cc ? cc.lenDn : (cs.lenDn ?? d.ld * len);
    const lc = cc ? cc.lenMid : ((cs.fork ?? d.fork) * len);
    const cart = sp.skin.kind === 'placoid';
    const rays = cart ? 0 : (cs.rays ?? 20);
    tg.liv.stripeU = up; // fan tails bulge outward along their leading rays, forked and lunate lobes sweep back in a concave scythe
    const convex = !cart && (cc ? (cc.convex ?? 0.5) > 0.45 : ['rounded', 'truncate', 'emarginate', 'spade', 'delta', 'halfmoon', 'veil', 'crown', 'double', 'doubleEm', 'trilobe', 'diphy'].includes(cs.type));
    const flowing = cc ? !!cc.flowing || (cs.fray ?? 0) > 0.3 : (cs.type === 'delta' || cs.type === 'halfmoon' || cs.type === 'veil' || cs.type === 'crown' || cs.type === 'double' || (cs.fray ?? 0) > 0.3);
    const rufC = clamp(cc?.ruffle ?? 0);
    const rufFreqC = cc?.ruffleFreq ?? 6.5;
    const flareC = clamp(cc?.flare ?? 0);
    // Procurrent fin rays sweep smoothly forward onto the dorsal & ventral caudal peduncle margins
    const proSweep = cart ? (cs.type === 'hetero' ? 0.042 : 0.022) : 0.046;
    const sbAt = (uu: number) => 1 - proSweep * Math.pow(Math.max(0, 1 - Math.min(uu, 1 - uu) / 0.19), 1.75);
    const NU = clamp((rays || 16) * 2, 26, rufC > 0.2 ? 52 : 42), NV = rufC > 0.2 ? 9 : 7;
    const cache = Array.from({ length: NU + 1 }, (_, i) => {
      const uu = i / NU, sb = sbAt(uu);
      const yb = lerp(model.top(sb), -model.bot(sb), uu) * 0.985;
