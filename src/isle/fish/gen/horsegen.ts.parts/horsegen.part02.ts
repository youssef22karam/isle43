      g.snout = R(0.46, 0.56); g.pat.speck = R(0.55, 0.92); g.pat.speckN = pick(r, [24, 32, 40]); g.pat.mottle = R(0.28, 0.62);
      g.lichen = R(0.42, 0.88); motifs.push('coralline lichen mottling');
      if (chance(r, 0.65)) tagsOn(0.22, 0.52, 'mixed');
      g.coronet = { kind: pick(r, ['antler', 'crown', 'star'] as const), h: R(0.85, 1.35), n: irange(r, 4, 6), flare: R(0.5, 0.92) };
      break;
    case 'sargassum':
      tagsOn(0.55, 0.95, 'lappet'); g.cirri = R(0.45, 0.85); g.mane = R(0.35, 0.75); g.cirriLen = R(1.3, 2.2);
      g.spine = R(0.14, 0.32); g.spineShape = 'blade'; g.pat.mottle = R(0.55, 0.92); g.lichen = R(0.52, 0.94); g.pat.speck = R(0.35, 0.72);
      g.coronet = { kind: pick(r, ['antler', 'fan', 'leaf'] as const), h: R(0.85, 1.4), n: irange(r, 4, 6), flare: R(0.55, 0.95) };
      motifs.push('sargassum kelp disguise');
      break;
    case 'harlequin':
      g.pat.net = chance(r, 0.55) ? R(0.65, 1) : 0; g.pat.ringBand = g.pat.net ? R(0.2, 0.45) : R(0.75, 1);
      g.pat.spots = R(0.35, 0.78); g.pat.ocel = chance(r, 0.5) ? R(0.5, 0.9) : 0; g.pat.headRays = R(0.65, 0.98); g.pat.snoutBands = R(0.55, 0.95);
      g.spine = R(0.22, 0.52); g.spineShape = pick(r, ['blade', 'hook', 'lotus'] as const); g.knob = R(0.55, 0.9);
      g.finShape = pick(r, ['butterfly', 'sail', 'scallop'] as const); g.dorsalH = R(0.082, 0.118); g.pecR = R(0.056, 0.080);
      g.coronet = { kind: pick(r, ['crown', 'fan', 'star'] as const), h: R(0.9, 1.5), n: irange(r, 5, 7), flare: R(0.55, 0.95) };
      if (chance(r, 0.5)) tagsOn(0.2, 0.48, 'lappet');
      motifs.push('harlequin reef maze');
      break;
    case 'seraph':
      maneOn(0.45, 0.85, 'plume'); g.cirri = R(0.32, 0.65); g.tagStyle = 'plume';
      g.neck = R(-134, -118); g.neckR = R(0.40, 0.50); g.girth = R(0.054, 0.070);
      g.dorsalH = R(0.095, 0.135); g.dorsalRays = irange(r, 20, 28); g.pecR = R(0.068, 0.092);
      g.finShape = pick(r, ['butterfly', 'sail', 'plume'] as const); g.finFlare = R(1.25, 1.62);
      g.coronet = { kind: pick(r, ['spire', 'fan', 'crown'] as const), h: R(1.15, 1.85), n: irange(r, 5, 7), flare: R(0.6, 0.95) };
      g.pat.lines = R(0.35, 0.78); g.pat.speck = R(0.35, 0.72); g.pat.headRays = R(0.45, 0.82);
      g.spine = R(0.18, 0.42); g.spineShape = 'pearl'; g.bulb = R(0.45, 0.82);
      motifs.push('butterfly sail fins');
      notes.push({ icon: '✧', title: 'Seraphim sail fins', text: 'Oversized, iridescent butterfly-shaped dorsal and pectoral fans flutter continuously alongside feathered sea-fern nape plumes.' });
      break;
    case 'gorgonian':
      g.head = R(0.175, 0.215); g.snout = R(0.30, 0.40); g.snoutR = R(0.021, 0.028); g.girth = R(0.066, 0.084);
      g.ringsT = irange(r, 9, 11); g.ringsC = irange(r, 26, 32); g.curl = R(400, 580);
      g.spine = R(0.24, 0.46); g.bulb = R(0.85, 1); g.spineEvery = 1; g.knob = R(0.85, 1); g.spineShape = 'polyp';
      cirri('moss'); g.cirri = R(0.25, 0.55); g.cirriLen = R(0.85, 1.35);
      g.coronet = { kind: pick(r, ['knob', 'star', 'antler'] as const), h: R(0.6, 1.0), n: irange(r, 4, 6), flare: R(0.5, 0.85) };
      g.pat.mottle = R(0.35, 0.65); g.pat.spots = R(0.3, 0.7); g.lichen = R(0.2, 0.5);
      motifs.push('gorgonian polyp mounds');
      break;
    case 'jewel':
      jewels();
      g.coronet = { kind: pick(r, ['crown', 'star', 'fan', 'spire'] as const), h: R(0.95, 1.5), n: irange(r, 5, 8), flare: R(0.55, 0.95) };
      g.pat.headRays = R(0.68, 0.96); g.pat.snoutBands = chance(r, 0.45) ? R(0.35, 0.68) : 0;
      g.finShape = pick(r, ['butterfly', 'fan', 'scallop'] as const);
      g.dorsalH = r4(g.dorsalH * 1.22); g.pecR = r4(g.pecR * 1.25);
      if (chance(r, 0.4)) cirri(pick(r, ['plume', 'moss'] as const));
      break;
    case 'leafy':
      dragonPosture(1);
      leaves(pick(r, ['pinnate', 'pinnate', 'palmate', 'palmate', 'feather'] as const), [0.65, 0.98], [0.20, 0.28], [0.15, 0.5]);
      g.spine = R(0.16, 0.34); g.spineEvery = 3; g.spineShape = 'blade';
      g.coronet = { kind: 'leaf', h: R(0.85, 1.35), n: irange(r, 3, 5), flare: 0.65 };
      g.pat.bars = R(0.52, 0.92); g.striations = R(0.55, 0.96); g.pat.speck = chance(r, 0.45) ? R(0.2, 0.52) : 0; g.pat.snoutBands = chance(r, 0.45) ? R(0.25, 0.55) : 0;
      if (chance(r, 0.48)) { g.pouch = R(0.35, 0.68); g.eggBrood = R(0.55, 1.0); }
      break;
    case 'weedy':
      dragonPosture(0.82);
      leaves('paddle', [0.45, 0.78], [0.14, 0.22], [0.58, 1]);
      g.coronet = { kind: pick(r, ['leaf', 'antler'] as const), h: R(0.6, 1.0), n: 3, flare: 0.62 };
      g.pat.speck = R(0.55, 0.92); g.pat.speckN = pick(r, [32, 40]); g.pat.bars = chance(r, 0.55) ? R(0.3, 0.65) : 0;
      g.pat.spots = R(0.35, 0.72); g.pat.spotN = pick(r, [12, 16]);
      if (chance(r, 0.45)) { g.pouch = R(0.35, 0.65); g.eggBrood = R(0.5, 0.95); }
      break;
    case 'ruby':
      dragonPosture(1.1);
      g.girth = R(0.044, 0.056); g.snout = R(0.60, 0.70); g.curl = R(65, 175);
      // Ruby seadragon carries subtle minimal crimson dermal filaments & fine flank striations
      if (chance(r, 0.45)) leaves('ribbon', [0.10, 0.28], [0.06, 0.12], [0, 0.3]);
      g.striations = R(0.45, 0.85); g.pat.speck = R(0.25, 0.55); g.spine = R(0.10, 0.24); g.spineShape = 'thorn';
      g.coronet = { kind: pick(r, ['spire', 'knob'] as const), h: R(0.45, 0.85), n: 3, flare: 0.5 };
      if (chance(r, 0.42)) { g.pouch = R(0.32, 0.62); g.eggBrood = R(0.5, 0.95); }
      motifs.push('ruby flank bars');
      break;
    case 'ribbon':
      dragonPosture(1.6);
      g.girth = R(0.038, 0.050); g.belly = R(0.05, 0.30); g.curl = R(120, 270);
      if (chance(r, 0.72)) leaves(pick(r, ['ribbon', 'feather', 'paddle'] as const), [0.22, 0.55], [0.09, 0.17], [0, 0.55]);
      g.pat.ringBand = R(0.45, 0.88); g.pat.speck = R(0.3, 0.65); g.coronet = { kind: pick(r, ['leaf', 'knob'] as const), h: R(0.38, 0.72), n: 3, flare: 0.52 };
      break;
    case 'pygmy':
      g.head = R(0.17, 0.205); g.snout = R(0.29, 0.38); g.snoutR = R(0.023, 0.030); g.flare = R(1.05, 1.2);
      g.girth = R(0.070, 0.088); g.neckR = R(0.60, 0.72); g.ringsT = irange(r, 9, 11); g.ringsC = irange(r, 24, 30); g.curl = R(390, 580);
      g.spine = R(0.14, 0.28); g.bulb = R(0.88, 1); g.spineEvery = 1; g.knob = R(0.88, 1); g.spineShape = 'polyp';
      g.coronet = { kind: 'knob', h: R(0.55, 0.88), n: 4, flare: 0.5 }; g.pat.mottle = R(0.3, 0.62); g.pat.speck = R(0.25, 0.55);
      motifs.push('coral-polyp tubercles');
      notes.push({ icon: '●', title: 'Polyp tubercles', text: 'Bulbous skin-welded tubercles mimic the closed polyps of gorgonian sea fans. Stubby snout, plump body and a tight gripping spiral.' });
      break;
    case 'potbelly':
      g.belly = R(0.75, 1); g.neckR = R(0.40, 0.50); g.trunk = R(0.42, 0.49); g.girth = R(0.070, 0.088); g.pouch = R(0.6, 1);
      g.pat.spots = R(0.45, 0.82); g.pat.spotN = pick(r, [8, 12]); g.pat.mottle = R(0.32, 0.65); g.pat.saddle = chance(r, 0.55) ? R(0.35, 0.68) : 0;
      g.coronet = { kind: pick(r, ['crown', 'knob', 'fan'] as const), h: R(0.65, 1.05), n: irange(r, 5, 7), flare: R(0.45, 0.85) };
      if (chance(r, 0.45)) tagsOn(0.18, 0.45, 'lappet');
      notes.push({ icon: '◐', title: 'Pot belly', text: 'A deep, keeled belly on a swan-like neck — the largest seahorses carry their trunk like a billowing sail.' });
      break;
    case 'crowned':
      g.coronet = { kind: pick(r, ['crown', 'spire', 'fan', 'star', 'antler'] as const), h: R(1.45, 2.25), n: irange(r, 5, 8), flare: R(0.45, 0.95) };
      g.pat.ringBand = R(0.55, 0.92); g.pat.bandEvery = 2; g.spine = R(0.15, 0.40); g.pat.speck = R(0.25, 0.55); g.pat.headRays = R(0.35, 0.75);
      g.finShape = pick(r, ['sail', 'butterfly', 'fan'] as const);
      notes.push({ icon: '♛', title: 'Sculpted royal coronet', text: 'The bony-dermal coronet — unique as a fingerprint in living seahorses — rises into a dramatic fluted crown.' });
      break;
    case 'hedgehog':
      thorns(); cirri('moss'); g.cirri = R(0.62, 1); g.cirriLen = R(1.45, 2.45); g.spine = R(0.55, 1); g.spineEvery = 1; g.knob = R(0.62, 1);
      if (chance(r, 0.65)) tagsOn(0.25, 0.58, 'mixed');
      g.coronet = { kind: pick(r, ['antler', 'crown', 'spire'] as const), h: R(1.05, 1.65), n: irange(r, 5, 7), flare: R(0.6, 1) };
      g.pat.speck = R(0.55, 0.95); g.pat.speckN = pick(r, [32, 40]); g.pat.mottle = R(0.32, 0.62); g.lichen = R(0.25, 0.65);
      break;
    case 'zebra':
      g.pat.ringBand = R(0.86, 1); g.pat.bandEvery = 2; g.pat.snoutBands = R(0.78, 1); g.pat.headRays = R(0.65, 0.95); g.pat.lines = R(0.25, 0.55);
      g.spine = R(0.08, 0.24); g.coronet = { kind: pick(r, ['crown', 'star', 'spire'] as const), h: R(0.85, 1.35), n: irange(r, 5, 7), flare: R(0.5, 0.85) };
      notes.push({ icon: '▤', title: 'Zebra livery', text: 'Crisp high-contrast dark and ivory rings, banded pipette snout and radiating ocular stripes disrupt the outline in seagrass.' });
      break;
  }

  // Open-ended hybridization: novelty freely recombines dermal tags, plumes, spine profiles and iridescence
  if (wild > 0.20) {
    const k = (wild - 0.20) * 0.85;
    if (!g.cirri && form !== 'pygmy' && chance(r, k * 0.52)) cirri(pick(r, ['moss', 'lappet', 'plume', 'mixed'] as const));
    if (!g.mane && !dragon && form !== 'pygmy' && chance(r, k * 0.38)) maneOn(0.32, 0.74, pick(r, ['moss', 'plume'] as const));
    if (!g.tags && chance(r, k * 0.45)) tagsOn(0.20, 0.55, pick(r, ['lappet', 'mixed'] as const));
    if (dragon && !g.fronds && chance(r, k * 0.45)) leaves(pick(r, ['ribbon', 'pinnate', 'paddle'] as const), [0.22, 0.68], [0.09, 0.18], [0.1, 0.8]);
    if (!g.bulb && g.spine < 0.32 && chance(r, k * 0.36)) { jewels(); if (!g.glow) { g.glow = R(0.25, 0.68); g.iri = R(0.32, 0.65); } }
    if (g.spine < 0.32 && !dragon && chance(r, k * 0.36)) thorns();
    if (!g.lichen && !g.glow && chance(r, k * 0.32)) g.lichen = R(0.25, 0.65);
  }

  if (g.pat.spots + g.pat.speck + g.pat.ringBand + g.pat.saddle + g.pat.bars + g.pat.mottle + (g.striations ?? 0) < 0.3) {
    g.pat.speck = R(0.4, 0.8); g.pat.saddle = R(0.4, 0.8);
  }
  if (g.pat.spots > 0) motifs.push(g.glow ? 'luminous jewel dots' : g.pat.ocel > 0 ? 'ocellated spots' : 'bright spots');
  if (g.pat.speck > 0) motifs.push('pale speckling');
  if (g.pat.ringBand > 0) motifs.push('banded armour rings');
  if (g.pat.bars > 0 || (g.striations ?? 0) > 0.3) motifs.push('vertical flank striations');
  if (g.pat.headRays > 0) motifs.push('ocular rays');
  if (g.chest) motifs.push('cobalt chest bands');
  if ((g.eggBrood ?? 0) > 0.25 || (g.pouch ?? 0) > 0.3) {
    const eggsOn = (g.eggBrood ?? 0) > 0.25 || dragon;
    motifs.push(eggsOn ? 'berry-pink egg clutch' : 'brood pouch');
    notes.push(eggsOn
      ? { icon: '⁘', title: 'Brooding egg clutch', text: 'Bright translucent eggs are embedded in sculpted dermal cups beneath the tail until hatching.' }
      : { icon: '◖', title: 'Brood pouch', text: 'A male brood pouch swells beneath the belly keel to nurture developing young.' });
  }

  individuate(g, r, wild, dragon);
  notes.unshift({ icon: '⌗', title: 'Ring armour', text: `${g.ringsT} heptagonal trunk rings and ${g.ringsC} square tail rings; ${dragon ? 'a drifting kelp-draped tail' : 'a prehensile spiral tail'}, pipette snout, independent turret eyes and a sculling dorsal fan.` });

  const N = HORSE_NAMES[form];
  const word = form === 'zebra' ? 'Ivory' : colorWord(L.ramp[Math.min(1, L.ramp.length - 1)]);
  const feat = (g.mane ?? 0) > 0.35 && form !== 'maned' && form !== 'seraph' ? 'Maned'
    : (g.tags ?? 0) > 0.42 && form !== 'sargassum' ? 'Kelp-frilled'
    : g.cirri > 0.35 && form !== 'thorny' && form !== 'maned' && form !== 'hedgehog' ? 'Moss-bearded'
    : g.bulb > 0.45 && form !== 'jewel' && form !== 'pygmy' && form !== 'gorgonian' ? 'Polyp-studded'
    : pick(r, N.adj);
  const noun = pick(r, N.noun);
  const common = `${cap(word)} ${feat} ${noun}`.replace(/\s+/g, ' ');
  const genus = pick(r, N.genus);
  const epithet = latinOf(word, r, ['ornatus', 'elegans', 'mirabilis', 'coronatus', 'foliatus', 'spinosus', 'gemmatus', 'venustus', 'pictus', 'splendens', 'regalis', 'eques', 'taeniolatus', 'histrix', 'guttulatus', 'dewysea', 'pontohi', 'lucidus']);
  const lenM = form === 'pygmy' || form === 'gorgonian' ? R(0.016, 0.032) : dragon ? R(0.22, 0.46) : form === 'potbelly' ? R(0.20, 0.35) : R(0.07, 0.22);
  const species = horseStub(g, common, `${genus} ${epithet}`, lenM, N.clade);
  const description = `${dragon ? 'A drifting seadragon' : 'An upright seahorse'} of the show garden: ${motifs.slice(0, 4).join(', ') || 'sculpted ring armour'}. Every dermal tag, spine and frond grows directly out of its raised skin boss, so no two individuals repeat.`;
  species.note = description;
  const rarity = clamp(0.42 + 0.3 * wild + (g.fronds > 0.3 ? 0.14 : 0) + (g.bulb > 0.4 ? 0.1 : 0) + ((g.glow ?? 0) > 0.4 ? 0.08 : 0) + ((g.mane ?? 0) > 0.4 ? 0.08 : 0) + (g.cirri > 0.3 ? 0.06 : 0) + (g.coronet.h > 1.2 ? 0.06 : 0) + ((g.eggBrood ?? 0) > 0.4 ? 0.06 : 0) + (r() - 0.5) * 0.12);

  return {
    species, kind: 'horse', common, latin: `${genus} ${epithet}`, description, clade: N.clade, notes, motifs, roots: N.genus, nouns: N.noun, rarity,
    epithetWhy: `“${epithet}” – for its ${word.toLowerCase()} livery and ${feat.toLowerCase()} architecture.`,
    genome: [
      { k: 'Tail curl', v: clamp(g.curl / 580), lo: 'trailing', hi: 'spiral' },
      { k: 'Skin tags', v: clamp(Math.max(g.fronds, g.mane ?? 0, g.cirri, g.tags ?? 0)), lo: 'smooth', hi: 'foliate' },
      { k: 'Sculpted spines', v: clamp(Math.max(g.spine, g.bulb * 0.7)), lo: 'sleek', hi: 'armoured' },
      { k: 'Snout length', v: clamp((g.snout * g.head - 0.05) / 0.18), lo: 'pygmy', hi: 'pipette' },
      { k: 'Iridescence', v: clamp(Math.max(g.glow ?? 0, g.iri ?? 0)), lo: 'matte', hi: 'prism' },
      { k: 'Novelty', v: wild, lo: 'typical', hi: 'wild' },
    ],
  };
}

/** Continuous individual morphogenesis: every proportion, spine envelope, tag scale, fin silhouette and hue shifts cleanly. */
function individuate(g: HorseGenome, r: Rnd, wild: number, dragon: boolean) {
  const J = (v: number, pct: number, lo = -Infinity, hi = Infinity) => r4(clamp(v * (1 + (r() * 2 - 1) * pct), lo, hi));
  const k = 0.65 + 0.65 * wild;
  g.trunk = J(g.trunk, 0.06 * k, 0.28, 0.50); g.girth = J(g.girth, 0.09 * k, 0.034, 0.096); g.neckR = J(g.neckR, 0.07 * k, 0.36, 0.76);
  g.belly = J(g.belly + 0.02, 0.28 * k, 0, 1); g.width = J(g.width, 0.07 * k, 0.48, 0.86); g.tailR = J(g.tailR, 0.07 * k, 0.30, 0.56);
  g.head = J(g.head, 0.06 * k, 0.16, 0.36); g.snout = J(g.snout, 0.08 * k, 0.27, 0.72); g.snoutR = J(g.snoutR, 0.09 * k, 0.010, 0.032);
  g.nod = J(g.nod, 0.20 * k, 2, 54); g.skull = J(g.skull, 0.05 * k, 0.036, 0.062); g.eye = J(g.eye, 0.08 * k, 0.009, 0.017);
  g.curl = J(g.curl, 0.12 * k, 32, 620); g.tight = J(g.tight, 0.12 * k, 1.0, 3.0); g.neck = r4(g.neck + (r() - 0.5) * 10 * k); g.loin = r4(g.loin + (r() - 0.5) * 10 * k);
  g.ring = J(g.ring, 0.14 * k, 0.28, 1); g.ridge = J(g.ridge, 0.14 * k, 0.28, 1); g.knob = J(g.knob, 0.16 * k, 0, 1);
  g.spine = J(g.spine, 0.15 * k, 0, 1); g.dorsalH = J(g.dorsalH, 0.14 * k, 0.04, 0.14); g.pecR = J(g.pecR, 0.14 * k, 0.035, 0.095);
  g.coronet = { ...g.coronet, h: J(g.coronet.h, 0.16 * k, 0.32, 2.35), flare: J(g.coronet.flare, 0.16 * k, 0.3, 1) };
  g.spineWave = [r4(range(r, 0.08, 0.48)), r4(range(r, 0.6, 2.3)), r4(range(r, 0, Math.PI * 2))];
  g.spineLean = r4(range(r, 0.04, 0.52));
  g.spineJit = r4(range(r, 0.03, 0.13 + 0.12 * wild));
  g.tipMix = r4(g.bulb > 0.35 ? range(r, 0.62, 0.94) : range(r, 0.18, 0.68));
  g.finFlare = r4(g.finFlare ? J(g.finFlare, 0.12, 0.85, 1.65) : range(r, 0.88, 1.32 + 0.25 * wild));
  g.tagScale = r4(clamp((g.tagScale ?? 1) * range(r, 0.82, 1.24), 0.5, 1.85));

  const dh = range(r, -16, 16) * (0.65 + wild);
  const sh = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? shiftHue(c, dh) : c);
  g.pal.ramp = g.pal.ramp.map(sh); g.pal.belly = sh(g.pal.belly); g.pal.knob = sh(g.pal.knob); g.pal.tip = sh(g.pal.tip);
  g.pal.fin = g.pal.fin.map(sh) as [string, string, string]; g.pal.ring = sh(g.pal.ring);
  if (!g.rayCols && !dragon && chance(r, 0.28 + 0.38 * wild)) {
    const h0 = range(r, 0, 360), st = pick(r, [40, 60, -50, 90, 120]);
    g.rayCols = [hsl(h0, 0.95, 0.62), hsl(h0 + st, 0.92, 0.56), hsl(h0 + st * 2, 0.95, 0.60)];
  }
  if (g.pat.spotN) g.pat.spotN = Math.max(6, Math.round(g.pat.spotN * range(r, 0.75, 1.32)));
  g.gran = J(g.gran ?? 0.55, 0.2, 0.22, 1);
}

function shiftHue(c: string, d: number) {
  const n = parseInt(c.slice(1), 16), R0 = (n >> 16) / 255, G0 = ((n >> 8) & 255) / 255, B0 = (n & 255) / 255;
  const mx = Math.max(R0, G0, B0), mn = Math.min(R0, G0, B0), l = (mx + mn) / 2;
  if (mx === mn) return c;
  const dd = mx - mn, s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
  const h = (mx === R0 ? (G0 - B0) / dd + (G0 < B0 ? 6 : 0) : mx === G0 ? (B0 - R0) / dd + 2 : (R0 - G0) / dd + 4) * 60;
  return hsl(h + d, s, l);
}

function horseStub(g: HorseGenome, name: string, sci: string, lenM: number, group: string): Species {
  const mid = g.pal.ramp[Math.floor(g.pal.ramp.length / 2)];
  return {
    id: `novo-horse~${g.seed.toString(36)}`, name, sci, group, lenM, plan: 'fish', HL: r4(clamp(g.head, 0.16, 0.34)), note: '',
    body: { D: r4(g.girth * 2.2), df: 0.5, pD: 0.36, pV: 0.4, P: 0.02, pedY: 0, bD: 0.5, bV: 0.5, tD: 1, tV: 1, W: 0.6, Wh: 0.9, Wt: 0.6, sq: 2.6 },
    mouth: { s: 0, y: 0, gape: 0.02, angle: 0, curve: 0, open: 0, jut: 0, lip: 0.3, teeth: 'none', tn: 0, ts: 0, kind: 'tube' },
    eye: { s: 0.14, y: 0.45, d: r4(g.eye * 2.2), iris: g.pal.iris, bulge: 0.5 },
    fins: { dorsal: [{ s0: 0.4, s1: 0.5, h: r4(g.dorsalH), shape: 'fan', rays: g.dorsalRays, color: g.pal.fin[0] }], anal: [], caudal: { type: 'none', span: 0.01, len: 0.01 }, color: g.pal.fin[0], alpha: 0.8 },
    color: { top: darker(g.pal.ramp[0], 0.3), side: mid, belly: g.pal.belly },
    skin: { scales: 0, kind: 'bony', bump: 0.6 }, swim: { mode: 'syngnathiform' }, gill: { kind: 'pore' }, traits: { gill: 'pore' },
    horse: g,
  };
}
