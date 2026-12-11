    const n = rid === 'sturgeon' ? 2 : rid === 'tadpole' ? 1 : pick(r, [1, 2, 3] as const), long = rid === 'depressed' && chance(r, 0.48);
    const blen = long ? range(r, 0.14, 0.3) : range(r, 0.045, 0.095);
    if (rid === 'tadpole') barbels.push({ s: 0.03, y: -0.8, len: r4(blen), r: 0.003, dir: [0.2, -1, 0], droop: 0.2, pairs: false });
    else barbels.push({ s: r4(mouth.s + 0.022), y: -0.45, len: r4(blen), r: long ? 0.0045 : 0.0032, dir: [0.6, -0.5, 0.85], droop: 0.28 });
    if (n >= 2) barbels.push({ s: r4(mouth.s + 0.012), y: -0.78, len: r4(blen * 0.65), r: 0.003, dir: [0.45, -1, 0.38], droop: 0.2 });
    if (n >= 3) barbels.push({ s: r4(mouth.s + 0.03), y: -0.84, len: r4(blen * 0.5), r: 0.0025, dir: [0.25, -1, 0.28], droop: 0.15 });
    app.push('Sensory barbels');
    notes.push({ icon: '〰', title: 'Barbels', text: 'Whiskers studded with taste buds sweep ahead of the mouth in murky water and over silt.' });
  }
  if (boxy && chance(r, 0.45)) {
    spikes.push({ s: r4(Math.max(0.04, eye.s * 0.82)), y: 0.72, len: r4(range(r, 0.08, 0.15)), dir: [1.3, 0.22, 0.18], r: 0.014, horn: 0.9 });
    if (chance(r, 0.6)) spikes.push({ s: 0.82, y: -0.75, len: r4(range(r, 0.06, 0.12)), dir: [-1.2, -0.1, 0.2], r: 0.012, horn: 0.8 });
    app.push('Carapace horns');
    notes.push({ icon: '◬', title: 'Carapace horns', text: 'Fused bony plates run on into horns that make the fish too awkward to swallow.' });
  }
  if (rid === 'sturgeon' || (armor > 0.7 && (rid === 'goby' || rid === 'depressed'))) {
    armorPlates = { rows: rid === 'sturgeon' ? [0, 0.46, 0.8] : [0, 0.42], s0: r4(clamp(HL + 0.04, 0.16, 0.38)), s1: r4(Math.min(0.9, sP - 0.02)), count: irange(r, 8, 16), size: r4(clamp(D * range(r, 0.06, 0.1), 0.006, 0.02)), keel: r4(range(r, 0.4, 0.9)) };
    app.push('Rows of bony scutes');
    notes.push({ icon: '❖', title: 'Bony scutes', text: 'Rows of keeled bony plates armour the back and flanks.' });
  }
  if (boxy) notes.push({ icon: '▣', title: 'Box carapace', text: 'Scales are fused into a rigid, angular case; only the fins, eyes and mouth move.' });
  // 12 ── integument and gait
  const skinKind: SkinSpec['kind'] = cart ? 'placoid'
    : boxy || rid === 'pipe' || (lid === 'armored_grazer' && rid === 'depressed') ? 'bony'
      : rid === 'sturgeon' ? 'ganoid'
        : rid === 'eel' || rid === 'ribbon' || rid === 'maw' || rid === 'sunDisc' || rid === 'globe' || lamprey ? 'smooth'
          : rid === 'tadpole' || rid === 'remora' ? (chance(r, 0.5) ? 'smooth' : 'cycloid')
            : rid === 'goby' || rid === 'depressed' ? (chance(r, 0.55) ? 'smooth' : 'ctenoid')
              : rid === 'torpedo' || rid === 'lance' || rid === 'keeled' ? 'cycloid'
                : rid === 'steepBrow' ? (chance(r, 0.5) ? 'cycloid' : 'ctenoid') : 'ctenoid';
  const scaled = skinKind === 'cycloid' || skinKind === 'ctenoid' || skinKind === 'ganoid';
  const gillKind: GillSpec['kind'] = cart ? 'slits' : rid === 'eel' ? (chance(r, 0.6) ? 'pore' : 'restricted') : rid === 'pipe' ? 'pore' : rid === 'globe' || rid === 'maw' || rid === 'sunDisc' ? 'restricted' : 'opercle';
  const swimMode: Species['swim']['mode'] = cart ? 'selachian'
    : whip ? 'anguilliform'
      : rid === 'globe' || rid === 'sunDisc' ? 'ostraciiform'
        : rid === 'torpedo' && speed > 0.76 ? 'thunniform'
          : rid === 'disc' || rid === 'steepBrow' ? 'labriform'
            : speed > 0.6 ? 'carangiform' : 'subcarangiform';
  const sp = remeasure({
    id: `open-${rid}`, name: '', sci: '', group: R.label, note: '', lenM: e.lenM, plan: 'fish', HL: r4(HL),
    body: {
      D: r4(D), df: r4(clamp(g.df, 0.22, 0.76)), pD: r4(pD), pV: r4(pV), P: r4(P), pedY: r4(pedY), bD: 0.6, bV: 0.6, tD: 0.85, tV: 0.85,
      W: r4(W), Wh: r4(Wh), Wt: r4(Wt), sq: r4(sq), crest: r4(crest),
      ...(keel ? { keel: r4(keel) } : {}), ...(bellyFlat > 0.05 ? { bellyFlat: r4(bellyFlat) } : {}), ...(keelVentral > 0.05 ? { keelVentral: r4(keelVentral) } : {}),
      ...(snoutFlat > 0.05 ? { snoutFlat: r4(snoutFlat) } : {}), ...(wbumps ? { wbumps } : {}), ...(snoutSpec ? { snout: snoutSpec } : {}), prof,
    },
    mouth, eye, gill: { kind: gillKind }, traits: { gill: gillKind },
    fins: { dorsal, anal, caudal, ...(pec ? { pec } : {}), ...(pel ? { pel } : {}), ...(extraPaired.length ? { extraPaired } : {}), ...(finlets ? { finlets } : {}), ...FIN },
    ...(barbels.length ? { barbels } : {}), ...(spikes.length ? { spikes } : {}), ...(rostrum ? { rostrum } : {}), ...(suckers.length ? { suckers } : {}),
    ...(armorPlates ? { armorPlates } : {}), ...(photophores ? { photophores } : {}),
    skin: { kind: skinKind, scales: scaled ? clamp(Math.round(range(r, 24, 58) * (rid === 'torpedo' ? 1.25 : 0.95)), 16, 75) : 0, bump: skinKind === 'placoid' ? 0.55 : skinKind === 'ganoid' || skinKind === 'bony' ? 0.75 : skinKind === 'smooth' ? 0.08 : 0.35 },
    swim: { mode: swimMode },
    color: { top: '#33485a', side: '#8094a4', belly: '#e4e8ec', cs: [0.35, 0.72], rough: skinKind === 'placoid' ? 0.62 : skinKind === 'smooth' ? 0.24 : 0.36, sheen: skinKind === 'smooth' ? 0.42 : 0.25 },
  });
  return { sp, feeding, eye: eyeLabel, tail: tailOut.label, niche, cart, armor, nose, tailClass: R.tail, label: R.label, plan: R.plan, ...vernacular(rid, lid, fresh, lamprey, R), blend };
}
// ═══ winged batoids: grown on the engine's own ray construction ══════════════
function growBatoid(e: Env): Grown {
  const { H, r, wild, lid, ornament, notes, app } = e;
  const filter = lid === 'pelagic_filter';
  const eagle = !filter && (H.id === 'pelagic' || H.id === 'reef') && chance(r, 0.38);
  const skate = !filter && !eagle && chance(r, 0.3 + 0.2 * wild);
  const span = filter ? range(r, 0.78, 1.06) : eagle ? range(r, 0.58, 0.76) : range(r, 0.35, 0.52);
  const discEnd = r4(filter || eagle ? range(r, 0.52, 0.65) : range(r, 0.44, 0.58));
  const sting = !filter && !skate && chance(r, 0.7);
  const foil = () => makeFinCurve(r, { speed: 0.6, ornament, foil: true });
  const dorsal: MedianFin[] = filter || eagle
    ? [{ s0: r4(discEnd + 0.01), s1: r4(discEnd + 0.065), h: r4(range(r, 0.03, 0.048)), shape: 'shark', foil: 1, curveSpec: foil() }]
    : skate ? [0, 1].map((i) => { const s0 = r4(clamp(discEnd + 0.16 + i * 0.1, 0.62, 0.86)); return { s0, s1: r4(s0 + range(r, 0.05, 0.075)), h: r4(range(r, 0.028, 0.046)), shape: 'shark' as const, foil: 1, curveSpec: foil() }; }) : [];
  const tailFin = skate ? makeCaudalCurve(r, { D: 0.1, P: 0.016, speed: 0.4, ornament: 0, cart: true, whip: false, truncated: false, glider: false, still: false, scale: 0.42 }) : undefined;
  const sp = make(A.ray, {
    id: 'open-batoid', name: '', sci: '', group: 'Rays & skates', note: '', lenM: e.lenM,
    body: {
      D: r4(range(r, 0.068, 0.102)),
      disc: {
        span: r4(span), end: discEnd, pW: r4(filter || eagle ? range(r, 0.32, 0.43) : range(r, 0.22, 0.36)),
        fr: r4(filter || eagle ? range(r, 1.28, 1.65) : range(r, 0.78, 1.28)), bk: r4(filter || eagle ? range(r, 1.22, 1.65) : range(r, 0.85, 1.38)),
        ...(filter ? { head: r4(range(r, 0.088, 0.104)) } : {}), tailW: r4(range(r, 0.009, 0.02)),
      },
      P: r4(range(r, 0.009, 0.018)),
    },
    ...(filter ? { mouth: { s: 0, y: -0.2, gape: 0.056, angle: 2, open: 24, gular: 0.45, kind: 'jaw', teeth: 'none', tn: 0 } } : {}),
    eye: { s: r4(filter ? range(r, 0.055, 0.085) : range(r, 0.09, 0.135)), y: filter ? 0.15 : 0.94, d: r4(clamp(range(r, 0.018, 0.028) * Math.max(0.55, e.eyeF), 0.012, 0.032)), iris: '#3b3a2a', pupil: 'crescent' },
    fins: {
      dorsal, ...(tailFin ? { caudal: tailFin.caudal } : {}),
      pel: { s: r4(discEnd - 0.035), y: -0.78, base: r4(range(r, 0.038, 0.056)), len: r4(range(r, 0.058, 0.088)), shape: 'lobe', elev: -10, splay: 68, foil: 0.75 },
    },
    ...(sting ? { spikes: [{ s: r4(Math.max(discEnd + 0.06, range(r, 0.58, 0.68))), y: 1, len: r4(range(r, 0.045, 0.075)), dir: [-1, 0.2, 0], r: 0.12, mirror: false }] } : {}),
  } as SP);
  app.push('Pectoral fins fused to the head as wings');
  if (filter && chance(r, 0.65)) {
    sp.cephalic = { length: r4(range(r, 0.09, 0.14)), width: r4(range(r, 0.045, 0.072)), curl: r4(range(r, 0.8, 1.45)) };
    app.push('Cephalic lobes beside the mouth');
    notes.push({ icon: '◠', title: 'Cephalic lobes', text: 'Fleshy lobes unfurl beside the mouth and funnel plankton inward.' });
  }
  if (sting) { app.push('Serrated tail barb'); notes.push({ icon: '†', title: 'Tail barb', text: 'A serrated spine on the tail deters predators from above.' }); }
  if (skate) app.push('Two small dorsal fins and a tail fin');
  notes.push({ icon: '◈', title: filter ? 'Soaring wings' : 'Gliding disc', text: filter ? 'Broad, swept wings built for tireless open-water flight.' : `A ${span > 0.44 ? 'wide' : 'compact'} cartilaginous disc that ripples over the seabed.` });
  return {
    sp, feeding: filter ? 'Wide terminal filter mouth' : 'Ventral crushing mouth beneath the disc', eye: filter ? 'Eyes on the sides of the head' : 'Eyes on top of the disc, spiracles behind',
    tail: skate ? 'Slender tail with a small fin' : sting ? 'Whip tail carrying a barb' : 'Whip tail, no caudal fin', niche: filter ? 'filter' : chance(r, 0.5) ? 'benthivore' : 'ambush',
    cart: true, armor: 0.45, nose: 0.85, tailClass: 'whip', label: BATOID.label, plan: BATOID.plan, roots: BATOID.roots, nouns: filter ? ['manta', 'devil-ray', 'mobula'] : BATOID.nouns, blend: BATOID.label,
  };
}
// ═══ flatfishes: grown on the engine's own side-lying construction ═══════════
function growFlatfish(e: Env): Grown {
  const { r, lid, speed, ornament, still, notes, app } = e;
  const D = range(r, 0.36, 0.66);
  const h = clamp(0.038 + D * 0.072, 0.042, 0.09) * range(r, 0.85, 1.15);
  const tongue = chance(r, 0.22), ambush = lid === 'benthic_ambush';
  const fringe = () => makeFinCurve(r, { speed, ornament, longBase: true, even: chance(r, 0.4) });
  const tail = makeCaudalCurve(r, { D: D * 0.62, P: tongue ? 0.012 : 0.09, speed: 0.3, ornament: Math.min(ornament, 0.5), cart: false, whip: tongue, truncated: false, glider: false, still, forkPull: -0.2 });
  const sp = make(A.flat, {
    id: 'open-flatfish', name: '', sci: '', group: 'Flatfishes', note: '', lenM: e.lenM,
    plan: chance(r, 0.5) ? 'flatR' : 'flatL', HL: r4(range(r, 0.2, 0.28)),
    body: {
      D: r4(D), pD: r4(range(r, 0.34, 0.48)), pV: r4(range(r, 0.38, 0.5)), P: r4(tongue ? range(r, 0.035, 0.052) : range(r, 0.075, 0.115)),
      bD: r4(range(r, 0.42, 0.72)), bV: r4(range(r, 0.42, 0.72)), tD: r4(range(r, 1.05, 1.4)), tV: r4(range(r, 1.05, 1.4)),
    },
    mouth: { gape: r4(ambush ? range(r, 0.06, 0.095) : range(r, 0.04, 0.06)), angle: r4(range(r, 24, 36)), teeth: ambush ? 'cone' : 'fine' },
    eye: { s: r4(range(r, 0.075, 0.115)), y: r4(range(r, 0.58, 0.68)), d: r4(clamp(range(r, 0.036, 0.052) * Math.max(0.6, e.eyeF), 0.022, 0.06)), iris: '#4a5a5a', pupil: 'crescent' },
    fins: {
      dorsal: [{ s0: r4(range(r, 0.05, 0.12)), s1: tongue ? 0.985 : 0.93, h: r4(h), shape: 'even', curveSpec: fringe() }],
      anal: [{ s0: r4(range(r, 0.2, 0.28)), s1: tongue ? 0.985 : 0.93, h: r4(h), shape: 'even', curveSpec: fringe() }],
      caudal: tail.caudal,
    },
  } as SP);
  app.push('Both eyes on one flank', 'Fin fringe around the whole outline');
  notes.push({ icon: '◖', title: tongue ? 'Tongue-shaped flatfish' : D > 0.52 ? 'Diamond flatfish' : 'Oval flatfish', text: 'A flattened body lying on one flank, with both eyes migrated to the upper side and a fringe of fin that ripples it over the sand.' });
  return {
    sp, feeding: ambush ? 'Asymmetric jaws that snap upward from the sand' : 'Small asymmetric jaws for picking buried prey', eye: 'Both eyes on the upward-facing side',
    tail: tail.label, niche: ambush ? 'ambush' : 'benthivore', cart: false, armor: 0.4, nose: 0.6, tailClass: tongue ? 'whip' : 'ped',
    label: FLAT.label, plan: FLAT.plan, roots: FLAT.roots, nouns: FLAT.nouns, blend: FLAT.label,
  };
}
function sizeFor(rid: RegionId, lid: LifestyleId, l: number): number {
  let m = l;
  if (rid === 'shark' || rid === 'carpet' || rid === 'batoid') m = Math.max(m * 1.6, 0.38);
  else if (rid === 'sturgeon') m = Math.max(m * 1.4, 0.3);
  else if (rid === 'sunDisc') m = Math.max(m * 1.8, 0.6);
  else if (rid === 'keeled') m = Math.min(m, 0.16);
  else if (rid === 'pipe') m = Math.min(m, 0.6);
  else if (rid === 'eel' || rid === 'ribbon') m *= 1.45;
  else if (rid === 'goby') m = Math.min(m, 0.4);
  else if (rid === 'globe') m = Math.min(m, 0.9);
  else if (rid === 'remora') m = clamp(m, 0.2, 0.9);
  else if (rid === 'maw') m = Math.min(m, 0.4);
  if (lid === 'display_drifter' || lid === 'mudflat_amphib') m = Math.min(m, 0.3);
  else if (lid === 'current_clinger' || lid === 'kelp_mimic') m = Math.min(m, 0.5);
  return m;
}
export interface OpenOpts { lifestyle?: LifestyleId; region?: RegionId; avoidLifestyles?: LifestyleId[]; avoidRegions?: RegionId[] }
/** One specimen: habitat → lifestyle → body plan → constrained proportions → organs. */
export function synthesizeOpenFish(H: Habitat, r: Rnd, novelty: number, opts: OpenOpts = {}): OpenNovo {
  const wild = clamp(novelty, 0.05, 1);
  const fresh = H.realm === 'Freshwater' || H.realm === 'Subterranean';
  const deep = H.light < 0.2 && H.id !== 'cave';
  const still = H.flow < 0.36;
  const notes: Note[] = [], app: string[] = [];
  // 1 ── a way of life this water supports
  const native = HABITAT_LIFESTYLES[H.id];
  const lw: Partial<Record<LifestyleId, number>> = { ...native };
  (opts.avoidLifestyles ?? []).forEach((id, i) => { if (lw[id]) lw[id] = lw[id]! * (i === 0 ? 0.18 : 0.5); });
  // the draw is always made, so a specimen reloaded with its lifestyle and body plan pinned consumes the same random stream
 const drawnLife = wpick(r, lw, Object.keys(native)[0] as LifestyleId);
 const lid: LifestyleId = opts.lifestyle ?? drawnLife;
  const life = LIFESTYLES[lid];
  // 2 ── a body plan that can live that way here
  const rw: Partial<Record<RegionId, number>> = {};
  for (const [id, w] of Object.entries(LIFE_REGIONS[lid]) as [RegionId, number][]) { const k = w * habitatFit(id, lid, H); if (k > 0.001) rw[id] = k; }
  if (!Object.keys(rw).length) Object.assign(rw, LIFE_REGIONS[lid]);
  const pickW: Partial<Record<RegionId, number>> = { ...rw };
  (opts.avoidRegions ?? []).forEach((id, i) => { if (pickW[id] && Object.keys(pickW).length > 1) pickW[id] = pickW[id]! * (i === 0 ? 0.25 : 0.55); });
  const drawnRegion = wpick(r, pickW, Object.keys(rw)[0] as RegionId);
 const rid: RegionId = opts.region && rw[opts.region] ? opts.region : drawnRegion;
  // 3 ── scalars every organ depends on
  const speed = clamp(range(r, life.speed[0], life.speed[1]) + (H.flow - 0.4) * 0.18 + (rid === 'globe' || rid === 'sunDisc' ? -0.08 : rid === 'torpedo' || rid === 'shark' ? 0.04 : 0), 0.05, 0.98);
  const ornament = clamp(range(r, life.ornament[0], life.ornament[1]) + (wild - 0.5) * 0.18 + (still ? 0.05 : -0.03), 0, 1);
  const [z0, z1] = H.size;
  const lenM = r4(clamp(sizeFor(rid, lid, Math.exp(lerp(Math.log(z0), Math.log(z1), clamp(r() * 0.75 + 0.12 + life.size)))), 0.02, 12));
  const light = H.light * (1 - 0.5 * H.turb);
  let eyeF = range(r, 0.92, 1.12);
  if (H.id === 'cave') eyeF = chance(r, 0.65) ? 0 : 0.38;
  else if (light < 0.03) eyeF = range(r, 0.45, 0.85);
  else if (light < 0.2) eyeF = range(r, 1.4, 1.85);
  else if (light < 0.35) eyeF = range(r, 1.15, 1.35);
  else if (H.turb > 0.6) eyeF = range(r, 0.72, 0.9);
  if (rid === 'eel' && lid === 'burrower') eyeF *= 0.75;
  const shine = eyeF > 0 && (light < 0.3 || H.turb > 0.55) ? r4(range(r, 0.3, 0.6)) : undefined;
  const eyeRel = clamp(0.175 * Math.pow(lenM, -0.2), 0.08, 0.38) * eyeF;
  // 4 ── grow
  const env: Env = { H, r, wild, lid, rid, speed, ornament, lenM, fresh, deep, still, eyeF, eyeRel, shine, notes, app };
  const grown = rid === 'batoid' ? growBatoid(env) : rid === 'flatfish' ? growFlatfish(env) : growFish(env, rw);
  const sp = solveHeadCoherence(grown.sp);
  const kind: Kind = rid === 'batoid' ? 'batoid' : grown.cart ? 'shark' : rid === 'eel' || rid === 'ribbon' ? 'eel' : grown.armor > 0.82 ? 'odd' : 'bony';
  const lineage: LineageId = rid === 'batoid' ? 'stingray' : grown.cart ? 'sharkPelagic' : rid === 'flatfish' ? 'flatfish' : rid === 'pipe' ? 'syngnathid' : rid === 'eel' ? 'eel' : 'perch';
  const lin: Lineage = { name: grown.label, kind, niches: [grown.niche], mouth: true, body: true, roots: grown.roots, nouns: grown.nouns, caudal: null, finMods: true };
  notes.unshift({ icon: '⬡', title: `${life.label} · ${grown.blend}`, text: life.summary });
  const b = sp.body;
  const coords: MorphCoords = {
    elongation: clamp(1 - (b.D - 0.04) / 0.76), compression: clamp(1 - (b.W - 0.15) / 1.35), depthAsym: clamp(b.df), headRatio: clamp((sp.HL - 0.09) / 0.38),
    foreSlope: clamp((grown.nose - 0.4) / 0.9), postTaper: grown.tailClass === 'whip' || grown.tailClass === 'none' ? 0.95 : grown.tailClass === 'clavus' ? 0.04 : 0.5,
    wingDisc: rid === 'batoid' ? 1 : 0, axialBend: 0, flatSide: rid === 'flatfish' ? 1 : 0, armorRigidity: grown.armor, cartilage: grown.cart ? 1 : 0, ornament,
  };
  return {
    sp, plan: grown.plan, region: rid, snoutMode: grown.nose < 0.6 ? 'blunt-cliff' : grown.nose > 0.95 ? 'wedge-torpedo' : 'rounded-brow',
    niche: grown.niche, L: lin, lineage, clade: grown.label, notes, speed,
    telemetry: { coords, lifestyle: life, bodyPlan: grown.blend, feedingLabel: grown.feeding, eyeLabel: grown.eye, tailSummary: grown.tail, appendages: app.length ? app : ['Unspecialised working fin set'], blendSummary: grown.blend },
  };
}
