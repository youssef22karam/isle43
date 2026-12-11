// ─────────────────────────────────────────────────────────────────────────────
//  OPEN-ENDED MORPHOGENESIS · functional morphology
//
//  A fish is not an average of other fishes. Averaging far-apart forms regresses every specimen toward one
//  tubby, mid-proportioned blob, so this generator works the way anatomy does:
//
//    habitat ──► LIFESTYLE          only ways of life that water supports
//    lifestyle ──► BODY PLAN        a continuous REGION of measured proportions (never a fixed shape), sampled
//                                   inside the region, blended with an ecological neighbour, extrapolated a little
//    physics ──► CONSTRAINTS        girth is bounded: deep bodies are compressed, wide bodies are shallow;
//                                   heads, peduncles and tapers stay in the proportions real skeletons allow
//    plan × lifestyle ──► ORGANS    jaws from feeding, eyes from light and substrate, every fin optional and
//                                   grown as a continuous curve, special organs only where they earn their keep
//
//  All linear measures are fractions of standard length (SL).
// ─────────────────────────────────────────────────────────────────────────────
import type {
  ArmorPlateSpec, Barbel, CaudalCurveSpec, CaudalSpec, CaudalType, FinCurveSpec, GillSpec, MedianFin,
  MouthSpec, PairedFin, PhotophoreSpec, Rostrum, SkinSpec, Species, Spike, SuckerDiscSpec, TeethKind,
} from '../engine/types';
import { A, make, type SP } from '../data/factory';
import type { Habitat, HabitatId } from './habitats';
import type { Kind, Lineage, LineageId, Niche } from './lineages';
import type { Note } from './adapt';
import type { Plan, SnoutMode } from './genesis';
import { buildProfile, remeasure, STATIONS } from './morph';
import { chance, clamp, irange, lerp, pick, r4, range, sstep, wpick, type Rnd } from './util';
import { solveHeadCoherence } from '../engine/coherence';
// ── lifestyles ──────────────────────────────────────────────────────────────
export type LifestyleId =
  | 'open_predator' | 'pelagic_filter' | 'surface_glider' | 'reef_maneuver' | 'armored_grazer'
  | 'benthic_ambush' | 'benthic_walker' | 'burrower' | 'current_clinger' | 'host_rider'
  | 'deep_lure' | 'deep_hover' | 'kelp_mimic' | 'display_drifter' | 'mudflat_amphib';
export interface LifestyleSpec {
  id: LifestyleId;
  label: string;
  niche: Niche;
  speed: [number, number];
  ornament: [number, number];
  size: number;
  summary: string;
}
const L = (id: LifestyleId, label: string, niche: Niche, speed: [number, number], ornament: [number, number], size: number, summary: string): LifestyleSpec =>
  ({ id, label, niche, speed, ornament, size, summary });
export const LIFESTYLES: Record<LifestyleId, LifestyleSpec> = {
  open_predator: L('open_predator', 'Open-water predator', 'pursuit', [0.74, 0.96], [0.04, 0.24], 0.25, 'A streamlined hunter of open water, built for sustained cruising and a decisive final sprint.'),
  pelagic_filter: L('pelagic_filter', 'Pelagic filter-feeder', 'filter', [0.5, 0.72], [0.04, 0.2], 0.35, 'Swims open-mouthed through plankton clouds, straining food from the water it passes.'),
  surface_glider: L('surface_glider', 'Surface skimmer', 'planktivore', [0.6, 0.82], [0.1, 0.4], -0.2, 'Lives against the surface film, feeding upward and escaping across — or above — the water.'),
  reef_maneuver: L('reef_maneuver', 'Structure maneuverer', 'picker', [0.3, 0.52], [0.3, 0.8], -0.1, 'A precise, agile swimmer that pivots through branching cover and picks food from its surfaces.'),
  armored_grazer: L('armored_grazer', 'Armoured grazer', 'crusher', [0.2, 0.38], [0.1, 0.45], -0.05, 'A slow, well-defended feeder that crops algae or cracks shelled prey and relies on its hull for safety.'),
  benthic_ambush: L('benthic_ambush', 'Bottom ambusher', 'ambush', [0.14, 0.32], [0.1, 0.4], 0.05, 'Lies motionless on the bottom, disguised, then strikes upward with explosive suction.'),
  benthic_walker: L('benthic_walker', 'Bottom prowler', 'benthivore', [0.12, 0.28], [0.15, 0.5], -0.05, 'Works over the bottom on prop-like fins, feeling and sifting for buried prey.'),
  burrower: L('burrower', 'Crevice & burrow dweller', 'crevice', [0.24, 0.4], [0.05, 0.3], 0, 'A slender body that threads holes, weed and sediment and retreats tail-first into shelter.'),
  current_clinger: L('current_clinger', 'Current clinger', 'grazer', [0.18, 0.34], [0.08, 0.35], -0.25, 'Holds station on swept rock with a flat underside or a suction disc, grazing the surface film.'),
  host_rider: L('host_rider', 'Hitchhiker', 'scavenger', [0.46, 0.64], [0.04, 0.16], 0, 'Travels attached to larger animals and feeds on what they leave — or on the host itself.'),
  deep_lure: L('deep_lure', 'Deep-sea lure predator', 'lure', [0.08, 0.2], [0.1, 0.4], -0.2, 'Wastes no energy in the dark: it draws scarce prey to a light and engulfs it in oversized jaws.'),
  deep_hover: L('deep_hover', 'Deep-water drifter', 'scavenger', [0.14, 0.3], [0.1, 0.45], -0.1, 'Hangs in cold dark water on soft tissues and long fins, meeting food rather than chasing it.'),
  kelp_mimic: L('kelp_mimic', 'Weed & frond mimic', 'cryptic', [0.08, 0.2], [0.4, 0.85], -0.25, 'Survives by resembling the plants it lives in, sculling slowly with almost invisible fins.'),
  display_drifter: L('display_drifter', 'Display drifter', 'picker', [0.2, 0.36], [0.62, 1.0], -0.3, 'In calm, sheltered water signalling matters more than speed, so fins become sails and streamers.'),
  mudflat_amphib: L('mudflat_amphib', 'Tidal-flat prowler', 'benthivore', [0.2, 0.32], [0.15, 0.45], -0.25, 'Works the waterline of mud and tide pools, watching the world above from raised eyes.'),
};
const HABITAT_LIFESTYLES: Record<HabitatId, Partial<Record<LifestyleId, number>>> = {
  ornamental: {}, // the show garden has generators of its own (gen/ornamental.ts)
  reef: { reef_maneuver: 2.6, armored_grazer: 1.4, benthic_ambush: 1.2, open_predator: 1.0, burrower: 0.8, display_drifter: 0.7, kelp_mimic: 0.6, benthic_walker: 0.5, host_rider: 0.35, pelagic_filter: 0.35, current_clinger: 0.25 },
  kelp: { kelp_mimic: 1.8, reef_maneuver: 1.8, benthic_ambush: 1.4, open_predator: 1.1, burrower: 0.8, armored_grazer: 0.6, current_clinger: 0.6, benthic_walker: 0.5 },
  seagrass: { kelp_mimic: 1.9, reef_maneuver: 1.5, benthic_ambush: 1.3, burrower: 0.8, armored_grazer: 0.8, open_predator: 0.8, surface_glider: 0.6, benthic_walker: 0.5, display_drifter: 0.4 },
  pelagic: { open_predator: 2.8, pelagic_filter: 1.5, surface_glider: 1.5, host_rider: 0.8 },
  twilight: { deep_hover: 2.4, deep_lure: 2.0, open_predator: 0.9, pelagic_filter: 0.25 },
  abyss: { deep_lure: 2.4, deep_hover: 2.2, benthic_walker: 0.8, burrower: 0.8, benthic_ambush: 0.6 },
  hadal: { deep_hover: 2.8, burrower: 1.0, benthic_walker: 0.6, deep_lure: 0.5 },
  sandflat: { benthic_ambush: 2.6, benthic_walker: 1.4, burrower: 1.3, open_predator: 0.9, armored_grazer: 0.5, reef_maneuver: 0.5, pelagic_filter: 0.3 },
  rocky: { benthic_ambush: 1.7, current_clinger: 1.6, burrower: 1.2, reef_maneuver: 1.2, benthic_walker: 0.9, mudflat_amphib: 0.8, armored_grazer: 0.7, open_predator: 0.7, kelp_mimic: 0.4 },
  polar: { benthic_ambush: 1.6, open_predator: 1.3, deep_hover: 1.1, burrower: 0.9, benthic_walker: 0.8, current_clinger: 0.8, armored_grazer: 0.3 },
  estuary: { mudflat_amphib: 1.7, benthic_ambush: 1.4, open_predator: 1.2, burrower: 1.0, benthic_walker: 0.9, surface_glider: 0.7, pelagic_filter: 0.6, armored_grazer: 0.6, kelp_mimic: 0.4, current_clinger: 0.4, host_rider: 0.25 },
  stream: { current_clinger: 2.4, open_predator: 1.5, benthic_walker: 0.8, burrower: 0.7, display_drifter: 0.7, surface_glider: 0.5, host_rider: 0.2 },
  river: { open_predator: 1.6, benthic_ambush: 1.4, benthic_walker: 1.3, current_clinger: 0.9, burrower: 0.9, pelagic_filter: 0.8, armored_grazer: 0.7, display_drifter: 0.6, surface_glider: 0.5, host_rider: 0.25 },
  amazon: { display_drifter: 2.0, reef_maneuver: 1.4, surface_glider: 1.2, benthic_ambush: 1.2, armored_grazer: 1.1, burrower: 1.0, open_predator: 1.0, benthic_walker: 0.9, kelp_mimic: 0.5 },
  lake: { open_predator: 1.5, reef_maneuver: 1.5, display_drifter: 1.3, benthic_ambush: 1.0, benthic_walker: 0.8, surface_glider: 0.6, burrower: 0.6, pelagic_filter: 0.6, armored_grazer: 0.5 },
  swamp: { display_drifter: 2.3, burrower: 1.5, benthic_ambush: 1.3, mudflat_amphib: 1.0, surface_glider: 0.9, kelp_mimic: 0.8, reef_maneuver: 0.6 },
  cave: { burrower: 1.8, benthic_walker: 1.3, reef_maneuver: 1.1, current_clinger: 1.0 },
};
export const lifestylesOf = (h: HabitatId) => Object.keys(HABITAT_LIFESTYLES[h]) as LifestyleId[];
export const habitatsFor = (l: LifestyleId) => (Object.keys(HABITAT_LIFESTYLES) as HabitatId[]).filter((h) => (HABITAT_LIFESTYLES[h][l] ?? 0) > 0);
// ── body-plan regions ───────────────────────────────────────────────────────
type R2 = [number, number];
export type RegionId =
  | 'torpedo' | 'lance' | 'bass' | 'disc' | 'steepBrow' | 'keeled' | 'goby' | 'depressed' | 'chunky' | 'globe'
  | 'eel' | 'ribbon' | 'tadpole' | 'sunDisc' | 'shark' | 'carpet' | 'maw' | 'sturgeon' | 'remora' | 'pipe'
  | 'batoid' | 'flatfish';
type FishRegionId = Exclude<RegionId, 'batoid' | 'flatfish'>;
type DM = 'absent' | 'ribbon' | 'long' | 'sail' | 'single' | 'post' | 'two' | 'spinySoft' | 'three' | 'comb';
type TailClass = 'ped' | 'whip' | 'clavus';
interface RegionSpec {
  label: string; plan: Plan; roots: string[]; nouns: string[];
  /** max depth · width÷depth · head length · dorsal share of depth · station of max depth · ventral offset */
  D: R2; W: R2; HL: R2; df: R2; pD: R2; dpV: R2;
  /** forehead exponent (0.45 bluff … 1.25 wedge) · peduncle÷depth · end of taper · taper exponents */
  nose: R2; Pk: R2; sP: R2; a: R2; b: R2;
  Wh: R2; Wt: R2; sq: R2; flat: R2; keelV: R2; crest: R2; snoutFlat: R2;
  /** preorbital length ÷ head length · eye height in the head */
  snoutK: R2; eyeY: R2;
  maxBw: number; tail: TailClass; cart: boolean; dish: number;
  dorsal: Partial<Record<DM, number>>; pelvic: 'th' | 'ab' | 'ju' | 'no';
}
type RegionCore = Pick<RegionSpec, 'label' | 'plan' | 'roots' | 'nouns' | 'D' | 'W' | 'HL' | 'pD' | 'nose' | 'Pk' | 'dorsal'>;
const BASE: Omit<RegionSpec, keyof RegionCore> = {
  df: [0.48, 0.56], dpV: [0, 0.08], sP: [0.925, 0.965], a: [1.6, 2.4], b: [1.02, 1.12],
  Wh: [0.96, 1.08], Wt: [0.52, 0.66], sq: [2.0, 2.2], flat: [0, 0.1], keelV: [0, 0], crest: [0.08, 0.2],
  snoutFlat: [0, 0], snoutK: [0.26, 0.38], eyeY: [0.26, 0.52],
  maxBw: 0.21, tail: 'ped', cart: false, dish: 0, pelvic: 'th',
};
const reg = (o: RegionCore & Partial<RegionSpec>): RegionSpec => ({ ...BASE, ...o });
const REGIONS: Record<FishRegionId, RegionSpec> = {
  torpedo: reg({ label: 'Fusiform cruiser', plan: 'fusiform', roots: ['Thunn', 'Scombr', 'Carang', 'Clupe', 'Salm', 'Thalass'], nouns: ['runner', 'mackerel', 'jack', 'scad', 'bonito', 'herring', 'trevally', 'fusilier'],
    D: [0.19, 0.30], W: [0.52, 0.80], HL: [0.21, 0.28], df: [0.48, 0.55], pD: [0.30, 0.44], dpV: [-0.03, 0.08], nose: [0.78, 1.08], Pk: [0.16, 0.34], sP: [0.93, 0.97], a: [1.6, 2.4], b: [1.02, 1.14],
    snoutK: [0.28, 0.40], eyeY: [0.12, 0.4], dorsal: { two: 2.4, single: 1.4, spinySoft: 0.7, three: 0.25 }, pelvic: 'ab' }),
  lance: reg({ label: 'Lance-bodied predator', plan: 'pike', roots: ['Esoc', 'Sphyraen', 'Belon', 'Lepis', 'Hemiramph', 'Synod'], nouns: ['pike', 'barracuda', 'gar', 'needlefish', 'lancer', 'halfbeak', 'lizardfish'],
    D: [0.085, 0.17], W: [0.66, 0.95], HL: [0.24, 0.35], pD: [0.34, 0.56], dpV: [-0.05, 0.06], nose: [0.95, 1.25], Pk: [0.36, 0.55], sP: [0.93, 0.965], a: [2.0, 3.0], b: [1.02, 1.12],
    Wh: [0.95, 1.2], Wt: [0.55, 0.7], flat: [0, 0.2], crest: [0.05, 0.12], snoutFlat: [0, 0.55], snoutK: [0.40, 0.52], eyeY: [0.2, 0.45], maxBw: 0.15, dish: 0.2,
    dorsal: { post: 2.8, two: 0.9, single: 0.6 }, pelvic: 'ab' }),
  bass: reg({ label: 'Perch-like generalist', plan: 'perch', roots: ['Lutjan', 'Epineph', 'Perc', 'Spar', 'Cichl', 'Labr'], nouns: ['snapper', 'perch', 'bass', 'bream', 'wrasse', 'grunt', 'cichlid', 'damsel'],
    D: [0.26, 0.42], W: [0.38, 0.60], HL: [0.27, 0.36], df: [0.50, 0.58], pD: [0.28, 0.42], dpV: [0, 0.12], nose: [0.62, 0.95], Pk: [0.28, 0.40], sP: [0.925, 0.965], a: [1.5, 2.2], b: [1.02, 1.12],
    crest: [0.12, 0.28], eyeY: [0.28, 0.55], dish: 0.22, dorsal: { spinySoft: 2.5, two: 1.3, single: 1.2, long: 0.6 } }),
  disc: reg({ label: 'Deep compressed disc', plan: 'disc', roots: ['Chaet', 'Pomac', 'Acanth', 'Ephipp', 'Platac', 'Symphys'], nouns: ['angelfish', 'butterflyfish', 'tang', 'spadefish', 'batfish', 'discus', 'moonfish'],
    D: [0.46, 0.84], W: [0.16, 0.30], HL: [0.24, 0.33], df: [0.46, 0.56], pD: [0.34, 0.50], dpV: [-0.02, 0.06], nose: [0.55, 0.92], Pk: [0.14, 0.22], sP: [0.935, 0.97], a: [1.6, 2.5], b: [1.02, 1.1],
    sq: [2.0, 2.15], keelV: [0, 0.3], crest: [0.22, 0.5], snoutK: [0.24, 0.36], eyeY: [0.3, 0.58], maxBw: 0.17, dish: 0.3, dorsal: { long: 2.2, spinySoft: 2.0, sail: 0.8 } }),
  steepBrow: reg({ label: 'Steep-browed swimmer', plan: 'cliffhead', roots: ['Coryph', 'Scar', 'Balist', 'Monac', 'Vomer', 'Bodian'], nouns: ['dolphinfish', 'parrotfish', 'triggerfish', 'filefish', 'lookdown', 'hogfish', 'browfish'],
    D: [0.30, 0.54], W: [0.26, 0.46], HL: [0.24, 0.33], df: [0.52, 0.64], pD: [0.17, 0.30], dpV: [0.06, 0.16], nose: [0.42, 0.58], Pk: [0.18, 0.29], sP: [0.925, 0.965], a: [1.5, 2.2],
    crest: [0.15, 0.35], snoutK: [0.22, 0.5], eyeY: [0.4, 0.66], maxBw: 0.19, dorsal: { long: 1.9, spinySoft: 1.6, two: 1.0, sail: 0.5 } }),
  keeled: reg({ label: 'Keel-bellied hatchet', plan: 'hatchet', roots: ['Pelec', 'Sterno', 'Gastr', 'Argyr', 'Carin'], nouns: ['hatchetfish', 'keelfish', 'silverblade', 'axefish', 'keel-tetra'],
    D: [0.38, 0.62], W: [0.16, 0.30], HL: [0.26, 0.34], df: [0.24, 0.38], pD: [0.28, 0.44], dpV: [-0.06, 0.02], nose: [0.55, 0.8], Pk: [0.09, 0.14], sP: [0.9, 0.95], a: [1.6, 2.3], b: [1.02, 1.12],
    keelV: [0.6, 0.92], crest: [0.2, 0.4], snoutK: [0.2, 0.32], eyeY: [-0.05, 0.3], maxBw: 0.14, dish: 0.2, dorsal: { single: 2.2, post: 1.1 }, pelvic: 'ab' }),
  goby: reg({ label: 'Round-bodied bottom hugger', plan: 'benthic', roots: ['Gobi', 'Cott', 'Blenni', 'Periophth', 'Ether', 'Callionym'], nouns: ['goby', 'sculpin', 'blenny', 'bullhead', 'gudgeon', 'darter', 'dragonet'],
    D: [0.15, 0.25], W: [0.82, 1.2], HL: [0.26, 0.35], df: [0.55, 0.68], pD: [0.19, 0.34], dpV: [0.02, 0.08], nose: [0.52, 0.8], Pk: [0.36, 0.52], sP: [0.93, 0.97], a: [1.7, 2.6], b: [1.02, 1.12],
    Wh: [1.05, 1.3], Wt: [0.5, 0.65], sq: [2.0, 2.3], flat: [0.35, 0.7], crest: [0.04, 0.1], snoutK: [0.16, 0.3], eyeY: [0.6, 0.92], maxBw: 0.26,
    dorsal: { two: 2.1, spinySoft: 1.4, long: 1.2, single: 0.8 } }),
  depressed: reg({ label: 'Flat-headed bottom lurker', plan: 'benthic', roots: ['Platyceph', 'Silur', 'Loph', 'Loric', 'Gastromyz', 'Uranoscop'], nouns: ['flathead', 'catfish', 'goosefish', 'stargazer', 'pleco', 'loach', 'clingfish'],
    D: [0.11, 0.19], W: [1.25, 1.9], HL: [0.28, 0.40], df: [0.60, 0.74], pD: [0.18, 0.30], dpV: [0.02, 0.08], nose: [0.7, 1.0], Pk: [0.3, 0.46], sP: [0.93, 0.97], a: [1.6, 2.4], b: [1.02, 1.12],
    Wh: [1.15, 1.45], Wt: [0.38, 0.52], sq: [2.0, 2.3], flat: [0.6, 0.88], crest: [0.04, 0.05], snoutFlat: [0.3, 0.75], snoutK: [0.2, 0.34], eyeY: [0.7, 0.95], maxBw: 0.33,
    dorsal: { single: 1.5, two: 1.3, long: 0.6, post: 0.5 } }),
  chunky: reg({ label: 'Stocky big-headed ambusher', plan: 'perch', roots: ['Scorpaen', 'Synanc', 'Sebast', 'Batrach', 'Cirrhit', 'Serran'], nouns: ['scorpionfish', 'stonefish', 'rockfish', 'grouper', 'rock-cod', 'hawkfish', 'toadfish'],
    D: [0.28, 0.40], W: [0.6, 0.85], HL: [0.34, 0.44], df: [0.52, 0.62], pD: [0.22, 0.34], dpV: [0.02, 0.1], nose: [0.5, 0.72], Pk: [0.3, 0.42], sP: [0.925, 0.965], a: [1.5, 2.2], b: [1.02, 1.12],
    Wh: [1.05, 1.25], Wt: [0.5, 0.62], sq: [2.0, 2.3], flat: [0.15, 0.45], crest: [0.06, 0.14], snoutK: [0.2, 0.32], eyeY: [0.5, 0.85], maxBw: 0.27,
    dorsal: { spinySoft: 2.6, comb: 0.5, two: 0.6 } }),
  globe: reg({ label: 'Globose hull', plan: 'armored', roots: ['Tetrod', 'Diodon', 'Ostrac', 'Cyclopt', 'Antenn', 'Aroth'], nouns: ['puffer', 'boxfish', 'burrfish', 'lumpfish', 'globefish', 'frogfish', 'cowfish'],
    D: [0.34, 0.52], W: [0.58, 0.85], HL: [0.30, 0.42], df: [0.45, 0.56], pD: [0.30, 0.45], dpV: [0, 0.06], nose: [0.45, 0.66], Pk: [0.17, 0.26], sP: [0.9, 0.95], a: [1.8, 2.6], b: [1.02, 1.12],
    Wh: [0.95, 1.15], Wt: [0.45, 0.6], sq: [2.05, 2.4], flat: [0, 0.3], crest: [0.04, 0.1], snoutK: [0.26, 0.46], eyeY: [0.3, 0.62], maxBw: 0.32,
    dorsal: { post: 2.6, single: 0.8, two: 0.5 }, pelvic: 'no' }),
  eel: reg({ label: 'Serpentine swimmer', plan: 'serpent', roots: ['Muraen', 'Congr', 'Angu', 'Ophichth', 'Cobit', 'Petromyz'], nouns: ['eel', 'moray', 'conger', 'snake-eel', 'loach', 'worm-eel'],
    D: [0.04, 0.09], W: [0.72, 1.0], HL: [0.10, 0.165], df: [0.5, 0.56], pD: [0.16, 0.34], dpV: [0.02, 0.04], nose: [0.7, 1.0], Pk: [0.14, 0.3], sP: [0.985, 0.985], a: [2.4, 3.6], b: [1.0, 1.15],
    Wh: [0.9, 1.1], Wt: [0.4, 0.5], sq: [2.0, 2.15], flat: [0, 0.2], crest: [0.04, 0.06], snoutK: [0.22, 0.36], eyeY: [0.3, 0.6], maxBw: 0.085, tail: 'whip',
    dorsal: { ribbon: 4, absent: 0.25 }, pelvic: 'no' }),
  ribbon: reg({ label: 'Ribbon-bladed swimmer', plan: 'ribbon', roots: ['Trichiur', 'Regalec', 'Gymnot', 'Cepol', 'Trachipter', 'Apteronot'], nouns: ['ribbonfish', 'cutlassfish', 'knifefish', 'bandfish', 'oarfish', 'bladefish'],
    D: [0.08, 0.17], W: [0.2, 0.38], HL: [0.11, 0.19], df: [0.44, 0.55], pD: [0.12, 0.26], nose: [0.5, 0.95], Pk: [0.08, 0.2], sP: [0.985, 0.985], a: [1.3, 2.2], b: [1.0, 1.12],
    Wt: [0.42, 0.44], crest: [0.15, 0.3], eyeY: [0.25, 0.55], maxBw: 0.06, tail: 'whip', dorsal: { ribbon: 2.2, absent: 1.0, sail: 0.5 }, pelvic: 'no' }),
  tadpole: reg({ label: 'Tadpole-bodied drifter', plan: 'grenadier', roots: ['Macrour', 'Lipar', 'Coryphaen', 'Careproct', 'Zoarc', 'Ophid'], nouns: ['grenadier', 'rattail', 'snailfish', 'eelpout', 'tadpole-fish', 'cusk-eel'],
    D: [0.17, 0.29], W: [0.68, 1.0], HL: [0.22, 0.32], df: [0.5, 0.6], pD: [0.14, 0.24], dpV: [0.03, 0.06], nose: [0.5, 0.74], Pk: [0.04, 0.09], sP: [0.985, 0.985], a: [0.95, 1.4], b: [1.0, 1.15],
    Wh: [1.05, 1.35], Wt: [0.45, 0.6], flat: [0, 0.4], crest: [0.05, 0.06], snoutK: [0.24, 0.4], eyeY: [0.3, 0.6], maxBw: 0.26, tail: 'whip', dorsal: { ribbon: 3, two: 0.8 }, pelvic: 'ju' }),
  sunDisc: reg({ label: 'Truncate ocean disc', plan: 'sunfish', roots: ['Mol', 'Ranzan', 'Mastur', 'Lampr'], nouns: ['sunfish', 'mola', 'moon-disc', 'headfish'],
    D: [0.55, 0.8], W: [0.22, 0.36], HL: [0.27, 0.34], df: [0.46, 0.54], pD: [0.36, 0.48], dpV: [0, 0.04], nose: [0.48, 0.68], Pk: [0.4, 0.56], sP: [0.88, 0.93], a: [2.2, 3.0], b: [1.05, 1.15],
    crest: [0.15, 0.3], snoutK: [0.2, 0.3], eyeY: [0.25, 0.5], maxBw: 0.22, tail: 'clavus', dorsal: { post: 1 }, pelvic: 'no' }),
  shark: reg({ label: 'Cartilaginous torpedo', plan: 'shark', roots: ['Carchar', 'Lamn', 'Squal', 'Triak', 'Scyli', 'Isur'], nouns: ['shark', 'dogfish', 'houndshark', 'mako', 'catshark', 'reef-shark'],
    D: [0.13, 0.20], W: [0.74, 0.95], HL: [0.19, 0.26], df: [0.52, 0.60], pD: [0.30, 0.42], dpV: [0.02, 0.10], nose: [0.82, 1.06], Pk: [0.19, 0.28], sP: [0.935, 0.97], b: [1.02, 1.12],
    Wh: [1.05, 1.3], Wt: [0.5, 0.62], sq: [2.0, 2.1], flat: [0.2, 0.42], crest: [0.04, 0.06], snoutFlat: [0.2, 0.6], snoutK: [0.32, 0.42], eyeY: [0.16, 0.36], maxBw: 0.19, cart: true,
    dorsal: { two: 1 }, pelvic: 'ab' }),
  carpet: reg({ label: 'Flattened carpet shark', plan: 'shark', roots: ['Orectol', 'Squatin', 'Ginglym', 'Hemiscyll', 'Heterodont'], nouns: ['wobbegong', 'carpet-shark', 'angelshark', 'nurse-shark', 'bamboo-shark'],
    D: [0.11, 0.16], W: [1.0, 1.4], HL: [0.2, 0.27], df: [0.56, 0.66], pD: [0.26, 0.4], dpV: [0.02, 0.08], nose: [0.7, 0.95], Pk: [0.2, 0.3], sP: [0.935, 0.97], b: [1.02, 1.12],
    Wh: [1.15, 1.4], Wt: [0.42, 0.55], sq: [2.0, 2.15], flat: [0.5, 0.8], crest: [0.04, 0.05], snoutFlat: [0.3, 0.7], snoutK: [0.2, 0.32], eyeY: [0.6, 0.9], maxBw: 0.24, cart: true,
    dorsal: { two: 1 }, pelvic: 'ab' }),
  maw: reg({ label: 'Great-jawed deep predator', plan: 'abyssalMaw', roots: ['Melanoc', 'Anoplogast', 'Cerat', 'Chiasmod', 'Himantoloph', 'Linophryn'], nouns: ['fangtooth', 'seadevil', 'swallower', 'dreamer', 'ogrefish', 'angler'],
    D: [0.24, 0.40], W: [0.56, 0.85], HL: [0.36, 0.46], df: [0.45, 0.56], pD: [0.16, 0.28], dpV: [0.02, 0.05], nose: [0.46, 0.72], Pk: [0.13, 0.2], sP: [0.93, 0.965], a: [1.4, 2.0], b: [1.02, 1.12],
    Wh: [1.1, 1.4], Wt: [0.45, 0.6], crest: [0.05, 0.1], snoutK: [0.14, 0.26], eyeY: [0.3, 0.6], maxBw: 0.28, dorsal: { post: 1.7, single: 1.4, long: 0.5 }, pelvic: 'no' }),
  sturgeon: reg({ label: 'Armoured bottom cruiser', plan: 'sturgeon', roots: ['Acipens', 'Scaphirhynch', 'Agon', 'Callichth', 'Polypter', 'Hus'], nouns: ['sturgeon', 'scute-fish', 'poacher', 'bichir', 'shovelnose', 'sterlet'],
    D: [0.13, 0.21], W: [0.78, 1.05], HL: [0.21, 0.29], df: [0.54, 0.64], pD: [0.28, 0.44], dpV: [0.02, 0.06], nose: [0.9, 1.15], Pk: [0.26, 0.38], sP: [0.93, 0.97],
    Wh: [1.0, 1.22], Wt: [0.5, 0.62], sq: [2.1, 2.45], flat: [0.45, 0.8], crest: [0.04, 0.06], snoutFlat: [0.2, 0.5], snoutK: [0.36, 0.5], eyeY: [0.4, 0.7], maxBw: 0.2,
    dorsal: { post: 1.6, two: 0.8, long: 0.6 }, pelvic: 'ab' }),
  remora: reg({ label: 'Sleek wake-rider', plan: 'fusiform', roots: ['Echene', 'Remor', 'Phtheir'], nouns: ['remora', 'sharksucker', 'suckerfish', 'pilot-sucker'],
    D: [0.10, 0.16], W: [0.85, 1.15], HL: [0.2, 0.27], df: [0.36, 0.46], pD: [0.3, 0.46], dpV: [-0.04, 0.04], nose: [0.85, 1.1], Pk: [0.3, 0.42], sP: [0.93, 0.97], a: [2.0, 2.8],
    Wh: [1.1, 1.3], Wt: [0.5, 0.62], crest: [0.04, 0.06], snoutFlat: [0.3, 0.6], snoutK: [0.3, 0.42], eyeY: [-0.2, 0.1], maxBw: 0.17, dorsal: { post: 1 } }),
  pipe: reg({ label: 'Tube-snouted pipefish', plan: 'seahorse', roots: ['Syngnath', 'Aulostom', 'Fistular', 'Solenost', 'Doryrhamph'], nouns: ['pipefish', 'trumpetfish', 'cornetfish', 'flutemouth', 'needle-pipe'],
    D: [0.035, 0.075], W: [0.75, 1.0], HL: [0.16, 0.28], df: [0.48, 0.54], pD: [0.3, 0.5], dpV: [0, 0.03], nose: [0.8, 1.0], Pk: [0.25, 0.45], sP: [0.94, 0.957], a: [2.4, 3.4], b: [1.0, 1.15],
    sq: [2.4, 2.9], crest: [0.04, 0.05], eyeY: [0.3, 0.55], maxBw: 0.07, dorsal: { single: 1 }, pelvic: 'no' }),
};
const BATOID = { label: 'Winged batoid', plan: 'ray' as Plan, roots: ['Myliobat', 'Dasyat', 'Raj', 'Mobul', 'Urolph', 'Rhinobat'], nouns: ['ray', 'skate', 'stingray', 'whipray', 'eagle-ray', 'guitarfish'] };
const FLAT = { label: 'Side-lying flatfish', plan: 'flatfish' as Plan, roots: ['Pleuronect', 'Both', 'Sole', 'Scophthalm', 'Cynogloss', 'Paralichth'], nouns: ['flounder', 'sole', 'turbot', 'halibut', 'tonguefish', 'dab'] };
/** which body plans can live a given way (weights; every one is a continuous region, see REGIONS) */
const LIFE_REGIONS: Record<LifestyleId, Partial<Record<RegionId, number>>> = {
  open_predator: { torpedo: 3.0, lance: 1.6, shark: 1.3, bass: 0.6, steepBrow: 0.35, ribbon: 0.25 },
  pelagic_filter: { torpedo: 1.6, batoid: 1.3, shark: 0.8, sunDisc: 0.5 },
  surface_glider: { torpedo: 1.6, lance: 1.4, keeled: 1.2 },
  reef_maneuver: { disc: 2.2, bass: 1.9, steepBrow: 1.3, torpedo: 0.4, keeled: 0.15 },
  armored_grazer: { steepBrow: 1.5, globe: 1.2, depressed: 0.8, disc: 0.7, sturgeon: 0.4 },
  benthic_ambush: { chunky: 1.8, depressed: 1.4, flatfish: 1.4, goby: 1.0, batoid: 1.0, lance: 0.7, carpet: 0.6 },
  benthic_walker: { goby: 1.5, sturgeon: 1.0, depressed: 1.0, globe: 0.9, chunky: 0.7 },
  burrower: { eel: 3.0, ribbon: 0.8, lance: 0.6, goby: 0.45, tadpole: 0.3 },
  current_clinger: { depressed: 2.0, goby: 1.7, sturgeon: 0.5, globe: 0.45, eel: 0.3 },
  host_rider: { remora: 2.4, eel: 0.6 },
  deep_lure: { maw: 1.8, lance: 1.2, globe: 1.1, tadpole: 0.5, ribbon: 0.4 },
  deep_hover: { tadpole: 2.0, torpedo: 1.0, ribbon: 1.0, keeled: 1.0, eel: 0.8 },
  kelp_mimic: { pipe: 1.6, bass: 0.9, globe: 0.5, disc: 0.4 },
  display_drifter: { bass: 1.7, disc: 1.5, torpedo: 0.6, steepBrow: 0.5, keeled: 0.3 },
  mudflat_amphib: { goby: 2.6, lance: 0.5, eel: 0.4, chunky: 0.3 },
};
/** biogeography: sharks do not live in mountain streams, seahorses not in rivers, hatchetfishes not on reefs */
function habitatFit(id: RegionId, lid: LifestyleId, H: Habitat): number {
  const fresh = H.realm === 'Freshwater' || H.realm === 'Subterranean';
  const h = H.id;
  const deepWater = h === 'twilight' || h === 'abyss' || h === 'hadal';
  switch (id) {
    case 'shark': case 'carpet': return h === 'cave' ? 0 : fresh ? (h === 'river' ? 0.2 : 0) : id === 'carpet' && deepWater ? 0.2 : 1;
    case 'batoid': return h === 'cave' || h === 'twilight' ? 0 : fresh ? (h === 'amazon' || h === 'river' ? 0.8 : 0) : lid === 'pelagic_filter' ? (h === 'pelagic' || h === 'reef' ? 1 : 0.15) : 1;
    case 'flatfish': return h === 'cave' || h === 'twilight' ? 0 : fresh ? 0.15 : 1;
    case 'sunDisc': return h === 'pelagic' ? 1 : 0;
    case 'keeled': return lid === 'surface_glider' ? (fresh ? 1.6 : 0.08) : lid === 'deep_hover' ? (h === 'twilight' || h === 'abyss' ? 1 : 0) : fresh || deepWater ? 1 : 0.4;
    case 'globe': return lid === 'current_clinger' ? (h === 'polar' || h === 'rocky' || h === 'kelp' ? 1 : 0) : lid === 'armored_grazer' && fresh ? 0.5 : 1;
    case 'depressed': return lid === 'armored_grazer' ? (fresh ? 2.2 : 0.25) : 1;
    case 'steepBrow': return lid === 'armored_grazer' && fresh ? 0.4 : 1;
    case 'remora': return fresh ? 0 : 1;
    case 'eel': return lid === 'host_rider' ? (fresh || h === 'estuary' ? 3 : 0.5) : lid === 'current_clinger' ? (fresh || h === 'estuary' ? 1 : 0.2) : 1;
    case 'torpedo': return lid === 'surface_glider' && fresh ? 0.6 : 1;
    case 'tadpole': return lid === 'burrower' ? (deepWater || h === 'polar' ? 3 : 0.15) : 1;
    case 'ribbon': return lid === 'open_predator' ? (h === 'pelagic' || h === 'twilight' ? 1 : 0) : 1;
    default: return 1;
  }
}
// ── telemetry ───────────────────────────────────────────────────────────────
export interface MorphCoords {
  elongation: number; compression: number; depthAsym: number; headRatio: number; foreSlope: number; postTaper: number;
  wingDisc: number; axialBend: number; flatSide: number; armorRigidity: number; cartilage: number; ornament: number;
}
export interface MorphTelemetry {
  coords: MorphCoords;
  lifestyle: LifestyleSpec;
  bodyPlan: string;
  feedingLabel: string;
  eyeLabel: string;
  tailSummary: string;
  appendages: string[];
  blendSummary: string;
}
export interface OpenNovo {
  sp: Species; plan: Plan; region: RegionId; snoutMode: SnoutMode; niche: Niche; L: Lineage; lineage: LineageId; clade: string;
  notes: Note[]; speed: number; telemetry: MorphTelemetry;
}
// ── continuous sampling inside a region ─────────────────────────────────────
const GENE_KEYS = ['D', 'W', 'HL', 'df', 'pD', 'dpV', 'nose', 'Pk', 'sP', 'a', 'b', 'Wh', 'Wt', 'sq', 'flat', 'keelV', 'crest', 'snoutFlat', 'snoutK', 'eyeY'] as const;
type GeneKey = (typeof GENE_KEYS)[number];
type Genes = Record<GeneKey, number> & { maxBw: number };
const GEOMETRIC = new Set<GeneKey>(['D', 'W', 'Pk']);
const samp = (r: Rnd, v: R2, ext: number) => { const w = v[1] - v[0]; return v[0] - w * ext + r() * w * (1 + 2 * ext); };
function sampleGenes(r: Rnd, R: RegionSpec, ext: number): Genes {
  const g = { maxBw: R.maxBw } as Genes;
  for (const k of GENE_KEYS) g[k] = samp(r, R[k], ext);
  return g;
}
