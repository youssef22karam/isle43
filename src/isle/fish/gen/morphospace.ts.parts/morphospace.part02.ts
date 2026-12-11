/** proportions blend geometrically (a fish halfway between an eel and a bream is not half a bream deep) */
function blendGenes(a: Genes, b: Genes, t: number): Genes {
  const g = { maxBw: lerp(a.maxBw, b.maxBw, t) } as Genes;
  for (const k of GENE_KEYS) g[k] = GEOMETRIC.has(k) ? Math.exp(lerp(Math.log(Math.max(1e-4, a[k])), Math.log(Math.max(1e-4, b[k])), t)) : lerp(a[k], b[k], t);
  return g;
}
// ── fin outlines grown as continuous curves ─────────────────────────────────
interface FinOpts { speed: number; ornament: number; longBase?: boolean; even?: boolean; spiny?: boolean; sail?: boolean; foil?: boolean; walking?: number; gliding?: boolean; feeler?: boolean; paired?: boolean }
function makeFinCurve(r: Rnd, o: FinOpts): FinCurveSpec {
  const { speed, ornament } = o;
  if (o.feeler) return { peakU: r4(range(r, 0.35, 0.65)), leadExp: r4(range(r, 0.45, 0.8)), trailExp: r4(range(r, 0.45, 0.8)), base0: r4(range(r, 0.45, 0.68)), base1: r4(range(r, 0.38, 0.62)), spread: r4(range(r, 1.2, 4.5)) };
  if (o.gliding) return { peakU: r4(range(r, 0.14, 0.32)), leadExp: r4(range(r, 0.42, 0.72)), trailExp: r4(range(r, 0.85, 1.45)), base0: r4(range(r, 0.22, 0.36)), base1: r4(range(r, 0.14, 0.28)), arch: r4(range(r, 0.25, 0.62)), spread: r4(range(r, 40, 62)) };
  if (o.foil) return { peakU: r4(range(r, 0.24, 0.38)), leadExp: r4(range(r, 0.55, 0.82)), trailExp: r4(range(r, 1.5, 2.4)), base0: r4(range(r, 0.05, 0.1)), base1: r4(range(r, 0.12, 0.2)), ...(o.paired ? { spread: r4(range(r, 15, 22)) } : {}) };
  const fast = speed > 0.65;
  const raw: FinCurveSpec = o.even
    ? { peakU: range(r, 0.3, 0.7), leadExp: range(r, 0.26, 0.5), trailExp: range(r, 0.26, 0.5), base0: range(r, 0.12, 0.3), base1: range(r, 0.14, 0.32), arch: range(r, 0, 0.22) }
    : o.spiny
      ? { peakU: range(r, 0.2, 0.45), leadExp: range(r, 0.35, 0.6), trailExp: range(r, 0.6, 1.1), base0: range(r, 0.2, 0.32), base1: range(r, 0.25, 0.5) }
      : o.sail
        ? { peakU: range(r, 0.1, 0.42), leadExp: range(r, 0.4, 0.8), trailExp: range(r, 0.7, 1.6), base0: range(r, 0.16, 0.3), base1: range(r, 0.1, 0.3), arch: range(r, 0, 0.4) }
        : { peakU: fast ? range(r, 0.1, 0.3) : o.longBase ? range(r, 0.2, 0.8) : range(r, 0.16, 0.7), leadExp: fast ? range(r, 0.4, 0.8) : range(r, 0.42, 1.1), trailExp: fast ? range(r, 1.3, 2.4) : range(r, 0.5, 1.5), base0: range(r, 0.1, 0.28), base1: range(r, 0.08, 0.3), arch: fast ? range(r, -0.3, 0.1) : range(r, -0.05, 0.5) };
  const spec: FinCurveSpec = { peakU: r4(raw.peakU), leadExp: r4(raw.leadExp), trailExp: r4(raw.trailExp), base0: r4(raw.base0), base1: r4(raw.base1), ...(raw.arch !== undefined ? { arch: r4(raw.arch) } : {}) };
  if (o.paired) {
    const walking = o.walking ?? 0;
    spec.spread = r4(walking > 0.2 ? range(r, 24, 46) : fast ? range(r, 14, 24) : range(r, 20, 40 + 22 * ornament));
    if (walking > 0.18) { spec.peduncle = r4(clamp(walking, 0.22, 0.95)); spec.elbowBend = r4(range(r, -36, -12)); }
    return spec;
  }
  // scalloped crests, notches and streamer rays belong to spiny or showy fins, not to plain working fins
  if ((o.spiny || ornament > 0.5) && chance(r, o.spiny ? 0.28 : 0.12 + 0.5 * (ornament - 0.5))) {
    spec.lobeFreq = r4(range(r, 1.5, o.spiny ? 5.5 : 4)); spec.lobeAmp = r4(range(r, 0.1, 0.3)); spec.lobePhase = r4(range(r, 0, Math.PI * 2));
  }
  if (o.longBase && !o.even && chance(r, 0.16 + 0.2 * ornament)) { spec.notchU = r4(range(r, 0.34, 0.66)); spec.notchDepth = r4(range(r, 0.25, 0.7)); spec.notchW = r4(range(r, 0.06, 0.15)); }
  if (ornament > 0.42 && chance(r, 0.06 + 0.5 * (ornament - 0.42))) {
    spec.streamerU = r4(chance(r, 0.65) ? range(r, 0.04, 0.2) : range(r, 0.7, 0.92)); spec.streamerAmp = r4(range(r, 0.35, 1.3) * (0.5 + 0.7 * ornament)); spec.streamerW = r4(range(r, 0.024, 0.07));
  }
  return spec;
}
interface TailOpts { D: number; P: number; speed: number; ornament: number; cart: boolean; whip: boolean; truncated: boolean; glider: boolean; still: boolean; hetero?: boolean; forkPull?: number; scale?: number }
/** the caudal fin as a continuous curve: fork depth, lobe balance, fullness and ornaments are all parameters */
function makeCaudalCurve(r: Rnd, o: TailOpts): { caudal: CaudalSpec; label: string } {
  const { D, P, speed, ornament, cart, still } = o;
  if (o.truncated) {
    const span = r4(clamp(D * range(r, 0.78, 0.96), 0.22, 0.62)), len = r4(clamp(D * range(r, 0.14, 0.26), 0.06, 0.18));
    const curve: CaudalCurveSpec = { up: 0.5, lenUp: r4(len * 0.65), lenDn: r4(len * 0.65), lenMid: r4(len * 0.95), forkPow: 1.6, convex: 0.92, scallopFreq: r4(range(r, 3.5, 6.5)), scallopAmp: r4(range(r, 0.28, 0.48)), scallopSharp: r4(range(r, 0.75, 1.25)) };
    return { caudal: { type: 'clavus', span, len, rays: irange(r, 12, 22), curve }, label: 'Scalloped clavus rudder (no true tail)' };
  }
  if (o.whip) {
    const span = r4(clamp(Math.max(P * 2.4, D * range(r, 0.24, 0.5)), 0.028, 0.12)), baseLen = r4(clamp(span * range(r, 0.9, 1.6), 0.03, 0.13));
    const filament = chance(r, 0.4);
    const curve: CaudalCurveSpec = { up: r4(range(r, 0.46, 0.56)), lenUp: r4(baseLen * range(r, 0.25, 0.58)), lenDn: r4(baseLen * range(r, 0.25, 0.58)), lenMid: r4(baseLen * range(r, 0.78, 1.15)), forkPow: r4(range(r, 1.0, 2.0)), convex: r4(range(r, 0.65, 0.95)), midTuft: r4(filament ? range(r, 0.95, 2.0) : range(r, 0.15, 0.6)), midTuftW: r4(filament ? range(r, 0.025, 0.055) : range(r, 0.08, 0.18)), flowing: true };
    return { caudal: { type: filament ? 'whip' : 'pointed', span, len: baseLen, rays: irange(r, 10, 18), curve }, label: filament ? 'Tapering tail ending in a filament' : 'Pointed tail confluent with the fin ribbons' };
  }
  const hetero = cart || !!o.hetero;
  let up = 0.5 + (r() - 0.5) * 0.05;
  if (hetero) up = range(r, 0.64, 0.76);
  else if (o.glider && chance(r, 0.8)) up = range(r, 0.36, 0.44);
  up = r4(up);
  const showy = !hetero && ornament > 0.55 ? (ornament - 0.55) / 0.45 : 0;
  const fast = speed > 0.66;
  const k = o.scale ?? 1;
  let span = (0.12 + 0.5 * Math.min(D, 0.36)) * lerp(0.95, 1.5, Math.pow(speed, 1.5)) * range(r, 0.86, 1.16) * (1 + showy * (still ? 0.55 : 0.3));
  span = clamp(span, Math.max(P * 2.3, 0.04), showy > 0.1 ? 0.62 : Math.max(P * 2.7, D * (fast ? 2.4 : 1.7), 0.05)) * k;
  const forkBias = clamp(speed * 1.1 - showy * 0.4 + (hetero ? 0.3 : 0) + (o.forkPull ?? 0) + (r() - 0.5) * 0.36, 0, 1);
  const convex = r4(clamp(1 - forkBias + (r() - 0.5) * 0.2, 0, 1));
  const baseLen = clamp(span * range(r, 0.5, 0.82) * (1 + showy * 0.4), 0.03, 0.46);
  const asym = up > 0.58 ? range(r, 1.5, 2.2) : up < 0.45 ? range(r, 0.5, 0.75) : range(r, 0.94, 1.08);
  const lobe = convex > 0.6 ? range(r, 0.6, 0.92) : range(r, 0.9, 1.3);
  const curve: CaudalCurveSpec = {
    up, lenUp: r4(clamp(baseLen * lobe * Math.sqrt(asym), 0.02, 0.56)), lenDn: r4(clamp(baseLen * lobe / Math.sqrt(asym), 0.02, 0.56)),
    lenMid: r4(clamp(baseLen * lerp(range(r, 0.78, 1.05), range(r, 0.16, 0.5), forkBias), 0.015, 0.46)),
    forkPow: r4(forkBias > 0.5 ? range(r, 0.9, 1.7) : range(r, 1.3, 2.6)), convex,
    sweepArc: r4(forkBias > 0.55 ? range(r, 0.08, 0.24) : range(r, -0.03, 0.06)), subNotch: cart ? r4(range(r, 0.08, 0.2)) : 0,
    flowing: !hetero && (showy > 0.2 || (still && convex > 0.6 && ornament > 0.4)),
  };
  const traits: string[] = [up > 0.62 ? 'Heterocercal tail, upper lobe longest' : up < 0.45 ? 'Hypocercal tail, lower lobe longest' : forkBias > 0.72 ? 'Crescent tail' : forkBias > 0.45 ? 'Forked tail' : forkBias > 0.22 ? 'Shallowly notched tail' : 'Rounded fan tail'];
  // a display tail is specialised in one way — a second only on the most extravagant fins — never in every way at once
  if (!hetero) {
    type Orn = 'point' | 'split' | 'filament' | 'crown' | 'veil';
    const ow: Partial<Record<Orn, number>> = { filament: 0.3 + 1.2 * showy };
    if (convex > 0.4) ow.point = 0.4 + showy;
    if (still && showy > 0.3) ow.split = 0.6;
    if (showy > 0.25) ow.crown = 0.8;
    if (still && showy > 0.35) ow.veil = 0.8;
    const count = chance(r, 0.03 + 0.7 * showy) ? (chance(r, 0.3 * showy) ? 2 : 1) : 0;
    for (let i = 0; i < count && Object.keys(ow).length; i++) {
      const o = wpick<Orn>(r, ow, 'filament');
      delete ow[o];
      if (o === 'point') { curve.midTuft = r4(range(r, 0.22, 0.7)); curve.midTuftW = r4(range(r, 0.06, 0.16)); traits.push('pointed centre'); }
      else if (o === 'split') { curve.doubleSplit = r4(range(r, 0.35, 0.65)); traits.push('split into two lobes'); }
      else if (o === 'crown') { curve.scallopFreq = r4(range(r, 5, 11)); curve.scallopAmp = r4(range(r, 0.14, 0.3)); curve.scallopSharp = r4(range(r, 1.2, 2.2)); traits.push('rays projecting beyond the web'); }
      else if (o === 'veil') { curve.drape = r4(range(r, 0.12, 0.34)); curve.flowing = true; traits.push('draping veil'); }
      else {
        const mode = pick(r, ['ventral', 'dorsal', 'both'] as const), fLen = r4(clamp(baseLen * range(r, 0.45, 1.3), 0.05, 0.4));
        curve.filW = r4(range(r, 0.025, 0.05));
        if (mode !== 'dorsal') { curve.filU = r4(range(r, 0.88, 0.96)); curve.filLen = fLen; }
        if (mode === 'dorsal') { curve.filU = r4(range(r, 0.04, 0.12)); curve.filLen = fLen; }
        if (mode === 'both') { curve.filU2 = r4(range(r, 0.04, 0.11)); curve.filLen2 = r4(fLen * range(r, 0.8, 1.15)); }
        traits.push(mode === 'ventral' ? 'lower rays drawn into a sword' : mode === 'dorsal' ? 'upper streamer' : 'streamers on both lobes');
      }
    }
  }
  const type: CaudalType = hetero ? 'hetero' : up < 0.45 ? 'hypo' : curve.flowing && showy > 0.45 ? 'veil' : forkBias > 0.72 ? 'lunate' : forkBias > 0.45 ? 'forked' : forkBias > 0.22 ? 'emarginate' : 'rounded';
  return {
    caudal: { type, span: r4(span), len: r4(baseLen), up, rays: cart ? 0 : irange(r, 14, 26), ...(showy > 0.3 && chance(r, 0.45) ? { fray: r4(range(r, 0.2, 0.6)) } : {}), curve },
    label: traits.join(', '),
  };
}
// ── lateral outline ─────────────────────────────────────────────────────────
interface OutlineGenes { Dd: number; Dv: number; pD: number; pV: number; Pd: number; Pv: number; sP: number; noseD: number; noseV: number; aD: number; aV: number; bD: number; bV: number; dish: number; flat: number; keel: number; sn: number; snR: number; humps: [number, number, number, number][] }
/** Forehead rises as sinⁿ, the trunk closes as (1 − xᵃ)ᵇ: full shoulders, a short hour-glass peduncle, never a stick. */
function fairOutline(p: OutlineGenes) {
  const fore = (x: number, n: number) => Math.pow(Math.sin(clamp(x) * Math.PI * 0.5), n);
  const aft = (x: number, a: number, b: number) => Math.pow(Math.max(0, 1 - Math.pow(clamp(x), a)), b);
  const tube = (s: number) => p.snR * Math.min(1, 0.68 + 0.32 * (s / p.sn)) * Math.min(1, Math.sqrt(s / 0.012));
  const x0 = p.sn * 0.78;
  const dorsal = (s: number) => {
    let y: number;
    if (s <= p.pD) {
      const x = clamp((s - x0) / Math.max(1e-4, p.pD - x0));
      let rise = fore(x, p.noseD);
      // dished profile of long-snouted pickers: the bridge of the snout runs low before the brow rises
      if (p.dish > 0) rise = lerp(rise, lerp(Math.pow(x, 1.35), Math.pow(Math.sin(x * Math.PI * 0.5), 0.72), sstep(0.18, 0.85, x)), p.dish);
      y = p.sn > 0 ? tube(s) + Math.max(0, p.Dd - p.snR) * rise : p.Dd * rise;
    } else y = p.Pd + (p.Dd - p.Pd) * aft((s - p.pD) / Math.max(1e-4, p.sP - p.pD), p.aD, p.bD);
    for (const [hs, hh, hw, sd] of p.humps) if (sd === 1) y += hh * Math.exp(-(((s - hs) / hw) ** 2));
    return Math.max(0.0014, y);
  };
  const ventral = (s: number) => {
    let y: number;
    if (s <= p.pV) {
      const x = clamp((s - x0) / Math.max(1e-4, p.pV - x0));
      let rise = fore(x, p.noseV);
      rise = lerp(rise, Math.pow(sstep(0, 0.55, x), 0.75), p.flat * 0.7);                       // chin drops, then the belly runs flat
      rise = lerp(rise, Math.pow(clamp(1 - Math.pow(1 - x, 2.4)), 0.52), p.keel * 0.75);        // deep chest keel
      y = p.sn > 0 ? tube(s) + Math.max(0, p.Dv - p.snR) * rise : p.Dv * rise;
    } else y = p.Pv + (p.Dv - p.Pv) * aft((s - p.pV) / Math.max(1e-4, p.sP - p.pV), p.aV, p.bV);
    for (const [hs, hh, hw, sd] of p.humps) if (sd === -1) y += hh * Math.exp(-(((s - hs) / hw) ** 2));
    return Math.max(0.0014, y);
  };
  return { d: STATIONS.map(dorsal), v: STATIONS.map(ventral) };
}
// ── jaws from feeding mechanics ─────────────────────────────────────────────
type Feed = 'snap' | 'engulf' | 'trap' | 'pick' | 'sip' | 'vacuum' | 'scrape' | 'beak' | 'ram';
interface FeedSpec { g: R2; a: R2; o: R2; lip: number; pro: number; gul: number; pos: 'term' | 'sup' | 'inf'; teeth: TeethKind[]; label: string; niche: Niche }
const FEED: Record<Feed, FeedSpec> = {
  snap: { g: [0.34, 0.54], a: [12, 28], o: [34, 44], lip: 0.32, pro: 0.28, gul: 0.32, pos: 'term', teeth: ['cone', 'fang', 'fine', 'cone'], label: 'Terminal snapping jaws for seizing prey', niche: 'pursuit' },
  engulf: { g: [0.44, 0.66], a: [22, 42], o: [40, 54], lip: 0.44, pro: 0.44, gul: 0.62, pos: 'term', teeth: ['fine', 'cone', 'fine'], label: 'Wide suction mouth that engulfs prey whole', niche: 'ambush' },
  trap: { g: [0.56, 0.80], a: [34, 56], o: [56, 74], lip: 0.26, pro: 0.14, gul: 0.66, pos: 'sup', teeth: ['fang'], label: 'Cavernous upturned trap lined with fangs', niche: 'lure' },
  pick: { g: [0.23, 0.36], a: [8, 24], o: [28, 36], lip: 0.54, pro: 0.60, gul: 0.30, pos: 'term', teeth: ['fine', 'none', 'cone'], label: 'Agile, fleshy picking jaws', niche: 'picker' },
  sip: { g: [0.25, 0.40], a: [30, 46], o: [30, 40], lip: 0.38, pro: 0.66, gul: 0.38, pos: 'sup', teeth: ['none', 'fine'], label: 'Upturned protrusible mouth that feeds from above', niche: 'planktivore' },
  vacuum: { g: [0.27, 0.44], a: [2, 12], o: [32, 40], lip: 0.82, pro: 0.76, gul: 0.46, pos: 'inf', teeth: ['none', 'fine'], label: 'Downturned fleshy protrusible mouth that vacuums the bottom', niche: 'benthivore' },
  scrape: { g: [0.25, 0.38], a: [2, 10], o: [28, 36], lip: 0.92, pro: 0.48, gul: 0.30, pos: 'inf', teeth: ['fine', 'none'], label: 'Underslung rasping mouth with plump fleshy lips', niche: 'grazer' },
  beak: { g: [0.24, 0.36], a: [6, 16], o: [28, 36], lip: 0.80, pro: 0.18, gul: 0.28, pos: 'term', teeth: ['beak'], label: 'Teeth fused into a crushing beak', niche: 'crusher' },
  ram: { g: [0.44, 0.66], a: [6, 16], o: [40, 50], lip: 0.30, pro: 0.16, gul: 0.85, pos: 'term', teeth: ['none'], label: 'Wide filtering gape', niche: 'filter' },
};
/** gape is a fraction of head length and never clips past the skull or shrinks to a pinhole */
function jaws(r: Rnd, feed: Feed, HL: number, D: number, teethPool?: TeethKind[], gapeK = 1): MouthSpec {
  const T = FEED[feed];
  const teeth = pick(r, teethPool ?? T.teeth), fang = teeth === 'fang';
  const minGape = Math.max(0.042, HL * 0.22), maxGape = Math.min(HL * 0.84, Math.max(0.072, D * 0.76, HL * 0.76));
  const angle = range(r, T.a[0], T.a[1]);
  const m: MouthSpec = {
    s: 0, y: r4(range(r, -0.18, 0.12)), gape: r4(clamp(range(r, T.g[0], T.g[1]) * HL * gapeK, minGape, Math.max(minGape + 0.01, maxGape))),
    angle: r4(angle), curve: r4(range(r, -0.04, 0.05)), open: Math.round(range(r, T.o[0], T.o[1])), jut: 0,
    lip: r4(T.lip * range(r, 0.85, 1.2)), protrude: r4(T.pro * range(r, 0.75, 1.15)), gular: r4(T.gul * range(r, 0.85, 1.15)), teeth,
    tn: teeth === 'none' ? 0 : teeth === 'beak' ? 4 : fang ? irange(r, 10, 16) : teeth === 'needle' ? irange(r, 15, 22) : irange(r, 9, 15),
    ts: r4(fang ? (feed === 'trap' ? range(r, 0.015, 0.028) : range(r, 0.008, 0.013)) : teeth === 'cone' ? range(r, 0.005, 0.009) : teeth === 'needle' ? range(r, 0.006, 0.01) : range(r, 0.0035, 0.0065)),
    kind: 'jaw',
  };
  if (teeth === 'beak') { m.beak = pick(r, ['#ebe4ce', '#dde7e0', '#cce0d8', '#f2e8d2']); m.sup = false; m.lip = Math.max(m.lip, 0.65); }
  if (T.pos === 'inf') { m.s = r4(range(r, 0.016, 0.042)); m.y = r4(range(r, -0.68, -0.38)); m.sup = false; }
  else if (T.pos === 'sup' || (feed === 'engulf' && angle >= 32)) { m.sup = true; m.jut = r4(range(r, 0.005, 0.014)); m.y = r4(range(r, -0.02, 0.22)); }
  else if (feed === 'snap') m.jut = r4(range(r, 0, 0.011));
  return m;
}
// ── growth context ──────────────────────────────────────────────────────────
interface Env {
  H: Habitat; r: Rnd; wild: number; lid: LifestyleId; rid: RegionId; speed: number; ornament: number; lenM: number;
  fresh: boolean; deep: boolean; still: boolean; eyeF: number; eyeRel: number; shine?: number; notes: Note[]; app: string[];
}
interface Grown {
  sp: Species; feeding: string; eye: string; tail: string; niche: Niche; cart: boolean; armor: number; nose: number;
  tailClass: TailClass | 'none'; label: string; plan: Plan; roots: string[]; nouns: string[]; blend: string;
}
const FIN = { color: '#809098', alpha: 0.78 };
/** Common names follow the animal that was actually grown: a slender deep-sea lure predator is a dragonfish, not a pike. */
function vernacular(rid: FishRegionId, lid: LifestyleId, fresh: boolean, lamprey: boolean, R: RegionSpec): { roots: string[]; nouns: string[] } {
  const as = (nouns: string[], roots: string[] = R.roots) => ({ roots, nouns });
  if (lamprey) return as(['lamprey', 'lampern', 'sucker-eel'], ['Petromyz', 'Lampetr', 'Geotri']);
  if (lid === 'deep_lure') {
    if (rid === 'lance' || rid === 'ribbon') return as(['dragonfish', 'viperfish', 'loosejaw', 'snaggletooth', 'barbeled-dragon'], ['Stomi', 'Chauliod', 'Malacost', 'Idiacanth', 'Astronesth']);
    if (rid === 'tadpole') return as(['gulper', 'swallower', 'whiptail-gulper'], ['Saccopharyng', 'Eurypharyng', 'Monognath']);
    if (rid === 'globe') return as(['seadevil', 'anglerfish', 'footballfish', 'dreamer'], ['Melanocet', 'Himantoloph', 'Oneirod', 'Cerati']);
  }
  if (lid === 'deep_hover') {
    if (rid === 'torpedo') return as(['lanternfish', 'lampfish', 'pearlside', 'headlightfish'], ['Myctoph', 'Lampanyct', 'Diaph', 'Maurolic']);
    if (rid === 'eel') return as(['cusk-eel', 'eelpout', 'halosaur', 'spiny-eel'], ['Ophid', 'Zoarc', 'Halosaur', 'Notacanth']);
  }
  if (lid === 'surface_glider') {
    if (rid === 'torpedo') return fresh ? as(['topminnow', 'surface-tetra', 'skimmer', 'killifish'], ['Aploch', 'Fundul', 'Rivul', 'Gambus']) : as(['flyingfish', 'skipper', 'saury', 'flying-herring'], ['Exocoet', 'Cypselur', 'Scomberesoc', 'Hirundichth']);
    if (rid === 'lance') return as(['halfbeak', 'needlefish', 'garfish', 'saury'], ['Hemiramph', 'Belon', 'Strongylur', 'Zenarchopter']);
  }
  if (lid === 'pelagic_filter') {
    if (rid === 'torpedo') return as(['anchovy', 'herring', 'sardine', 'menhaden', 'shad'], ['Engraul', 'Clupe', 'Sardin', 'Brevoort', 'Alos']);
    if (rid === 'shark') return as(['whale-shark', 'basking-shark', 'megamouth'], ['Rhincodont', 'Cetorhin', 'Megachasm']);
  }
  if (lid === 'mudflat_amphib' && rid === 'goby') return as(['mudskipper', 'mud-hopper', 'tide-goby', 'rockskipper'], ['Periophthalm', 'Boleophthalm', 'Scartela', 'Altic']);
  if (lid === 'current_clinger') {
    if (rid === 'depressed') return fresh ? as(['hillstream-loach', 'suckermouth', 'torrent-catfish', 'pleco'], ['Gastromyz', 'Balitor', 'Hypostom', 'Astroblep']) : as(['clingfish', 'suckerfish', 'limpet-fish'], ['Gobiesoc', 'Lepadogast', 'Aspasm']);
    if (rid === 'globe') return as(['lumpsucker', 'lumpfish'], ['Cyclopter', 'Eumicrotrem']);
  }
  if (lid === 'armored_grazer' && rid === 'depressed') return as(['pleco', 'suckermouth', 'armoured-catfish', 'whiptail'], ['Hypostom', 'Ancistr', 'Loricari', 'Pterygoplichth']);
  if (rid === 'globe' && (lid === 'benthic_walker' || lid === 'kelp_mimic' || lid === 'benthic_ambush')) return as(['frogfish', 'anglerfish', 'sargassumfish', 'toadfish'], ['Antennari', 'Histri', 'Lophiocharon', 'Batrach']);
  if (lid === 'display_drifter') {
    if (rid === 'bass') return as(['betta', 'gourami', 'killifish', 'paradisefish', 'livebearer', 'cichlid'], ['Bett', 'Trichogaster', 'Nothobranch', 'Macropod', 'Poecil', 'Apistogramm']);
    if (rid === 'torpedo') return as(['rainbowfish', 'danio', 'tetra', 'rasbora', 'anthias'], ['Melanotaeni', 'Dani', 'Hyphessobrycon', 'Rasbor', 'Pseudanthi']);
  }
  if (lid === 'kelp_mimic' && rid === 'bass') return as(['leaf-fish', 'kelpfish', 'weedfish', 'leaf-wrasse'], ['Monocirrh', 'Gibbonsi', 'Heteroclin', 'Novacul']);
  if (rid === 'sturgeon' && !fresh) return as(['poacher', 'sea-robin', 'armoured-gurnard', 'alligatorfish'], ['Agon', 'Peristedi', 'Prionot', 'Aspidophoroid']);
  return as(R.nouns);
}
// ═══ every upright, bilaterally symmetric fish ═══════════════════════════════
function growFish(e: Env, rw: Partial<Record<RegionId, number>>): Grown {
  const { H, r, wild, lid, speed, ornament, fresh, deep, still, notes, app } = e;
  const rid = e.rid as FishRegionId;
  const R = REGIONS[rid];
  const ext = 0.12 * wild;
  // 1 ── proportions: a point inside the region, drawn toward an ecological neighbour
  let g = sampleGenes(r, R, ext);
  let blend = R.label;
  if (rid !== 'pipe' && rid !== 'remora' && chance(r, 0.2 + 0.5 * wild)) {
    const cw: Partial<Record<FishRegionId, number>> = {};
    for (const [id, w] of Object.entries(rw) as [RegionId, number][]) {
      if (id === rid || id === 'batoid' || id === 'flatfish' || id === 'pipe' || id === 'remora') continue;
      if (REGIONS[id].tail === R.tail) cw[id] = w;
    }
    const ids = Object.keys(cw) as FishRegionId[];
    if (ids.length) {
      const id2 = wpick(r, cw, ids[0]), t = range(r, 0.12, 0.5) * (0.55 + 0.45 * wild);
      g = blendGenes(g, sampleGenes(r, REGIONS[id2], ext), t);
      blend = `${R.label} × ${Math.round(t * 100)}% ${REGIONS[id2].label.toLowerCase()}`;
    }
  }
  const whip = R.tail === 'whip', clavus = R.tail === 'clavus', cart = R.cart;
  const lamprey = rid === 'eel' && (lid === 'host_rider' || lid === 'current_clinger');
  const armor = rid === 'sturgeon' || rid === 'pipe' ? range(r, 0.8, 0.96)
    : lid === 'armored_grazer' ? range(r, 0.6, 0.98)
      : rid === 'goby' && lid === 'benthic_walker' ? range(r, 0.2, 0.85)
        : deep || rid === 'tadpole' || rid === 'maw' || rid === 'eel' || rid === 'ribbon' ? range(r, 0.02, 0.2) : range(r, 0.2, 0.5);
  const boxy = rid === 'globe' && lid === 'armored_grazer' && armor > 0.78 && chance(r, 0.3);
  // 2 ── physical constraints
  const D = clamp(g.D, 0.032, 0.88);
  let HL = clamp(g.HL, 0.09, 0.47);
  if (!whip) HL = Math.max(HL, 0.18 + 0.14 * clamp((D - 0.3) / 0.5));
  // girth: body width is bounded, so a deep body is necessarily compressed and a wide one necessarily shallow
  const Bw = clamp(D * g.W, 0.026, g.maxBw);
  let W = Bw / D;
  let Wh = clamp(g.Wh, 0.8, 1.5);
  const Wt = clamp(g.Wt, 0.36, 0.75);
  const sq = boxy ? range(r, 3.0, 3.8) : clamp(g.sq, 1.95, rid === 'pipe' ? 3.0 : 2.5);
  const bellyFlat = boxy ? 0.55 : clamp(g.flat, 0, 0.9);
  const keelVentral = clamp(g.keelV, 0, 0.95);
  const crest = clamp(g.crest, 0.03, 0.55);
  const snoutFlat = clamp(g.snoutFlat, 0, 0.8);
  let pD = clamp(g.pD, Math.max(0.14, HL * 0.55), 0.6);
  let pV = clamp(pD + g.dpV, Math.max(0.15, HL * 0.6), 0.62);
  let P: number, sP: number;
  if (whip) { P = clamp(D * g.Pk, 0.005, 0.024); sP = 0.985; }
  else if (clavus) { P = clamp(D * g.Pk, 0.18, 0.46); sP = clamp(g.sP, 0.86, 0.94); }
  else {
    const pk = rid === 'torpedo' ? lerp(range(r, 0.24, 0.36), range(r, 0.14, 0.22), speed) : g.Pk;
    P = clamp(D * pk, Math.max(0.016, D * 0.09), Math.min(0.17, D * 0.6));
    sP = clamp(g.sP, 0.85, 0.972);
  }
  const pedY = whip ? 0 : P * range(r, -0.08, 0.14);
  const keel = (rid === 'torpedo' || rid === 'shark') && speed > 0.76 ? range(r, 0.012, 0.024) : 0;
  // 3 ── snout specialisations
  let sn = 0, snR = 0;
  let snoutSpec: Species['body']['snout'];
  const forceps = rid === 'disc' && lid === 'reef_maneuver' && H.struct > 0.6 && chance(r, 0.1 + 0.14 * wild);
  if (forceps) {
    sn = range(r, 0.055, 0.095); snR = Math.max(0.015, D * range(r, 0.036, 0.052));
    pD = Math.max(pD, sn + 0.22); pV = Math.max(pV, sn + 0.22); HL = Math.max(HL, sn + range(r, 0.16, 0.21));
    app.push('Forceps snout');
    notes.push({ icon: '⟝', title: 'Forceps snout', text: 'A concave brow draws the jaws out into slender tweezers for probing deep crevices.' });
  } else if (rid === 'pipe') {
    sn = HL * range(r, 0.46, 0.62); snR = clamp(D * range(r, 0.2, 0.3), 0.006, 0.02);
    snoutSpec = { len: r4(sn), r: r4(snR), tip: r4(range(r, 0.66, 0.84)), comp: r4(range(r, 0.8, 0.98)), flare: r4(range(r, 0.9, 1.25)) };
    pD = Math.max(pD, sn + 0.12); pV = Math.max(pV, sn + 0.12);
    app.push('Pipette tube snout');
  }
  const humps: [number, number, number, number][] = [];
  if ((rid === 'bass' || rid === 'disc' || rid === 'steepBrow') && !deep && speed < 0.6 && chance(r, 0.08 + 0.16 * wild)) {
    humps.push([HL * range(r, 0.52, 0.85), D * range(r, 0.06, 0.13), range(r, 0.05, 0.09), 1]);
    notes.push({ icon: '⌒', title: 'Nuchal hump', text: 'A fatty crest on the forehead — a dominance signal carried by mature adults.' });
  }
  // 4 ── lateral outline
  const Dd = D * clamp(g.df, 0.22, 0.76), Dv = D - Dd;
  const nose = clamp(g.nose, 0.4, 1.3);
  const out = fairOutline({
    Dd, Dv, pD, pV, Pd: Math.max(0.0025, P / 2 + pedY), Pv: Math.max(0.0025, P / 2 - pedY), sP,
    noseD: nose, noseV: clamp(nose * range(r, 0.85, 1.12), 0.4, 1.3),
    aD: clamp(g.a, 0.9, 3.8), aV: clamp(g.a * range(r, 0.88, 1.12), 0.9, 3.8), bD: clamp(g.b, 1, 1.35), bV: clamp(g.b * range(r, 0.96, 1.04), 1, 1.35),
    dish: R.dish > 0 && sn === 0 && chance(r, R.dish) ? range(r, 0.35, 0.9) : 0, flat: bellyFlat, keel: keelVentral, sn, snR, humps,
  });
  const prof = buildProfile(out.d, out.v, r4(clamp(lerp(0.44, 0.86, (nose - 0.42) / 0.8), 0.44, 0.88)));
  // 5 ── rostra and head foils
  let rostrum: Rostrum | undefined;
  if (rid === 'torpedo' && lid === 'open_predator' && e.lenM > 0.9 && chance(r, 0.14 + 0.12 * wild)) {
    const sword = chance(r, 0.45);
    rostrum = { kind: sword ? 'sword' : 'bill', len: r4(sword ? range(r, 0.22, 0.32) : range(r, 0.15, 0.24)), r: r4(range(r, 0.014, 0.02)), ...(sword ? { flat: 0.6 } : {}) };
    app.push(sword ? 'Flattened sword' : 'Spear bill');
    notes.push({ icon: '⟋', title: sword ? 'Sword' : 'Bill', text: 'The upper jaw runs on into a rigid spear used to slash through schooling prey.' });
  } else if (rid === 'lance' && (lid === 'open_predator' || lid === 'surface_glider') && chance(r, 0.14 + 0.1 * wild)) {
    rostrum = { kind: 'bill', len: r4(range(r, 0.1, 0.17)), r: r4(clamp(D * 0.09, 0.007, 0.013)) };
    app.push('Needle beak');
  } else if ((rid === 'sturgeon' || (rid === 'torpedo' && lid === 'pelagic_filter')) && fresh && chance(r, 0.35)) {
    rostrum = { kind: 'paddle', len: r4(range(r, 0.28, 0.42)), r: r4(range(r, 0.03, 0.044)) };
    app.push('Electrosensory paddle');
    notes.push({ icon: '⟋', title: 'Paddle rostrum', text: 'A broad paddle studded with electroreceptors finds plankton swarms in turbid water.' });
  } else if (cart && !fresh && chance(r, 0.07 + 0.08 * wild)) {
    rostrum = { kind: 'saw', len: r4(range(r, 0.2, 0.28)), r: r4(range(r, 0.02, 0.028)), flat: 0.6 };
    app.push('Toothed saw');
    notes.push({ icon: '⫘', title: 'Saw rostrum', text: 'A flat toothed blade swept sideways to stun prey and rake the sand.' });
  }
  let wbumps: [number, number, number][] | undefined;
  if (rid === 'shark' && !rostrum && chance(r, 0.1 + 0.1 * wild)) {
    wbumps = [[0.035, r4(range(r, 0.09, 0.13)), 0.026]];
    app.push('Hammer-shaped head foil');
    notes.push({ icon: '⊤', title: 'Cephalofoil', text: 'The head is flattened into a hammer: eyes at the wing tips, a wide array of electroreceptors between them.' });
  }
  // 6 ── jaws
  let mouth: MouthSpec, feeding: string, niche: Niche = LIFESTYLES[lid].niche;
  if (lamprey) {
