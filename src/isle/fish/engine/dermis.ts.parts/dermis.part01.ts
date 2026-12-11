// ─────────────────────────────────────────────────────────────────────────────
//  DERMIS · skin outgrowths grown out of the living integument.
//
//  Cirri, leafy flaps, filaments, papilla warts, bony tubercles and dermal prickles are not objects glued onto
//  the fish: each one is the skin itself drawn out into an appendage.
//
//   1. PLACEMENT – blue-noise (Mitchell best-candidate) on the true 3D skin, area-weighted, optionally clumped
//      into patches by a smooth noise field; anatomical sites (brow, jaw fringe, nape, ridge, flank, belly…) are
//      resolved against the real head. Outgrowths keep clear of the eyes, the mouth seam, the free margin of
//      the gill cover and the fin bases, and of each other (one shared occupancy list for all fields).
//   2. ROOT – the root ring is solved in the skin's own (s, φ) parameter space, so every root vertex lies
//      exactly on the analytic body surface and carries the body's UV, normal and jaw / plasticity / gill pose
//      (the outgrowth opens with the mouth and rides on the breathing gill cover).
//   3. FILLET – a concave skirt flows from the root ring into the shaft (exponential flare), with the root normals
//      welded to the body normals: no seam, no gap, no hard edge.
//   4. SHAFT – a swept, tapering cross-section along a curved centreline: rounded tips, flattened leaf blades
//      with scalloped margins, lumpy papillae, sharp spinules with elongated bases; cirri branch like antlers.
//   5. PIGMENT – the outgrowth keeps the UV of its root, so it carries the skin's own pattern; vertex colours
//      (relative to the painted texel under the root) shade it toward translucent tips, ring bands and a soft
//      occlusion crease at the junction.
//   6. MOTION – soft outgrowths drift in the water and stream back with the swim (vertex shader, aFin.w = 0.3);
//      the weight is zero across the fillet so the junction never opens.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from '../three';
import { mergeGeometries } from '../three';
import type { Ctx } from './ctx';
import type { BodyModel } from './model';
import type { Species, TagField, TagForm, TagKind } from './types';
import { clamp, lerp, rng, smooth } from './math';
import { faceOut, grid, type C3, type Q4 } from './geom';

const PI = Math.PI, PI2 = Math.PI * 2;
const Z4: Q4 = [0, 0, 0, 0];

interface KindSpec {
  r: number; lean: number; curl: number; sway: number; flat: number; fringe: number;
  N: number; R: number; flare: number; tF: number; sink: number; tip: number; base: [number, number];
}
/** per-kind defaults: base radius / len, lean (deg), curl, sway, flattening, fringe, mesh resolution, fillet */
const KIND: Record<TagKind, KindSpec> = {
  cirrus: { r: 0.1, lean: 20, curl: 0.22, sway: 0.75, flat: 0.42, fringe: 0.3, N: 9, R: 18, flare: 2.0, tF: 0.18, sink: 0.35, tip: 1.1, base: [1, 1] },
  filament: { r: 0.055, lean: 30, curl: 0.4, sway: 1, flat: 0, fringe: 0, N: 6, R: 20, flare: 2.4, tF: 0.12, sink: 0.4, tip: 1.1, base: [1, 1] },
  flap: { r: 0.33, lean: 36, curl: 0.2, sway: 0.5, flat: 0.86, fringe: 0.5, N: 16, R: 24, flare: 1.3, tF: 0.2, sink: 0.25, tip: 0.93, base: [1, 0.5] },
  wart: { r: 1.55, lean: 0, curl: 0, sway: 0, flat: 0, fringe: 0.25, N: 14, R: 10, flare: 1.5, tF: 0.42, sink: 0.34, tip: 1.03, base: [1, 1] },
  tubercle: { r: 0.62, lean: 8, curl: 0, sway: 0, flat: 0, fringe: 0, N: 10, R: 9, flare: 1.6, tF: 0.28, sink: 0.15, tip: 1.1, base: [1, 1] },
  prickle: { r: 0.17, lean: 63, curl: 0.05, sway: 0, flat: 0, fringe: 0, N: 8, R: 10, flare: 1.9, tF: 0.2, sink: 0.25, tip: 1.38, base: [1, 1.6] },
};
const roundTip = (t: number, t1: number) => (t <= t1 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - t1) / (1 - t1)) ** 2)));
/** cross-section radius along the shaft, as a fraction of the base radius */
const PROFILE: Record<TagKind, (t: number) => number> = {
  cirrus: (t) => Math.pow(1 - 0.78 * t, 1.05) * roundTip(t, 0.9),
  filament: (t) => (1 - 0.82 * t) * roundTip(t, 0.95),
  flap: (t) => (0.4 + 0.6 * Math.pow(Math.sin(PI * (0.16 + 0.8 * t)), 0.75)) * roundTip(t, 0.86),
  wart: (t) => Math.pow(Math.max(0, 1 - t * t), 0.62),
  tubercle: (t) => (1 - 0.4 * t) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 4))),
  prickle: (t) => Math.pow(1 - t, 1.2),
};

/** every outgrowth field of a species: explicit tags + the legacy `spines` and `cirri` switches */
export function tagFields(sp: Species): TagField[] {
  const out = [...(sp.tags ?? [])];
  if (sp.spines && !out.some((f) => f.kind === 'prickle')) {
    out.push({ kind: 'prickle', n: sp.spines.n, len: sp.spines.len, site: 'body', c: sp.spines.c, lean: sp.spines.len > 0.03 ? 56 : 66, jitter: 0.3, r: 0.15 });
  }
  if (sp.cirri && !out.some((f) => f.site === 'brow')) out.push({ kind: 'cirrus', n: 2, len: 0.05, site: 'brow', branch: 0.65, sym: true, lean: 6 });
  return out;
}

// smooth value noise for clumping
const hash = (x: number, y: number, s: number) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };
const vnoise = (x: number, y: number, s: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
};

interface Site { s: number; phi: number; size: number; r0: number; key: number }
interface Occ { p: THREE.Vector3; r: number }

/** the painted albedo under any skin point (downsampled once), for colours relative to the real pigment */
function texSampler(tex: THREE.Texture): ((u: number, v: number) => C3) | null {
  try {
    const im = tex.image as HTMLCanvasElement;
    if (!im || !im.width) return null;
    const W = 64, H = Math.max(8, Math.round((64 * im.height) / im.width));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null;
    if (!g) return null;
    g.drawImage(im, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    return (u, v) => {
      const x = clamp(Math.floor(u * W), 0, W - 1), y = clamp(Math.floor((1 - v) * H), 0, H - 1), q = (y * W + x) * 4;
      return [d[q] / 255, d[q + 1] / 255, d[q + 2] / 255];
    };
  } catch { return null; }
}
const srgb = (c: string): C3 => { const k = new THREE.Color(c); k.convertLinearToSRGB(); return [k.r, k.g, k.b]; };
const ratio = (a: C3, b: C3): C3 => [0, 1, 2].map((i) => clamp(a[i] / Math.max(0.05, b[i]), 0.22, 3.4)) as C3;
const mixC = (a: C3, b: C3, t: number): C3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** placement statistics of the last build (QA tools and the field guide) */
export const DERMIS_STATS: { kind: TagKind; site: string; want: number; placed: number }[] = [];
export function buildDermis(ctx: Ctx) {
  DERMIS_STATS.length = 0;
  const { sp, model, L, seed, addMesh } = ctx;
  const fields = tagFields(sp);
  if (!fields.length) return;
  const geos: THREE.BufferGeometry[] = [];
  const occ: Occ[] = [];
  const sample = texSampler(ctx.skinTex);
  const roots: { s: number; phi: number; r: number; kind: TagKind }[] = [];
  let budget = 220; // crisp silhouette outgrowths (fine surface pebble/granulation runs procedurally on the GPU)
  fields.forEach((f, fi) => {
    const R = rng(((seed * 7919) ^ (fi * 104729) ^ ((f.seed ?? 0) * 2654435761)) >>> 0 || 1);
    const cap = f.kind === 'wart' || f.kind === 'tubercle' ? Math.min(f.n, 90) : f.kind === 'prickle' ? Math.min(f.n, 130) : f.n;
    const sites = place(f, sp, model, L, R, occ, Math.min(cap, budget));
    budget -= sites.length;
    DERMIS_STATS.push({ kind: f.kind, site: f.site ?? (f.rows ? 'rows' : 'region'), want: f.n, placed: sites.length });
    for (const st of sites) {
      try { geos.push(...grow(f, st, model, L, sample)); roots.push({ s: st.s, phi: st.phi, r: st.r0, kind: f.kind }); } catch { /* a degenerate footprint is simply skipped */ }
    }
  });
  groundRoots(ctx.skinTex, model, roots);
  if (!geos.length) return;
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) return;
  addMesh(merged, ctx.tagMat, 2, true).name = 'dermis';
}

/**
 * Contact shading: an outgrowth shades the skin it rises from and sits in a slight pigmented crease. The soft
 * occlusion is painted into the albedo under every root, so nothing looks glued on top of the fish.
 */
function groundRoots(tex: THREE.Texture, model: BodyModel, roots: { s: number; phi: number; r: number; kind: TagKind }[]) {
  try {
    const cv = tex.image as HTMLCanvasElement;
    if (!roots.length || !cv || typeof cv.getContext !== 'function') return;
    const g = cv.getContext('2d');
    if (!g) return;
    const W = cv.width, H = cv.height, span = 1 - model.sMin;
    g.save();
    g.globalCompositeOperation = 'multiply';
    const grSoft = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grSoft.addColorStop(0, 'rgba(128,112,104,0)'); grSoft.addColorStop(0.42, 'rgba(128,112,104,0)');
    grSoft.addColorStop(0.62, 'rgba(92,74,66,0.28)'); grSoft.addColorStop(1, 'rgba(128,112,104,0)');
    g.fillStyle = grSoft;
    for (const q of roots) {
      const u0 = model.uOf(q.s), v0 = q.phi / PI2;
      const hp = model.halfPerim(clamp(q.s, model.sMin + 0.002, 0.999));
      const k = q.kind === 'wart' || q.kind === 'tubercle' ? 1.7 : q.kind === 'prickle' ? 1.6 : 2.1;
      const rx = Math.max(1.2, ((q.r * k) / span) * W), ry = Math.max(1.2, ((q.r * k) / (2 * Math.max(hp, 0.004))) * H);
      g.setTransform(rx, 0, 0, Math.min(ry, H * 0.2), u0 * W, (1 - v0) * H);
      g.beginPath(); g.arc(0, 0, 1, 0, PI2); g.fill();
    }
    g.restore();
    tex.needsUpdate = true;
  } catch { /* shading is cosmetic */ }
}

// ── 1. PLACEMENT ────────────────────────────────────────────────────────────
function place(f: TagField, sp: Species, model: BodyModel, L: number, R: () => number, occ: Occ[], n: number): Site[] {
  const K = KIND[f.kind], e = sp.eye, HL = sp.HL;
  const hp = (s: number) => model.halfPerim(clamp(s, model.sMin + 0.002, 0.999));
  const hEye = e.d > 0 ? model.phiAtY(e.s, model.normY(e.s, model.eyeYn)) / PI : 0.3;
  let reg = { s0: 0.03, s1: 0.965, h0: 0, h1: 1 };
  switch (f.site) {
    case 'brow': { const dh = (e.d * 0.6) / Math.max(1e-3, hp(e.s)); reg = { s0: e.s - e.d * 0.35, s1: e.s + e.d * 0.35, h0: Math.max(0, hEye - dh - 0.1), h1: Math.max(0.02, hEye - dh + 0.01) }; break; }
    case 'head': reg = { s0: 0.015, s1: HL * 1.02, h0: 0, h1: 0.92 }; break;
    case 'nape': reg = { s0: HL * 0.55, s1: HL * 1.45, h0: 0, h1: 0.32 }; break;
    case 'ridge': reg = { s0: HL * 0.8, s1: 0.95, h0: 0, h1: 0.1 }; break;
    case 'flank': reg = { s0: HL * 0.9, s1: 0.94, h0: 0.14, h1: 0.78 }; break;
    case 'belly': reg = { s0: HL * 0.7, s1: 0.86, h0: 0.58, h1: 1 }; break;
    case 'tail': reg = { s0: 0.62, s1: 0.96, h0: 0, h1: 1 }; break;
    case 'lateral': reg = { s0: HL, s1: 0.95, h0: 0.36, h1: 0.52 }; break;
    default: break;
  }
  reg = { s0: f.s0 ?? reg.s0, s1: f.s1 ?? reg.s1, h0: f.h0 ?? reg.h0, h1: f.h1 ?? reg.h1 };
  reg.s0 = clamp(reg.s0, Math.max(0.01, model.sMin + 0.01), 0.97); reg.s1 = clamp(reg.s1, reg.s0 + 0.005, 0.975);
  reg.h0 = clamp(reg.h0, 0, 1); reg.h1 = clamp(reg.h1, reg.h0 + 0.01, 1);
  let hpMax = 1e-4, hpBody = 1e-4;
  for (let i = 0; i <= 24; i++) { hpMax = Math.max(hpMax, hp(lerp(reg.s0, reg.s1, i / 24))); hpBody = Math.max(hpBody, hp(0.04 + 0.9 * i / 24)); }
  const jaw = model.hasJaw();
  const eyeP = e.d > 0 ? [model.attach(e.s, model.eyeYn, 1).p, model.attach(e.s, model.eyeYn, -1).p] : [];
  const flat = sp.plan === 'flatR' || sp.plan === 'flatL';
  const fins = sp.fins;
  const pecP = fins.pec ? [model.attach(model.pecStation, fins.pec.y, 1).p, model.attach(model.pecStation, fins.pec.y, -1).p] : [];
  const pelP = fins.pel ? [model.attach(fins.pel.s, fins.pel.y, 1).p, model.attach(fins.pel.s, fins.pel.y, -1).p] : [];
  const sizeAt = (s: number, j: number) => {
    const local = f.site === 'brow' || f.site === 'jaw' ? 1 : lerp(0.58, 1, Math.sqrt(clamp(hp(s) / hpBody)));
    // papillae come as a crowd of small ones around a few large ones (heavy-tailed), other outgrowths vary evenly
    if (f.kind === 'wart') return f.len * (0.42 + (0.35 + 1.7 * (f.jitter ?? 0.35)) * Math.pow(j, 2.6)) * local;
    return f.len * (1 + (f.jitter ?? 0.35) * (j * 2 - 1)) * local;
  };
  const rOf = (size: number) => size * (f.r ?? K.r) * Math.max(K.base[0], K.base[1]) * K.flare;
  const blocked = (s: number, phi: number, rSL: number, p: THREE.Vector3, twin?: Occ) => {
    const hS = phi <= PI ? phi / PI : (PI2 - phi) / PI, side = phi <= PI ? 0 : 1, h = hp(s);
    if (s > 0.975 || s < model.sMin + 0.006) return true;
    const eyeClear = f.site === 'brow' ? e.d * 0.56 + rSL * 0.3 : e.d * 0.68 + rSL * 1.25;
    if (eyeP.length && !flat && p.distanceTo(eyeP[side]) < eyeClear * L) return true;
    if (eyeP.length && flat && Math.min(p.distanceTo(eyeP[0]), p.distanceTo(eyeP[1])) < (e.d * 0.75 + rSL) * L) return true;
    if (jaw && f.site !== 'jaw' && s < model.rictus.s + 0.03 && Math.abs(hS - model.seamPhi(s) / PI) * h < rSL * 1.7 + 0.004) return true;
    for (const d of fins.dorsal ?? []) if (s > d.s0 - rSL - 0.008 && s < d.s1 + rSL + 0.008 && hS * h < rSL * 1.5 + 0.004) return true;
    for (const a of fins.anal ?? []) if (s > a.s0 - rSL - 0.008 && s < a.s1 + rSL + 0.008 && (1 - hS) * h < rSL * 1.5 + 0.004) return true;
    if (pecP.length && fins.pec && p.distanceTo(pecP[side]) < (fins.pec.base * 0.75 + rSL * 1.4) * L) return true;
    if (pelP.length && fins.pel && p.distanceTo(pelP[side]) < (fins.pel.base * 0.75 + rSL * 1.4) * L) return true;
    // the free margin of the gill cover swings with every breath: never straddle it
    const dS = rSL * 1.2, dP = (rSL * 1.2 * PI) / Math.max(h, 1e-3);
    const g = [model.gillWeight(s, phi), model.gillWeight(clamp(s - dS, 0, 1), phi), model.gillWeight(clamp(s + dS, 0, 1), phi), model.gillWeight(s, phi - dP), model.gillWeight(s, phi + dP)];
    if (Math.max(...g) - Math.min(...g) > 0.14) return true;
    for (const o of occ) if (o !== twin && o.p.distanceTo(p) < (o.r + rSL) * L * 0.92) return true;
    if (twin && twin.p.distanceTo(p) < rSL * L * 0.7) return true; // a mirrored pair may stand close, never merged
    return false;
  };
  const sites: Site[] = [];
  const accept = (s: number, phi: number, size: number) => {
    const r0 = rOf(size), p = model.surface(s, phi);
    occ.push({ p, r: r0 });
    sites.push({ s, phi, size, r0, key: R() });
  };
  const norm = (phi: number) => ((phi % PI2) + PI2) % PI2;

  // regular ridge rows (tubercles of seahorse rings, lumpfish ridges)
  if (f.rows?.length) {
    for (const hRow of f.rows) for (let i = 0; i < n; i++) {
      const s = lerp(reg.s0, reg.s1, (i + 0.5) / n) + (R() - 0.5) * 0.15 * (reg.s1 - reg.s0) / n;
      const size = sizeAt(s, R());
      const sides = hRow < 0.015 || hRow > 0.985 ? [1] : [1, -1];
      for (const sd of sides) {
        const phi = norm(sd > 0 ? hRow * PI : PI2 - hRow * PI), p = model.surface(s, phi);
        if (!blocked(s, phi, rOf(size), p)) accept(s, phi, size);
      }
    }
    return sites;
  }
  // anatomical rows: outgrowths that follow a named structure of the head or trunk, regularly spaced along it
  //  · nasal  – one cirrus (or tuft) on the posterior rim of each anterior nostril
  //  · chin   – mental cirri in a paired row under the lower jaw, either side of the ventral midline
  //  · preop  – lappets hanging from the free preopercular margin
  //  · lateral – flaps standing on the pored scales of the lateral line
  {
    let path: ((t: number) => [number, number]) | null = null, per = Math.max(1, Math.round(n / 2)), t0 = 0, t1 = 1;
    if (f.site === 'nasal' && e.d > 0) {
      const sn = e.s - Math.min(e.d * 0.72, e.s * 0.42);
      const hMouth = jaw && sn <= model.rictus.s ? model.seamPhi(sn) / PI : 1;
      const hn = Math.min(hEye - 0.02, hMouth - 0.075);
      if (sn >= 0.008 && hn > 0.03) { path = () => [sn + e.d * 0.05, hn]; per = 1; }
      else return [];
    } else if (f.site === 'chin' && jaw) {
      const a = model.mouthTip.s + 0.012, b = Math.max(a + 0.01, Math.min(model.rictus.s * 1.05, HL * 0.7));
      path = (t) => { const s = lerp(a, b, t); return [s, clamp(Math.max(0.9, model.seamPhi(Math.min(s, model.rictus.s)) / PI + 0.1) + 0.035 * (1 - t), 0.86, 0.975)]; };
    } else if (f.site === 'preop' && model.hasOpercle() && e.d > 0) {
      const s0 = Math.max(e.s + e.d * 0.9, HL * 0.62);
      path = (t) => [s0 + (HL * 0.8 - s0) * 0.15 * Math.sin(PI * t * 0.5) - 0.1 * HL * t * t, 0.42 + 0.4 * t];
      t0 = 0.25; t1 = 0.95;
    } else if (f.site === 'lateral') {
      const a = HL * 1.06;
      path = (t) => [lerp(a, 0.95, t), 0.33 + 0.17 * Math.pow(t, 1.3)];
    }
    if (path) {
      for (let i = 0; i < per; i++) {
        const t = lerp(t0, t1, per === 1 ? 0.5 : (i + 0.5 + (R() - 0.5) * 0.5) / per);
        const [s, hS] = path(t);
        const size = sizeAt(s, R());
        for (const sd of [1, -1]) {
          const phi = norm(sd > 0 ? hS * PI : PI2 - hS * PI), p = model.surface(s, phi);
          if (!blocked(s, phi, rOf(size) * 0.55, p)) accept(s, phi, size);
        }
      }
      return sites;
    }
  }
  // jaw fringe: a row of lappets just under the mouth seam, on the lower jaw (they open with it)
  if (f.site === 'jaw' && jaw) {
    const a = model.mouthTip.s, b = Math.min(model.rictus.s + 0.02, HL * 0.9);
    const per = Math.max(1, Math.round(n / 2));
    for (let i = 0; i < per; i++) {
      const s = lerp(a + (b - a) * 0.12, b, (i + 0.5) / per);
      const size = sizeAt(s, R());
      const off = (rOf(size) * 1.25 + 0.003) / Math.max(1e-3, hp(s));
      const hS = clamp(model.seamPhi(s) / PI + off, 0.02, 0.985);
      for (const sd of [1, -1]) {
        const phi = norm(sd > 0 ? hS * PI : PI2 - hS * PI), p = model.surface(s, phi);
        if (!blocked(s, phi, rOf(size) * 0.6, p)) accept(s, phi, size);
      }
    }
    return sites;
  }
  // blue noise on the skin, area-weighted and clumped
  const clump = clamp(f.clump ?? 0), cs = R() * 100;
  const sym = !!f.sym;
  const draw = () => {
    for (let tries = 0; tries < 40; tries++) {
      const s = lerp(reg.s0, reg.s1, R());
      if (R() > hp(s) / hpMax) continue;
      const h = lerp(reg.h0, reg.h1, R());
      if (clump > 0 && R() > lerp(1, smooth(0.32, 0.72, vnoise(s * 9, h * 5.5, cs)), clump)) continue;
      const sd = sym ? 1 : R() < 0.5 ? 1 : -1;
      const phi = norm(sd > 0 ? h * PI : PI2 - h * PI);
      return { s, phi };
    }
    return null;
  };
  const target = sym ? Math.ceil(n / 2) : n;
  for (let i = 0, misses = 0; sites.length < (sym ? n : target) && i < target * 3 && misses < target + 20; i++) {
    let best: { s: number; phi: number; p: THREE.Vector3; d: number; sz: number } | null = null;
    const j = R();
    for (let k = 0; k < 4; k++) {
      const c = draw();
      if (!c) continue;
      const p = model.surface(c.s, c.phi), sz = sizeAt(c.s, j);
      if (blocked(c.s, c.phi, rOf(sz), p)) continue;
      let d = 1e9;
      for (let oi = 0; oi < occ.length; oi++) {
        const o = occ[oi], dx = o.p.x - p.x, dy = o.p.y - p.y, dz = o.p.z - p.z;
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd < d) d = dd;
      }
      if (!best || d > best.d) best = { ...c, p, d, sz };
    }
    if (!best) { misses++; continue; }
    const sz = best.sz, rSL = rOf(sz);
    accept(best.s, best.phi, sz);
    if (sym) {
      const phi2 = norm(PI2 - best.phi), p2 = model.surface(best.s, phi2);
      if (best.phi > 0.03 && best.phi < PI - 0.03 && !blocked(best.s, phi2, rSL, p2, occ[occ.length - 1])) {
        occ.push({ p: p2, r: rSL });
        sites.push({ s: best.s, phi: phi2, size: sz, r0: rSL, key: sites[sites.length - 1].key });
      }
    }
  }
  return sites;
}

// ── 2–6. GROWTH ─────────────────────────────────────────────────────────────
function grow(f: TagField, st: Site, model: BodyModel, L: number, sample: ((u: number, v: number) => C3) | null): THREE.BufferGeometry[] {
  const K = KIND[f.kind], kind = f.kind;
  const { s, phi, size } = st;
  const len = size * L; // shaft length (object units)
  const r0 = size * (f.r ?? K.r) * L; // shaft base radius
  const rootR = r0 * K.flare;
  const flat = clamp(f.flat ?? K.flat), fringe = clamp(f.fringe ?? K.fringe);
  const sway = clamp(f.sway ?? K.sway);
  const tR = (key: number, k: number) => { const x = Math.sin((key + 1) * 9301.7 + k * 49297.3) * 233280.1; return x - Math.floor(x); }; // per-outgrowth stable randoms
  const ph = tR(st.key, 1) * PI2;
  // local frame on the skin: n out, bk toward the tail, b across
  const P0 = model.surface(s, phi), n = model.normalAt(s, phi);
  const T = model.frame(s).T;
  const bk = T.clone().addScaledVector(n, -T.dot(n));
  if (bk.lengthSq() < 1e-8) bk.set(0, 1, 0).addScaledVector(n, -n.y);
  bk.normalize();
  const b = new THREE.Vector3().crossVectors(n, bk).normalize();
  const lean = ((f.lean ?? K.lean) + (tR(st.key, 2) - 0.5) * (kind === 'prickle' ? 8 : 26)) * (PI / 180);
  const az = (tR(st.key, 3) - 0.5) * (kind === 'prickle' ? 0.25 : kind === 'cirrus' || kind === 'filament' ? 1.1 : 0.6);
  const back = bk.clone().multiplyScalar(Math.cos(az)).addScaledVector(b, Math.sin(az));
  const d = n.clone().multiplyScalar(Math.cos(lean)).addScaledVector(back, Math.sin(lean)).normalize();
  const curl = (f.curl ?? K.curl) * (0.7 + 0.6 * tR(st.key, 4));
  const wig = kind === 'cirrus' || kind === 'filament' ? 0.08 + 0.1 * tR(st.key, 5) : 0;
  const sinkC = r0 * K.sink;
  const C = (t: number) => P0.clone().addScaledVector(n, -sinkC)
    .addScaledVector(d, len * t)
    .addScaledVector(back, curl * len * t * t)
    .addScaledVector(b, wig * len * Math.sin(PI * t * 1.4 + ph) * t);
  const tau = (t: number) => C(Math.min(1, t + 0.01)).sub(C(Math.max(0, t - 0.01))).normalize();
  // cross-section frame: leaf blades lie back over the skin with their face outward (twisted a little, like
  // overlapping leaves); spinule bases stretch along the body
  const twist = (tR(st.key, 6) - 0.5) * (kind === 'flap' ? 0.8 : 0.4);
  const ref0 = b.clone().applyAxisAngle(n, twist);
  const frameAt = (t: number) => {
    const tg = tau(t);
    const e1 = ref0.clone().addScaledVector(tg, -ref0.dot(tg));
    if (e1.lengthSq() < 1e-8) e1.crossVectors(tg, n);
    e1.normalize();
    return { tg, e1, e2: new THREE.Vector3().crossVectors(tg, e1).normalize() };
  };
  const F0 = frameAt(0);
  const u1 = F0.e1.clone().addScaledVector(n, -F0.e1.dot(n)).normalize();
  const u2 = F0.e2.clone().addScaledVector(n, -F0.e2.dot(n));
  if (u2.lengthSq() < 1e-8) u2.crossVectors(n, u1);
  u2.normalize();
  // skin-parameter Jacobian at the centre: tangent offsets → (Δs, Δφ), so the root ring lies exactly on the skin
  const es = clamp(0.0015, 1e-4, Math.max(1e-4, 0.999 - s)), ep = 0.01;
  const dS = model.surface(Math.min(0.9995, s + es), phi).sub(model.surface(Math.max(model.sMin + 1e-5, s - es), phi)).multiplyScalar(1 / (2 * es));
  const dP = model.surface(s, phi + ep).sub(model.surface(s, phi - ep)).multiplyScalar(1 / (2 * ep));
  const a11 = dS.dot(dS), a12 = dS.dot(dP), a22 = dP.dot(dP), det = a11 * a22 - a12 * a12;
  const onSkin = (o: THREE.Vector3) => {
    const b1 = o.dot(dS), b2 = o.dot(dP);
    const al = det > 1e-14 ? (b1 * a22 - b2 * a12) / det : 0, be = det > 1e-14 ? (a11 * b2 - a12 * b1) / det : 0;
    const s1 = clamp(s + al, model.sMin + 1e-4, 0.9995), p1 = ((phi + be) % PI2 + PI2) % PI2;
    return { s: s1, phi: p1 };
  };
  // resolution follows the footprint: broad papillae and knobs get round silhouettes, small ones stay cheap
  const big = kind === 'wart' || kind === 'tubercle' || kind === 'flap' ? clamp(rootR / (0.022 * L), 0.8, 1.9) : 1;
  const N = Math.round(clamp(K.N * 0.45 * big, 5, 9)), Rn = Math.round(clamp(K.R * 0.42 * Math.sqrt(big), 4, 7));
  const [bx, by] = K.base;
  const joint = model.poseAt(s, phi);
  const smallTag = rootR < 0.022 * L;
  const seams = Array.from({ length: N + 1 }, (_, i) => {
    const th = (i / N) * PI2;
    const lump = kind === 'wart' ? 1 + fringe * 0.22 * (0.6 * Math.sin(3 * th + ph) + 0.4 * Math.sin(5 * th + ph * 1.7)) : 1;
    const o = u1.clone().multiplyScalar(Math.cos(th) * rootR * bx * lump).addScaledVector(u2, Math.sin(th) * rootR * by * lump * (1 - flat * 0.55));
    const q = onSkin(o);
    return { th, s: q.s, phi: q.phi, p: model.surface(q.s, q.phi), n: smallTag ? n : model.normalAt(q.s, q.phi), pose: smallTag ? joint : model.poseAt(q.s, q.phi) };
  });
  // pigment: the texel under the root, the tip colour and optional ring bands, as multipliers of that texel
  const base: C3 = sample ? sample(joint.uv[0], joint.uv[1]) : [0.6, 0.6, 0.6];
  const lum = 0.2126 * base[0] + 0.7152 * base[1] + 0.0722 * base[2];
  // the outgrowth IS the skin: an authored tip colour only tints the distal tissue, it never repaints the appendage
  const tipMul: C3 = f.c ? mixC([1, 1, 1], ratio(srgb(f.c), base), 0.55) : (() => { const k = K.tip + (lum < 0.18 ? 0.22 : 0); return [k * 1.02, k, k * 0.97] as C3; })();
  const toneK = 0.9 + 0.2 * tR(st.key, 11); // every papilla / cirrus carries slightly more or less pigment than its neighbour
  const bandMul: C3 | null = f.band ? ratio(srgb(f.band), base) : null;
  const bands = 3 + Math.floor(tR(st.key, 7) * 4);
  const mott = kind === 'cirrus' || kind === 'flap' || kind === 'filament' ? 0.16 : 0.06;
  const tF = K.tF;
  const colAt = (t: number, k = 0): C3 => {
    let c = mixC([1, 1, 1], tipMul, Math.pow(smooth(0.12, 1, t), 0.85));
    if (bandMul) c = mixC(c, bandMul, 0.82 * smooth(0.35, 0.65, 0.5 + 0.5 * Math.sin(t * PI * bands * 2 + ph + k)) * smooth(tF * 0.6, tF * 1.3, t));
    const m = 1 + mott * (Math.sin(t * 13 + ph * 2 + k) * 0.6 + Math.sin(t * 29 + ph) * 0.4) * smooth(0, tF, t);
    const crease = (1 - 0.3 * Math.exp(-Math.pow((t - tF * 0.38) / (tF * 0.3), 2)) * smooth(0, tF * 0.25, t)) * lerp(1, toneK, smooth(0, tF, t));
    return [c[0] * m * crease, c[1] * m * crease, c[2] * m * crease];
  };
  const amp = sway > 0 ? size * sway * 0.55 : 0;
  const finAt = (t: number): Q4 => (amp > 0 ? [Math.pow(smooth(tF, 1, t), 1.35), tR(st.key, 8), amp, 0.3] : Z4);
  const prof = PROFILE[kind];
  const lobes = 3 + Math.floor(tR(st.key, 9) * 4);
  const radius = (t: number, th: number) => {
    let r = r0 * prof(t);
    // laciniate lappet margin: deep, irregular incisions between rounded lobes, deepest toward the free end
    if (kind === 'flap' && fringe > 0) r *= 1 - fringe * (0.42 * Math.pow(0.5 + 0.5 * Math.cos((2 + (lobes % 2)) * PI2 * t + ph + 1.2 * Math.sin(t * 5.3 + ph * 2.3)), 1.5) + 0.1 * Math.pow(0.5 + 0.5 * Math.cos((4 + (lobes % 3)) * PI2 * t + ph * 1.9), 2)) * Math.pow(Math.abs(Math.cos(th)), 4) * smooth(0.08, 0.3, t) * (0.7 + 0.5 * t);
    if (kind === 'cirrus' && fringe > 0) r *= 1 + fringe * 0.16 * Math.sin(t * 31 + ph) * smooth(0.25, 0.5, t);
    if (kind === 'wart') {
      r *= 1 + fringe * 0.2 * (0.6 * Math.sin(3 * th + ph) + 0.4 * Math.sin(5 * th + ph * 1.7)) * (1 - t);
      // compound papilla: the dome is a cluster of lobules with shallow furrows between them
      r *= 1 + (0.07 + 0.2 * fringe) * Math.sin((2 + (lobes % 3)) * th + ph * 3.1) * Math.sin(PI * (1.2 + 0.25 * lobes) * t + ph) * smooth(0.12, 0.4, t);
    }
    return r;
  };
  const flare = (t: number) => (rootR - r0 * prof(0)) * Math.exp(-t * (3.2 / tF));
  const tAt = (v: number) => Math.pow(v, 1.38); // rings packed toward the fillet
  const trunk = grid(N, Rn, (a, v) => {
    const i = Math.round(a * N), t = tAt(v);
    const sm = seams[i];
    const fr = frameAt(t);
    const th = sm.th;
    const rr = radius(t, th) + flare(t);
    const sy = kind === 'prickle' ? lerp(by, 1, smooth(0, 0.5, t)) : 1;
