// ─────────────────────────────────────────────────────────────────────────────
//  SEAHORSES & ORNAMENTAL FISHES — the show garden.
//  Two open-ended procedural generators share this habitat:
//   · growHorse    – ring-armoured seahorses & seadragons with seamlessly
//                    blended skin tags, sculptural coronets & multi-bladed
//                    kelp fronds (gen/horsegen.ts · engine/seahorse.ts).
//   · growShowFish – display fishes with an extraordinary variety of 3D silk-
//                    ruffled wings (18 caudal wing architectures, 8 pectoral
//                    wing archetypes including Dumbo, Butterfly, Angel &
//                    Peacock wings, sweeping dorsal/anal curtains, flowing
//                    pelvic plumes and 10 procedural fin shader liveries).
// ─────────────────────────────────────────────────────────────────────────────
import type { CaudalCurveSpec, CaudalSpec, CaudalType, FinCurveSpec, FinPattern, FinShape, HorseGenome, Layer, MedianFin, PairedFin, Species } from '../engine/types';
import type { Note } from './adapt';
import { clone, mutate } from './morph';
import { chance, clamp, colorWord, darker, hsl, irange, lighter, mix, pick, r4, range, seq, wpick, type Rnd } from './util';
import { growHorse } from './horsegen';
export { growHorse };

export interface Ornamental {
  species: Species;
  kind: 'horse' | 'show';
  common: string;
  latin: string;
  description: string;
  epithetWhy: string;
  clade: string;
  notes: Note[];
  motifs: string[];
  roots: string[];
  nouns: string[];
  genome: { k: string; v: number; lo: string; hi: string }[];
  rarity: number;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const LATIN_COL: [string, string][] = [['Gold', 'aureus'], ['Amber', 'succineus'], ['Orange', 'aurantius'], ['Crimson', 'coccineus'], ['Red', 'ruber'], ['Scarlet', 'miniatus'], ['Rose', 'roseus'], ['Pink', 'roseus'], ['Magenta', 'purpurascens'], ['Violet', 'violaceus'], ['Purple', 'purpureus'], ['Indigo', 'indicus'], ['Blue', 'caeruleus'], ['Azure', 'azureus'], ['Cobalt', 'cyaneus'], ['Teal', 'thalassinus'], ['Turquoise', 'turcosus'], ['Green', 'viridis'], ['Emerald', 'smaragdinus'], ['Olive', 'olivaceus'], ['Lime', 'citrinus'], ['Yellow', 'flavus'], ['Lemon', 'citrinus'], ['Pearl', 'margaritifer'], ['Silver', 'argenteus'], ['Ebony', 'niger'], ['Sooty', 'fuliginosus'], ['Slate', 'ardesiacus'], ['Bronze', 'aeneus'], ['Copper', 'cupreus'], ['Rust', 'ferrugineus'], ['Sand', 'arenatus'], ['Ivory', 'eburneus'], ['Cream', 'eburneus'], ['Coral', 'corallinus'], ['Peach', 'persicinus']];
const latinOf = (word: string, r: Rnd, extra: string[]) => {
  const hit = LATIN_COL.find(([w]) => word.toLowerCase().includes(w.toLowerCase()));
  return chance(r, 0.55) && hit ? hit[1] : pick(r, extra);
};

// ── ORNAMENTAL DISPLAY FISHES ───────────────────────────────────────────────
interface Chassis { id: string; nouns: string[]; genus: string[]; w: number; clade: string; fin: number; wingBias: number; len: [number, number] }
const CHASSIS: Chassis[] = [
  { id: 'siamese-fighting-fish', nouns: ['Betta', 'Fighter', 'Plumetail', 'Silkwing'], genus: ['Betta', 'Velabetta'], w: 2.1, clade: 'Show bettas', fin: 1.12, wingBias: 0.95, len: [0.055, 0.085] },
  { id: 'guppy', nouns: ['Guppy', 'Fantail', 'Ribbonswallow'], genus: ['Poecilia', 'Lebistes'], w: 1.65, clade: 'Fancy livebearers', fin: 0.96, wingBias: 0.85, len: [0.032, 0.062] },
  { id: 'goldfish', nouns: ['Veiltail', 'Butterfly-tail', 'Ryukin', 'Celestial'], genus: ['Carassius', 'Chrysocarpio'], w: 1.15, clade: 'Fancy goldfishes', fin: 0.92, wingBias: 0.80, len: [0.10, 0.25] },
  { id: 'freshwater-angelfish', nouns: ['Angelfish', 'Sailfin', 'Seraph-angel'], genus: ['Pterophyllum', 'Velifera'], w: 1.15, clade: 'Veil angelfishes', fin: 0.90, wingBias: 0.85, len: [0.10, 0.19] },
  { id: 'discus', nouns: ['Discus', 'Sun-disc', 'Pompadour'], genus: ['Symphysodon', 'Heliodiscus'], w: 0.72, clade: 'Discus', fin: 0.58, wingBias: 0.60, len: [0.12, 0.22] },
  { id: 'emperor-angelfish', nouns: ['Angelfish', 'Empress', 'Reef-angel'], genus: ['Pomacanthus', 'Holacanthus'], w: 0.78, clade: 'Reef angelfishes', fin: 0.65, wingBias: 0.72, len: [0.12, 0.38] },
  { id: 'pearl-gourami', nouns: ['Gourami', 'Threadfin', 'Lacewing'], genus: ['Trichopodus', 'Trichogaster'], w: 0.95, clade: 'Gouramis', fin: 0.85, wingBias: 0.82, len: [0.06, 0.13] },
  { id: 'koi-carp', nouns: ['Butterfly Koi', 'Dragon-carp', 'Longfin Koi'], genus: ['Cyprinus', 'Nishikigoi'], w: 0.88, clade: 'Longfin koi', fin: 0.88, wingBias: 0.92, len: [0.30, 0.80] },
  { id: 'guppy', nouns: ['Killifish', 'Nothobranch', 'Lyre-panchax'], genus: ['Nothobranchius', 'Aphyosemion', 'Fundulopanchax'], w: 1.15, clade: 'Killifishes', fin: 0.68, wingBias: 0.65, len: [0.04, 0.075] },
  { id: 'copperband-butterflyfish', nouns: ['Butterflyfish', 'Bannerfish', 'Wing-coral'], genus: ['Chelmon', 'Chaetodon', 'Heniochus'], w: 0.78, clade: 'Butterflyfishes', fin: 0.68, wingBias: 0.78, len: [0.10, 0.22] },
];

type TailKind =
  | 'halfmoon' | 'rose' | 'feather' | 'crown' | 'kingcrown' | 'veil' | 'double' | 'butterfly'
  | 'lyre' | 'doublesword' | 'topsword' | 'bottomsword' | 'delta' | 'spade' | 'pintail'
  | 'ribbon' | 'trilobe' | 'fan';

const TAIL_WORD: Record<TailKind, [string, string]> = {
  halfmoon: ['Halfmoon', 'A crisp 180°–200° semicircular half-moon wing whose rays divide three times into gossamer silk.'],
  rose: ['Rosetail', 'Ultra-dense branched rays ruffle the outer silk margin into overlapping baroque rose petals.'],
  feather: ['Feathertail', 'Deeply scalloped, ruffled overlapping plumage that ripples like spun silk feathers in the current.'],
  crown: ['Crowntail', 'Inter-ray webbing recedes in Gothic arches, leaving slender curved ray tips crowning the fan.'],
  kingcrown: ['King Crowntail', 'Twin cross-ray crown spikes pierce a deeply scalloped, iridescent lace margin.'],
  veil: ['Veiltail', 'A sumptuous, drooping waterfall veil of translucent silk trailing gracefully behind the body.'],
  double: ['Doubletail', 'The caudal wing cleaves down its midline into twin synchronized full-moon silk fans.'],
  butterfly: ['Butterfly-tail', 'Two flared, waisted butterfly-wing lobes spread wide with delicate scalloped trailing edges.'],
  lyre: ['Lyretail', 'Sweeping outer rays curve like a golden musical lyre around a scalloped jewel fan.'],
  doublesword: ['Double-Sword', 'Razor-straight upper and lower iridescent sword blades frame a shimmering central fan.'],
  topsword: ['Top-Sword', 'The uppermost caudal rays launch straight back into a glowing dorsal sword lance.'],
  bottomsword: ['Swordtail', 'Ventral caudal rays sweep aft into a vivid, contrasting sword blade.'],
  delta: ['Super-Delta', 'A sweeping, broad triangular show wing spreading cleanly from a narrow peduncle.'],
  spade: ['Spadetail', 'The caudal fan tapers into a sculpted diamond-lanceolate jewel point.'],
  pintail: ['Pintail', 'A rounded, glowing fan pierced at its centre by a long, supple needle streamer.'],
  ribbon: ['Swallow-Ribbon', 'Deeply forked gossamer ribbon streamers billow gracefully behind a scalloped inner crescent.'],
  trilobe: ['Trident-Plume', 'Three distinct floral silk lobes — upper wing, central plume and lower wing — bloom in unison.'],
  fan: ['Jewel-Fan', 'A lushly rounded concentric multi-banded show fan characteristic of prize killifishes.'],
};

type WingKind = 'dumbo' | 'butterfly' | 'angel' | 'peacock' | 'ribbon' | 'crowntail' | 'phoenix' | 'crystal';
const WING_DESC: Record<WingKind, [string, string]> = {
  dumbo: ['Dumbo-ear', 'Oversized, ruffled elephant-ear silk pectoral wings flare wide like fluttering petals on each flank.'],
  butterfly: ['Butterfly-wing', 'Bi-lobed scalloped butterfly pectoral wings spread horizontally in glowing contrasting colours.'],
  angel: ['Seraph-wing', 'Long, sweeping gossamer angel wings arch aft with trailing silk streamers and radiant rays.'],
  peacock: ['Peacock-wing', 'Wide pleated fan wings adorned with iridescent jewel ocelli and shimmering mosaic patterns.'],
  ribbon: ['Ribbon-wing', 'Supple silk pectoral wings whose central rays draw out into floating gossamer ribbons.'],
  crowntail: ['Lace-crown wing', 'Delicately scalloped crowntail pectoral wings with crisp protruding ray tips.'],
  phoenix: ['Phoenix-wing', 'Swept, scalloped dragon-flame wings glowing with metallic sunburst striations.'],
  crystal: ['Glass-fan wing', 'Translucent pearlescent pectoral fans rimmed with crisp contrasting show bands.'],
};

function growTail(r: Rnd, kind: TailKind, k: number): CaudalSpec {
  const len = range(r, 0.38, 0.56) + 0.24 * k * r();
  const base: CaudalSpec = { type: 'rounded', span: 0.58, len: r4(len), rays: irange(r, 28, 44) };
  const C = (type: CaudalType, span: number, c: CaudalCurveSpec, x: Partial<CaudalSpec> = {}): CaudalSpec => ({
    ...base, type, span: r4(span),
    curve: Object.fromEntries(Object.entries(c).map(([q, v]) => [q, typeof v === 'number' ? r4(v) : v])) as unknown as CaudalCurveSpec,
    ...x,
  });
  switch (kind) {
    case 'halfmoon':
      return C('halfmoon', range(r, 0.94, 1.24), {
        up: 0.5, lenUp: len * range(r, 0.94, 1.08), lenDn: len * range(r, 0.94, 1.08), lenMid: len * 1.02,
        forkPow: 1.15, convex: range(r, 0.90, 1), scallopFreq: irange(r, 0, 5), scallopAmp: range(r, 0, 0.06),
        ruffle: range(r, 0.16, 0.42), ruffleFreq: range(r, 4.5, 7.5), flowing: true,
      }, { rays: irange(r, 34, 48) });
    case 'rose':
      return C('halfmoon', range(r, 1.00, 1.28), {
        up: 0.5, lenUp: len * 1.05, lenDn: len * 1.05, lenMid: len * 1.06,
        forkPow: 1.12, convex: range(r, 0.92, 1), scallopFreq: irange(r, 6, 12), scallopAmp: range(r, 0.11, 0.22),
        scallopSharp: range(r, 0.65, 1.05), drape: range(r, 0.02, 0.14),
        ruffle: range(r, 0.65, 1.0), ruffleFreq: range(r, 7.5, 12.5), flowing: true,
      }, { rays: irange(r, 46, 64), fray: r4(range(r, 0.08, 0.22)) });
    case 'feather':
      return C('halfmoon', range(r, 0.96, 1.24), {
        up: 0.5, lenUp: len * 1.04, lenDn: len * 1.04, lenMid: len * 1.0,
        forkPow: 1.15, convex: range(r, 0.88, 1), scallopFreq: irange(r, 8, 14), scallopAmp: range(r, 0.18, 0.30),
        scallopSharp: range(r, 1.15, 1.75), drape: range(r, 0.04, 0.16),
        ruffle: range(r, 0.58, 0.95), ruffleFreq: range(r, 6.5, 11.0), flowing: true,
      }, { rays: irange(r, 42, 60), fray: r4(range(r, 0.24, 0.44)) });
    case 'crown':
      return C('crown', range(r, 0.85, 1.16), {
        up: 0.5, lenUp: len * 0.98, lenDn: len * 0.98, lenMid: len * 1.02,
        forkPow: 1.18, convex: range(r, 0.84, 0.98), scallopFreq: irange(r, 10, 16), scallopAmp: range(r, 0.30, 0.48),
        scallopSharp: range(r, 1.85, 2.7), ruffle: range(r, 0.12, 0.32), ruffleFreq: range(r, 5, 8), flowing: true,
      }, { rays: irange(r, 26, 38), fray: r4(range(r, 0.55, 0.88)) });
    case 'kingcrown':
      return C('crown', range(r, 0.90, 1.20), {
        up: 0.5, lenUp: len * 1.0, lenDn: len * 1.0, lenMid: len * 1.04,
        forkPow: 1.15, convex: range(r, 0.86, 1), scallopFreq: irange(r, 14, 20), scallopAmp: range(r, 0.34, 0.52),
        scallopSharp: range(r, 2.1, 2.8), ruffle: range(r, 0.28, 0.52), ruffleFreq: range(r, 6, 10), flowing: true,
      }, { rays: irange(r, 34, 48), fray: r4(range(r, 0.68, 0.95)) });
    case 'veil':
      return C('veil', range(r, 0.64, 0.92), {
        up: range(r, 0.42, 0.50), lenUp: len * range(r, 0.86, 1.08), lenDn: len * range(r, 1.02, 1.32), lenMid: len * range(r, 1.02, 1.28),
        forkPow: 1.35, convex: range(r, 0.65, 0.92), drape: range(r, 0.22, 0.44),
        scallopFreq: irange(r, 3, 7), scallopAmp: range(r, 0.04, 0.14),
        ruffle: range(r, 0.28, 0.62), ruffleFreq: range(r, 4.5, 8.5), flowing: true,
      }, { rays: irange(r, 32, 46) });
    case 'double':
      return C('double', range(r, 0.92, 1.22), {
        up: 0.5, lenUp: len * 1.02, lenDn: len * 1.02, lenMid: len * 0.92,
        forkPow: 1.18, convex: range(r, 0.82, 0.96), doubleSplit: range(r, 0.52, 0.74),
        ruffle: range(r, 0.30, 0.65), ruffleFreq: range(r, 5.5, 9.5), flowing: true,
      }, { rays: irange(r, 38, 54) });
    case 'butterfly':
      return C('double', range(r, 0.94, 1.24), {
        up: 0.5, lenUp: len * 1.04, lenDn: len * 0.96, lenMid: len * 0.78,
        forkPow: 1.25, convex: range(r, 0.78, 0.95), doubleSplit: range(r, 0.36, 0.58),
        flare: range(r, 0.65, 1.0), scallopFreq: irange(r, 4, 8), scallopAmp: range(r, 0.06, 0.14),
        ...(chance(r, 0.45) ? { filU: 0.82, filLen: range(r, 0.14, 0.28), filW: 0.045, filU2: 0.18, filLen2: range(r, 0.10, 0.22) } : {}),
        ruffle: range(r, 0.32, 0.64), ruffleFreq: range(r, 5, 9), flowing: true,
      }, { rays: irange(r, 36, 52) });
    case 'lyre':
      return C('lyre', range(r, 0.58, 0.86), {
        up: 0.5, lenUp: len * range(r, 1.08, 1.38), lenDn: len * range(r, 1.08, 1.38), lenMid: len * range(r, 0.40, 0.58),
        forkPow: range(r, 1.5, 2.4), convex: range(r, 0.18, 0.42),
        filU: 0.06, filLen: range(r, 0.14, 0.34), filW: 0.038, filU2: 0.94, filLen2: range(r, 0.14, 0.34),
        sweepArc: range(r, 0.06, 0.22), ruffle: range(r, 0.14, 0.34), ruffleFreq: range(r, 4, 7), flowing: true,
      }, { rays: irange(r, 26, 38) });
    case 'doublesword':
      return C('sword', range(r, 0.44, 0.62), {
        up: 0.5, lenUp: len * 0.64, lenDn: len * 0.64, lenMid: len * 0.62,
        forkPow: 1.25, convex: range(r, 0.68, 0.90),
        filU: 0.93, filLen: range(r, 0.34, 0.56), filW: range(r, 0.034, 0.056),
        filU2: 0.07, filLen2: range(r, 0.34, 0.56), flowing: true,
      }, { rays: irange(r, 24, 34) });
    case 'topsword':
      return C('sword', range(r, 0.42, 0.58), {
        up: 0.5, lenUp: len * 0.66, lenDn: len * 0.62, lenMid: len * 0.60,
        forkPow: 1.25, convex: range(r, 0.66, 0.88),
        filU: 0.08, filLen: range(r, 0.36, 0.58), filW: range(r, 0.036, 0.06), flowing: true,
      }, { rays: irange(r, 24, 34) });
    case 'bottomsword':
      return C('sword', range(r, 0.42, 0.58), {
        up: 0.5, lenUp: len * 0.62, lenDn: len * 0.66, lenMid: len * 0.60,
        forkPow: 1.25, convex: range(r, 0.66, 0.88),
        filU: range(r, 0.90, 0.95), filLen: range(r, 0.34, 0.56), filW: range(r, 0.036, 0.058), flowing: true,
      }, { rays: irange(r, 24, 34) });
    case 'delta':
      return C('delta', range(r, 0.72, 1.04), {
        up: 0.5, lenUp: len * range(r, 1.02, 1.16), lenDn: len * range(r, 1.02, 1.16), lenMid: len * range(r, 0.92, 1.02),
        forkPow: 1.0, convex: range(r, 0.48, 0.74), scallopFreq: irange(r, 0, 6), scallopAmp: range(r, 0, 0.08),
        ruffle: range(r, 0.14, 0.38), ruffleFreq: range(r, 5, 8.5), flowing: true,
      }, { rays: irange(r, 32, 46) });
    case 'spade':
      return C('spade', range(r, 0.54, 0.78), {
        up: 0.5, lenUp: len * 0.62, lenDn: len * 0.62, lenMid: len * 0.94,
        forkPow: 1.1, convex: range(r, 0.72, 0.92), midTuft: range(r, 0.65, 1.48), midTuftW: range(r, 0.09, 0.18),
        ruffle: range(r, 0.12, 0.28), ruffleFreq: range(r, 4, 7), flowing: true,
      }, { rays: irange(r, 26, 38) });
    case 'pintail':
      return C('whip', range(r, 0.48, 0.70), {
        up: 0.5, lenUp: len * 0.68, lenDn: len * 0.68, lenMid: len * 0.72,
        forkPow: 1.15, convex: range(r, 0.80, 0.96), midTuft: range(r, 1.25, 2.05), midTuftW: range(r, 0.034, 0.058),
        flowing: true,
      }, { rays: irange(r, 24, 36) });
    case 'trilobe':
      return C('trilobe', range(r, 0.76, 1.08), {
        up: 0.5, lenUp: len * 1.04, lenDn: len * 1.04, lenMid: len * 0.68,
        forkPow: 1.55, convex: range(r, 0.52, 0.78), midTuft: range(r, 0.75, 1.25), midTuftW: range(r, 0.08, 0.14),
        ruffle: range(r, 0.26, 0.52), ruffleFreq: range(r, 5, 9), flowing: true,
      }, { rays: irange(r, 32, 46) });
    case 'fan':
      return C('rounded', range(r, 0.60, 0.84), {
        up: 0.5, lenUp: len * 0.84, lenDn: len * 0.84, lenMid: len * 0.94,
        forkPow: 1.15, convex: range(r, 0.88, 1.0), scallopFreq: irange(r, 0, 5), scallopAmp: range(r, 0, 0.05),
        ruffle: range(r, 0.08, 0.24), ruffleFreq: range(r, 4, 7), flowing: true,
      }, { rays: irange(r, 26, 38) });
    default: // 'ribbon'
      return C('swallow', range(r, 0.66, 0.96), {
        up: 0.5, lenUp: len * range(r, 1.24, 1.56), lenDn: len * range(r, 1.24, 1.56), lenMid: len * range(r, 0.26, 0.44),
        forkPow: range(r, 1.35, 2.1), convex: range(r, 0.16, 0.42), sweepArc: range(r, 0.06, 0.20),
        ruffle: range(r, 0.20, 0.45), ruffleFreq: range(r, 4.5, 8), flowing: true,
      }, { rays: irange(r, 28, 42) });
  }
}

interface FinInk { color: string; mid?: string; tip?: string; edge?: string; edgeWidth?: number; pattern?: FinPattern; spotCol?: string; spots?: number; alpha: number }
interface Named {
  name: string; why: string; top: string; side: string; belly: string; layers: Layer[];
  iri: number; metal: number; rough: number; fin: FinInk;
  pecFin?: FinInk; // optional contrasting color palette for pectoral wings (Dumbo ears, butterfly wings!)
  preferTail?: TailKind[]; preferWing?: WingKind[];
}

/** 22+ iconic show-garden liveries inspired by prize Bettas, Guppies, Killifishes, Koi & Angelfishes. */
function namedLivery(r: Rnd, ch: Chassis): Named | null {
  const sd = () => irange(r, 1, 9999);
  const N = (name: string, why: string, side: string, top: string, belly: string, layers: Layer[], fin: FinInk, iri = 0.65, metal = 0.18, rough = 0.28, extra: Partial<Named> = {}): Named => ({
    name, why, side, top, belly, layers, fin, iri, metal, rough, ...extra,
  });

  if (ch.id === 'siamese-fighting-fish' && chance(r, 0.72)) {
    const k = wpick(r, {
      sunGold: 1.25, sapphireGold: 1.2, crimsonCopper: 1.15, mustardCrown: 1.15,
      koi: 1.0, galaxy: 1.15, butterfly: 1.0, orchid: 0.9, dragon: 0.95, sakura: 0.95, phoenix: 0.95, obsidianGold: 0.9,
    });
    const h = range(r, 0, 360);
    switch (k) {
      case 'sunGold': // Image 3 Top: Golden Rosetail Dumbo Betta!
        return N('Sunburst Gold', 'Luminous golden-pearl scales unfurl into deeply ruffled amber-gold sunburst silk wings with frosty white Dumbo ears.',
          '#f2b830', '#d48e16', '#fce088',
          [{ k: 'scaleEdge', c: '#fff4c8', a: 0.62 }, { k: 'mottle', c: '#fff6da', sc: 0.08, th: 0.62, soft: 0.03, a: 0.45, seed: sd() }],
          { color: '#f4c038', mid: '#e89818', tip: '#f8d264', pattern: 'sunburst', spotCol: '#fff6d8', spots: 28, edge: '#3a2208', edgeWidth: 0.055, alpha: 0.88 },
          0.88, 0.36, 0.24, {
            pecFin: { color: '#fff8ec', mid: '#f8e6be', tip: '#ffffff', pattern: 'sunburst', spotCol: '#f2b830', spots: 16, edge: '#ffffff', edgeWidth: 0.10, alpha: 0.86 },
            preferTail: ['rose', 'halfmoon', 'feather'], preferWing: ['dumbo', 'angel'],
          });
      case 'sapphireGold': // Image 3 Left: Royal Sapphire body + Sunset Gold wings!
        return N('Sapphire Flame', 'Electric royal-blue dragon scales contrast dramatically against sweeping sunset-amber and obsidian silk wings.',
          '#1158c8', '#082872', '#2886f0',
          [{ k: 'scaleEdge', c: '#66d8ff', a: 0.68 }, { k: 'mottle', c: '#081844', sc: 0.09, th: 0.56, soft: 0.02, a: 0.55, seed: sd() }],
          { color: '#183c88', mid: '#e88a18', tip: '#f6c244', pattern: 'sunburst', spotCol: '#141824', spots: 26, edge: '#16141a', edgeWidth: 0.08, alpha: 0.90 },
          0.92, 0.34, 0.25, {
            pecFin: { color: '#1844a0', mid: '#f0a024', tip: '#ffd870', pattern: 'sunburst', spotCol: '#60d0ff', spots: 18, alpha: 0.86 },
            preferTail: ['halfmoon', 'rose', 'butterfly'], preferWing: ['butterfly', 'dumbo', 'angel'],
          });
      case 'crimsonCopper': // Image 3 Right: Platinum/Steel Dragon Head + Crimson Copper Silk!
        return N('Crimson Samurai', 'Burnished platinum-steel dragon armour gives way to blazing crimson-copper silk fins veined in metallic silver.',
          '#a81c18', '#680e10', '#d6442c',
          [{ k: 'grad', c: '#c8dce6', s0: 0, s1: 0.38, h0: 0, h1: 1, soft: 0.08, a: 0.86 }, { k: 'scaleEdge', c: '#e8f4fa', a: 0.78 }],
          { color: '#8e1414', mid: '#c8241c', tip: '#e85230', pattern: 'sunburst', spotCol: '#e0ecf4', spots: 32, edge: '#46080c', edgeWidth: 0.06, alpha: 0.90 },
          0.86, 0.44, 0.23, {
            pecFin: { color: '#d4e6f0', mid: '#c82a20', tip: '#ff704a', pattern: 'sunburst', spotCol: '#ffffff', spots: 18, alpha: 0.88 },
            preferTail: ['halfmoon', 'rose', 'feather', 'double'], preferWing: ['dumbo', 'phoenix'],
          });
      case 'mustardCrown': // Image 10: Steel-Blue & Mustard-Gold Crowntail!
        return N('Mustard Crowntail', 'Deep steel-indigo metallic scales frame smoky gold and electric cobalt ray-spiked crowntail wings.',
          '#242640', '#121428', '#3c4068',
          [{ k: 'scaleEdge', c: '#7a98d8', a: 0.62 }, { k: 'grad', c: '#2e5898', s0: 0.25, s1: 0.95, h0: 0, h1: 1, soft: 0.16, a: 0.48 }],
          { color: '#283668', mid: '#cfa446', tip: '#24304a', pattern: 'sunburst', spotCol: '#58b4ff', spots: 28, edge: '#141824', edgeWidth: 0.11, alpha: 0.90 },
          0.88, 0.34, 0.26, {
            pecFin: { color: '#2c3c72', mid: '#d8ae4e', tip: '#94d0ff', pattern: 'sunburst', spotCol: '#ffffff', spots: 16, alpha: 0.84 },
            preferTail: ['crown', 'kingcrown', 'halfmoon'], preferWing: ['crowntail', 'angel'],
          });
      case 'koi':
        return N('Nemo Koi', 'Pearl-ivory skin splashed with blazing koi vermilion, ink velvet and iridescent copper marble scales.',
          '#f4eee4', '#e4dcd0', '#fbf8f2',
          [{ k: 'mottle', c: '#e02418', sc: 0.11, th: 0.48, soft: 0.02, a: 0.96, seed: sd() }, { k: 'mottle', c: '#141018', sc: 0.085, th: 0.61, soft: 0.02, a: 0.88, seed: sd() }, { k: 'spots', n: 45, r: 0.009, c: '#54d8ff', h0: 0.08, h1: 0.92, s0: 0.15, s1: 0.98, seed: sd(), a: 0.82 }],
          { color: '#f6efe4', mid: '#e2321c', tip: '#f8b830', pattern: 'marble', spotCol: '#141016', spots: 24, edge: '#ffffff', edgeWidth: 0.06, alpha: 0.88 },
          0.55, 0.14, 0.28, {
            pecFin: { color: '#f8f2ea', mid: '#e84824', tip: '#ffffff', pattern: 'marble', spotCol: '#1a1620', spots: 14, alpha: 0.84 },
            preferTail: ['halfmoon', 'butterfly', 'double'], preferWing: ['dumbo', 'butterfly'],
          });
      case 'galaxy':
        return N('Nebula Galaxy', 'Midnight cosmos scales dusted with turquoise and magenta star-flecks, flowing into stardust marbled wings.',
          '#10183a', '#080e24', '#1a2852',
          [{ k: 'spots', n: 180, r: 0.006, c: '#7ef0ff', h0: 0.04, h1: 0.96, s0: 0.06, s1: 1, seed: sd(), irr: 0.4, a: 0.95 }, { k: 'spots', n: 65, r: 0.009, c: '#ff6ad8', h0: 0.05, h1: 0.95, s0: 0.1, s1: 1, seed: sd(), irr: 0.4, a: 0.9 }, { k: 'scaleEdge', c: '#3ad0ff', a: 0.48 }],
          { color: '#101c48', mid: '#3a228c', tip: '#2474e8', pattern: 'marble', spotCol: '#98f2ff', spots: 42, edge: '#ff8ae8', edgeWidth: 0.05, alpha: 0.90 },
          0.96, 0.40, 0.24, {
            pecFin: { color: '#1a2a6c', mid: '#7c38d8', tip: '#8cf4ff', pattern: 'spots', spotCol: '#ffffff', spots: 32, alpha: 0.86 },
            preferTail: ['halfmoon', 'rose', 'butterfly'], preferWing: ['butterfly', 'dumbo', 'peacock'],
          });
      case 'butterfly': {
        const c = hsl(h, 0.88, 0.48), c2 = hsl(h + 36, 0.92, 0.56);
        return N('Royal Butterfly', 'Jewel body colour spills halfway into every wing before breaking cleanly into a translucent pearlescent butterfly border.',
          c, darker(c, 0.3), lighter(c, 0.25), [{ k: 'scaleEdge', c: lighter(c, 0.55), a: 0.42 }],
          { color: c, mid: c2, tip: '#faf6f0', pattern: 'butterfly', spotCol: darker(c, 0.55), spots: 22, edge: '#ffffff', edgeWidth: 0.22, alpha: 0.88 },
          0.68, 0.18, 0.26, {
            pecFin: { color: c, mid: lighter(c2, 0.2), tip: '#ffffff', pattern: 'butterfly', spotCol: darker(c, 0.5), spots: 16, edge: '#ffffff', edgeWidth: 0.22, alpha: 0.86 },
            preferTail: ['halfmoon', 'butterfly', 'rose'], preferWing: ['butterfly', 'dumbo'],
          });
      }
      case 'orchid':
        return N('Black Orchid', 'Velvet obsidian-violet scales with amethyst edges; luminous lavender rays blaze through dark translucent crowntail silk.',
          '#180c24', '#0b0612', '#2a163c', [{ k: 'scaleEdge', c: '#9462ff', a: 0.62 }],
          { color: '#140a20', mid: '#3e1e72', tip: '#6a38c4', pattern: 'sunburst', spotCol: '#c49cff', spots: 26, edge: '#e0c6ff', edgeWidth: 0.04, alpha: 0.92 },
          0.92, 0.34, 0.26, {
            pecFin: { color: '#1e1030', mid: '#6e3cc8', tip: '#d8beff', pattern: 'sunburst', spotCol: '#ffffff', spots: 16, alpha: 0.86 },
            preferTail: ['crown', 'kingcrown', 'feather'], preferWing: ['crowntail', 'phoenix'],
          });
      case 'dragon':
        return N('Dragon Scale', 'Heavy pearlescent-white metallic plate scales armour a scarlet body with deep ruby lace wings.',
          '#be1c1c', '#7c0e0e', '#e04c38',
          [{ k: 'scaleEdge', c: '#f6f2ec', a: 0.88 }, { k: 'mottle', c: '#f2ece4', sc: 0.06, th: 0.60, soft: 0.02, a: 0.55, seed: sd() }],
          { color: '#b41a1a', mid: '#dc2e28', tip: '#ff7048', pattern: 'lace', spotCol: '#f6efe6', spots: 24, edge: '#ffffff', edgeWidth: 0.05, alpha: 0.90 },
          0.65, 0.52, 0.22, { preferTail: ['halfmoon', 'delta', 'crown'], preferWing: ['dumbo', 'phoenix'] });
      case 'sakura':
        return N('Sakura Opal', 'Opaline blossom-pink and ivory scales blooming into ruffled rose-quartz and pearl silk wings.',
          '#f2c8d8', '#d69cb4', '#fff2f6',
          [{ k: 'scaleEdge', c: '#ffffff', a: 0.58 }, { k: 'grad', c: '#e85a8e', s0: 0.45, s1: 1, h0: 0, h1: 1, soft: 0.16, a: 0.62 }],
          { color: '#f4b4cc', mid: '#eb588a', tip: '#fff0f6', pattern: 'marble', spotCol: '#ffffff', spots: 26, edge: '#ffffff', edgeWidth: 0.10, alpha: 0.85 },
          0.86, 0.22, 0.24, {
            pecFin: { color: '#fff4f8', mid: '#f8a8c8', tip: '#ffffff', pattern: 'butterfly', spotCol: '#e2467c', spots: 16, edge: '#ffffff', edgeWidth: 0.14, alpha: 0.84 },
            preferTail: ['rose', 'veil', 'butterfly'], preferWing: ['dumbo', 'angel', 'butterfly'],
          });
      case 'phoenix':
        return N('Emerald Phoenix', 'Iridescent emerald-teal armour flares into fiery phoenix-orange and molten-gold flame wings.',
          '#108c74', '#085848', '#38c4a4',
          [{ k: 'scaleEdge', c: '#74ffe0', a: 0.64 }],
          { color: '#147a6c', mid: '#f06418', tip: '#ffd238', pattern: 'sunburst', spotCol: '#fff2a0', spots: 28, edge: '#a01c10', edgeWidth: 0.06, alpha: 0.90 },
          0.90, 0.36, 0.24, {
            pecFin: { color: '#148a76', mid: '#ff7c20', tip: '#ffe066', pattern: 'sunburst', spotCol: '#74ffe0', spots: 18, alpha: 0.86 },
            preferTail: ['feather', 'crown', 'trilobe'], preferWing: ['phoenix', 'butterfly'],
          });
      default: // obsidianGold
        return N('Obsidian Gold', 'Velvet jet-black body trimmed with liquid 24-karat gold filigree lace across every wing.',
          '#141418', '#0a0a0e', '#26242c', [{ k: 'scaleEdge', c: '#f2c442', a: 0.72 }],
          { color: '#141218', mid: '#d89e22', tip: '#ffe078', pattern: 'lace', spotCol: '#f6ca4a', spots: 28, edge: '#ffe694', edgeWidth: 0.06, alpha: 0.92 },
          0.84, 0.48, 0.22, {
            pecFin: { color: '#1a1820', mid: '#f0b830', tip: '#fff0a8', pattern: 'sunburst', spotCol: '#ffe278', spots: 18, alpha: 0.88 },
            preferTail: ['halfmoon', 'crown', 'rose'], preferWing: ['phoenix', 'dumbo', 'butterfly'],
          });
    }
  }

  if (ch.id === 'guppy' && ch.clade !== 'Killifishes' && chance(r, 0.75)) {
    const k = wpick(r, { dumboFlame: 1.3, blueGrass: 1.25, cobraLace: 1.15, mosaic: 1.15, moscow: 1.0, tuxedoGold: 1.1, neonSword: 1.15, koiMarble: 1.0 });
    switch (k) {
      case 'dumboFlame': // Image 5 Top-Left: Pearl body + Giant Royal Purple Dumbo Ears + Blazing Flame-Orange Fan!
