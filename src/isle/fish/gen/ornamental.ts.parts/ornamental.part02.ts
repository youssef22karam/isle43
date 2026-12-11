        return N('Dumbo Flame', 'Silver-pearl body flanked by huge electric-violet Dumbo wings and a blazing flame-orange show tail.',
          '#d8dfe8', '#98a6b8', '#f4f6fa',
          [{ k: 'scaleEdge', c: '#ffffff', a: 0.45 }, { k: 'grad', c: '#2e1e68', s0: 0.42, s1: 0.82, h0: 0.15, h1: 0.95, soft: 0.12, a: 0.65 }],
          { color: '#f04208', mid: '#ff6e12', tip: '#ffa828', pattern: 'sunburst', spotCol: '#ffe064', spots: 26, alpha: 0.92 },
          0.82, 0.28, 0.26, {
            pecFin: { color: '#382278', mid: '#6e52c8', tip: '#b6a4f8', pattern: 'sunburst', spotCol: '#1c1244', spots: 18, edge: '#e6deff', edgeWidth: 0.06, alpha: 0.90 },
            preferTail: ['delta', 'halfmoon', 'rose'], preferWing: ['dumbo'],
          });
      case 'blueGrass': // Image 5 Bottom-Left: Shimmering Silver-Teal + Frosty Blue Ink-Mosaic Scalloped Fan!
        return N('Blue Grass', 'Platinum-teal flanks flowing into a sweeping glacier-blue tail dusted with crisp ink-black grass mosaic.',
          '#86c2d4', '#4e8ca2', '#d4eef6',
          [{ k: 'scaleEdge', c: '#d0f8ff', a: 0.55 }, { k: 'grad', c: '#1b3e6a', s0: 0.62, s1: 1, h0: 0, h1: 1, soft: 0.14, a: 0.72 }],
          { color: '#5ec8f4', mid: '#86dcff', tip: '#c4efff', pattern: 'mosaic', spotCol: '#10182a', spots: 32, edge: '#14223a', edgeWidth: 0.04, alpha: 0.90 },
          0.86, 0.30, 0.25, {
            pecFin: { color: '#469ad8', mid: '#8edcff', tip: '#e4f8ff', pattern: 'spots', spotCol: '#142038', spots: 22, alpha: 0.84 },
            preferTail: ['halfmoon', 'delta', 'butterfly'], preferWing: ['dumbo', 'peacock'],
          });
      case 'cobraLace': // Image 5 Top-Center: Emerald Metallic + Golden Snakeskin Cobra Lace!
        return N('Cobra Lace', 'Emerald-turquoise snakeskin vermiculation flowing seamlessly into golden black-laced filigree wings.',
          '#4cb898', '#227462', '#a8e6d0',
          [{ k: 'vermic', c: '#162820', sc: 0.045, w: 0.44, a: 0.90, seed: sd() }, { k: 'scaleEdge', c: '#94ffe0', a: 0.45 }],
          { color: '#e6b834', mid: '#f2cf58', tip: '#ffe88a', pattern: 'lace', spotCol: '#161a14', spots: 30, edge: '#181a14', edgeWidth: 0.04, alpha: 0.92 },
          0.80, 0.26, 0.26, { preferTail: ['delta', 'halfmoon', 'lyre', 'doublesword'], preferWing: ['butterfly', 'peacock', 'crystal'] });
      case 'mosaic': // Image 5 Mid-Right: Pearl-Cobalt body + Leopard-Mosaic Orange/Black Tail & Indigo Dumbo Ears!
        return N('Dragon Mosaic', 'Metallic platinum-indigo body with navy Dumbo ears and a bold coral-orange tail webbed in jet-black mosaic.',
          '#a6c0e4', '#4e6c9a', '#e4effc',
          [{ k: 'grad', c: '#1a2858', s0: 0.42, s1: 1, h0: 0, h1: 1, soft: 0.12, a: 0.86 }, { k: 'scaleEdge', c: '#d8e8ff', a: 0.42 }],
          { color: '#e6581c', mid: '#ff7c28', tip: '#ffb248', pattern: 'mosaic', spotCol: '#12101a', spots: 28, edge: '#14121c', edgeWidth: 0.05, alpha: 0.92 },
          0.84, 0.24, 0.26, {
            pecFin: { color: '#1c2864', mid: '#3a4ea8', tip: '#869cf0', alpha: 0.88 },
            preferTail: ['halfmoon', 'delta', 'fan'], preferWing: ['dumbo', 'butterfly'],
          });
      case 'moscow': // Image 5 Top-Right: Electric Sapphire Moscow Blue Delta!
        return N('Moscow Sapphire', 'Velvet midnight-sapphire body blossoming into huge shimmering cobalt-blue sunburst wings.',
          '#16328a', '#0a164c', '#3c68c8', [{ k: 'scaleEdge', c: '#78b0ff', a: 0.55 }],
          { color: '#16389c', mid: '#2664ea', tip: '#5ca2ff', pattern: 'sunburst', spotCol: '#98d4ff', spots: 28, alpha: 0.90 },
          0.90, 0.30, 0.24, { preferTail: ['delta', 'halfmoon', 'ribbon'], preferWing: ['dumbo', 'angel'] });
      case 'tuxedoGold': // Image 5 Mid-Left: Jet-Black Tuxedo Rear + Flowing Canary-Gold Veil!
        return N('Golden Tuxedo', 'Warm ivory forebody and jet-black tuxedo peduncle carrying huge flowing canary-gold silk wings.',
          '#d8c8bc', '#98867a', '#f6eee6',
          [{ k: 'grad', c: '#121216', s0: 0.42, s1: 1, h0: 0, h1: 1, soft: 0.05, a: 0.96 }],
          { color: '#f2c228', mid: '#f8d852', tip: '#fff098', pattern: 'sunburst', spotCol: '#ffffff', spots: 22, alpha: 0.88 },
          0.66, 0.18, 0.28, { preferTail: ['delta', 'veil', 'ribbon'], preferWing: ['angel', 'ribbon', 'dumbo'] });
      case 'neonSword': // Image 5 Center: Electric Turquoise / Flame Double-Sword!
        return N('Neon Double-Sword', 'Iridescent silver-turquoise flanks accented with coral medallions and razor-sharp flame double-sword wings.',
          '#62d4e8', '#2a8aa6', '#c6f4fc',
          [{ k: 'spots', n: 18, r: 0.022, c: '#ff5c18', h0: 0.2, h1: 0.82, s0: 0.22, s1: 0.92, seed: sd(), irr: 0.35, a: 0.94 }, { k: 'scaleEdge', c: '#b8fcff', a: 0.5 }],
          { color: '#24b4e8', mid: '#ff5a16', tip: '#ffd038', pattern: 'bands', spotCol: '#141418', spots: 6, edge: '#ff4210', edgeWidth: 0.06, alpha: 0.90 },
          0.86, 0.26, 0.25, { preferTail: ['doublesword', 'lyre', 'topsword', 'bottomsword'], preferWing: ['crystal', 'ribbon'] });
      default: // Image 5 Bottom-Right: Violet-Pearl Labyrinth + Blazing Scarlet Dotted Fan!
        return N('Koi Labyrinth', 'Iridescent pearl-violet flanks etched in cobalt labyrinth trails with blazing crimson black-spotted wings.',
          '#d8c6e4', '#8e78b0', '#f4ecf8',
          [{ k: 'vermic', c: '#2c3c8c', sc: 0.055, w: 0.42, a: 0.86, seed: sd() }, { k: 'grad', c: '#e8401c', s0: 0.72, s1: 1, h0: 0, h1: 1, soft: 0.12, a: 0.82 }],
          { color: '#e62c14', mid: '#ff5218', tip: '#ff7e28', pattern: 'spots', spotCol: '#160c0e', spots: 28, edge: '#180c10', edgeWidth: 0.04, alpha: 0.92 },
          0.78, 0.22, 0.26, { preferTail: ['delta', 'halfmoon', 'fan'], preferWing: ['butterfly', 'crystal'] });
    }
  }

  if (ch.clade === 'Killifishes') {
    const k = wpick(r, { fireCyan: 1.4, rachovii: 1.1, gardneri: 1.0 });
    if (k === 'fireCyan') { // Image 4: Electric Orange-Cyan Barred Killifish with Concentric Banded Fan!
      return N('Turquoise Flame', 'Blazing tangerine scales crossed by electric cyan chevron bars and concentric turquoise-amber-obsidian butterfly wings.',
        '#ff7e12', '#e04e08', '#ffb84a',
        [{ k: 'bars', at: seq(0.24, 0.94, 11), w: 0.024, c: '#28d8ff', wob: 0.25, a: 0.88, soft: 0.008 }, { k: 'scaleEdge', c: '#ffd880', a: 0.55 }],
        { color: '#24c8f6', mid: '#ff7e14', tip: '#ffaa20', pattern: 'butterfly', spotCol: '#e84410', spots: 26, edge: '#101014', edgeWidth: 0.10, alpha: 0.92 },
        0.78, 0.20, 0.26, {
          pecFin: { color: '#7ee6ff', mid: '#ffb8a0', tip: '#42d0ff', pattern: 'butterfly', spotCol: '#ff7220', spots: 16, alpha: 0.82 },
          preferTail: ['fan', 'lyre', 'spade'], preferWing: ['crystal', 'butterfly'],
        });
    }
    if (k === 'rachovii') {
      return N('Rachovii', 'Cobalt scales rimmed in scarlet, a fiery orange mask, and concentric striped butterfly wings.',
        '#2468dc', '#14388e', '#74a8ec',
        [{ k: 'scaleEdge', c: '#e4281c', a: 0.88 }, { k: 'grad', c: '#ee521c', s0: 0, s1: 0.26, h0: 0, h1: 1, soft: 0.08, a: 0.78 }],
        { color: '#265adc', mid: '#e8341c', tip: '#fca620', pattern: 'butterfly', spotCol: '#e0281c', spots: 28, edge: '#121012', edgeWidth: 0.10, alpha: 0.92 },
        0.76, 0.18, 0.28, { preferTail: ['fan', 'lyre', 'delta'], preferWing: ['crystal', 'butterfly'] });
    }
    return N('Gardneri', 'Teal-azure flanks peppered with ruby dots; golden-crested lyre wings bordered in ivory.',
      '#2c90b8', '#1a5c7e', '#98dce8',
      [{ k: 'spots', n: 135, r: 0.008, c: '#dc201a', h0: 0.06, h1: 0.94, s0: 0.12, s1: 1, seed: sd(), irr: 0.35, a: 0.95 }],
      { color: '#2c8cb4', mid: '#ecb420', tip: '#f6d848', pattern: 'spots', spotCol: '#cc1e1e', spots: 28, edge: '#faf2d2', edgeWidth: 0.07, alpha: 0.90 },
      0.68, 0.16, 0.28, { preferTail: ['lyre', 'fan', 'doublesword'], preferWing: ['crystal', 'ribbon'] });
  }

  return null;
}

function growShowFish(r: Rnd, seed: number, novelty: number): Ornamental {
  const wild = clamp(novelty);
  const ch = CHASSIS[Number(wpick(r, Object.fromEntries(CHASSIS.map((c, i) => [String(i), c.w]))))];
  return showFromChassis(r, seed, wild, ch);
}

let ATLAS: Record<string, Species> = {};
export const setOrnamentalAtlas = (a: Record<string, Species>) => { ATLAS = a; };

function showFromChassis(r: Rnd, seed: number, wild: number, ch: Chassis): Ornamental {
  const base = ATLAS[ch.id];
  let sp = mutate(clone(base), r, 0.10 + 0.16 * wild, false);
  const notes: Note[] = [];
  const motifs: string[] = [];
  const k = ch.fin * (0.78 + 0.48 * wild);

  // ── multi-harmony palette: body hue, primary wing hue, contrasting pectoral wing hue, luminous accent ──
  const hb = range(r, 0, 360);
  const rel = pick(r, [0, 30, -30, 145, 180, 215, 120, -120, 58, -58]);
  const hf = (hb + rel + range(r, -12, 12) + 360) % 360;
  const ha = (hf + pick(r, [180, 148, -148, 92, -92, 42]) + 360) % 360;
  const hp = chance(r, 0.52) ? (hf + pick(r, [180, 130, -130, 65, -65]) + 360) % 360 : hf;
  const S = range(r, 0.80, 1), Lb = range(r, 0.40, 0.58);
  const dark = chance(r, 0.22), pastel = !dark && chance(r, 0.20);
  const body = dark ? hsl(hb, 0.52, range(r, 0.12, 0.20)) : pastel ? hsl(hb, 0.55, range(r, 0.78, 0.88)) : hsl(hb, S, Lb);
  const finC = hsl(hf, S, range(r, 0.46, 0.60));
  const pecC = hsl(hp, clamp(S * 0.95), range(r, 0.48, 0.66));
  const accent = hsl(ha, 1, range(r, 0.54, 0.66));
  const pale = lighter(finC, range(r, 0.62, 0.92));
  const ink = hsl(hb + 200, 0.52, 0.10);

  const layers: Layer[] = [];
  const lay = wpick(r, { bicolor: 1.3, bars: 1.0, stripes: 0.9, spots: 1.2, net: 0.85, maze: 0.95, scales: 1.2, marble: 1.0, plain: 0.35, lattice: 1.15, metallic: 1.15, flow: 0.85 });
  const add = (what: string) => {
    switch (what) {
      case 'bicolor': layers.push({ k: 'grad', c: finC, s0: r4(range(r, 0.3, 0.6)), s1: 1, h0: 0, h1: 1, soft: r4(range(r, 0.08, 0.2)), a: r4(range(r, 0.75, 0.95)) }); motifs.push('two-tone body'); break;
      case 'bars': layers.push({ k: 'bars', at: seq(range(r, 0.22, 0.34), range(r, 0.86, 0.95), irange(r, 4, 9)), w: r4(range(r, 0.020, 0.055)), c: chance(r, 0.45) ? ink : accent, wob: r4(range(r, 0.1, 0.48)), a: 0.86, soft: 0.011 }); motifs.push('vivid bars'); break;
      case 'stripes': for (const h of pick(r, [[0.5], [0.34, 0.62], [0.28, 0.5, 0.7]])) layers.push({ k: 'stripe', h, w: r4(range(r, 0.014, 0.034)), c: chance(r, 0.5) ? accent : ink, s0: 0.03, s1: 1, wob: r4(range(r, 0, 0.28)), a: 0.9, soft: 0.008 }); motifs.push('iridescent stripes'); break;
      case 'spots': layers.push({ k: 'spots', n: irange(r, 32, 135), r: r4(range(r, 0.008, 0.026)), c: chance(r, 0.6) ? accent : pale, ring: chance(r, 0.45) ? ink : undefined, rw: 0.3, h0: 0.06, h1: 0.94, s0: r4(range(r, 0.05, 0.3)), s1: 1, seed: irange(r, 1, 9999), irr: 0.3, a: 0.92, soft: 0.004 }); motifs.push('jewel spots'); break;
      case 'net': layers.push({ k: 'reticulate', c: chance(r, 0.5) ? ink : accent, n: irange(r, 26, 52), w: r4(range(r, 0.0026, 0.005)), s0: r4(range(r, 0.1, 0.3)), s1: 1, h0: 0.04, h1: 0.92, seed: irange(r, 1, 9999), a: r4(range(r, 0.5, 0.85)) }); motifs.push('snakeskin lace'); break;
      case 'maze': layers.push({ k: 'vermic', c: accent, sc: r4(range(r, 0.035, 0.08)), w: r4(range(r, 0.35, 0.6)), a: 0.9, s0: 0.02, s1: 1, h0: 0.03, h1: 0.97, seed: irange(r, 1, 9999) }); motifs.push('mandarin labyrinth'); break;
      case 'scales': layers.push({ k: 'scaleEdge', c: chance(r, 0.45) ? ink : chance(r, 0.5) ? '#ffffff' : accent, a: r4(range(r, 0.45, 0.82)) } as Layer); motifs.push('dragon-edge scales'); break;
      case 'lattice':
        layers.push({ k: 'scaleFill', c: chance(r, 0.5) ? pale : accent, a: r4(range(r, 0.6, 0.95)), r: r4(range(r, 0.26, 0.4)), h0: 0.05, h1: 0.95, s0: r4(range(r, 0.1, 0.25)) } as Layer);
        if (chance(r, 0.6)) layers.push({ k: 'grad', c: hsl(hb + range(r, -30, 30), 1, 0.55), s0: 0, s1: r4(range(r, 0.2, 0.32)), h0: 0, h1: 1, soft: 0.08, a: 0.7 });
        motifs.push('jewelled scale lattice'); break;
      case 'metallic':
        layers.push({ k: 'grad', c: chance(r, 0.5) ? finC : accent, s0: r4(range(r, 0.35, 0.55)), s1: 1, h0: 0, h1: 1, soft: r4(range(r, 0.15, 0.3)), a: 0.85 });
        layers.push({ k: 'spots', n: irange(r, 10, 26), r: r4(range(r, 0.014, 0.03)), c: accent, h0: 0.25, h1: 0.8, s0: 0.4, s1: 0.95, seed: irange(r, 1, 9999), irr: 0.5, a: 0.85, soft: 0.008 });
        layers.push({ k: 'scaleEdge', c: lighter(body, 0.6), a: 0.42 });
        motifs.push('metallic rear flank'); break;
      case 'flow':
        layers.push({ k: 'flow', n: irange(r, 4, 9), c: chance(r, 0.5) ? accent : pale, w: r4(range(r, 0.003, 0.007)), amp: r4(range(r, 0.008, 0.022)), freq: r4(range(r, 8, 18)), s0: 0.08, s1: 0.98, h0: 0.12, h1: 0.88, seed: irange(r, 1, 9999), a: 0.85 });
        motifs.push('flowing neon lines'); break;
      case 'marble': layers.push({ k: 'mottle', c: chance(r, 0.5) ? finC : ink, sc: r4(range(r, 0.07, 0.2)), th: r4(range(r, 0.44, 0.56)), soft: 0.03, a: r4(range(r, 0.6, 0.9)), seed: irange(r, 1, 9999) }); motifs.push('koi marbling'); break;
    }
  };
  add(lay);
  if (chance(r, 0.45 + 0.32 * wild)) add(pick(r, ['spots', 'scales', 'bicolor', 'stripes'].filter((x) => x !== lay)));
  if (chance(r, 0.25)) layers.push({ k: 'eyeband', w: r4(range(r, 0.02, 0.04)), c: ink, a: 0.85, soft: 0.006 });

  sp.color = {
    top: darker(body, range(r, 0.2, 0.45)), side: body, belly: chance(r, 0.5) ? lighter(body, range(r, 0.2, 0.5)) : mix(body, finC, range(r, 0.3, 0.6)),
    cs: [0.24, 0.72], layers, iri: r4(range(r, 0.42, 0.96)), metal: r4(range(r, 0.08, 0.44)), rough: r4(range(r, 0.22, 0.36)),
  };
  sp.eye = { ...sp.eye, iris: pick(r, ['#e8c040', '#d0d8e0', accent, '#e05a28', '#54d0ff', '#202028']), iris2: '#f6eab4', ring: ink };

  const named0 = namedLivery(r, ch);
  const named = named0 ? individualLivery(named0, r, wild) : null;
  if (named) {
    layers.length = 0; layers.push(...named.layers);
    sp.color = { ...sp.color, top: named.top, side: named.side, belly: named.belly, layers, iri: named.iri, metal: named.metal, rough: named.rough };
    motifs.unshift(`${named.name.toLowerCase()} strain`);
  }

  // ── ALL 10 FIN SHADER PATTERNS + MULTI-WING COLOR HARMONIES ──
  const ALL_PATS: FinPattern[] = ['sunburst', 'mosaic', 'marble', 'butterfly', 'lace', 'spots', 'leopard', 'bands', 'reticulate', 'rayspots'];
  const inkOf = (baseHex = finC, altHex = accent): FinInk => {
    const c0 = chance(r, 0.65) ? baseHex : mix(body, baseHex, 0.55);
    const out: FinInk = { color: c0, alpha: r4(range(r, 0.80, 0.93)) };
    out.mid = chance(r, 0.75) ? (chance(r, 0.55) ? altHex : hsl(hf + range(r, 24, 64), S, 0.56)) : undefined;
    out.tip = chance(r, 0.82) ? (chance(r, 0.5) ? pale : hsl(hf - range(r, 22, 68), S, 0.62)) : c0;
    if (chance(r, 0.68)) { out.edge = chance(r, 0.42) ? ink : chance(r, 0.5) ? '#ffffff' : altHex; out.edgeWidth = r4(range(r, 0.045, 0.14)); }
    if (chance(r, 0.78)) {
      out.pattern = pick(r, ALL_PATS);
      out.spotCol = out.pattern === 'sunburst' ? (chance(r, 0.55) ? '#fff6d8' : altHex)
        : out.pattern === 'lace' || out.pattern === 'mosaic' ? (chance(r, 0.62) ? ink : altHex)
        : (chance(r, 0.45) ? ink : chance(r, 0.5) ? altHex : pale);
      out.spots = irange(r, 16, 48);
    }
    return out;
  };
  const shared = named ? named.fin : chance(r, 0.65) ? inkOf() : undefined;
  const paintFin = <T extends object>(f: T): T => ({ ...f, ...(shared ?? inkOf()) });

  // ── PICK CAUDAL WING & PECTORAL WING ARCHETYPES ──
  const tk: TailKind = named?.preferTail && chance(r, 0.72)
    ? pick(r, named.preferTail)
    : ch.clade === 'Killifishes'
      ? (wpick(r, { fan: 1.4, lyre: 1.3, doublesword: 0.8, spade: 0.7, delta: 0.8, pintail: 0.5 }) as TailKind)
      : (wpick(r, {
          halfmoon: 1.5, rose: 1.35, feather: 1.0, crown: 1.15, kingcrown: 0.75, veil: 1.2,
          double: 0.75, butterfly: 1.25, lyre: 0.95, doublesword: 0.9, topsword: 0.45, bottomsword: 0.6,
          delta: 1.15, spade: 0.55, pintail: 0.55, ribbon: 0.95, trilobe: 0.75, fan: 0.6,
        }) as TailKind);

  const wk: WingKind = named?.preferWing && chance(r, 0.75)
    ? pick(r, named.preferWing)
    : (wpick(r, {
        dumbo: 1.55 * ch.wingBias, butterfly: 1.45 * ch.wingBias, angel: 1.25 * ch.wingBias,
        peacock: 1.15 * ch.wingBias, ribbon: 0.95, crowntail: tk === 'crown' || tk === 'kingcrown' ? 1.8 : 0.75,
        phoenix: 1.05 * ch.wingBias, crystal: ch.clade === 'Killifishes' ? 1.8 : 0.75,
      }) as WingKind);

  // ── FLOWING DORSAL & ANAL SILK CURTAINS (harmonized with caudal wing!) ──
  const isRuffled = tk === 'rose' || tk === 'feather' || tk === 'halfmoon' || tk === 'butterfly' || tk === 'veil' || wk === 'dumbo';
  const isCrown = tk === 'crown' || tk === 'kingcrown';
  const curve = (o: { tall?: boolean; streamer?: boolean }): FinCurveSpec => ({
    peakU: r4(range(r, o.tall ? 0.22 : 0.45, 0.88)), leadExp: r4(range(r, 0.42, 1.45)), trailExp: r4(range(r, 0.36, 1.35)),
    base0: r4(range(r, 0.14, 0.48)), base1: r4(range(r, 0.18, 0.66)), arch: r4(range(r, 0.08, 0.68)),
    lobeFreq: isCrown ? irange(r, 8, 15) : chance(r, 0.45) ? r4(range(r, 2.5, 7)) : 0,
    lobeAmp: isCrown ? r4(range(r, 0.24, 0.42)) : r4(range(r, 0.06, 0.22)),
    lobePhase: r4(range(r, 0, 6.28)),
    ruffle: isRuffled ? r4(range(r, 0.30, 0.78)) : chance(r, 0.4) ? r4(range(r, 0.14, 0.38)) : 0,
    ruffleFreq: r4(range(r, 4.5, 9.5)),
    ...(o.streamer ? { streamerU: r4(range(r, 0.12, 0.92)), streamerAmp: r4(range(r, 0.42, 1.35)), streamerW: r4(range(r, 0.03, 0.085)) } : {}),
  });

  const SHAPES: FinShape[] = ['veil', 'sail', 'plume', 'streamer', 'scythe', 'crest', 'flag', 'pennant', 'veil', 'sail'];
  const f = sp.fins;
  const D = sp.body.D;
  const median = (m: MedianFin | undefined, dorsal: boolean): MedianFin | undefined => {
    if (!m) return undefined;
    const grow = 1 + k * range(r, 0.28, dorsal ? 1.65 : 1.28);
    const h = clamp(Math.max(m.h, D * 0.54) * grow, 0.09, dorsal ? 0.68 : 0.58);
    const s1 = clamp(Math.max(m.s1, m.s0 + 0.24) + range(r, 0, 0.09), m.s0 + 0.14, 0.97);
    const out: MedianFin = paintFin({
      ...m, s1: r4(s1), h: r4(h), shape: pick(r, SHAPES), sweep: r4(range(r, 14, 48)), rays: irange(r, 20, 42),
      curveSpec: chance(r, 0.78) ? curve({ tall: dorsal, streamer: chance(r, 0.42) }) : undefined,
      fray: isCrown ? r4(range(r, 0.48, 0.85)) : chance(r, 0.22) ? r4(range(r, 0.18, 0.55)) : undefined,
      curve: r4(range(r, 0.04, 0.34)), incise: 0, spines: undefined, marks: undefined, ocellus: undefined,
    });
    if (dorsal && chance(r, 0.24)) {
      out.ocellus = { u: r4(range(r, 0.35, 0.76)), v: r4(range(r, 0.36, 0.62)), r: r4(range(r, 0.12, 0.22)), col: ink, ring: chance(r, 0.5) ? accent : pale };
      motifs.push('dorsal eyespot');
    }
    return out;
  };
  const d0 = median(f.dorsal?.[0], true), a0 = median(f.anal?.[0], false);
  f.dorsal = d0 ? [d0] : f.dorsal;
  f.anal = a0 ? [a0] : f.anal;
  delete f.finlets; delete f.gono;

  // ── CAUDAL WING ──
  const tail = growTail(r, tk, k);
  tail.span = r4(clamp(tail.span * (0.76 + 0.36 * k), 0.36, 1.28));
  f.caudal = paintFin(tail);
  if (f.caudal && !named && chance(r, 0.48)) {
    f.caudal = { ...f.caudal, mid: accent, tip: chance(r, 0.5) ? pale : hsl(ha + range(r, -28, 28), 1, 0.62), edge: chance(r, 0.45) ? ink : chance(r, 0.5) ? '#ffffff' : accent, edgeWidth: r4(range(r, 0.045, 0.13)) };
    motifs.push('multi-banded tail wing');
  }

  // ── PELVIC RIBBON PLUMES ──
  if (f.pel) {
    const pel: PairedFin = {
      ...f.pel,
      len: r4(clamp(f.pel.len * (1.15 + k * range(r, 0.45, 2.1)), 0.12, 0.64)),
      shape: pick(r, ['streamer', 'veil', 'pennant', 'leaf', 'thread'] as const),
      rays: irange(r, 10, 18),
      curveSpec: {
        peakU: r4(range(r, 0.25, 0.65)), leadExp: 0.7, trailExp: 0.85, base0: 0.22, base1: 0.18,
        spread: r4(range(r, 12, 34)), ruffle: isRuffled ? r4(range(r, 0.18, 0.45)) : 0, ruffleFreq: 4.5,
        streamerU: 0.22, streamerAmp: r4(range(r, 0.35, 0.95)), streamerW: 0.07,
      },
      fray: isCrown ? r4(range(r, 0.35, 0.65)) : undefined,
      marks: undefined,
    };
    f.pel = paintFin(pel);
  }

  // ── SPECTACULAR PECTORAL "WINGS" (8 distinct wing architectures + contrasting wing liveries!) ──
  if (f.pec) {
    const pecInk: FinInk = named?.pecFin
      ?? (chance(r, 0.52) ? inkOf(pecC, chance(r, 0.5) ? pale : accent) : { ...(shared ?? inkOf()), alpha: r4(range(r, 0.76, 0.90)) });
    const buildPecWing = (): PairedFin => {
      const basePec = { ...f.pec!, ...pecInk, marks: undefined, alpha: pecInk.alpha };
      switch (wk) {
        case 'dumbo': // Huge ruffled Elephant-Ear silk fans (Image 3 Gold Betta & Image 5 Purple-Wing Guppy!)
          return {
            ...basePec, shape: 'fan',
            len: r4(clamp(range(r, 0.30, 0.52) * (0.85 + 0.25 * k), 0.26, 0.56)),
            base: r4(clamp(f.pec!.base * 1.38, 0.055, 0.14)),
            elev: r4(range(r, -8, 12)), splay: r4(range(r, 46, 68)), sweep: r4(range(r, 4, 16)),
            rays: irange(r, 20, 32), row: 0.78,
            curveSpec: {
              peakU: r4(range(r, 0.42, 0.60)), leadExp: 0.52, trailExp: 0.58, base0: 0.44, base1: 0.42, arch: 0.62,
              spread: r4(range(r, 56, 78)), ruffle: r4(range(r, 0.38, 0.82)), ruffleFreq: r4(range(r, 5, 9)),
              flare: r4(range(r, 0.45, 0.85)), lobeFreq: irange(r, 4, 8), lobeAmp: r4(range(r, 0.05, 0.14)),
            },
          };
        case 'butterfly': // Bi-lobed scalloped Butterfly Glider Wings with optional butterfly eyespot!
          return {
            ...basePec, shape: 'wing',
            len: r4(clamp(range(r, 0.34, 0.56) * (0.85 + 0.24 * k), 0.28, 0.58)),
            base: r4(clamp(f.pec!.base * 1.42, 0.06, 0.15)),
            elev: r4(range(r, -4, 16)), splay: r4(range(r, 56, 76)), sweep: r4(range(r, 10, 24)),
            rays: irange(r, 22, 34), row: 0.72,
            curveSpec: {
              peakU: 0.30, leadExp: 0.48, trailExp: 0.65, base0: 0.38, base1: 0.34, arch: 0.52,
              notchU: r4(range(r, 0.52, 0.64)), notchDepth: r4(range(r, 0.26, 0.44)), notchW: 0.14,
              lobeFreq: irange(r, 3, 6), lobeAmp: r4(range(r, 0.06, 0.14)),
              spread: r4(range(r, 58, 78)), ruffle: r4(range(r, 0.26, 0.58)), ruffleFreq: r4(range(r, 4.5, 8)),
              flare: r4(range(r, 0.42, 0.82)),
            },
            ocellus: chance(r, 0.68) ? { u: r4(range(r, 0.26, 0.44)), v: r4(range(r, 0.50, 0.72)), r: r4(range(r, 0.14, 0.22)), col: ink, ring: chance(r, 0.5) ? accent : '#fff6d0' } : undefined,
          };
        case 'angel': // Sweeping gossamer Seraph / Angel Plume Wings!
          return {
            ...basePec, shape: 'wing',
            len: r4(clamp(range(r, 0.36, 0.58) * (0.85 + 0.24 * k), 0.30, 0.60)),
            base: r4(clamp(f.pec!.base * 1.32, 0.055, 0.14)),
            elev: r4(range(r, 2, 22)), splay: r4(range(r, 44, 68)), sweep: r4(range(r, 18, 32)),
            rays: irange(r, 20, 32), row: 0.70,
            curveSpec: {
              peakU: 0.22, leadExp: 0.42, trailExp: 0.92, base0: 0.34, base1: 0.22, arch: 0.42,
              streamerU: 0.16, streamerAmp: r4(range(r, 0.28, 0.62)), streamerW: 0.075,
              spread: r4(range(r, 46, 66)), ruffle: r4(range(r, 0.28, 0.60)), ruffleFreq: r4(range(r, 5, 8.5)),
              flare: r4(range(r, 0.35, 0.72)),
            },
          };
        case 'peacock': // Broad pleated Peacock Jewel-Fan with iridescent ocellus!
          return {
            ...basePec, shape: 'fan',
            len: r4(clamp(range(r, 0.28, 0.46) * (0.85 + 0.22 * k), 0.24, 0.50)),
            base: r4(clamp(f.pec!.base * 1.35, 0.055, 0.14)),
            elev: r4(range(r, -6, 12)), splay: r4(range(r, 50, 72)), sweep: r4(range(r, 6, 18)),
            rays: irange(r, 22, 34), row: 0.76,
            curveSpec: {
              peakU: 0.48, leadExp: 0.52, trailExp: 0.55, base0: 0.42, base1: 0.38, arch: 0.56,
              spread: r4(range(r, 54, 74)), ruffle: r4(range(r, 0.24, 0.55)), ruffleFreq: r4(range(r, 5.5, 9)),
              flare: r4(range(r, 0.35, 0.68)),
            },
            ocellus: { u: 0.46, v: 0.62, r: r4(range(r, 0.16, 0.24)), col: hsl(hp + 180, 0.9, 0.24), ring: hsl(hp + 45, 1, 0.68) },
          };
        case 'ribbon': // Flowing silk Ribbon-Streamer Wings!
          return {
            ...basePec, shape: 'veil',
            len: r4(clamp(range(r, 0.30, 0.50) * (0.85 + 0.24 * k), 0.26, 0.54)),
            base: r4(clamp(f.pec!.base * 1.24, 0.05, 0.13)),
            elev: r4(range(r, -10, 10)), splay: r4(range(r, 38, 60)), sweep: r4(range(r, 14, 28)),
            rays: irange(r, 16, 26), row: 0.74,
            curveSpec: {
              peakU: 0.45, leadExp: 0.60, trailExp: 0.65, base0: 0.28, base1: 0.24, arch: 0.32,
              streamerU: r4(range(r, 0.35, 0.60)), streamerAmp: r4(range(r, 0.55, 1.05)), streamerW: 0.065,
              spread: r4(range(r, 40, 58)), ruffle: r4(range(r, 0.22, 0.48)), ruffleFreq: 5.5,
            },
          };
        case 'crowntail': // Spiky scalloped Crowntail Lace Wings!
          return {
            ...basePec, shape: 'fan',
            len: r4(clamp(range(r, 0.26, 0.45) * (0.85 + 0.22 * k), 0.22, 0.48)),
            base: r4(clamp(f.pec!.base * 1.28, 0.05, 0.13)),
            elev: r4(range(r, -8, 12)), splay: r4(range(r, 44, 66)), sweep: r4(range(r, 8, 20)),
            rays: irange(r, 16, 24), fray: r4(range(r, 0.52, 0.85)), row: 0.82,
            curveSpec: {
              peakU: 0.46, leadExp: 0.55, trailExp: 0.60, base0: 0.34, base1: 0.30, arch: 0.40,
              lobeFreq: irange(r, 7, 12), lobeAmp: r4(range(r, 0.22, 0.36)),
              spread: r4(range(r, 46, 66)), ruffle: r4(range(r, 0.16, 0.38)), ruffleFreq: 5.5,
            },
          };
        case 'phoenix': // Swept scalloped Dragon / Phoenix Flame Wings!
          return {
            ...basePec, shape: 'wing',
            len: r4(clamp(range(r, 0.32, 0.52) * (0.85 + 0.22 * k), 0.26, 0.54)),
            base: r4(clamp(f.pec!.base * 1.32, 0.055, 0.14)),
            elev: r4(range(r, -2, 18)), splay: r4(range(r, 48, 70)), sweep: r4(range(r, 16, 30)),
            rays: irange(r, 18, 28), fray: r4(range(r, 0.22, 0.46)), row: 0.76,
            curveSpec: {
              peakU: 0.24, leadExp: 0.44, trailExp: 0.86, base0: 0.36, base1: 0.24, arch: 0.36,
              lobeFreq: irange(r, 4, 7), lobeAmp: r4(range(r, 0.18, 0.32)),
              spread: r4(range(r, 48, 68)), ruffle: r4(range(r, 0.24, 0.50)), ruffleFreq: 5.5, flare: 0.48,
            },
          };
        default: // 'crystal' — delicate translucent Killifish / Show Glass-Fan Wings!
          return {
            ...basePec, shape: 'fan',
            len: r4(clamp(range(r, 0.19, 0.34) * (0.9 + 0.18 * k), 0.16, 0.38)),
            elev: r4(range(r, -8, 10)), splay: r4(range(r, 38, 56)),
            rays: irange(r, 16, 24), alpha: r4(range(r, 0.68, 0.82)),
            curveSpec: {
              peakU: 0.48, leadExp: 0.58, trailExp: 0.62, base0: 0.34, base1: 0.32, arch: 0.46,
              spread: r4(range(r, 42, 60)), ruffle: r4(range(r, 0.10, 0.28)), ruffleFreq: 4.5,
            },
          };
      }
    };
    f.pec = buildPecWing();

    // Rare Celestial / Dual-Winged Butterfly morphs grow secondary paired lower silk wing-lobes!
    if ((wk === 'butterfly' || wk === 'angel' || wk === 'peacock') && chance(r, 0.14 + 0.22 * wild)) {
      const secInk = inkOf(accent, finC);
      f.extraPaired = [{
        s: r4(clamp((f.pec.s ?? 0.28) + 0.13, 0.34, 0.56)),
        y: r4(clamp((f.pec.y ?? -0.25) - 0.18, -0.78, -0.18)),
        base: r4(clamp(f.pec.base * 0.72, 0.035, 0.095)),
        len: r4(clamp(f.pec.len * range(r, 0.54, 0.76), 0.16, 0.36)),
        shape: 'wing',
        elev: r4(range(r, -24, -6)), splay: r4(range(r, 46, 68)), sweep: r4(range(r, 14, 28)),
        rays: irange(r, 14, 22), row: 0.62,
        ...secInk,
        curveSpec: {
          peakU: 0.38, leadExp: 0.55, trailExp: 0.68, base0: 0.32, base1: 0.28, arch: 0.45,
          spread: r4(range(r, 44, 66)), ruffle: r4(range(r, 0.26, 0.56)), ruffleFreq: 5, flare: 0.45,
        },
      }];
      motifs.push('paired butterfly hindwings');
    } else {
      delete f.extraPaired;
    }
  }

  f.color = finC; f.tip = pale; f.alpha = 0.86;
  sp.swim = { mode: 'ornate' };
