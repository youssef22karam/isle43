// ─────────────────────────────────────────────────────────────────────────────
//  SEAHORSES & SEADRAGONS — seamless dermal morphogenesis.
//  A seahorse is an upright S-curve of interlocking bony rings (≈11 heptagonal
//  trunk rings, ≈35 square tail rings), an angled head on an arched neck, a
//  pipette snout, independent turret eyes, a sculptural 3D coronet, a prehensile
//  spiral tail, one sculling dorsal fan and two ear-like pectorals.
//
//  Every spine, coral-polyp knob, mossy cirrus, fleshy skin-tag lappet, plumed
//  filament, coronet tine and multi-bladed seadragon frond is pre-planned before
//  the body/head loft so the skin raises a confluent dermal boss underneath it,
//  then grown from a conformal skin skirt whose normals are welded 100% to the
//  underlying surface (in both tail poses) and whose UVs wear the exact body or
//  head skin texture — completely eliminating pasted-on seams even at macro zoom.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from '../three';
import { rigid, type Anim } from './foliage';
// @ts-ignore -- the isle engine is plain JavaScript modules
import { configureHorseMaterial, configureHorseInkMaterial } from '../FishMaterial.js';
import { makeUniforms, type FishUniforms } from './shader';
import { BodyModel } from './model';
import type { HorseGenome, Species } from './types';
import type { FishBuild } from './build';
import {
  HAcc, eyeGeometry, hBall, hCirrusRooted, hCoronet, hFin, hLeafyFrondRooted, hSpineRooted,
  type CirrusStyle, type RootSampler, type SpineShape,
} from './horseParts';
import { makePigment, paintMaps, ridgeW, RIDGE_C, RIDGE_T, type Pigment, type SkinMaps } from './horsePaint';
import { cranialLoft, headShape, isSeadragon, type HorseHead } from './horseHead';
export { headShape } from './horseHead';

const PI = Math.PI, PI2 = PI * 2, D2R = PI / 180;
const V3 = THREE.Vector3;
type Vec = THREE.Vector3;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const mulberry = (seed: number) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const angd = (a: number, b: number) => { let d = (a - b) % PI2; if (d > PI) d -= PI2; if (d < -PI) d += PI2; return d; };

/** The curved centreline with its radii and ring coordinate K (trunk rings 0…ringsT, then tail rings). */
export interface HorseAxis {
  curl: number; Ktot: number; uT: number;
  th: (u: number) => number;
  rad: (u: number) => { rd: number; rv: number; w: number; tw: number };
  pos: (u: number) => [number, number];
  uOfK: (K: number) => number;
  KofU: (u: number) => number;
}
export function axisRaw(g: HorseGenome, curl: number): HorseAxis {
  const n = 720, uT = g.trunk, ek = Math.exp(g.tight) - 1, pouch = g.pouch ?? 0;
  const th = (u: number) => (u <= uT ? lerp(g.neck, g.loin, sm(u / uT)) : g.loin + (curl * (Math.exp((g.tight * (u - uT)) / (1 - uT)) - 1)) / ek) * D2R;
  const rad = (u: number) => {
    const pot = g.belly * Math.exp(-((((u / uT) - 0.62) / 0.21) ** 2));
    const pch = pouch * Math.exp(-(((u - uT) / 0.07) ** 2));
    if (u <= uT) {
      const x = u / uT;
      const r = g.girth * (x < 0.55 ? lerp(g.neckR, 1, sm(x / 0.55)) : lerp(1, g.tailR, sm((x - 0.55) / 0.45)));
      const chest = 0.12 * Math.exp(-(((x - 0.2) / 0.13) ** 2));
      return { rd: r * 0.94, rv: r * (1 + 0.85 * pot + chest + 0.55 * pch), w: r * g.width * (1 + 0.3 * pot + 0.25 * pch), tw: 0 };
    }
    const x = (u - uT) / (1 - uT), r = g.girth * g.tailR * (Math.pow(1 - x, 0.9) * 0.95 + 0.05), tw = sm(x * 5);
    return { rd: r * lerp(0.94, 1, tw), rv: r * (1 + 0.85 * pot + 0.55 * pch), w: r * lerp(g.width, 0.96, tw) * (1 + 0.3 * pot + 0.25 * pch), tw };
  };
  const xs = new Float64Array(n + 1), ys = new Float64Array(n + 1), Ks = new Float64Array(n + 1);
  const rMin = g.girth * g.tailR * 0.16;
  let I = 0;
  const It = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) {
    const um = (i - 0.5) / n, a = th(um);
    xs[i] = xs[i - 1] + Math.cos(a) / n; ys[i] = ys[i - 1] + Math.sin(a) / n;
    if (um > uT) I += 1 / n / Math.max(rad(um).rv, rMin);
    It[i] = I;
  }
  for (let i = 0; i <= n; i++) { const u = i / n; Ks[i] = u <= uT ? (g.ringsT * u) / uT : g.ringsT + (g.ringsC * It[i]) / I; }
  const Ktot = g.ringsT + g.ringsC;
  const pos = (u: number): [number, number] => { const x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i; return [lerp(xs[i], xs[i + 1], f), lerp(ys[i], ys[i + 1], f)]; };
  const KofU = (u: number) => { const x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)); return lerp(Ks[i], Ks[i + 1], x - i); };
  const uOfK = (K: number) => {
    if (K <= 0) return 0; if (K >= Ktot) return 1;
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (Ks[m] <= K) lo = m; else hi = m; }
    return (lo + (K - Ks[lo]) / Math.max(1e-9, Ks[hi] - Ks[lo])) / n;
  };
  return { curl, Ktot, uT, th, rad, pos, uOfK, KofU };
}

/** The tail may curl as tightly as its own thickness allows: the curl is relaxed until no coil cuts another or the belly. */
export function horseAxis(g: HorseGenome): HorseAxis {
  let curl = g.curl, ax = axisRaw(g, curl);
  for (let it = 0; it < 16; it++) {
    let hit = false;
    const N = 130;
    const P: [number, number, number][] = [];
    for (let i = 0; i <= N; i++) { const u = i / N, p = ax.pos(u), r = ax.rad(u); P.push([p[0], p[1], Math.max(r.rd, r.rv)]); }
    for (let i = 0; i <= N && !hit; i++)
      for (let j = i + 4; j <= N; j++) {
        const rr = P[i][2] + P[j][2];
        if ((j - i) / N < 2.4 * rr + 0.02) continue;
        if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < rr * 1.1) { hit = true; break; }
      }
    if (!hit) break;
    curl *= 0.93;
    ax = axisRaw(g, curl);
  }
  return ax;
}

/** A fleshy skin boss raised directly into the body loft beneath an outgrowth (spine, cirrus, skin tag, or frond). */
interface Boss { K: number; phi: number; eK: number; eP: number; h: number }
interface SpineRoot {
  K: number; phi: number; len: number; r0: number; rr: number; h: number;
  bulb: number; lean: number; curve: number; shape: SpineShape;
}
interface CirrusRoot {
  K: number; phi: number; len: number; r0: number; style: CirrusStyle;
  depth: number; branch: number; sweepK: number; seed: number;
}
interface FrondRoot {
  K: number; phi: number; factor: number; seed: number;
}
interface DermalPlan {
  spines: SpineRoot[];
  cirri: CirrusRoot[];
  fronds: FrondRoot[];
  bossGrid: Boss[][];
}

/**
 * Unified pre-loft dermal blueprint: every spine, coral-polyp knob, mossy cirrus,
 * fleshy skin-tag lappet and seadragon leafy stalk is planned in ring coordinates (K, phi)
 * BEFORE the body is lofted, registering a smooth confluent skin boss into `bossGrid`.
 * Independent of tail pose so coiled & relaxed morph targets match vertex-for-vertex!
 */
function buildDermalPlan(g: HorseGenome, ax: HorseAxis, seed: number): DermalPlan {
  const rnd = mulberry(seed ^ 0x5b1d3e7f);
  const nT = g.ringsT, total = nT + g.ringsC;
  const dK0 = nT - 2.6, dK1 = nT + 1.2;
  const dragon = isSeadragon(g);
  const bossGrid: Boss[][] = Array.from({ length: total + 2 }, () => []);
  const spines: SpineRoot[] = [];
  const cirri: CirrusRoot[] = [];
  const fronds: FrondRoot[] = [];

  const registerBoss = (K: number, phi: number, Rb: number, rr: number, hRel: number) => {
    // Keep neck boundary K < 0.85 completely clean so head-neck seam stays exact
    if (K < 1.05 || K > total - 1.2) return;
    const dsdK = Math.max(1e-4, (ax.uOfK(K + 0.05) - ax.uOfK(K - 0.05)) / 0.1);
    const eK = Math.min(Math.max(0.18, Rb / dsdK), K - 0.72, 1.35);
    const eP = clamp(Rb / Math.max(1e-4, rr), 0.14, 0.95);
    if (eK <= 0.05) return;
    const boss: Boss = { K, phi, eK, eP, h: clamp(hRel, 0.02, 0.42) };
    const j0 = Math.max(0, Math.floor(K - eK)), j1 = Math.min(total + 1, Math.floor(K + eK));
    for (let j = j0; j <= j1; j++) bossGrid[j].push(boss);
  };

  // ── 1. SPINES & CORAL-POLYP TUBERCLES ──
  const wave = g.spineWave ?? [0, 1, 0];
  const jit = clamp(g.spineJit ?? 0.05, 0, 0.28);
  const jewel = g.bulb > 0.35 && g.form !== 'pygmy';
  const defShape: SpineShape = g.spineShape ?? (g.form === 'pygmy' || g.form === 'gorgonian' ? 'polyp' : jewel ? 'lotus' : g.form === 'thorny' ? 'hook' : 'thorn');

  if (g.spine > 0.004) {
    for (let k = 1; k < total - 1; k++) {
      const trunk = k < nT, long = k % Math.max(1, g.spineEvery) === 0 ? 1 : 0.48;
      for (const [phi0, wt] of trunk ? RIDGE_T : RIDGE_C) {
        const K = k + 0.5 + (rnd() - 0.5) * jit * 1.35;
        const phi = phi0 + (rnd() - 0.5) * jit * 1.15;
        const roll = rnd();
        if (K < 1.35) continue;
        if (Math.abs(phi0) < 0.9 && K > dK0 - 0.55 && K < dK1 + 0.45) continue; // dorsal fin base clear
        if (roll < jit * 0.45) continue;
        const u = ax.uOfK(K), r = ax.rad(u), c = Math.cos(phi);
        const rr = ((c >= 0 ? r.rd : r.rv) + r.w) / 2, outline = Math.abs(c);
        const fade = 1 - sm((u - 0.64) / 0.36);
        const env = Math.max(0.26, 1 + wave[0] * Math.sin(PI2 * wave[1] * u + wave[2]));
        const len = g.spine * rr * wt * long * fade * env * (0.64 + 0.40 * outline) * (0.82 + 0.38 * rnd());
        if (len <= 0.0024) continue;
        const r0 = Math.max(len * (jewel || defShape === 'polyp' ? 0.25 : 0.24), rr * (jewel || defShape === 'polyp' ? 0.092 : 0.072));
        const hRel = Math.min(r0 * 1.15, len * 0.44) / Math.max(1e-4, rr);
        const spShape: SpineShape = defShape === 'lotus' && rnd() < 0.32 ? 'pearl' : defShape;
        spines.push({
          K, phi, len, r0, rr, h: hRel,
          bulb: jewel || defShape === 'polyp' || defShape === 'lotus' || defShape === 'pearl' ? Math.max(g.bulb, defShape === 'polyp' ? 0.72 : 0.5) * (0.58 + 0.42 * outline) : 0,
          lean: (g.spineLean ?? 0.24) + (rnd() - 0.5) * 0.16,
          curve: rnd() - 0.5,
          shape: spShape,
        });
        registerBoss(K, phi, r0 * 2.75, rr, hRel * 0.78);
      }
    }
  }

  // ── 2. SKIN TAGS, MOSSY CIRRI, PLUMES & FLESHY KELP LAPPETS ──
  const mane = clamp(g.mane ?? 0);
  const tags = clamp(g.tags ?? 0);
  const tagScale = clamp(g.tagScale ?? 1, 0.45, 1.9);
  const tagStyle = g.tagStyle ?? (tags > 0.35 && g.cirri < 0.35 ? 'lappet' : mane > 0.45 ? 'moss' : 'mixed');
  const pickCirrusStyle = (isDorsal: boolean): CirrusStyle => {
    if (tagStyle === 'moss') return 'moss';
    if (tagStyle === 'lappet') return 'lappet';
    if (tagStyle === 'plume') return 'plume';
    if (tagStyle === 'kelp') return rnd() < 0.68 ? 'lappet' : 'moss';
    if (tagStyle === 'polyp') return rnd() < 0.55 ? 'lappet' : 'moss';
    // 'mixed': rich natural combination of lappets on lateral/dorsal crests & mossy plumes along the mane
    if (isDorsal && mane > 0.35) return rnd() < 0.62 ? 'moss' : rnd() < 0.5 ? 'plume' : 'lappet';
    return rnd() < 0.45 ? 'lappet' : rnd() < 0.65 ? 'moss' : 'plume';
  };

  const rndC = mulberry(seed ^ 0xa91c4e2d);
  for (let k = 1; k < total - 1; k++) {
    const trunk = k < nT;
    const K0 = k + 0.5;
    const u0 = ax.uOfK(K0);
    const fade = 1 - sm((u0 - 0.68) / 0.32);
    for (const [phi0, wt] of trunk ? RIDGE_T : RIDGE_C) {
      if (K0 < 1.35) continue;
      if (Math.abs(phi0) < 0.9 && K0 > dK0 - 0.55 && K0 < dK1 + 0.45) continue;
      const isDorsal = Math.abs(phi0) < 0.75;
      const density = (g.cirri * 0.34 * wt + tags * 0.28 * wt + (isDorsal ? mane * 0.62 : 0)) * fade;
      if (rndC() < density) {
        const K = K0 + (rndC() - 0.5) * 0.24;
        const phi = phi0 + (rndC() - 0.5) * 0.16;
        const u = ax.uOfK(K), r = ax.rad(u), c = Math.cos(phi);
        const rr = ((c >= 0 ? r.rd : r.rv) + r.w) / 2;
        const style = pickCirrusStyle(isDorsal);
        const baseLen = rr * (0.28 + 0.40 * rndC()) * clamp(g.cirriLen * 0.65, 0.55, 1.45) * tagScale;
        const len = Math.min(style === 'lappet' ? 0.044 : 0.040, baseLen * (isDorsal && mane > 0.35 ? 1.18 : 1.0));
        if (len < 0.004) continue;
        const r0 = Math.max(len * (style === 'lappet' ? 0.135 : 0.115), 0.00085);
        cirri.push({
          K, phi, len, r0, style,
          depth: len > 0.015 ? 1 : 0,
          branch: style === 'moss' ? (0.45 + 0.32 * rndC()) : 0.45,
          sweepK: 0.26 + 0.22 * rndC(),
          seed: (rndC() * 0xffffffff) >>> 0,
        });
        // Raise a smooth, confluent fleshy boss right under EVERY cirrus / skin tag!
        registerBoss(K, phi, r0 * 2.65, rr, Math.min(r0 * 1.15, len * 0.22) / Math.max(1e-4, rr));
      }
    }
  }

  // Extra subtle dermal warty pads on pygmy / gorgonian / heavily tagged specimens
  const padRnd = mulberry(seed ^ 0xc3aec95d);
  const padCount = Math.round(18 * tags + (g.form === 'pygmy' || g.form === 'gorgonian' ? 34 : 0));
  for (let i = 0; i < padCount; i++) {
    const K = 1.4 + (total - 5.2) * padRnd() ** 1.7;
    const ridges = K < nT ? RIDGE_T : RIDGE_C;
    const phi = ridges[Math.floor(padRnd() * ridges.length)][0] + (padRnd() - 0.5) * 0.42;
    if (Math.abs(phi) < 0.9 && K > dK0 - 0.4 && K < dK1 + 0.4) continue;
    const u = ax.uOfK(K), r = ax.rad(u), rr = (r.rd + r.rv + r.w) / 3;
    registerBoss(K, phi, rr * (0.20 + 0.14 * padRnd()), rr, (0.09 + 0.14 * padRnd()) * Math.max(tags, 0.55));
  }

  // ── 3. SEADRAGON MULTI-BLADED LEAFY FROND STALKS ──
  if (dragon && g.fronds > 0.02) {
    const leafy = g.form === 'leafy', ribbon = g.form === 'ribbon', ruby = g.form === 'ruby';
    const fRnd = mulberry(seed ^ 0x71e3f09b);
    const addFrond = (K: number, phi: number, factor: number) => {
      if (K < 1.3 || K > total - 3.5) return;
      const u = ax.uOfK(K), r = ax.rad(u), rr = (r.rd + r.rv + r.w) / 3;
      const len = g.frondLen * factor;
      const baseR = Math.min(rr * 0.30, len * 0.15);
      fronds.push({ K, phi, factor, seed: (fRnd() * 0xffffffff) >>> 0 });
      registerBoss(K, phi, baseR * 2.8, rr, Math.min(baseR * 1.15, rr * 0.30) / Math.max(1e-4, rr));
    };
    const anchors: [number, number, number][] = ruby
      ? [[2.0, 0.45, 0.62], [nT * 0.55, -2.55, 0.68], [nT - 0.8, 2.55, 0.58]]
      : [
          [1.75, 0.52, 0.86],
          [nT * 0.32, -0.58, 0.82],
          [nT * 0.44, 2.48, 0.94],
          [nT * 0.66, -2.54, 1.04],
          [nT - 3.6, 0.58, 0.84],
          [nT - 0.5, 2.58, 0.82],
        ];
    for (const [K, phi, strength] of anchors) {
      addFrond(K, phi, strength * (leafy ? 1.08 : ribbon ? 0.78 : 0.86));
      if (leafy || (g.frondPair > 0.55 && Math.abs(phi) > 0.8)) {
        addFrond(K + 0.45, -phi, strength * (leafy ? 0.96 : 0.68));
      }
    }
    const step = lerp(8.2, 3.9, clamp(g.fronds));
    for (let i = 0, K = nT + 2.8; K < total - 4.5; K += step, i++) {
      const f = lerp(0.84, 0.38, ax.uOfK(K));
      addFrond(K, i % 2 === 0 ? 0.36 : -2.68, f);
      if (leafy && K + 2.2 < total - 4) addFrond(K + 2.2, i % 2 === 0 ? -2.68 : 0.36, f * 0.92);
    }
  }

  return { spines, cirri, fronds, bossGrid };
}

interface Surf { P: Vec; n: Vec; T: Vec; N: Vec; eK: Vec; ePhi: Vec; dsdK: number; dsdPhi: number; r: number; u: number; tw: number }

function bodySurf(g: HorseGenome, ax: HorseAxis, plan: DermalPlan) {
  const Ktot = ax.Ktot;
  const frame = (u: number) => {
    const a = ax.th(u), p = ax.pos(u);
    return { C: new V3(p[0], p[1], 0), T: new V3(Math.cos(a), Math.sin(a), 0), N: new V3(Math.sin(a), -Math.cos(a), 0), ...ax.rad(u) };
  };
  const relief = (K: number, v: number, tw: number, u: number) => {
    const kf = K - Math.floor(K), peak = 0.5 - 0.5 * Math.cos(PI2 * kf), groove = 1 - sm(Math.min(kf, 1 - kf) / 0.13), rdg = ridgeW(v, tw);
    const fade = sm(K / 0.9) * (1 - 0.6 * sm((u - 0.9) / 0.1));
    // Confluent fleshy dermal bosses sculpted directly into the body loft under every outgrowth
    let mound = 0;
    const cell = plan.bossGrid[Math.min(plan.bossGrid.length - 1, Math.max(0, Math.floor(K)))];
    for (let i = 0; i < cell.length; i++) {
      const b = cell[i];
      const x = (K - b.K) / b.eK, y = angd(v * PI2, b.phi) / b.eP, d2 = x * x + y * y;
      if (d2 < 1) {
        const d = Math.sqrt(d2);
        const lift = b.h * (1 - d) * (1 - d) * (1 + 0.5 * d);
        mound = Math.max(mound, lift);
      }
    }
    return 1 + mound * sm(K / 0.85) + fade * (g.ridge * (0.105 * rdg - 0.028) + g.ring * ((0.02 + 0.054 * rdg) * peak ** 1.5 - 0.016 * groove) + g.knob * 0.125 * peak ** 4 * rdg ** 3);
  };
  const rawP = (K: number, phi: number): Vec => {
    const Kc = clamp(K, 0, Ktot), u = ax.uOfK(Kc), f = frame(u), q = lerp(2.3, 3.3, f.tw), ex = 2 / q;
    const c = Math.cos(phi), s = Math.sin(phi);
    const cx = Math.sign(c) * Math.pow(Math.abs(c), ex), sx = Math.sign(s) * Math.pow(Math.abs(s), ex);
    const d = c >= 0 ? f.rd : f.rv, m = relief(Kc, (((phi / PI2) % 1) + 1) % 1, f.tw, u);
    const P = f.C.clone().addScaledVector(f.N, cx * d * m);
    P.z += sx * f.w * m;
    return P;
  };
  /** Exact relief-sculpted point, outward finite-difference normal, and local tangent metrics at (K, phi). */
  const surf = (K: number, phi: number): Surf => {
    const Kc = clamp(K, 0, Ktot), u = ax.uOfK(Kc), f = frame(u);
    const P = rawP(Kc, phi);
    const dK = 0.025, dPhi = 0.025;
    const pK1 = rawP(Math.min(Ktot, Kc + dK), phi), pK0 = rawP(Math.max(0, Kc - dK), phi);
    const pP1 = rawP(Kc, phi + dPhi), pP0 = rawP(Kc, phi - dPhi);
    const eK = pK1.sub(pK0), ePhi = pP1.sub(pP0);
    const spanK = Math.min(Ktot, Kc + dK) - Math.max(0, Kc - dK);
    const dsdK = Math.max(1e-5, eK.length() / Math.max(1e-5, spanK));
    const dsdPhi = Math.max(1e-5, ePhi.length() / (2 * dPhi));
    eK.normalize(); ePhi.normalize();
    const n = new V3().crossVectors(ePhi, eK);
    const rad = P.clone().sub(f.C);
    if (n.dot(rad) < 0) n.negate();
    if (n.lengthSq() < 1e-10) n.copy(rad);
    n.normalize();
    const c = Math.cos(phi), d = c >= 0 ? f.rd : f.rv;
    return { P, n, T: f.T, N: f.N, eK, ePhi, dsdK, dsdPhi, r: (d + f.w) / 2, u, tw: f.tw };
  };
  /** Conformal body-surface sampler centered at (K0, phi0) using exact tangent-to-(K,phi) Jacobian. */
  const rootSampler = (K0: number, phi0: number): RootSampler => {
    const q0 = surf(K0, phi0);
    const u1 = q0.eK.clone().addScaledVector(q0.n, -q0.eK.dot(q0.n));
    if (u1.lengthSq() < 1e-8) u1.copy(q0.T);
    u1.normalize();
    const u2 = new V3().crossVectors(q0.n, u1).normalize();
    const k1 = u1.dot(q0.eK) / Math.max(1e-4, q0.dsdK);
    const k2 = u2.dot(q0.eK) / Math.max(1e-4, q0.dsdK);
    const p1 = u1.dot(q0.ePhi) / Math.max(1e-4, q0.dsdPhi);
    const p2 = u2.dot(q0.ePhi) / Math.max(1e-4, q0.dsdPhi);
    return (dx: number, dy: number) => {
      const K = clamp(K0 + dx * k1 + dy * k2, 0.25, Ktot - 0.45);
      const phi = phi0 + dx * p1 + dy * p2;
      const q = surf(K, phi);
      return { P: q.P, n: q.n, uv: [K / Ktot, (((phi / PI2) % 1) + 1) % 1] };
    };
  };
  return { frame, rawP, surf, rootSampler };
}

interface Grown {
  bp: number[];
  armour: HAcc;
  cirri: HAcc;
  lobes: HAcc;
  headCrest: HAcc;
  eggs: HAcc;
  fins: HAcc;
  eyes: { c: Vec; out: Vec }[];
}

/** Grows the body loft and every outgrowth on one posture of the axis (deterministic in `seed`). */
function grow(g: HorseGenome, ax: HorseAxis, hs: HorseHead, pig: Pigment, seed: number, rows: number, cols: number, plan: DermalPlan): Grown {
  const rnd = mulberry(seed);
  const { frame, surf, rootSampler } = bodySurf(g, ax, plan);
  const Ktot = ax.Ktot, Z = new V3(0, 0, 1), o6 = new Float32Array(6);
  const toCol = () => new THREE.Color().setRGB(clamp(o6[0] / 255), clamp(o6[1] / 255), clamp(o6[2] / 255), THREE.SRGBColorSpace);
  const skinCol = (K: number, phi: number) => { const u = ax.uOfK(K); pig.body(K, u, ax.rad(u).tw, (((phi / PI2) % 1) + 1) % 1, o6); return toCol(); };
  const headCol = (h: number, phi: number) => { pig.head(h, (((phi / PI2) % 1) + 1) % 1, o6); return toCol(); };
  const headW = (u: number) => 1 - sm(u / 0.095);

  // Fast hoisted body loft (same exact sculpted relief math, zero per-vertex Vector3 allocations)
  const bp: number[] = new Array(((rows + 1) * (cols + 1) + 1) * 3);
  const cosJ = new Float64Array(cols + 1), sinJ = new Float64Array(cols + 1), phiJ = new Float64Array(cols + 1);
  for (let j = 0; j <= cols; j++) { const p = (j / cols) * PI2; phiJ[j] = p; cosJ[j] = Math.cos(p); sinJ[j] = Math.sin(p); }
  let bpOff = 0;
  for (let i = 0; i <= rows; i++) {
    const K = (Ktot * i) / rows, u = ax.uOfK(K), f = frame(u);
    const q = lerp(2.3, 3.3, f.tw), ex = 2 / q;
    const kf = K - Math.floor(K), peak = 0.5 - 0.5 * Math.cos(PI2 * kf), groove = 1 - sm(Math.min(kf, 1 - kf) / 0.13);
    const fade = sm(K / 0.9) * (1 - 0.6 * sm((u - 0.9) / 0.1)), mFade = sm(K / 0.85);
    const peak15 = peak ** 1.5, peak4 = peak ** 4;
    const cell = plan.bossGrid[Math.min(plan.bossGrid.length - 1, Math.max(0, Math.floor(K)))];
    const nCell = cell.length;
    for (let j = 0; j <= cols; j++) {
      const c = cosJ[j], s = sinJ[j], phi = phiJ[j], v = j / cols;
      const rdg = ridgeW(v, f.tw);
      let mound = 0;
      for (let bi = 0; bi < nCell; bi++) {
        const b = cell[bi];
        const x = (K - b.K) / b.eK;
        if (x * x >= 1) continue;
        const y = angd(phi, b.phi) / b.eP, d2 = x * x + y * y;
        if (d2 < 1) { const dd = Math.sqrt(d2); const lf = b.h * (1 - dd) * (1 - dd) * (1 + 0.5 * dd); if (lf > mound) mound = lf; }
      }
      const m = 1 + mound * mFade + fade * (g.ridge * (0.105 * rdg - 0.028) + g.ring * ((0.02 + 0.054 * rdg) * peak15 - 0.016 * groove) + g.knob * 0.125 * peak4 * rdg * rdg * rdg);
      const cx = Math.sign(c) * Math.pow(Math.abs(c), ex), sx = Math.sign(s) * Math.pow(Math.abs(s), ex);
      const dm = (c >= 0 ? f.rd : f.rv) * m;
      bp[bpOff++] = f.C.x + f.N.x * cx * dm;
      bp[bpOff++] = f.C.y + f.N.y * cx * dm;
      bp[bpOff++] = sx * f.w * m;
    }
  }
  { const f = frame(1); bp[bpOff++] = f.C.x + f.T.x * f.rd * 0.6; bp[bpOff++] = f.C.y + f.T.y * f.rd * 0.6; bp[bpOff++] = 0; }

  const armour = new HAcc(), cirri = new HAcc(), lobes = new HAcc(), headCrest = new HAcc(), eggs = new HAcc(), fins = new HAcc();
  const tipC = new THREE.Color(g.pal.tip), knobC = new THREE.Color(g.pal.knob), paleC = new THREE.Color(g.pal.line);
  const nT = g.ringsT;
  const dK0 = nT - 2.6, dK1 = nT + 1.2;
  const glow = clamp(g.glow ?? 0), dragon = isSeadragon(g);
  const swayOf = (dir: Vec, amp: number, fq: number, rLocal = rnd): Anim => ({ dir: dir.clone().normalize(), amp, phase: rLocal() * PI2, fq, bend: 0 });

  // ── 1. BODY SPINES & CORAL-POLYP TUBERCLES (conformal root skirt + welded normals + bodyT texture) ──
  const tipMix = clamp(g.tipMix ?? (g.bulb > 0.35 ? 0.72 : 0.45));
  for (const sp of plan.spines) {
    const q = surf(sp.K, sp.phi), c0 = skinCol(sp.K, sp.phi);
    armour.curHead = headW(q.u);
    const dir = q.n.clone().addScaledVector(q.eK, sp.lean).normalize();
    const side = new V3().crossVectors(q.n, q.eK).normalize();
    const tipC2 = c0.clone().lerp(tipC, 0.82);
    hSpineRooted(armour, q.P, q.n, dir, sp.len, sp.r0, c0, tipC2, rigid(), {
      shape: sp.shape,
      hook: q.eK,
      curve: side.multiplyScalar(sp.curve),
      bulb: sp.bulb,
      bulbCol: knobC,
      glow: glow * 0.78,
      tipAmt: tipMix,
      tipFrom: sp.bulb > 0.35 ? 0.32 : 0.38,
      rootSampler: rootSampler(sp.K, sp.phi),
      prefTan: q.eK,
    });
  }

  // ── 2. BODY SKIN TAGS, MOSSY CIRRI, PLUMES & FLESHY LAPPETS (conformal + welded + bodyT texture) ──
  const bandCol = new THREE.Color(g.pal.ring);
  for (const cr of plan.cirri) {
    const rLocal = mulberry(cr.seed);
    const q = surf(cr.K, cr.phi), c0 = skinCol(cr.K, cr.phi);
    cirri.curHead = headW(q.u);
    const dir = q.n.clone().addScaledVector(q.eK, cr.sweepK).normalize();
    const cTip = c0.clone().lerp(paleC, cr.style === 'lappet' ? 0.38 : 0.52).lerp(tipC, 0.22);
    hCirrusRooted(cirri, q.P, q.n, dir, cr.len, cr.r0, rLocal, c0, swayOf(Z, cr.len * 0.14, 1.2 + rLocal() * 0.9, rLocal), {
      style: cr.style,
      rootSampler: rootSampler(cr.K, cr.phi),
      prefTan: q.eK,
      droop: q.eK,
      depth: cr.depth,
      branch: cr.branch,
      tipCol: cTip,
      bandCol,
      glow: glow * 0.45,
    });
  }

  // ── 3. SEADRAGON MULTI-BLADED BOTANICAL LEAFY FRONDS (conformal + welded + bodyT texture) ──
  if (dragon && g.fronds > 0.02) {
    for (const fr of plan.fronds) {
      const rLocal = mulberry(fr.seed);
      const q = surf(fr.K, fr.phi);
      const len = g.frondLen * fr.factor * (0.84 + 0.30 * rLocal());
      const baseR = Math.min(q.r * 0.28, len * 0.15);
      const d = q.n.clone().addScaledVector(q.eK, 0.36 + rLocal() * 0.45).normalize();
      const nrm = Z.clone().addScaledVector(q.eK, (rLocal() - 0.5) * 0.62).normalize();
      const skin = skinCol(fr.K, fr.phi);
      lobes.curHead = headW(q.u);
      hLeafyFrondRooted(lobes, {
        root: q.P, n0: q.n, dir: d, normal: nrm, prefTan: q.eK,
        rootSampler: rootSampler(fr.K, fr.phi),
        length: len, baseR, skin, leaf: g.leaf,
        a: swayOf(nrm, len * 0.11, 0.75 + 0.55 * rLocal(), rLocal),
        rnd: rLocal, glow: glow * 0.4,
      });
    }
  }

  // ── 4. SCULPTURAL 3D HEAD CORONET, BROW/CHEEK SPINES & HEAD/SNOUT CIRRI (headT + welded normals!) ──
  {
    const hRnd = mulberry(seed ^ 0x3f2d1b9c);
    headCrest.curHead = 1;
    const headSampler = (h0: number, phi0: number): RootSampler => {
      const q0 = hs.surfHit(h0, phi0);
      const dh = 0.008, dp = 0.03;
      const hA = Math.min(0.98, h0 + dh), hB = Math.max(0.02, h0 - dh);
      const eH = hs.point(hA, phi0).sub(hs.point(hB, phi0));
      const eP = hs.point(h0, phi0 + dp).sub(hs.point(h0, phi0 - dp));
      const dsdH = Math.max(1e-4, eH.length() / Math.max(1e-4, hA - hB));
      const dsdP = Math.max(1e-4, eP.length() / (2 * dp));
      eH.normalize(); eP.normalize();
      const u1 = hs.A.clone().addScaledVector(q0.n, -hs.A.dot(q0.n));
      if (u1.lengthSq() < 1e-8) u1.copy(eH);
      u1.normalize();
      const u2 = new V3().crossVectors(q0.n, u1).normalize();
      const h1 = u1.dot(eH) / dsdH, h2 = u2.dot(eH) / dsdH;
      const p1 = u1.dot(eP) / dsdP, p2 = u2.dot(eP) / dsdP;
      return (dx: number, dy: number) => hs.surfHit(clamp(h0 + dx * h1 + dy * h2, 0.08, 0.94), phi0 + dx * p1 + dy * p2);
    };
    const crownSkin = headCol(hs.crestH, 0);
    hCoronet(headCrest, {
      kind: g.coronet.kind, h: g.coronet.h, n: g.coronet.n, flare: g.coronet.flare,
      skull: hs.skull, surfAt: hs.surfHit, samplerAt: headSampler, crestH: hs.crestH,
      headFwd: hs.A, headUp: hs.U,
      skinCol: crownSkin, tipCol: tipC, knobCol: knobC, leaf: g.leaf,
      a: g.coronet.kind === 'leaf' || g.coronet.kind === 'antler' ? swayOf(Z, hs.skull * 0.11, 1.35, hRnd) : rigid(),
      rnd: hRnd, glow: glow * 0.65,
    });

    // Supraorbital (brow) spines or bushy brow cirri above each eye
    const hasBrowCirri = (g.cirri > 0.24 || (g.mane ?? 0) > 0.25 || (g.tags ?? 0) > 0.25 || dragon) && g.form !== 'pygmy';
    const hasBrowSpines = g.headSpines > 0.28;
    for (const sd of [1, -1]) {
      const hB = clamp(hs.eyeH + 0.04, 0.35, 0.85), pB = sd * 0.66;
      const hb = hs.surfHit(hB, pB), cB = headCol(hB, pB);
      if (hasBrowCirri) {
        const len = hs.skull * (dragon ? 0.56 : 0.34 + 0.26 * Math.max(g.cirri, g.mane ?? 0, g.tags ?? 0));
        const bDir = hb.n.clone().addScaledVector(hs.U, 0.45).addScaledVector(hs.A, dragon ? 0.22 : -0.15).normalize();
        hCirrusRooted(headCrest, hb.P, hb.n, bDir, len, hs.skull * 0.056, hRnd, cB,
          swayOf(Z, len * 0.14, 1.45, hRnd), {
            style: dragon ? 'plume' : (g.tagStyle === 'lappet' ? 'lappet' : 'moss'),
            rootSampler: headSampler(hB, pB),
            prefTan: hs.A, droop: hs.A.clone().negate(),
