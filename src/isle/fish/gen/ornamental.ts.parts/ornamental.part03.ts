  delete sp.fronds; delete sp.spikes;

  const [tw, twhy] = TAIL_WORD[tk];
  const [ww, wwhy] = WING_DESC[wk];
  notes.push({ icon: '❀', title: `${tw} caudal wing`, text: twhy });
  notes.push({ icon: '❦', title: `${ww} pectorals`, text: wwhy });
  notes.push({ icon: '◈', title: 'Iridescent silk livery', text: `Body and multi-layered wings carry ${motifs.slice(0, 3).join(', ') || 'jewel silk gradients'} with branching rays and backlit translucency.` });
  motifs.push(`${tw.toLowerCase()} tail`, `${ww.toLowerCase()}s`);

  const word = named ? named.name : colorWord(dark ? finC : body);
  if (named) notes.unshift({ icon: '✦', title: `${named.name} strain`, text: named.why });
  const noun = pick(r, ch.nouns);
  const wl = word.toLowerCase(), twBase = tw.split('-')[0].toLowerCase(), wwBase = ww.split('-')[0].toLowerCase();
  const useWing = chance(r, 0.48) && wk !== 'crystal' && !wl.includes(wwBase);
  const useTail = !wl.includes(twBase) && (!useWing || wwBase !== twBase);
  const featParts = [useWing ? ww : '', useTail ? tw : ''].filter(Boolean);
  const common = `${cap(word)} ${featParts.join(' ')} ${noun}`.replace(/\s+/g, ' ').trim();
  const genus = pick(r, ch.genus);
  const epithet = latinOf(word, r, ['splendens', 'velifer', 'ornatus', 'pulcher', 'elegans', 'regalis', 'pavo', 'gemmatus', 'venustus', 'iridescens', 'formosus', 'papilio', 'mirabilis']);
  const lenM = r4(range(r, ch.len[0], ch.len[1]));
  const description = `A ${ch.clade.toLowerCase().replace(/s$/, '')} of the show garden wearing ${ww.toLowerCase()} pectoral wings, a ${tw.toLowerCase()} caudal fan and ${motifs.slice(0, 3).join(', ')}.`;
  sp = { ...sp, id: `novo-show~${(seed >>> 0).toString(36)}`, name: common, sci: `${genus} ${epithet}`, group: ch.clade, lenM, note: description };
  const rarity = clamp(0.34 + 0.3 * wild + (tk === 'rose' || tk === 'feather' || tk === 'kingcrown' || tk === 'butterfly' || tk === 'double' ? 0.14 : 0.06) + (wk === 'dumbo' || wk === 'butterfly' || wk === 'peacock' || wk === 'phoenix' ? 0.08 : 0) + (f.extraPaired?.length ? 0.1 : 0) + (r() - 0.5) * 0.12);

  return {
    species: sp, kind: 'show', common, latin: `${genus} ${epithet}`, description, clade: ch.clade, notes, motifs, roots: ch.genus, nouns: ch.nouns, rarity,
    epithetWhy: `“${epithet}” – for its ${word.toLowerCase()} show livery and ${ww.toLowerCase()} silhouette.`,
    genome: [
      { k: 'Wing extravagance', v: clamp(k / 1.35), lo: 'trim', hi: 'baroque' },
      { k: 'Caudal span', v: clamp(tail.span / 1.28), lo: 'narrow', hi: 'over-halfmoon' },
      { k: 'Pectoral wings', v: clamp((f.pec?.len ?? 0.15) / 0.58), lo: 'compact', hi: 'dumbo / butterfly' },
      { k: 'Iridescence', v: clamp(sp.color.iri ?? 0.5), lo: 'satin', hi: 'prism' },
      { k: 'Pattern layers', v: clamp(layers.length / 3), lo: 'solid', hi: 'ornate' },
      { k: 'Novelty', v: wild, lo: 'typical', hi: 'wild' },
    ],
  };
}

/** One specimen of the show garden. Seahorses and ornamental wing-fishes alternate cleanly by seed. */
export function growOrnamental(r: Rnd, seed: number, novelty: number, want?: 'horse' | 'show'): Ornamental {
  const kind = want ?? (r() < 0.56 ? 'horse' : 'show');
  return kind === 'horse' ? growHorse(r, seed, novelty) : growShowFish(r, seed, novelty);
}

/** Offspring of a seahorse: every continuous gene drifts, the pigment seed changes – siblings, never twins. */
export function mutateHorse(g0: HorseGenome, r: Rnd, seed: number): HorseGenome {
  const g = clone(g0);
  const j = (v: number, pct: number, lo: number, hi: number) => r4(clamp(v * (1 + (r() - 0.5) * 2 * pct), lo, hi));
  g.seed = seed >>> 0;
  g.curl = j(g.curl, 0.15, 30, 600); g.girth = j(g.girth, 0.08, 0.036, 0.092); g.belly = j(g.belly + 0.02, 0.3, 0, 1); g.head = j(g.head, 0.06, 0.16, 0.35);
  g.snout = j(g.snout, 0.06, 0.27, 0.72); g.nod = j(g.nod, 0.2, 2, 55); g.spine = j(g.spine, 0.25, 0, 1); g.fronds = j(g.fronds, 0.2, 0, 1); g.frondLen = j(g.frondLen, 0.15, 0.06, 0.28);
  g.cirri = j(g.cirri, 0.25, 0, 1); g.coronet.h = j(g.coronet.h, 0.2, 0.3, 2.3); g.knob = j(g.knob, 0.2, 0, 1); g.dorsalH = j(g.dorsalH, 0.12, 0.04, 0.14);
  g.pat.spots = j(g.pat.spots, 0.25, 0, 1); g.pat.speck = j(g.pat.speck, 0.25, 0, 1);
  if (g.mane) g.mane = j(g.mane, 0.25, 0, 1); if (g.tags) g.tags = j(g.tags, 0.25, 0, 1); if (g.glow) g.glow = j(g.glow, 0.15, 0, 1);
  if (g.pouch) g.pouch = j(g.pouch, 0.2, 0, 1); if (g.gran) g.gran = j(g.gran, 0.2, 0, 1);
  if (g.tagScale) g.tagScale = j(g.tagScale, 0.18, 0.5, 1.85);
  if (g.eggBrood) g.eggBrood = j(g.eggBrood, 0.22, 0, 1);
  if (g.lichen) g.lichen = j(g.lichen, 0.22, 0, 1);
  if (g.striations) g.striations = j(g.striations, 0.22, 0, 1);
  const dh = range(r, -24, 24);
  const sh = (c: string) => { const m = /^#[0-9a-f]{6}$/i.test(c); return m ? shiftHue(c, dh) : c; };
  g.pal.ramp = g.pal.ramp.map(sh); g.pal.belly = sh(g.pal.belly); g.pal.fin = g.pal.fin.map(sh) as [string, string, string];
  g.leaf.colA = sh(g.leaf.colA); g.leaf.colB = sh(g.leaf.colB);
  g.leaf.aspect = j(g.leaf.aspect, 0.15, 1.6, 9); g.leaf.scallop = j(g.leaf.scallop + 0.01, 0.3, 0, 0.4);
  return g;
}

/** A named strain is a recipe, not a clone: every specimen shifts hue, luminance, pattern seeds & spot counts. */
function individualLivery(n: Named, r: Rnd, wild: number): Named {
  const dh = range(r, -12, 12) * (0.7 + wild), dl = range(r, -0.055, 0.055);
  const col = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? tone(shiftHue(c, dh + range(r, -4, 4)), dl) : c);
  const layers = n.layers.map((l) => {
    const o = { ...l } as Record<string, unknown>;
    for (const key of ['c', 'ring', 'edge', 'shade']) if (typeof o[key] === 'string') o[key] = col(o[key] as string);
    if (typeof o.seed === 'number') o.seed = irange(r, 1, 99999);
    if (typeof o.n === 'number') o.n = Math.max(3, Math.round((o.n as number) * range(r, 0.72, 1.32)));
    if (typeof o.sc === 'number') o.sc = r4((o.sc as number) * range(r, 0.78, 1.28));
    if (typeof o.a === 'number') o.a = r4(clamp((o.a as number) * range(r, 0.85, 1.1), 0.2, 1));
    return o as unknown as Layer;
  });
  const shiftInk = (ink: FinInk): FinInk => ({
    ...ink, color: col(ink.color)!, mid: col(ink.mid), tip: col(ink.tip), edge: col(ink.edge), spotCol: col(ink.spotCol),
    spots: ink.spots ? Math.max(4, Math.round(ink.spots * range(r, 0.75, 1.35))) : ink.spots,
    edgeWidth: ink.edgeWidth ? r4(ink.edgeWidth * range(r, 0.75, 1.3)) : ink.edgeWidth,
  });
  return {
    ...n, side: col(n.side)!, top: col(n.top)!, belly: col(n.belly)!, layers,
    fin: shiftInk(n.fin), pecFin: n.pecFin ? shiftInk(n.pecFin) : undefined,
    iri: r4(clamp(n.iri + range(r, -0.10, 0.10))), metal: r4(clamp(n.metal + range(r, -0.08, 0.08))),
  };
}
function tone(c: string, dl: number) { return dl >= 0 ? lighter(c, dl) : darker(c, -dl); }
function shiftHue(c: string, d: number) {
  const n = parseInt(c.slice(1), 16), R0 = (n >> 16) / 255, G0 = ((n >> 8) & 255) / 255, B0 = (n & 255) / 255;
  const mx = Math.max(R0, G0, B0), mn = Math.min(R0, G0, B0), l = (mx + mn) / 2;
  if (mx === mn) return c;
  const dd = mx - mn, s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
  const h = (mx === R0 ? (G0 - B0) / dd + (G0 < B0 ? 6 : 0) : mx === G0 ? (B0 - R0) / dd + 2 : (R0 - G0) / dd + 4) * 60;
  return hsl(h + d, s, l);
}
