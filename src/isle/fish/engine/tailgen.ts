// ─────────────────────────────────────────────────────────────────────────────
//  Caudal morphogenesis – no two tails are the same.
//
//  A caudal type (forked, lunate, rounded …) is only the bauplan. A living tail is grown ray by ray:
//  lobes are never mirror images, every lepidotrichium ends where it ends, the fan is spread unevenly,
//  the membrane keeps a resting set in three dimensions, old fins are nicked and split, and pigment is
//  laid down by chromatophores that follow the rays. This module derives all of that deterministically
//  from the specimen (id + seed) and from what the body tells us about the animal:
//
//    · stiff hydrofoils (lunate, swallow, heterocercal) stay clean and precise, with dusky leading edges
//    · fan tails of barred / spotted / mottled fishes carry staggered rows of membrane spots
//    · a mid-lateral body stripe runs on through the central rays
//    · flowing display tails are soft, uneven and hyaline toward the margin
//    · deep-sea and melanistic fishes keep plain, translucent, worn fins
//    · authored atlas species keep their painted livery and only gain the organic irregularity
// ─────────────────────────────────────────────────────────────────────────────
import type { CaudalSpec, CaudalType, Species } from './types';
import { clamp, hashStr, lerp, rng } from './math';
/** Chromatophore layers evaluated per pixel on a fin (all 0..1 unless noted). */
export interface FinLivery {
  rayPig: number;    // −1 pale rays on dark membrane … +1 melanophores lining the rays
  streak: number;    // pigment drifting along the rays (tonal streaks & clouds)
  lobeEdge: number;  // dusky leading edges (both lobes of a caudal, anterior ray of other fins)
  stripe: number;    // body stripe continued through the central caudal rays
  submargin: number; // dark submarginal band with a pale distal edge
  basal: number;     // dark crescent across the fin base
  wear: number;      // split membranes, nibbled margin
  seed: number;
  bands: number;     // number of staggered spot rows across the rays (0 = none)
  bandK: number;     // their strength
  stripeU: number;   // fan position of the central stripe
  clear: number;     // hyaline clearing toward the margin
}
export interface TailGenome {
  /** margin length multiplier along the fan (u = 0 dorsal edge … 1 ventral edge) */
  len: (u: number) => number;
  /** uneven spreading of the rays: monotone warp of the fan coordinate */
  spread: (u: number) => number;
  /** convex bow of the dorsal / ventral leading rays */
  bowUp: number;
  bowDn: number;
  /** resting three-dimensional set of the membrane, lateral offset in SL */
  camber: (u: number, v: number) => number;
  liv: FinLivery;
  generated: boolean;
}
const STIFF = new Set<CaudalType>(['lunate', 'swallow', 'hetero', 'hypo']);
const FLOW = new Set<CaudalType>(['veil', 'delta', 'halfmoon', 'crown', 'double', 'whip']);
/** how strongly the outermost (procurrent, unbranched) rays fall short of the lobe: [amount, extent along the fan] */
const CORNER: Partial<Record<CaudalType, [number, number]>> = {
  truncate: [0.15, 0.15], emarginate: [0.12, 0.13], doubleEm: [0.10, 0.10], forked: [0.065, 0.07], lyre: [0.03, 0.05],
  lunate: [0.02, 0.04], swallow: [0.015, 0.035], hypo: [0.03, 0.05], delta: [0.05, 0.08],
};
const lum = (hex: string | undefined) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return 0.4;
  const n = parseInt(m[1], 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};
const TAU = Math.PI * 2;
export function tailGenome(sp: Species, seed: number, cs: CaudalSpec, cart: boolean): TailGenome {
  const R = rng((Math.imul(seed | 0, 0x9e3779b1) ^ hashStr(sp.id) ^ 0x7a11f15) >>> 0);
  const between = (a: number, b: number) => lerp(a, b, R());
  const t = cs.type;
  const stiff = cart || STIFF.has(t);
  const flow = !cart && (FLOW.has(t) || (cs.fray ?? 0) > 0.3);
  const irr = (stiff ? 0.32 : flow ? 1.3 : 0.85) * between(0.7, 1.3);
  // ── silhouette ──────────────────────────────────────────────────────────────
  // dorso-ventral asymmetry: one lobe is always a little longer (types that are asymmetric by design keep theirs)
  const fixedAsym = t === 'hetero' || t === 'hypo' || t === 'sword' || t === 'veil';
  const asym = cs.asym ?? (fixedAsym ? 0 : (R() - 0.5) * (stiff ? 0.05 : 0.14));
  // slow wander of the margin: three incommensurate waves
  const A = [0.034, 0.022, 0.012].map((a) => a * irr * between(0.6, 1.4));
  const F = [between(0.7, 1.3), between(1.9, 2.9), between(3.6, 5.2)];
  const PH = [R(), R(), R()];
  const wander = (u: number) => A[0] * Math.sin(TAU * (F[0] * u + PH[0])) + A[1] * Math.sin(TAU * (F[1] * u + PH[1])) + A[2] * Math.sin(TAU * (F[2] * u + PH[2]));
  // every ray ends at its own length; the membrane spans from tip to tip
  const rays = cart ? 0 : Math.max(1, Math.round(cs.rays ?? 20));
  const tips = Array.from({ length: rays + 2 }, () => (R() - 0.5) * 2);
  const rj = cart ? 0 : (stiff ? 0.006 : flow ? 0.028 : 0.017) * between(0.6, 1.5);
  const rayTip = (u: number) => {
    if (rj === 0) return 0;
    const x = clamp(u * rays + 0.5, 0, rays + 0.999);
    const i = Math.floor(x), f = x - i;
    return lerp(tips[i], tips[i + 1], f * f * (3 - 2 * f)) * rj;
  };
  const [cr0, cw] = CORNER[t] ?? [0, 0.1];
  const crU = cr0 * between(0.55, 1.5), crD = cr0 * between(0.55, 1.5);
  const corner = (u: number) => 1 - (u < 0.5 ? crU : crD) * Math.pow(Math.max(0, 1 - Math.min(u, 1 - u) / cw), 2);
  const len = (u: number) => (1 + asym * (1 - 2 * u)) * (1 + wander(u) + rayTip(u)) * corner(u);
  // ── ray spacing: a relaxed fan is never spread evenly ───────────────────────
  const sk = Math.min(irr, 1.2);
  const c1 = (R() - 0.5) * 0.036 * sk, c2 = (R() - 0.5) * 0.016 * sk, c3 = (R() - 0.5) * 0.008 * sk;
  const spread = (u: number) => u + c1 * Math.sin(TAU * u) + c2 * Math.sin(2 * TAU * u) + c3 * Math.sin(3 * TAU * u);
  // ── resting set of the membrane in 3-D (cupping, twist, a soft ripple toward the margin) ──
  const cAmp = cs.span * (stiff ? 0.010 : flow ? 0.065 : 0.032) * between(0.5, 1.3);
  const k1 = between(0.8, 1.6), p1 = R(), k2 = between(1.2, 2.6), p2 = R();
  const tw = (R() - 0.5) * 1.2, rip = between(0.15, 0.5) * (flow ? 1.4 : 1), cup = R() < 0.5 ? -1 : 1;
  const camber = (u: number, v: number) => cAmp * (
    cup * Math.sin(Math.PI * (u * k1 + p1)) * Math.pow(v, 1.6)
    + tw * (u - 0.5) * 2 * Math.pow(v, 1.3)
    + rip * Math.sin(TAU * (u * k2 + p2)) * Math.pow(v, 2.4)
  );
  // ── livery: what the rest of the animal says about its tail ────────────────
  const generated = sp.id.includes('~') || sp.id.startsWith('novo-');
  const authored = !generated || !!cs.marks?.length;
  const layers = sp.color.layers ?? [];
  const has = (...k: string[]) => layers.some((l) => k.includes(l.k) && ((l as { a?: number }).a ?? 1) > 0.25);
  const bars = has('bars', 'band'), spots = has('spots', 'lattice', 'blotch', 'row');
  const mott = has('mottle', 'vermic', 'reticulate', 'waves', 'flow');
  const midStripe = layers.some((l) => l.k === 'stripe' && l.h > 0.32 && l.h < 0.68 && (l.s1 ?? 1) > 0.9 && (l.a ?? 1) > 0.3);
  const dark = /deep/i.test(sp.group) || lum(sp.color.side) < 0.13;
  const ornate = sp.swim.mode === 'ornate';
  const liv: FinLivery = {
    rayPig: (R() < (ornate ? 0.5 : 0.3) ? -1 : 1) * between(0.15, ornate ? 0.48 : 0.55) * (authored ? 0.5 : 1),
    streak: between(0.35, ornate ? 0.72 : 0.8) * (authored ? 0.55 : 1),
    lobeEdge: 0, stripe: 0, submargin: 0, basal: 0,
    wear: clamp(cs.wear ?? (ornate ? Math.pow(R(), 3.2) * 0.05 : (Math.pow(R(), 2.2) * 0.62 + 0.05 + (cs.fray ?? 0) * 0.45) * (stiff ? 0.45 : 1) * (authored ? 0.6 : 1))),
    seed: R() * 37,
    bands: 0, bandK: 0, stripeU: 0.5,
    clear: cart ? 0 : clamp(between(0.15, ornate ? 0.42 : 0.5) * (flow ? 1.15 : 1)),
  };
  if (!authored && !cart) {
    const plain = !cs.pattern || cs.pattern === 'none';
    if (stiff || t === 'forked' || t === 'lyre') {
      if (R() < 0.7) liv.lobeEdge = between(0.3, 0.8);
      if (R() < 0.45) liv.submargin = between(0.2, 0.5);
      if (midStripe && R() < 0.8) liv.stripe = between(0.5, 0.85);
    } else {
      if (plain && R() < (bars ? 0.85 : spots || mott ? 0.7 : 0.35)) {
        liv.bands = Math.round(bars ? between(2, 5) : between(3, 8));
        liv.bandK = bars ? between(0.5, 0.8) : between(0.3, 0.6);
      }
      if (R() < 0.45) liv.submargin = between(0.25, 0.65);
      if (R() < 0.35) liv.basal = between(0.3, 0.7);
      if (midStripe && R() < 0.6) liv.stripe = between(0.4, 0.8);
      if (flow && R() < 0.5) liv.lobeEdge = between(0.2, 0.5);
    }
    if (dark) {
      liv.bands = 0; liv.stripe = 0; liv.submargin *= 0.4; liv.basal *= 0.5;
      liv.clear = Math.max(liv.clear, 0.45); liv.wear = Math.max(liv.wear, 0.25);
    }
  }
  if (cart) {
    // sharks: no rays to line, but dusky tips and trailing margins are the rule
    liv.rayPig = 0; liv.wear *= 0.5;
    if (generated && R() < 0.6) liv.submargin = between(0.3, 0.7);
  }
  return { len, spread, bowUp: between(0.03, 0.115), bowDn: between(0.03, 0.115), camber, liv, generated };
}
/** The other fins grow from the same skin: they share the tail's chromatophore habits, toned down. */
export function finLivery(tail: FinLivery, kind: 'median' | 'paired', own: { pattern?: string; marks?: unknown[]; ocellus?: unknown; edge?: string }, idx = 0): FinLivery {
  const busy = (!!own.pattern && own.pattern !== 'none') || !!own.marks?.length || !!own.ocellus;
  const median = kind === 'median';
  return {
    ...tail,
    seed: tail.seed + 3.7 * (idx + 1) + (median ? 0 : 11.3),
    lobeEdge: tail.lobeEdge * (median ? 0.6 : 0.35),
    stripe: 0, basal: 0,
    bands: median && !busy && tail.bands > 0 ? Math.max(2, Math.round(tail.bands * 0.7)) : 0,
    bandK: tail.bandK * 0.85,
    submargin: own.edge || busy ? 0 : tail.submargin * (median ? 0.7 : 0.3),
    wear: tail.wear * (median ? 0.6 : 0.4),
    clear: clamp(tail.clear * (median ? 1 : 1.35)),
    streak: tail.streak * (median ? 1 : 0.8),
  };
}
