import { SPECIES_1A } from './species1a';
import { SPECIES_1B } from './species1b';
import { SPECIES_2A } from './species2a';
import { SPECIES_2B } from './species2b';
import { SPECIES_3A } from './species3a';
import { SPECIES_3B } from './species3b';
import type { Species } from '../engine/types';
import { applyOutline } from './profiles';
import { applyPalette } from './palkit';
import { PAL1 } from './palettes1';
import { PAL2 } from './palettes2';
import { PAL3 } from './palettes3';
import { constrainAnatomy } from '../engine/anatomy';
import { growHorse } from '../gen/horsegen';
import { makeRng } from '../gen/util';

/** natural colouration of every species, read off its reference photograph */
export const PALETTES = { ...PAL1, ...PAL2, ...PAL3 };

/** Mirror-guanine & structural iridescence calibration for shiny species (0..1) */
const SHINY_IRI: Record<string, number> = {
  'pacific-sardine': 0.96,
  'atlantic-herring': 0.95,
  'pacific-herring': 0.95,
  'atlantic-mackerel': 0.92,
  'atlantic-tarpon': 0.96,
  'bonefish': 0.94,
  'silver-arowana': 0.93,
  'atlantic-bluefin-tuna': 0.86,
  'yellowfin-tuna': 0.85,
  'skipjack-tuna': 0.86,
  'giant-trevally': 0.84,
  'great-barracuda': 0.88,
  'blue-marlin': 0.80,
  'sailfish': 0.80,
  'swordfish': 0.76,
  'mahi-mahi': 0.86,
  'giant-oarfish': 0.92,
  'tropical-two-wing-flyingfish': 0.88,
  'blue-lanternfish': 0.86,
  'sloane-s-viperfish': 0.72,
  'atlantic-salmon': 0.82,
  'sockeye-salmon': 0.56,
  'rainbow-trout': 0.68,
  'red-bellied-piranha': 0.78,
  'neon-tetra': 0.90,
  'zebrafish': 0.74,
  'american-paddlefish': 0.48,
  'copperband-butterflyfish': 0.64,
  'sergeant-major': 0.62,
  'discus': 0.62,
  'pearl-gourami': 0.66,
  'siamese-fighting-fish': 0.70,
  'guppy': 0.68,
  'blue-shark': 0.52,
  'shortfin-mako': 0.64,
  'great-white-shark': 0.44,
  'scalloped-hammerhead': 0.46,
};

function makeCanonicalHorse(
  id: string,
  name: string,
  sci: string,
  lenM: number,
  form: 'classic' | 'leafy' | 'weedy' | 'pygmy',
  seed: number,
): Species {
  const grown = growHorse(makeRng(seed), seed, 0.18, form);
  return {
    ...grown.species,
    id,
    name,
    sci,
    lenM,
    group: 'Seahorses & pipefishes',
  };
}

const CANONICAL_HORSES: Species[] = [
  makeCanonicalHorse('lined-seahorse', 'Lined Seahorse', 'Hippocampus erectus', 0.15, 'classic', 4101),
  makeCanonicalHorse('leafy-seadragon', 'Leafy Seadragon', 'Phycodurus eques', 0.35, 'leafy', 4102),
  makeCanonicalHorse('weedy-seadragon', 'Weedy Seadragon', 'Phyllopteryx taeniolatus', 0.42, 'weedy', 4103),
  makeCanonicalHorse('bargibants-pygmy-seahorse', "Bargibant's Pygmy Seahorse", 'Hippocampus bargibanti', 0.027, 'pygmy', 4104),
];

const BASE_SPECIES: Species[] = [...SPECIES_1A, ...SPECIES_1B, ...SPECIES_2A, ...SPECIES_2B, ...SPECIES_3A, ...SPECIES_3B]
  // the old bent-fish seahorses are replaced by the 4 dermal-morphogenesis Syngnathids above (103 + 4 = 107 main fishes!)
  .filter((s) => !['lined-seahorse', 'leafy-seadragon', 'weedy-seadragon'].includes(s.id))
  .map(applyOutline)
  .map((s) => applyPalette(s, PALETTES))
  .map((s) => {
    const boost = SHINY_IRI[s.id];
    if (boost === undefined) return s;
    return { ...s, color: { ...s.color, iri: Math.max(s.color.iri ?? 0, boost) } };
  })
  .map(constrainAnatomy);

export const SPECIES: Species[] = [...BASE_SPECIES, ...CANONICAL_HORSES].sort((a, b) => a.name.localeCompare(b.name));
export const GROUPS = Array.from(new Set(SPECIES.map((s) => s.group))).sort();
