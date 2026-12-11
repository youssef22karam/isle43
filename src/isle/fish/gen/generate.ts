//  IchthyoGenesis — the procedural generator.
//
//    habitat + seed + novelty  →  a complete, coherent, 100% de-novo Species genome
// ─────────────────────────────────────────────────────────────────────────────
import type { Species } from '../engine/types';
import { BodyModel, isSuperior } from '../engine/model';
import { SPECIES } from '../data/species';
import { HABITAT, HABITATS, type HabitatId } from './habitats';
import { growDermis } from './dermis';
import { ANCHORS, LINEAGES, anchorsOf, type Anchor, type Lineage, type LineageId, type Niche } from './lineages';
import { blendSpecies, clone, compatKey, mutate } from './morph';
import { adapt, speedOf, type Note } from './adapt';
import { applyPaint, hueDrift, paint, STRATEGY_INFO, type Strategy } from './pigment';
import { headLivery } from './headlivery';
import { nameFish } from './names';
import { chance, clamp, hashSeed, makeRng, pick, r4, range, wpick, type Rnd } from './util';
import type { Plan, SnoutMode } from './genesis';
import { synthesizeOpenFish, type LifestyleId, type MorphTelemetry, type RegionId } from './morphospace';
import { synthesizeProceduralPattern } from './patternSynth';
import { solveHeadCoherence } from '../engine/coherence';
import { growOrnamental, mutateHorse, setOrnamentalAtlas, type Ornamental } from './ornamental';

export const SPECIES_BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
setOrnamentalAtlas(SPECIES_BY_ID);

export interface GenFish {
  key: string;
  species: Species;
  seed: number;
  habitat: HabitatId;
  novelty: number;
  niche: Niche;
  lineage: LineageId;
  anchor: string;
  parents: { id: string; name: string; share: number }[];
  real: boolean;
  strategy: Strategy | 'inherited';
  motifs: string[];
  notes: Note[];
  common: string;
  latin: string;
  description: string;
  epithetWhy: string;
  genome: { k: string; v: number; lo: string; hi: string }[];
  origin: 'generated' | 'blind' | 'migrated' | 'crossed' | 'atlas' | 'mutated';
  plan?: Plan;
  snoutMode?: SnoutMode;
  lifestyle?: LifestyleId;
  telemetry?: MorphTelemetry;
 region?: RegionId;
  clade?: string;
  L?: Lineage;
}

export const lineageOf = (g: Pick<GenFish, 'L' | 'lineage'>): Lineage => g.L ?? LINEAGES[g.lineage];

export function individual(sp: Species, seed: number): Species {
  if (seed === 1) return sp;
  const r = makeRng(seed * 7919);
  const j = (v: number, pct: number) => v * (1 + (r() - 0.5) * 2 * pct);
  return {
    ...sp,
    body: { ...sp.body, D: j(sp.body.D, 0.05), P: j(sp.body.P, 0.06), pD: j(sp.body.pD, 0.03), W: j(sp.body.W, 0.05) },
    mouth: { ...sp.mouth, gape: j(sp.mouth.gape, 0.05), angle: sp.mouth.angle + (r() - 0.5) * 4, sup: isSuperior(sp.mouth) },
    eye: { ...sp.eye, d: j(sp.eye.d, 0.06) },
    fins: {
      ...sp.fins,
      dorsal: sp.fins.dorsal?.map((f) => ({ ...f, h: j(f.h, 0.08) })),
      anal: sp.fins.anal?.map((f) => ({ ...f, h: j(f.h, 0.08) })),
      caudal: { ...sp.fins.caudal, span: j(sp.fins.caudal.span, 0.05) },
    },
  };
}

// ── coherence repair ────────────────────────────────────────────────────────
const finite = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);

export function repair(sp0: Species): Species {
  const sp = solveHeadCoherence(clone(sp0));
  const m = sp.mouth;
  if (sp.cephalic) {
    if (sp.plan !== 'ray' || !sp.body.disc || (m.kind ?? 'jaw') !== 'jaw') delete sp.cephalic;
    else {
      sp.cephalic.length = clamp(finite(sp.cephalic.length, 0.123), 0.075, 0.145);
      sp.cephalic.width = clamp(finite(sp.cephalic.width, 0.063), 0.036, 0.079);
      sp.cephalic.curl = clamp(finite(sp.cephalic.curl, 1.24), 0.55, 1.55);
    }
  }
  const f = sp.fins;
  if (f.caudal.type !== 'none' && !f.caudal.curve) {
    const c = f.caudal, D = sp.body.D;
    const fast = ['lunate', 'swallow', 'forked', 'lyre', 'hetero', 'hypo'].includes(c.type);
    const free = ['veil', 'delta', 'halfmoon', 'crown', 'double', 'clavus', 'whip', 'sword'].includes(c.type);
    if (!free && finite(D, 0) > 0.01) {
      const eel = sp.swim.mode === 'anguilliform';
      const cap = Math.max(sp.body.P * 2.6, D * (eel ? 1.25 : fast ? 3.0 : 1.75), 0.045);
      if (c.span > cap) {
        const k = Math.max(0.62, cap / c.span);
        if (c.len !== undefined) c.len = r4(c.len * k);
        if (c.lenUp !== undefined) c.lenUp = r4(c.lenUp * k);
        if (c.lenDn !== undefined) c.lenDn = r4(c.lenDn * k);
        c.span = r4(cap);
      }
    }
    c.span = r4(Math.max(c.span, sp.body.P * 2.2, 0.03));
  } else if (f.caudal.type !== 'none' && f.caudal.curve) {
    const maxSpan = sp.swim.mode === 'ornate' ? 1.32 : 0.68;
    f.caudal.span = r4(clamp(finite(f.caudal.span, 0.18), Math.max(sp.body.P * 1.9, 0.028), maxSpan));
  }
  return sp;
}

function genome(sp: Species, g: Pick<GenFish, 'habitat' | 'niche' | 'strategy' | 'novelty'>) {
  const crypsis: Record<string, number> = {
    cryptic: 0.05, kelp: 0.15, grass: 0.15, drab: 0.2, ghost: 0.3, deepBlack: 0.2, deepRed: 0.25, polar: 0.25,
    disruptive: 0.35, riverine: 0.35, silver: 0.3, matte: 0.25, deepSilver: 0.35, pelagicBold: 0.7, streamDisplay: 0.8,
    neon: 0.85, jewel: 0.9, reef: 0.95, tiger: 0.88, iridescent: 0.9, inherited: 0.5,
  };
  return [
    { k: 'Cruising speed', v: speedOf(HABITAT[g.habitat], g.niche), lo: 'hover', hi: 'sprint' },
    { k: 'Body depth', v: clamp(sp.body.D / 0.7), lo: 'eel', hi: 'disc' },
    { k: 'Eye size', v: clamp(sp.eye.d / Math.max(0.05, sp.HL) / 0.5), lo: 'blind', hi: 'huge' },
    { k: 'Gape', v: clamp(sp.mouth.gape / 0.2), lo: 'compact', hi: 'gulper' },
    { k: 'Livery', v: crypsis[g.strategy] ?? 0.5, lo: 'cryptic', hi: 'signal' },
    { k: 'Novelty', v: g.novelty, lo: 'typical', hi: 'wild' },
  ];
}

const sp = (id: string) => SPECIES_BY_ID[id];
function pickAnchor(r: Rnd, pool: Anchor[], hid: HabitatId, nativeOnly: boolean): Anchor | undefined {
  const w: Record<string, number> = {};
  for (const a of pool) if (sp(a.id) && (!nativeOnly || a.habitats.includes(hid))) w[a.id] = a.habitats.includes(hid) ? 3 : 1;
  if (!Object.keys(w).length) return undefined;
  return ANCHORS[wpick(r, w)];
}

/** Skin outgrowths scale with the body that carries them: a cirrus that suits a grouper would bury a pipefish. */
function fitDermis(sp: Species): Species {
 if (!sp.tags?.length) return sp;
 const k = clamp(sp.body.D / 0.24, 0.3, 1);
 return k > 0.995 ? sp : { ...sp, tags: sp.tags.map((t) => ({ ...t, len: r4(t.len * k) })) };
}

export interface GenOpts {
  novelty: number;
  lineage?: LineageId;
  origin?: GenFish['origin'];
  plan?: Plan;
  niche?: Niche;
  lifestyle?: LifestyleId;
  region?: RegionId;
  avoid?: Plan[];
  avoidSnouts?: SnoutMode[];
  avoidLifestyles?: LifestyleId[];
  avoidRegions?: RegionId[];
  want?: 'horse' | 'show';
}

/**
 * 100% OPEN-ENDED PROCEDURAL MORPHOGENESIS: zero fixed template or species catalog.
 * Samples & extrapolates a continuous 12-axis morphospace paired with a coherent lifestyle,
 * generating body geometry, optional/transformed appendages, parametric fins & tails,
 * coherent mouth & eye placement, dermal outgrowths, and multi-layer skin patterns at runtime.
 */
/** The show garden: ring-armoured seahorses & seadragons and veil-finned display fishes (gen/ornamental.ts). */
export function generateOrnamental(seed: number, o: GenOpts, want?: 'horse' | 'show'): GenFish {
  const novelty = clamp(o.novelty);
  let last: unknown;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const r = makeRng(hashSeed('ornamental', seed, attempt));
      return wrapOrnamental(growOrnamental(r, (seed + attempt * 7919) >>> 0, novelty, want), seed, novelty, o.origin ?? 'generated');
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error('ornamental morphogenesis failed');
}
function wrapOrnamental(made: Ornamental, seed: number, novelty: number, origin: GenFish['origin']): GenFish {
  const horse = made.kind === 'horse';
  const g = horse ? made.species : repair(made.species);
  if (!horse) {
    const md = new BodyModel(g, 1);
    for (let i = 1; i <= 40; i++) if (!Number.isFinite(md.top(i / 40) + md.bot(i / 40) + md.hw(i / 40))) throw new Error('non-finite outline');
  }
  const L: Lineage = { name: made.clade, kind: horse ? 'odd' : 'bony', niches: [horse ? 'cryptic' : 'picker'], mouth: false, body: true, roots: made.roots, nouns: made.nouns, caudal: null, finMods: true };
  return {
    key: `ornamental-${seed}-${Math.round(novelty * 100)}-${made.kind}`,
    species: g, seed, habitat: 'ornamental', novelty, niche: horse ? 'cryptic' : 'picker', lineage: horse ? 'syngnathid' : 'labyrinth', anchor: `open-${made.kind}`,
    parents: [], real: false, strategy: 'jewel', motifs: made.motifs, notes: made.notes,
    common: made.common, latin: made.latin, description: made.description, epithetWhy: made.epithetWhy, genome: made.genome,
    origin, plan: horse ? 'seahorse' : 'perch', clade: made.clade, L,
  };
}
/** Young of a seahorse: every gene drifts; a mate contributes either its pigment or its outgrowths. */
function foal(src: GenFish, seed: number, mate?: GenFish): GenFish {
  const r = makeRng(hashSeed('foal', src.key, seed));
  let g = mutateHorse(src.species.horse!, r, seed);
  const m = mate?.species.horse;
  if (m) g = chance(r, 0.5) ? { ...g, pal: clone(m.pal), pat: clone(m.pat), lichen: m.lichen, striations: m.striations } : { ...g, fronds: m.fronds, frondLen: m.frondLen, leaf: clone(m.leaf), spine: m.spine, bulb: m.bulb, cirri: m.cirri, coronet: clone(m.coronet), tagStyle: m.tagStyle, tagScale: m.tagScale, spineShape: m.spineShape, finShape: m.finShape, eggBrood: m.eggBrood };
  const species: Species = { ...clone(src.species), id: `novo-horse~${(seed >>> 0).toString(36)}k`, horse: g, color: { top: g.pal.ramp[0], side: g.pal.ramp[Math.floor(g.pal.ramp.length / 2)], belly: g.pal.belly } };
  return {
    ...src, key: `${src.key}-k${seed}`, species, seed, origin: mate ? 'crossed' : 'mutated',
    parents: mate ? [{ id: src.species.id, name: src.common, share: 0.5 }, { id: mate.species.id, name: mate.common, share: 0.5 }] : [{ id: src.species.id, name: src.common, share: 1 }],
  };
}

export function generateNovo(hid: HabitatId, seed: number, o: GenOpts): GenFish {
  if (hid === 'ornamental') return generateOrnamental(seed, o, o.want);
  const H = HABITAT[hid];
  const novelty = clamp(o.novelty);
  let last: unknown;
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      const r = makeRng(hashSeed('open', hid, seed, attempt));
      const n = synthesizeOpenFish(H, r, novelty, { lifestyle: o.lifestyle, region: o.region, avoidLifestyles: o.avoidLifestyles, avoidRegions: o.avoidRegions });
      n.sp = fitDermis(growDermis(n.sp, n.plan, n.niche, H, r, novelty, n.notes));
      const body = repair(n.sp);
      const p = paint(body, H, n.niche, n.L, r);
      let g = applyPaint(body, p);
      const synth = synthesizeProceduralPattern(g, n.telemetry.coords, n.telemetry.lifestyle.id, H, r, novelty);
      g = synth.sp;
      const hlv = headLivery(g, p.strategy, seed);
      g = repair(hlv.sp);
      const motifs = [...p.motifs, ...synth.motifs, ...hlv.motifs];
      const md = new BodyModel(g, 1);
      for (let i = 1; i <= 40; i++) {
        const s = i / 40;
        if (!Number.isFinite(md.top(s) + md.bot(s) + md.hw(s))) throw new Error('non-finite outline');
      }
      const nm = nameFish(g, H, n.L, n.niche, p.strategy, motifs, n.notes, '', novelty, r);
      g.id = `novo-${n.telemetry.lifestyle.id}~${(seed >>> 0).toString(36)}${attempt}`;
      g.name = nm.common;
      g.sci = nm.latin;
      g.note = nm.description;
      const info = STRATEGY_INFO[p.strategy];
      const out: GenFish = {
        key: `${hid}-${seed}-${Math.round(novelty * 100)}-open`,
        species: g, seed, habitat: hid, novelty, niche: n.niche, lineage: n.lineage, anchor: `open-${n.telemetry.lifestyle.id}`,
        parents: [], real: false, strategy: p.strategy, motifs,
        notes: [n.notes[0], { icon: '◐', title: info.name, text: info.why[0].toUpperCase() + info.why.slice(1) + '.' }, ...n.notes.slice(1)],
        common: nm.common, latin: nm.latin, description: nm.description, epithetWhy: nm.epithetWhy, genome: [],
        origin: o.origin ?? 'generated', plan: n.plan, snoutMode: n.snoutMode,
        lifestyle: n.telemetry.lifestyle.id, telemetry: n.telemetry, region: n.region, clade: n.clade, L: n.L,
      };
      out.genome = genome(g, out);
      return out;
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error('open morphogenesis failed');
}

export function generate(hid: HabitatId, seed: number, o: GenOpts): GenFish {
  if (hid === 'ornamental') return generateOrnamental(seed, o);
  const novelty = clamp(o.novelty);
  if (novelty >= 0.08 && !o.lineage) return generateNovo(hid, seed, o);
  const r = makeRng(hashSeed('gen', hid, seed, Math.round(novelty * 100)));
  const w: Partial<Record<LineageId, number>> = {};
  for (const a of Object.values(ANCHORS)) if (a.habitats.includes(hid)) w[a.lineage] = Math.min(2.2, (w[a.lineage] ?? 0) + 1);
  const lineage = o.lineage ?? wpick(r, w, 'perch');
  const pool = anchorsOf(lineage);
  const anchor = pickAnchor(r, pool, hid, true) ?? pickAnchor(r, pool, hid, false)!;
  const base = sp(anchor.id);
  const s = individual(base, seed === 1 ? 2 : seed);
  return finalizeReal(s, base, hid, seed, novelty, anchor.niche, lineage, anchor.id, o.origin ?? 'generated');
}

function finalizeReal(
  s: Species, base: Species, hid: HabitatId, seed: number, novelty: number,
  niche: Niche, lineage: LineageId, anchor: string, origin: GenFish['origin'],
): GenFish {
  const out: GenFish = {
    key: `${hid}-${seed}-${Math.round(novelty * 100)}`,
    species: s, seed, habitat: hid, novelty, niche, lineage, anchor,
    parents: [{ id: base.id, name: base.name, share: 1 }],
    real: true, strategy: 'inherited', motifs: ['natural pattern'],
    notes: [{ icon: '✓', title: 'Measured reference species', text: `A real species from the reference atlas (${base.sci}), shown with subtle individual variation.` }],
    common: base.name, latin: base.sci, description: base.note, epithetWhy: '', genome: [], origin,
  };
  out.genome = genome(s, out);
  return out;
}

export function fromSpecies(s: Species): GenFish {
  const a = ANCHORS[s.id.split('~')[0]];
  const hid = a?.habitats[0] ?? 'reef';
  return finalizeReal(s, s, hid, 1, 0, a?.niche ?? 'picker', a?.lineage ?? 'perch', s.id, 'atlas');
}

export function blind(seed: number): GenFish {
  const r = makeRng(hashSeed('blind', seed));
  const h = pick(r, HABITATS).id;
  const nov = r4(clamp(range(r, 0.48, 0.98)));
  return { ...generateNovo(h, seed, { novelty: nov, origin: 'blind' }), origin: 'blind' };
}

export function census(hid: HabitatId, seed: number, n: number, novelty: number): GenFish[] {
  const out: GenFish[] = [];
  const seen = new Set<string>();
  for (let i = 0; out.length < n && i < n * 6; i++) {
    const f = generateNovo(hid, hashSeed('census', seed, i) % 1e9, {
      novelty: clamp(Math.max(0.28, novelty) + ((i % 3) - 1) * 0.1),
      avoidLifestyles: out.slice(-3).reverse().map((x) => x.lifestyle).filter((x): x is LifestyleId => !!x),
 avoidRegions: out.slice(-2).reverse().map((x) => x.region).filter((x): x is RegionId => !!x),
    });
    const k = hid === 'ornamental' ? f.key : `${f.lifestyle}-${f.plan}-${f.species.fins.caudal.type}`;
    if (seen.has(k) && i < n * 4) continue;
    seen.add(k);
    out.push(f);
  }
  return out;
}

export function migrate(src: GenFish, hid: HabitatId, seed: number, novelty: number): GenFish {
  if (src.species.horse) return { ...src, key: `${src.key}-m${hid}`, habitat: hid, origin: 'migrated' };
  const H = HABITAT[hid], L = lineageOf(src);
  const r = makeRng(hashSeed('migrate', src.key, hid, seed));
  const nw: Partial<Record<Niche, number>> = {};
  for (const n of L.niches) nw[n] = H.niches[n] ?? 0.05;
  const niche = wpick(r, nw, src.niche);
  const nov = Math.max(0.5, novelty);
  const ad = adapt(clone(src.species), { H, niche, L, r, k: clamp(0.55 + 0.45 * nov), novelty: nov });
  const p = paint(ad.sp, H, niche, L, r);
  let g = applyPaint(ad.sp, p);
  const hlv = headLivery(g, p.strategy, seed);
  g = repair(hlv.sp);
  p.motifs.push(...hlv.motifs);
  const nm = nameFish(g, H, L, niche, p.strategy, p.motifs, ad.notes, src.anchor, nov, r);
  g = { ...g, id: `${src.anchor}~m${(seed >>> 0).toString(36)}`, name: nm.common, sci: nm.latin, note: nm.description };
  const out: GenFish = {
    ...src, key: `mig-${src.key}-${hid}-${seed}`, species: g, seed, habitat: hid, novelty: nov, niche, real: false,
    strategy: p.strategy, motifs: p.motifs,
    notes: [
      { icon: '➜', title: `Colonised the ${H.name}`, text: `Descendant of ${src.common} reshaped by new habitat physics.` },
      { icon: '◐', title: STRATEGY_INFO[p.strategy].name, text: STRATEGY_INFO[p.strategy].why[0].toUpperCase() + STRATEGY_INFO[p.strategy].why.slice(1) + '.' },
      ...ad.notes,
    ],
    common: nm.common, latin: nm.latin, description: nm.description, epithetWhy: nm.epithetWhy, origin: 'migrated',
    parents: [{ id: src.species.id, name: src.common, share: 1 }],
  };
  out.genome = genome(g, out);
  return out;
}

export function offspring(src: GenFish, seed: number): GenFish {
  if (src.species.horse) return foal(src, seed);
  const L = lineageOf(src);
  const r = makeRng(hashSeed('kid', src.key, seed));
  let g = mutate(src.species, r, 0.9, L.mouth);
  if (!src.real && chance(r, 0.55)) g = hueDrift(g, r, 0.4);
  g = repair(g);
  g = { ...g, id: `${src.anchor}~k${(seed >>> 0).toString(36)}` };
  const out: GenFish = {
    ...src, key: `kid-${src.key}-${seed}`, species: g, seed, real: false, origin: 'mutated',
    parents: [{ id: src.species.id, name: src.common, share: 1 }],
    notes: [{ icon: '❦', title: 'Offspring', text: `A descendant of ${src.common}: heritable variation in proportions, fins and colour.` }, ...src.notes.filter((n) => n.title !== 'Measured reference species')],
  };
  if (src.real) { out.common = `${src.common} (variant)`; g.name = out.common; }
  out.genome = genome(g, out);
  return out;
}

export function cross(a: GenFish, b: GenFish, seed: number, share = 0.4): GenFish {
  const r = makeRng(hashSeed('cross', a.key, b.key, seed));
  const A = a.species, B = b.species;
  if (A.horse || B.horse) return foal(A.horse ? a : b, seed, A.horse && B.horse ? b : undefined);
  const ok = compatKey(A) === compatKey(B);
  let g: Species;
  const notes: Note[] = [];
  if (ok) {
    g = blendSpecies(A, B, share);
    notes.push({ icon: '⚭', title: 'Hybrid', text: `Silhouettes, fins, jaws and colours interpolated ${Math.round((1 - share) * 100)} : ${Math.round(share * 100)} between parents.` });
  } else {
    g = clone(A);
    g.color = clone(B.color);
    g.fins = { ...g.fins, color: B.fins.color, tip: B.fins.tip, caudal: { ...g.fins.caudal, color: B.fins.caudal.color, tip: B.fins.caudal.tip, pattern: B.fins.caudal.pattern } };
    g.eye = { ...g.eye, iris: B.eye.iris, iris2: B.eye.iris2 };
    notes.push({ icon: '⚭', title: 'Introgression', text: `Incompatible body plans: offspring keeps ${a.common}'s anatomy and inherits ${b.common}'s livery.` });
  }
  g = repair(mutate(g, r, 0.4, lineageOf(a).mouth));
  const H = HABITAT[a.habitat], L = lineageOf(a);
  const nm = nameFish(g, H, L, a.niche, 'inherited', [...a.motifs, ...b.motifs], notes, a.anchor, 0.6, r);
  g = { ...g, id: `${a.anchor}~x${(seed >>> 0).toString(36)}`, name: nm.common, sci: `${nm.latin.split(' ')[0]} × ${(b.latin.split(' ')[1] ?? 'hybrida')}`, note: nm.description };
  const out: GenFish = {
    ...a, key: `x-${a.key}-${b.key}-${seed}`, species: g, seed, real: false, origin: 'crossed', strategy: 'inherited',
    motifs: [...a.motifs.slice(0, 2), ...b.motifs.slice(0, 2)],
    parents: [{ id: A.id, name: a.common, share: r4(1 - share) }, { id: B.id, name: b.common, share: r4(share) }],
    notes: [...notes, ...a.notes.slice(0, 2)],
    common: nm.common, latin: g.sci, description: nm.description, epithetWhy: nm.epithetWhy,
  };
  out.genome = genome(g, out);
  return out;
}
