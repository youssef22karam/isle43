    mouth = { s: 0.02, y: -0.52, gape: r4(clamp(HL * 0.28, 0.02, 0.05)), angle: 12, curve: 0, open: 20, jut: 0, lip: 0.85, protrude: 0.1, gular: 0.25, teeth: 'fine', tn: 12, ts: 0.004, kind: 'disc' };
    feeding = 'Jawless rasping sucker disc';
  } else if (rid === 'pipe') {
    mouth = { s: 0, y: 0, gape: r4(clamp(snR * range(r, 1.35, 1.85), 0.016, 0.034)), angle: 12, curve: 0, open: 24, jut: 0, lip: 0.46, protrude: 0.48, gular: 0.38, teeth: 'none', tn: 0, ts: 0.002, kind: 'jaw' };
    feeding = 'Pipette mouth at the tip of a tube';
  } else if (forceps) {
    mouth = { s: 0, y: 0, gape: r4(range(r, 0.034, 0.046)), angle: r4(range(r, 6, 16)), curve: 0, open: 28, jut: 0, lip: 0.48, protrude: 0.52, gular: 0.38, teeth: 'fine', tn: 8, ts: 0.003, kind: 'jaw' };
    feeding = 'Tweezer jaws on a forceps snout';
  } else if (cart) {
    const benthic = rid === 'carpet';
    if (lid === 'pelagic_filter') {
      mouth = { s: 0.008, y: -0.18, gape: r4(range(r, 0.075, 0.1)), angle: 4, curve: 0, open: 38, jut: 0, lip: 0.22, gular: 0.8, teeth: 'fine', tn: 20, ts: 0.002, kind: 'jaw' };
      Wh = range(r, 1.25, 1.42); W = Math.min(Math.max(W, 0.95), 0.2 / D);
      feeding = 'Cavernous terminal filter mouth'; niche = 'filter';
    } else {
      mouth = { s: r4(range(r, 0.036, 0.072)), y: -0.78, gape: r4(benthic ? range(r, 0.048, 0.068) : range(r, 0.072, 0.105)), angle: r4(range(r, 10, 16)), curve: 0.07, open: benthic ? 26 : 32, jut: 0, lip: 0.24, protrude: 0.22, gular: 0.24, teeth: benthic ? 'fine' : pick(r, ['shark', 'shark', 'tri'] as TeethKind[]), tn: 12, ts: r4(benthic ? 0.004 : range(r, 0.009, 0.014)), throat: 0.08, kind: 'jaw' };
      feeding = benthic ? 'Underslung grasping jaws' : 'Underslung jaws with serrated teeth';
      niche = benthic ? 'ambush' : e.lenM > 1.4 ? 'apex' : 'pursuit';
    }
  } else {
    const w: Partial<Record<Feed, number>> =
      lid === 'open_predator' ? { snap: 1 }
        : lid === 'pelagic_filter' ? (rid === 'sunDisc' ? { beak: 1 } : { ram: 1 })
          : lid === 'surface_glider' ? { sip: 0.7, pick: 0.3 }
            : lid === 'reef_maneuver' ? (rid === 'steepBrow' ? { beak: 0.45, pick: 0.45, snap: 0.1 } : { pick: 0.62, snap: 0.16, sip: 0.12, beak: 0.1 })
              : lid === 'armored_grazer' ? (rid === 'depressed' || rid === 'sturgeon' ? { scrape: 1 } : { beak: 0.7, pick: 0.3 })
                : lid === 'benthic_ambush' ? (rid === 'lance' ? { snap: 1 } : { engulf: 0.8, snap: 0.2 })
                  : lid === 'benthic_walker' ? (rid === 'globe' || rid === 'chunky' ? { engulf: 0.8, vacuum: 0.2 } : { vacuum: 0.7, pick: 0.15, engulf: 0.15 })
                    : lid === 'burrower' ? (rid === 'tadpole' ? { vacuum: 0.7, pick: 0.3 } : rid === 'eel' ? { snap: 0.6, pick: 0.4 } : { pick: 0.6, snap: 0.4 })
                      : lid === 'current_clinger' ? { scrape: 0.78, pick: 0.22 }
                        : lid === 'host_rider' ? { sip: 1 }
                          : lid === 'deep_lure' ? { trap: 1 }
                            : lid === 'deep_hover' ? (rid === 'tadpole' ? { vacuum: 0.6, pick: 0.4 } : rid === 'keeled' ? { sip: 1 } : { pick: 0.55, snap: 0.45 })
                              : lid === 'kelp_mimic' ? (rid === 'globe' ? { engulf: 1 } : { pick: 0.6, engulf: 0.4 })
                                : lid === 'display_drifter' ? { sip: 0.45, pick: 0.55 } : { vacuum: 0.6, pick: 0.4 };
    const feed = wpick<Feed>(r, w, 'pick');
    const pool: TeethKind[] | undefined = feed !== 'snap' ? undefined : rid === 'lance' ? ['needle', 'fang', 'cone'] : rid === 'eel' ? ['fang', 'cone'] : rid === 'ribbon' ? ['fang', 'needle'] : undefined;
    mouth = jaws(r, feed, HL, D, pool, rid === 'lance' && feed === 'snap' ? 1.2 : 1);
    feeding = FEED[feed].label;
    if (rostrum) {
      mouth = rostrum.kind === 'paddle'
        ? { ...jaws(r, 'ram', HL, D), s: 0.016, y: -0.78, sup: false, jut: 0 }
        : { ...mouth, s: 0.005, y: -0.78, angle: 8, jut: 0, sup: false, teeth: 'fine', ts: 0.0035 };
      feeding = rostrum.kind === 'paddle' ? 'Filtering gape slung beneath the paddle' : 'Jaws set beneath the bill';
    }
    // the diet the jaws imply (keeps livery and naming consistent with the mouth)
    if (lid === 'open_predator') niche = e.lenM > 1.2 ? 'apex' : 'pursuit';
    else if (lid === 'reef_maneuver' || lid === 'armored_grazer' || lid === 'deep_hover') niche = feed === 'beak' && lid === 'reef_maneuver' ? 'grazer' : feed === 'pick' && lid === 'deep_hover' ? 'planktivore' : FEED[feed].niche;
    else if (lid === 'pelagic_filter') niche = feed === 'beak' ? 'planktivore' : 'filter';
  }
  // 7 ── eyes: size from light and body size, station from the snout, height from how the fish watches
  let ed = e.eyeRel * HL * (cart ? 0.56 : rid === 'eel' ? 0.78 : rid === 'maw' ? 0.62 : lid === 'deep_lure' ? 0.7 : 1);
  ed = e.eyeF === 0 ? 0 : clamp(ed, 0.006, Math.max(0.012, D * (rid === 'eel' ? 0.34 : 0.32)));
  if (lamprey && ed > 0) ed = Math.min(ed, Math.max(0.006, D * 0.24)); // a lamprey's eye is small: about a quarter of the body depth
  const snoutLen = cart ? Math.max(mouth.s + 0.014, HL * range(r, 0.32, 0.42)) : sn > 0 ? sn + ed * 0.9 + 0.014 : HL * clamp(g.snoutK, 0.12, 0.55);
  const watcher = g.eyeY >= 0.66;
  const eye: Species['eye'] = {
    s: r4(Math.max(snoutLen, ed * 0.8 + 0.01)),
    y: r4(clamp(mouth.sup && !watcher ? Math.max(g.eyeY, range(r, 0.42, 0.62)) : g.eyeY, -0.4, 0.96)),
    d: r4(ed), iris: '#c8a040',
    ...(e.shine !== undefined ? { shine: e.shine } : {}),
    ...(rid === 'torpedo' && speed > 0.72 && chance(r, 0.5) ? { adipose: r4(range(r, 0.35, 0.65)) } : {}),
  };
  let eyeLabel = 'Lateral eyes with an all-round view';
  const periscope = ed > 0 && rid === 'goby' && (lid === 'mudflat_amphib' ? chance(r, 0.8) : (H.id === 'estuary' || H.id === 'swamp') && chance(r, 0.2));
  if (ed === 0) {
    eyeLabel = 'Eyes lost; the lateral line leads';
    notes.push({ icon: '◌', title: 'Eyes lost', text: 'In permanent darkness eyes are costly and useless — they have regressed beneath the skin.' });
  } else if (periscope) {
    eye.bulge = 1; eye.close = r4(range(r, 0.3, 0.5)); eye.stalk = r4(range(r, 0.45, 0.85)); eye.pupil = 'slitH'; eye.y = 0.98; eye.d = r4(Math.max(eye.d, HL * 0.22));
    eyeLabel = 'Raised periscope eyes on the skull roof';
    notes.push({ icon: '◉', title: 'Periscope eyes', text: 'Close-set eyes ride raised turrets so the fish can watch the air while its body stays in the mud.' });
  } else if (watcher) {
    eye.bulge = r4(range(r, 0.4, 0.75)); eye.pupil = pick(r, ['crescent', 'slitH', 'round'] as const);
    eyeLabel = 'High-set eyes that watch upward from the bottom';
  } else if (cart) {
    eye.pupil = pick(r, ['slitV', 'round'] as const); eye.bulge = 0.12;
    eyeLabel = 'Flush lateral eyes';
  } else if (e.eyeF > 1.3) eyeLabel = 'Enlarged eyes for dim water';
  else if (e.eyeF < 0.85) eyeLabel = 'Reduced eyes; touch and smell lead';
  else if (speed > 0.7) eyeLabel = 'Flush, streamlined eyes';
  // 8 ── median fins
  const fc = (o: Partial<FinOpts> = {}) => makeFinCurve(r, { speed, ornament, ...o });
  // the body keeps converging almost to the tail base; the free peduncle is simply the stretch that carries no fin base
 const sE = whip ? 0.985 : rid === 'disc' || rid === 'sunDisc' ? clamp(sP - range(r, 0.02, 0.04), 0.74, 0.94) : clamp(range(r, 0.84, 0.905), 0.74, sP - 0.025);
  const hB = clamp(0.038 + 0.21 * D, 0.03, 0.18) * range(r, 0.82, 1.25) * (rid === 'eel' ? 0.55 : 1);
  const nape = Math.max(HL * 0.92, 0.12);
  const a0 = clamp(Math.max(nape, pD - range(r, 0.02, 0.12)), 0.1, 0.58);
  const dorsal: MedianFin[] = [], anal: MedianFin[] = [];
  let spinyRayed = false, dMode: DM | 'fixed' = 'fixed';
  const ribbonH = () => r4(clamp(D * range(r, 0.28, 0.55), 0.014, 0.09));
  if (lamprey) {
    dorsal.push({ s0: 0.5, s1: 0.66, h: ribbonH(), shape: 'even', rays: 20, curveSpec: fc({ even: true }) }, { s0: 0.69, s1: 0.985, h: ribbonH(), shape: 'even', rays: 30, curveSpec: fc({ even: true }) });
    app.push('Two low dorsal fins set far back');
  } else if (rid === 'remora') {
    const s0 = r4(range(r, 0.52, 0.62));
    dorsal.push({ s0, s1: r4(sE), h: r4(hB * range(r, 0.8, 1.15)), shape: 'even', rays: irange(r, 18, 30), curveSpec: fc({ longBase: true }) });
    anal.push({ s0: r4(s0 + range(r, 0, 0.03)), s1: r4(sE), h: r4(hB * range(r, 0.75, 1.1)), shape: 'even', rays: irange(r, 18, 28), curveSpec: fc({ longBase: true }) });
  } else if (clavus) {
    dorsal.push({ s0: r4(range(r, 0.54, 0.6)), s1: r4(range(r, 0.73, 0.78)), h: r4(clamp(D * range(r, 0.52, 0.7), 0.18, 0.44)), shape: 'falcate', sweep: 16, rays: 16, curveSpec: fc({ foil: true }) });
    anal.push({ s0: r4(range(r, 0.56, 0.62)), s1: r4(range(r, 0.74, 0.79)), h: r4(clamp(D * range(r, 0.48, 0.62), 0.16, 0.4)), shape: 'falcate', sweep: 12, rays: 14, curveSpec: fc({ foil: true }) });
    app.push('Tall opposed dorsal and anal blades');
    notes.push({ icon: '△', title: 'Rowing blades', text: 'With no working tail, tall dorsal and anal fins row from side to side like a pair of wings.' });
  } else if (cart) {
    const low = rid === 'carpet';
    const s0 = low ? range(r, 0.46, 0.58) : range(r, 0.3, 0.44), l1 = range(r, 0.09, 0.13), h1 = low ? range(r, 0.055, 0.085) : range(r, 0.09, 0.155);
    const s2 = low ? s0 + l1 + range(r, 0.05, 0.09) : range(r, 0.72, 0.78), l2 = low ? range(r, 0.07, 0.1) : range(r, 0.04, 0.06);
    dorsal.push({ s0: r4(s0), s1: r4(s0 + l1), h: r4(h1), shape: 'shark', foil: 1, curveSpec: fc({ foil: true }) });
    dorsal.push({ s0: r4(s2), s1: r4(Math.min(s2 + l2, sP - 0.03)), h: r4(low ? h1 * range(r, 0.7, 0.95) : range(r, 0.025, 0.042)), shape: 'shark', foil: 1, curveSpec: fc({ foil: true }) });
    if (chance(r, 0.75)) anal.push({ s0: r4(Math.min(s2 + 0.03, 0.84)), s1: r4(Math.min(s2 + 0.08, 0.89)), h: r4(range(r, 0.022, 0.035)), shape: 'shark', foil: 1, curveSpec: fc({ foil: true }) });
    app.push(low ? 'Two low dorsal foils set far back' : 'Tall first dorsal foil, small second');
  } else {
    const dw: Partial<Record<DM, number>> = { ...R.dorsal };
    if (!whip && rid !== 'pipe' && ornament > 0.55) dw.sail = (dw.sail ?? 0.1) + 1.4 * (ornament - 0.45);
    dMode = wpick<DM>(r, dw, 'single');
    const softShape = speed > 0.72 ? 'falcate' : 'round';
    switch (dMode) {
      case 'spinySoft': {
        const b = sE - range(r, 0, 0.06), m = lerp(a0, b, range(r, 0.48, 0.66)), tall = rid === 'disc' ? range(r, 1.05, 1.85) : range(r, 1.0, 1.4);
        dorsal.push({ s0: r4(a0), s1: r4(m), h: r4(hB * range(r, 0.78, 1.1)), shape: 'spiny', incise: r4(range(r, 0.12, 0.48)), spines: irange(r, 6, 12), curveSpec: fc({ spiny: true }) });
        dorsal.push({ s0: r4(m + 0.005), s1: r4(b), h: r4(hB * tall), shape: softShape, curveSpec: fc() });
        spinyRayed = true; app.push('Spiny dorsal joined to a soft lobe');
        break;
      }
      case 'two': {
        const l1 = range(r, 0.11, 0.2), gap = range(r, 0.03, 0.08), s2 = Math.min(a0 + l1 + gap, sE - 0.1), l2 = Math.min(range(r, 0.1, 0.24), sE - s2);
        dorsal.push({ s0: r4(a0), s1: r4(a0 + l1), h: r4(hB * range(r, 0.85, 1.2)), shape: 'spiny', incise: r4(range(r, 0.15, 0.4)), spines: irange(r, 5, 10), curveSpec: fc({ spiny: true }) });
        dorsal.push({ s0: r4(s2), s1: r4(s2 + l2), h: r4(hB * range(r, 0.9, 1.35)), shape: softShape, curveSpec: fc() });
        spinyRayed = true; app.push('Two separate dorsal fins');
        break;
      }
      case 'long': {
        const b = sE - range(r, 0, 0.04), deepBody = rid === 'disc' || rid === 'steepBrow';
        dorsal.push({ s0: r4(Math.min(a0, 0.34)), s1: r4(b), h: r4(hB * range(r, 0.65, 1.05)), shape: 'even', ...(deepBody || chance(r, 0.4) ? { spines: irange(r, 8, 14), incise: r4(range(r, 0.05, 0.25)) } : {}), curveSpec: fc({ longBase: true }) });
        spinyRayed = deepBody || rid === 'goby'; app.push('Long continuous dorsal fin');
        break;
      }
      case 'post': {
        const l = range(r, 0.11, 0.21);
        dorsal.push({ s0: r4(sE - l), s1: r4(sE), h: r4(hB * range(r, 0.95, 1.4)), shape: 'round', curveSpec: fc() });
        app.push('Rear-set dorsal fin');
        break;
      }
      case 'sail': {
        const l = range(r, 0.28, 0.52);
        dorsal.push({ s0: r4(a0), s1: r4(Math.min(a0 + l, sE)), h: r4(clamp(D * range(r, 0.55, 1.05), 0.1, 0.38)), shape: 'sail', rays: irange(r, 12, 22), curveSpec: fc({ sail: true, longBase: true }) });
        app.push('Tall dorsal sail');
        notes.push({ icon: '△', title: 'Dorsal sail', text: 'A towering dorsal fin flares in display and folds flat when the fish needs speed.' });
        break;
      }
      case 'three': {
        const w = (sE - a0 - 0.07) / 3;
        for (let i = 0; i < 3; i++) dorsal.push({ s0: r4(a0 + i * (w + 0.024)), s1: r4(a0 + i * (w + 0.024) + w), h: r4(hB * [1.1, 0.95, 0.8][i]), shape: 'tri', curveSpec: fc() });
        app.push('Three dorsal fins');
        break;
      }
      case 'ribbon': {
        if (rid === 'tadpole' && chance(r, 0.6)) dorsal.push({ s0: r4(nape), s1: r4(nape + range(r, 0.05, 0.08)), h: r4(hB * range(r, 0.9, 1.4)), shape: 'tri', curveSpec: fc() });
        const s0 = dorsal.length ? dorsal[0].s1 + 0.02 : clamp(HL * (rid === 'ribbon' ? 0.6 : 1.05), 0.07, 0.3);
        dorsal.push({ s0: r4(s0), s1: 0.985, h: ribbonH(), shape: 'even', rays: irange(r, 40, 80), curveSpec: fc({ even: true }) });
        app.push('Dorsal ribbon running into the tail');
        break;
      }
      case 'comb': {
        const b = sE - range(r, 0.02, 0.08);
        dorsal.push({ s0: r4(a0), s1: r4(b), h: r4(clamp(hB * range(r, 1.1, 1.6), 0.05, 0.3)), shape: 'comb', spines: irange(r, 7, 13), incise: r4(range(r, 0.5, 0.8)), curveSpec: fc({ spiny: true }) });
        spinyRayed = true; app.push('Comb of free dorsal spines');
        notes.push({ icon: '⋔', title: 'Comb of spines', text: 'The dorsal fin has lost most of its webbing: separate, venom-tipped spines stand like a comb.' });
        break;
      }
      case 'absent': app.push('No dorsal fin'); break;
      default: {
        const l = rid === 'pipe' ? range(r, 0.08, 0.14) : range(r, 0.14, 0.34), s0 = clamp(rid === 'pipe' ? range(r, 0.42, 0.56) : a0, 0.18, sE - l - 0.02);
        dorsal.push({ s0: r4(s0), s1: r4(Math.min(s0 + l, sE)), h: r4(hB * range(r, 0.9, 1.4)), shape: rid === 'pipe' ? 'fan' : softShape, curveSpec: fc({ longBase: l > 0.24 }) });
      }
    }
    if (!whip && dorsal.length === 1 && dorsal[0].s1 < 0.72 && (rid === 'torpedo' || rid === 'depressed' || rid === 'keeled') && (fresh || deep) && chance(r, 0.35 + 0.2 * wild)) {
      dorsal.push({ s0: r4(range(r, 0.74, 0.8)), s1: r4(range(r, 0.82, 0.88)), h: r4(clamp(hB * 0.42, 0.018, 0.045)), shape: 'adipose' });
      app.push('Adipose fin');
    }
    // anal fin
    const aStart = clamp(Math.max(0.46, pV + 0.04), 0.46, 0.68);
    if (whip) {
      if (dMode !== 'ribbon' || chance(r, 0.9)) {
        anal.push({ s0: r4(clamp(rid === 'ribbon' ? HL + 0.04 : HL * 1.4, 0.18, 0.48)), s1: 0.985, h: ribbonH(), shape: 'even', rays: irange(r, 36, 80), curveSpec: fc({ even: true }) });
        if (dMode === 'absent') notes.push({ icon: '∿', title: 'Ventral knife-fin', text: 'One long anal ribbon ripples forward or backward while the spine stays rigid.' });
      }
    } else if (rid === 'pipe') {
      /* pipefishes carry no working anal fin */
    } else if (rid === 'keeled') {
      anal.push({ s0: r4(range(r, 0.52, 0.6)), s1: r4(sE), h: r4(hB * range(r, 0.6, 0.9)), shape: 'even', curveSpec: fc({ longBase: true }) });
    } else if (dMode === 'post') {
      const l = range(r, 0.11, 0.21);
      anal.push({ s0: r4(sE - l), s1: r4(sE), h: r4(hB * range(r, 0.85, 1.3)), shape: 'round', curveSpec: fc() });
    } else if (rid === 'depressed' && chance(r, 0.18)) {
      app.push('No anal fin');
    } else if (spinyRayed || rid === 'disc' || rid === 'steepBrow') {
      const b = sE - range(r, 0, 0.04), s0 = clamp(aStart, 0.45, b - 0.12), tall = rid === 'disc' && chance(r, 0.65) ? range(r, 1.0, 1.6) : range(r, 0.72, 1.1);
      anal.push({ s0: r4(s0), s1: r4(b), h: r4(hB * tall), shape: softShape, ...(spinyRayed ? { spines: irange(r, 2, 4) } : {}), curveSpec: fc({ longBase: b - s0 > 0.24 }) });
    } else {
      const l = range(r, 0.1, 0.2), s0 = clamp(aStart, 0.48, sE - l - 0.02);
      anal.push({ s0: r4(s0), s1: r4(Math.min(s0 + l, sE)), h: r4(hB * range(r, 0.7, 1.08)), shape: softShape, curveSpec: fc() });
    }
  }
  let finlets: Species['fins']['finlets'];
  if (rid === 'torpedo' && speed > 0.72 && dorsal.length && dorsal[dorsal.length - 1].s1 < 0.76 && chance(r, 0.48)) {
    const s0 = Math.max(dorsal[dorsal.length - 1].s1, anal[0]?.s1 ?? 0.65) + 0.02;
    if (s0 < 0.84) { finlets = { s0: r4(s0), s1: 0.9, n: irange(r, 5, 8), h: r4(range(r, 0.016, 0.025)) }; app.push('Finlets before the tail'); }
  }
  // 9 ── tail
  const benthicBody = rid === 'goby' || rid === 'depressed' || rid === 'chunky' || rid === 'globe' || rid === 'maw';
  const tailOut = makeCaudalCurve(r, {
    D, P, speed, ornament: rid === 'pipe' ? Math.min(ornament, 0.45) : ornament, cart, whip, truncated: clavus, glider: lid === 'surface_glider' && rid !== 'keeled', still, hetero: rid === 'sturgeon',
    forkPull: rid === 'torpedo' ? 0.15 : rid === 'lance' ? 0.1 : benthicBody || rid === 'pipe' ? -0.3 : 0,
  });
  const caudal = tailOut.caudal;
  // 10 ── paired fins
  const pecS = r4(clamp(HL + 0.02, 0.13, 0.48));
  const pecLen = clamp(Math.min(0.03 + 0.72 * D, 0.11 + 0.2 * D), 0.03, 0.28) * range(r, 0.85, 1.2);
  const walker = (lid === 'benthic_walker' && (rid === 'goby' || rid === 'globe' || rid === 'depressed' || rid === 'chunky')) || (lid === 'mudflat_amphib' && rid === 'goby');
  const suckers: SuckerDiscSpec[] = [];
  const extraPaired: PairedFin[] = [];
  let pec: PairedFin | undefined, pel: PairedFin | undefined;
  if (lamprey || (rid === 'eel' && chance(r, 0.45)) || (rid === 'ribbon' && chance(r, 0.2))) {
    app.push('No pectoral fins');
  } else if (cart) {
    const low = rid === 'carpet';
    pec = { s: pecS, y: -0.44, base: r4(range(r, 0.055, 0.085)), len: r4(low ? range(r, 0.13, 0.19) : range(r, 0.15, 0.24)), shape: 'shark', elev: low ? -20 : -14, splay: low ? 62 : 52, sweep: 14, foil: 1, curveSpec: fc({ foil: true, paired: true }) };
  } else if (lid === 'surface_glider' && (rid === 'torpedo' || rid === 'lance') && chance(r, fresh ? 0.06 : 0.7)) {
    pec = { s: pecS, y: r4(range(r, -0.1, 0.14)), base: r4(range(r, 0.045, 0.07)), len: r4(clamp(pecLen * range(r, 2.2, 2.9), 0.24, 0.52)), shape: 'wing', elev: r4(range(r, 4, 12)), splay: r4(range(r, 68, 80)), sweep: 20, rays: irange(r, 14, 18), foil: 0, curveSpec: fc({ gliding: true, paired: true }) };
    app.push('Gliding pectoral wings');
    notes.push({ icon: '✈', title: 'Gliding wings', text: 'Enormous cambered pectoral fins open as wings: chased from below, the fish launches and glides over the waves.' });
  } else if (walker) {
    pec = { s: pecS, y: r4(range(r, -0.56, -0.28)), base: r4(range(r, 0.042, 0.075)), len: r4(clamp(pecLen * range(r, 0.95, 1.35), 0.07, 0.28)), shape: 'lobe', elev: r4(range(r, -38, -18)), splay: r4(range(r, 48, 66)), foil: 0.85, row: 0.55, rays: irange(r, 8, 13), incise: r4(range(r, 0.18, 0.4)), curveSpec: fc({ walking: range(r, 0.45, 0.9), paired: true }) };
    app.push('Limb-like walking pectorals');
    notes.push({ icon: '✋', title: 'Walking fins', text: 'Stout pectoral fins on muscular, elbowed stalks plant on the bottom like hands.' });
    if (rid === 'goby' && chance(r, 0.3 + 0.2 * wild)) {
      extraPaired.push({ s: r4(clamp(pecS + 0.03, 0.16, 0.5)), y: -0.76, base: 0.022, len: r4(clamp(pecLen * range(r, 0.7, 1.1), 0.06, 0.2)), shape: 'thread', elev: -52, splay: 36, rays: 4, incise: 0.72, curveSpec: { peakU: 0.45, leadExp: 0.6, trailExp: 0.6, base0: 0.6, base1: 0.5, spread: 24, peduncle: 0.4, elbowBend: -32 } });
      app.push('Free feeler rays below the pectorals');
    }
  } else if (rid === 'pipe') {
    pec = { s: r4(HL + 0.015), y: 0.1, base: 0.02, len: r4(clamp(D * range(r, 0.7, 1.1), 0.02, 0.06)), shape: 'fan', elev: 8, splay: 52, rays: 12, curveSpec: fc({ paired: true }) };
  } else if (rid === 'goby' || rid === 'depressed' || rid === 'chunky' || rid === 'tadpole') {
    pec = { s: pecS, y: -0.35, base: r4(range(r, 0.06, 0.1)), len: r4(pecLen * 1.2), shape: 'fan', elev: -24, splay: 62, foil: 0.45, curveSpec: fc({ paired: true }) };
    app.push('Broad pectoral fans');
  } else if (rid === 'sturgeon') {
    pec = { s: pecS, y: -0.42, base: r4(range(r, 0.05, 0.08)), len: r4(pecLen * 1.1), shape: 'lobe', elev: -18, splay: 54, foil: 0.75, curveSpec: fc({ paired: true }) };
  } else if (rid === 'keeled') {
    pec = { s: pecS, y: -0.06, base: r4(range(r, 0.042, 0.062)), len: r4(clamp(pecLen * 1.55, 0.2, 0.34)), shape: 'wing', elev: 4, splay: 66, sweep: 18, curveSpec: fc({ gliding: true, paired: true }) };
    app.push('High-set wing pectorals');
  } else if (rid === 'globe' || rid === 'sunDisc') {
    pec = { s: pecS, y: -0.05, base: r4(range(r, 0.04, 0.06)), len: r4(pecLen * 0.85), shape: 'fan', elev: -4, splay: 56, curveSpec: fc({ paired: true }) };
  } else if (speed > 0.72) {
    pec = { s: pecS, y: -0.18, base: r4(range(r, 0.036, 0.055)), len: r4(pecLen * 1.25), shape: 'falcate', elev: -8, splay: 42, sweep: 14, foil: 0.4, curveSpec: fc({ paired: true }) };
  } else if (rid === 'disc' || rid === 'steepBrow' || spinyRayed) {
    const showyFan = ornament > 0.6 && chance(r, 0.1 + 0.3 * (ornament - 0.6));
    pec = { s: pecS, y: -0.14, base: r4(range(r, 0.038, 0.06)), len: r4(showyFan ? clamp(pecLen * range(r, 1.45, 1.95), 0.1, 0.3) : pecLen), shape: showyFan ? 'fan' : pick(r, ['round', 'tri', 'fan'] as const), elev: showyFan ? -12 : -8, splay: showyFan ? 54 : 42, ...(showyFan ? { incise: r4(range(r, 0.28, 0.42)), rays: 14 } : {}), curveSpec: fc({ paired: true }) };
    if (showyFan) app.push('Scalloped pectoral fans');
  } else {
    pec = { s: pecS, y: -0.34, base: r4(range(r, 0.034, 0.055)), len: r4(pecLen), shape: 'round', elev: -16, splay: 48, curveSpec: fc({ paired: true }) };
  }
  const pLen = clamp(pecLen * 0.65, 0.02, 0.2);
  const pelvic = lamprey ? 'no' : rid === 'torpedo' && chance(r, 0.5) ? 'th' : R.pelvic;
  const clingDisc = (lid === 'current_clinger' && (rid === 'goby' || rid === 'depressed' || rid === 'globe' || rid === 'sturgeon') && chance(r, 0.78)) || (rid === 'goby' && !walker && chance(r, 0.2));
  if (clingDisc) {
    const vs0 = r4(clamp(pecS + 0.01, 0.16, 0.44));
    suckers.push({ site: 'ventral', s0: vs0, s1: r4(clamp(vs0 + range(r, 0.1, 0.17), vs0 + 0.08, 0.62)), width: r4(clamp(Bw * 0.42, 0.02, 0.07)), lamellae: 0, rimH: r4(range(r, 0.007, 0.013)) });
    app.push('Pelvic fins fused into a suction disc');
    notes.push({ icon: '◎', title: 'Suction disc', text: 'The pelvic fins are fused into a belly sucker that locks the fish onto rock in surge and current.' });
  } else if (pelvic === 'no') {
    if (rid !== 'eel' && rid !== 'pipe') app.push('No pelvic fins');
  } else if (pec?.shape === 'wing' && lid === 'surface_glider' && rid !== 'keeled' && chance(r, 0.45)) {
    pel = { s: r4(clamp(range(r, 0.5, 0.62), pecS + 0.1, 0.66)), y: -0.78, base: 0.042, len: r4(clamp(pecLen * 1.6, 0.14, 0.28)), shape: 'wing', elev: -6, splay: 68, sweep: 16, rays: 10, curveSpec: fc({ gliding: true, paired: true }) };
    app.push('Second pair of gliding wings');
  } else if ((rid === 'bass' || rid === 'disc' || rid === 'steepBrow') && still && chance(r, 0.06 + 0.3 * ornament)) {
    pel = { s: r4(clamp(pecS + 0.02, 0.16, 0.48)), y: -0.84, base: 0.018, len: r4(clamp(pLen * range(r, 2.1, 3.2), 0.12, 0.42)), shape: 'thread', elev: -44, splay: 20, rays: 5, curveSpec: fc({ feeler: true, paired: true }) };
    app.push('Pelvic fins drawn into feeler threads');
    notes.push({ icon: '〰', title: 'Feeler pelvics', text: 'The pelvic fins are reduced to long taste-bud threads that probe ahead of the fish.' });
  } else if (pelvic === 'th') {
    const bottom = benthicBody;
    pel = { s: r4(clamp(pecS + (walker ? -0.04 : 0.02), 0.1, 0.48)), y: -0.82, base: r4(range(r, 0.026, 0.044)), len: r4(pLen), shape: walker ? 'lobe' : bottom ? 'fan' : 'tri', elev: -42, splay: bottom ? 42 : 20, curveSpec: fc({ paired: true, walking: walker ? range(r, 0.35, 0.7) : 0 }) };
  } else if (pelvic === 'ju') {
    pel = { s: r4(clamp(pecS - range(r, 0.02, 0.06), 0.1, 0.4)), y: -0.86, base: 0.016, len: r4(clamp(pLen * range(r, 0.9, 1.8), 0.04, 0.2)), shape: 'thread', elev: -46, splay: 18, rays: 5, curveSpec: fc({ feeler: true, paired: true }) };
  } else if (cart || rid === 'sturgeon') {
    pel = { s: r4(range(r, 0.56, 0.65)), y: -0.84, base: r4(range(r, 0.04, 0.06)), len: r4(range(r, 0.075, 0.115)), shape: cart ? 'shark' : 'lobe', elev: -44, splay: 34, foil: 0.7, curveSpec: fc({ foil: cart, paired: true }) };
  } else {
    pel = { s: r4(clamp(range(r, 0.46, 0.58), pecS + 0.08, 0.66)), y: -0.84, base: r4(range(r, 0.026, 0.042)), len: r4(pLen * 0.9), shape: 'round', elev: -42, splay: 26, curveSpec: fc({ paired: true }) };
  }
  // 11 ── organs that only some ways of life pay for
  const barbels: Barbel[] = [];
  const spikes: Spike[] = [];
  let armorPlates: ArmorPlateSpec | undefined, photophores: PhotophoreSpec | undefined;
  if (rid === 'remora') {
    app.push('Streamlined host-riding body');
    notes.push({ icon: '⊟', title: 'Hitchhiker', text: 'A sleek, low-drag body that shadows larger animals, slipping into their wake to save energy and scavenge scraps.' });
  }
  if (lid === 'deep_lure' && chance(r, 0.88)) {
    const glow = pick(r, ['#9ff4ff', '#80e8ff', '#b8ffd8', '#ffe498', '#ff96d0']);
    if (rid === 'maw' || rid === 'globe') {
      barbels.push({ s: r4(clamp(eye.s + 0.03, 0.08, 0.25)), y: 0.96, len: r4(range(r, 0.22, 0.42)), r: 0.005, dir: [0.95, 0.7, 0], droop: 0.65, pairs: false, bulb: glow });
      app.push('Luminous fishing rod');
      notes.push({ icon: '✦', title: 'Fishing lure', text: 'The first dorsal spine has migrated onto the snout as a rod tipped with a light organ.' });
    } else {
      barbels.push({ s: 0.03, y: -0.78, len: r4(range(r, 0.18, 0.36)), r: 0.004, dir: [0.3, -1, 0.1], droop: 0.45, pairs: false, bulb: glow });
      app.push('Luminous chin barbel');
      notes.push({ icon: '✦', title: 'Chin lure', text: 'A glowing barbel hangs from the lower jaw and draws prey toward the fangs.' });
    }
  } else if ((lid === 'benthic_ambush' || lid === 'benthic_walker') && (rid === 'globe' || rid === 'depressed') && !deep && chance(r, 0.1 + 0.12 * wild)) {
    barbels.push({ s: r4(clamp(eye.s + 0.02, 0.06, 0.22)), y: 0.96, len: r4(range(r, 0.1, 0.2)), r: 0.004, dir: [0.95, 0.7, 0], droop: 0.6, pairs: false, bulb: pick(r, ['#e6dcc4', '#d8c8a8', '#f0e0d0']) });
    app.push('Fleshy fishing lure');
    notes.push({ icon: '✦', title: 'Fishing lure', text: 'A dorsal spine has become a rod with a fleshy bait that is twitched in front of the mouth.' });
  }
  if (deep && !cart && chance(r, lid === 'deep_hover' || lid === 'deep_lure' ? 0.8 : 0.35)) {
    const pCol = pick(r, ['#76ecff', '#8cffd0', '#8fa8ff', '#a8f8ff', '#ffc880']);
    const sites: PhotophoreSpec['sites'] = [], rows: NonNullable<PhotophoreSpec['rows']> = [];
    if (eye.d > 0 && chance(r, 0.6)) sites.push({ s: r4(eye.s + 0.006), y: r4(clamp(eye.y - 0.3, -0.75, 0.6)), r: r4(clamp(eye.d * 0.28, 0.003, 0.01)), mirror: true });
    if (chance(r, 0.8)) rows.push({ h: r4(range(r, 0.74, 0.88)), s0: r4(HL + 0.04), s1: r4(Math.min(0.88, sP - 0.04)), n: irange(r, 8, 22), r: r4(clamp(D * 0.022, 0.002, 0.006)), color: pCol });
    if (chance(r, 0.35)) rows.push({ h: r4(range(r, 0.5, 0.62)), s0: r4(HL + 0.06), s1: r4(Math.min(0.86, sP - 0.06)), n: irange(r, 6, 14), r: r4(clamp(D * 0.018, 0.002, 0.005)), color: pCol });
    if (sites.length || rows.length) {
      photophores = { sites, rows, color: pCol };
      app.push('Rows of light organs');
      notes.push({ icon: '✧', title: 'Light organs', text: 'Photophores along the belly match the faint light from above and erase the silhouette.' });
    }
  }
  const mud = mouth.y < -0.3 && !cart;
  if (!barbels.length && !lamprey && (rid === 'sturgeon' || (rid === 'depressed' && chance(r, 0.6)) || (mud && H.turb > 0.5 && chance(r, 0.6)) || (rid === 'tadpole' && chance(r, 0.4)))) {
