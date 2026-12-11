  ringsT: number;     // trunk rings
  ringsC: number;     // tail rings
  ring: number;       // 0..1 relief of the rings
  ridge: number;      // 0..1 relief of the longitudinal ridges
  knob: number;       // 0..1 tubercles where ring and ridge cross
  spine: number;      // 0..1 spine length at the crossings
  spineEvery: number; // every n-th ring carries the long spines
  bulb: number;       // 0..1 club-tipped spines
  spineWave?: [number, number, number]; // individual envelope of spine length along the body: amplitude · cycles · phase
  spineLean?: number; // backward rake of the spines (0 = straight out)
  spineJit?: number;  // 0..0.3 irregularity of spine placement (no two animals share a spine map)
  tipMix?: number;    // 0..1 how strongly spine tips turn to the tip colour (0 = pure skin)
  finFlare?: number;  // 0.8..1.5 extra spread of the pectoral & dorsal fans
  cirri: number;      // 0..1 branching skin filaments
  cirriLen: number;
  coronet: { kind: 'crown' | 'star' | 'knob' | 'spire' | 'antler' | 'leaf' | 'fan'; h: number; n: number; flare: number };
  headSpines: number; // 0..1 nose, brow and cheek spines
  // leafy appendages
  fronds: number;     // 0..1 density
  frondLen: number;
  frondPair: number;  // 0..1 share of paired V-fronds
  leaf: LeafStyle;
  // fins
  dorsalH: number;
  dorsalRays: number;
  pecR: number;
  // pigment
  pal: {
    ramp: string[];   // body colour from head to tail tip
    back: number;     // 0..1 darkening of the back
    belly: string; ring: string; knob: string; tip: string; spot: string; spot2: string; line: string;
    fin: [string, string, string]; // fin base · mid band · margin
    iris: string; iris2: string;
  };
  pat: {
    spots: number; spotN: number; ocel: number; // coverage · density · ringed (ocellated) spots
    speck: number; speckN: number;               // fine pale speckling
    ringBand: number; bandEvery: number;         // whole rings in the ring colour
    saddle: number;                              // pale dorsal saddles
    bars: number;                                // pale vertical lines between the rings (seadragons)
    mottle: number; ridgeLine: number;
    headRays: number; snoutBands: number;        // lines radiating from the eye · rings on the snout
    lines?: number;                              // fine wavy pin-stripes along the body
    net?: number;                                // worm-like reticulation
  };
  // ── art genes (optional: older genomes fall back to defaults) ──
  glow?: number;      // 0..1 neon luminescence of jewel dots, spine bulbs and fin rays
  iri?: number;       // 0..1 iridescent film over the skin
  gran?: number;      // 0..1 granular micro-relief of the skin
  pouch?: number;     // 0..1 male brood pouch below the belly
  mane?: number;      // 0..1 dense branching skin filaments along the dorsal midline and the nape
  tags?: number;      // 0..1 small fleshy skin flaps on the head and the ridges
  chest?: { c: string; n: number; w: number }; // weedy-seadragon chest bands: colour, count, width (rings)
  snoutTip?: string;  // colour of the snout tip
  rayCols?: [string, string, string]; // rainbow fin rays (front · middle · back)
  orbit?: string;     // colour of the raised orbital ring
  tagStyle?: 'moss' | 'lappet' | 'plume' | 'polyp' | 'kelp' | 'mixed'; // dermal skin-tag architecture
  tagScale?: number;  // 0.4..2.0 lushness scale of skin tags and filaments
  spineShape?: 'thorn' | 'hook' | 'polyp' | 'lotus' | 'blade' | 'pearl'; // sculptural ridge spine / tubercle profile
  finShape?: 'fan' | 'sail' | 'butterfly' | 'scallop' | 'plume'; // silhouette of sculling dorsal & pectoral fans
  eggBrood?: number;  // 0..1 bright berry-egg brood clutch embedded along the ventral tail (seadragons/pipehorses)
  lichen?: number;    // 0..1 organic lichen/coralline camouflage mottling patches
  striations?: number; // 0..1 crisp vertical flank striations (leafy seadragons)
}
