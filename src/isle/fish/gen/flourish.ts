// ─────────────────────────────────────────────────────────────────────────────
//  FLOURISH · the long tail of real fish morphology.
//  genesis.ts grows a coherent construction; this pass lets every de-novo genome reach the rarer outlines
//  that real fishes evolved: swallow-, sword-, crown-, veil-, spade-, double-, whip-, trilobed and
//  double-emarginate tails, the hypocercal tail of flying fishes and the clavus of the ocean sunfish;
//  crested, scythe, streamer, notched, saddle, plume and comb dorsals; gliding wings, walking "hands",
//  lionfish fans and gourami feelers; nuchal humps, hammer heads, saw and needle snouts.
//  Every choice stays ecological (speed, water, depth, construction) and is recorded as a field note.
// ─────────────────────────────────────────────────────────────────────────────
import type { CaudalType, FinShape, MedianFin, Species } from '../engine/types';
import type { Habitat } from './habitats';
import type { Plan } from './genesis';
import type { Note } from './adapt';
import { chance, clamp, r4, range, wpick, type Rnd } from './util';

export const TAIL_INFO: Partial<Record<CaudalType, [string, string]>> = {
  swallow: ['Swallowtail', 'Both lobes drawn into long scissor blades: a deep, high-aspect fork for effortless long-range cruising.'],
  hypo: ['Hypocercal tail', 'The lower lobe is the longer — it keeps sculling the surface film while the body lifts off, as in flying fishes.'],
  sword: ['Sword tail', 'The lowest caudal rays run on into a long, pigmented sword: a courtship flag that females prefer.'],
  spade: ['Spade tail', 'A broad tail that tapers to a central point, like a spade: steering and display in slow water.'],
  double: ['Double tail', 'The caudal fin is split into two rounded lobes stacked one above the other, each with its own fan of rays.'],
  crown: ['Crowntail', 'Rays extend far beyond the webbing, so the margin bristles like a crown of spikes.'],
  whip: ['Whip filament', 'The tail ends in a single living thread, a sensory streamer that trails behind the fish.'],
  clavus: ['Clavus', 'No true tail at all: a scalloped rudder of fused dorsal and anal rays closes the body — the ocean-sunfish solution.'],
  veil: ['Veiltail', 'Long, soft caudal membranes flow and drape downward; in still water display beats speed.'],
  doubleEm: ['Double-emarginate tail', 'Two shallow concavities with a pointed centre — a compromise between cruising and turning.'],
  trilobe: ['Trilobed tail', 'Upper and lower lobes flank a small central lobe on the extended notochord — the coelacanth pattern.'],
};
export const FIN_INFO: Partial<Record<FinShape, [string, string]>> = {
  crest: ['Crested dorsal', 'The dorsal margin rises and falls in a scalloped crest, each crown carried by a stiffened ray.'],
  scythe: ['Scythe dorsal', 'A tall, sickle-shaped leading lobe sweeps back over a low trailing fin.'],
  notch: ['Notched dorsal', 'A deep notch divides the dorsal into a spiny forward fan and a soft rear fin.'],
  saddle: ['Saddle dorsal', 'High at both ends and dipped in the middle, the dorsal sits on the back like a saddle.'],
  plume: ['Plume fin', 'The fin rises toward the rear into a flowing plume that ripples with every turn.'],
  streamer: ['Streamer ray', 'One leading ray is drawn out into a long pennant streamer, like a Moorish idol\u2019s.'],
  comb: ['Comb of spines', 'The spiny dorsal has lost most of its webbing: separate, venom-tipped spines stand like a comb.'],
};

/** de-novo genomes only: reach the rare outlines real fishes evolved, within the ecology genesis chose */
export function flourish(sp0: Species, plan: Plan, H: Habitat, r: Rnd, novelty: number, notes: Note[]): Species {
  const sp: Species = { ...sp0, body: { ...sp0.body }, fins: { ...sp0.fins, caudal: { ...sp0.fins.caudal } } };
  const f = sp.fins, b = sp.body;
  const wild = clamp((novelty - 0.25) / 0.75, 0, 1);
  const still = ['reef', 'amazon', 'swamp', 'lake', 'seagrass', 'cave'].includes(H.id);
  const deep = ['twilight', 'abyss', 'hadal'].includes(H.id);
  const bent = !!(b.bend && b.bend.length > 1);
  const ct = f.caudal.type;

  // 1 ── tails (keep strong representation of classic lunate/forked cruisers alongside exotic flourishes)
  const swapProb = ct === 'lunate' || ct === 'forked' ? 0.20 + 0.22 * wild : 0.28 + 0.28 * wild;
  const canSword = still && (plan === 'fusiform' || plan === 'perch') && sp.lenM < 0.35;
  if (!bent && ct !== 'hetero' && ct !== 'none' && ct !== 'diphy' && ct !== 'clavus' && ct !== 'trilobe' && f.caudal.span > 0.03 && chance(r, swapProb)) {
    const tw: Partial<Record<CaudalType, number>> =
      ct === 'lunate' || ct === 'forked' ? { swallow: 1, hypo: 0.45, doubleEm: 0.45 }
        : ct === 'lyre' ? { swallow: 0.8, crown: still ? 0.55 : 0.1, doubleEm: 0.55 }
          : ct === 'emarginate' || ct === 'truncate' ? { doubleEm: 1, ...(canSword ? { sword: 0.5 } : {}), spade: 0.45, trilobe: 0.18 + 0.3 * wild, double: still ? 0.22 : 0 }
            : ct === 'pointed' ? { whip: 1, spade: 0.6 }
              : { spade: 0.8, double: still ? 0.65 : 0.2, crown: still ? 0.7 : 0.12, veil: still ? 0.85 : 0.18, ...(canSword ? { sword: 0.35 } : {}), trilobe: 0.28 };
    if ((plan === 'armored' || plan === 'disc' || plan === 'cliffhead') && b.D > 0.45) tw.clavus = 0.35 + 0.5 * wild;
    if (plan === 'armored' || plan === 'disc' || plan === 'cliffhead') delete tw.whip;
    if (deep) tw.whip = (tw.whip ?? 0) + 0.45;
    if (plan === 'benthic' || plan === 'flatfish' || plan === 'pike') { delete tw.swallow; delete tw.hypo; delete tw.veil; delete tw.sword; delete tw.crown; delete tw.double; }
    if (plan === 'serpent' || plan === 'ribbon' || plan === 'grenadier') {
      for (const k of Object.keys(tw) as CaudalType[]) if (k !== 'whip' && k !== 'spade') delete tw[k];
      tw.whip = (tw.whip ?? 0) + 0.8;
    }
    const t = wpick<CaudalType>(r, tw, 'doubleEm');
    const c = f.caudal, len0 = c.len ?? c.span * 0.6;
    const K: Partial<Record<CaudalType, [number, number]>> = {
      swallow: [1, 1.1], hypo: [1, 1], sword: [0.95, 0.85], spade: [0.95, 1.05], double: [1, 1], crown: [1.05, 1.15],
      whip: [0.75, 0.9], clavus: [1.3, 0.42], veil: [1.1, 1.25], doubleEm: [1, 1], trilobe: [0.85, 0.9],
    };
    const [kS, kL] = K[t] ?? [1, 1];
    f.caudal = {
      ...c, type: t,
      span: r4(clamp(c.span * kS, 0.06, t === 'clavus' ? Math.max(0.2, b.D * 0.95) : 0.62)),
      len: r4(clamp(len0 * kL, 0.04, 0.42)),
      lenUp: undefined, lenDn: undefined, fork: undefined, up: undefined,
      fray: t === 'crown' ? 0.55 : t === 'veil' || t === 'double' ? 0.25 : c.fray,
      rays: t === 'crown' ? Math.max(16, c.rays ?? 18) : c.rays,
    };
    if (t === 'clavus') {
      // ocean-sunfish construction: tall, opposed dorsal and anal blades placed far back drive the body
      const D = b.D;
      f.dorsal = [{ ...(f.dorsal?.find((d) => d.shape !== 'adipose') ?? {}), s0: 0.56, s1: 0.74, h: r4(clamp(D * 0.62, 0.12, 0.45)), shape: 'falcate', sweep: 16, rays: 16 } as MedianFin];
      f.anal = [{ ...(f.anal?.[0] ?? {}), s0: 0.58, s1: 0.76, h: r4(clamp(D * 0.56, 0.11, 0.42)), shape: 'falcate', sweep: 12, rays: 14 } as MedianFin];
    }
    const info = TAIL_INFO[t];
    if (info) notes.push({ icon: '⟩', title: info[0], text: info[1] });
  }

  // 2 ── median-fin outlines (only long-based fins may split into notched or saddle two-lobe outlines)
  const soft = (d: MedianFin) => d.shape !== 'spiny' && d.shape !== 'adipose' && d.shape !== 'thread' && d.shape !== 'comb';
  if (f.dorsal?.length && f.caudal.type !== 'clavus' && chance(r, 0.22 + 0.30 * wild)) {
    const i = f.dorsal.findIndex(soft);
    if (i >= 0) {
      const dTarget = f.dorsal[i];
      const baseLen = dTarget.s1 - dTarget.s0;
      const longBase = baseLen >= 0.26;
      const ns = wpick<FinShape>(
        r,
        {
          crest: longBase ? 1 : 0.3,
          scythe: 0.95,
          ...(longBase ? { notch: f.dorsal.length === 1 ? 1 : 0.2, saddle: 0.55 } : {}),
          plume: 0.85,
          streamer: still && plan !== 'pike' ? 0.85 : 0.25,
        },
        'scythe',
      );
      const k = ns === 'streamer' || ns === 'scythe' ? range(r, 1.38, 1.88) : ns === 'plume' ? range(r, 1.18, 1.45) : range(r, 1, 1.18);
      f.dorsal = f.dorsal.map((d, j) => (j === i ? { ...d, shape: ns, h: r4(Math.min(0.42, d.h * k)), incise: ns === 'crest' ? 0.24 : d.incise } : d));
      const info = FIN_INFO[ns];
      if (info) notes.push({ icon: '△', title: info[0], text: info[1] });
    }
  }
  if (f.anal?.length && f.caudal.type !== 'clavus' && chance(r, 0.15 + 0.22 * wild)) {
    const baseLen = f.anal[0].s1 - f.anal[0].s0;
    const ns = wpick<FinShape>(r, { scythe: 0.9, plume: 0.75, ...(baseLen >= 0.26 ? { saddle: 0.45, crest: 0.45 } : {}) }, 'scythe');
    f.anal = f.anal.map((d, j) => (j === 0 && soft(d) ? { ...d, shape: ns, h: r4(Math.min(0.38, d.h * (ns === 'scythe' ? range(r, 1.25, 1.65) : range(r, 1, 1.2)))) } : d));
  }
  if (f.dorsal?.some((d) => d.shape === 'spiny') && plan !== 'benthic' && chance(r, 0.08 + 0.16 * wild)) {
    f.dorsal = f.dorsal.map((d) => (d.shape === 'spiny' ? { ...d, shape: 'comb', incise: 0.58, h: r4(Math.min(0.34, d.h * range(r, 1.18, 1.52))) } : d));
    const info = FIN_INFO.comb!;
    notes.push({ icon: '⋔', title: info[0], text: info[1] });
  }

  // 3 ── paired fins & gliding wings
  if (f.pec && !deep && (H.id === 'pelagic' || plan === 'fusiform') && plan !== 'shark' && chance(r, (H.id === 'pelagic' ? 0.16 : 0.05) + 0.1 * wild)) {
    f.pec = { ...f.pec, y: Math.max(f.pec.y, -0.06), shape: 'wing', len: r4(clamp(f.pec.len * range(r, 2.2, 2.9), 0.24, 0.52)), base: r4(f.pec.base * 1.25), splay: 76, elev: 8, sweep: 20, rays: 16, foil: 0 };
    if (f.pel && chance(r, 0.4)) {
      f.pel = { ...f.pel, shape: 'wing', len: r4(clamp(f.pel.len * 1.85, 0.14, 0.28)), splay: 68, elev: -6, sweep: 16, rays: 10 };
    }
    if (f.caudal.type === 'forked' || f.caudal.type === 'lunate') {
      f.caudal = { ...f.caudal, type: 'hypo', up: 0.44, lenUp: undefined, lenDn: undefined };
    }
    notes.push({ icon: '✈', title: 'Gliding wings', text: 'Enormous cambered pectoral wings open wide: chased from below, the fish launches and glides above the waves.' });
  } else if (f.pec && (plan === 'benthic' || plan === 'armored' || plan === 'abyssalMaw') && chance(r, 0.12 + 0.16 * wild)) {
    f.pec = { ...f.pec, shape: 'lobe', foil: 0.9, len: r4(f.pec.len * 0.88), elev: -34, splay: 56, row: 0.5 };
    notes.push({ icon: '✋', title: 'Walking fins', text: 'Stout, muscular pectoral lobes plant on the substrate like hands — the fish walks as deftly as it swims.' });
  } else if (f.pec && still && !['shark', 'ray', 'seahorse', 'sunfish', 'pike'].includes(plan) && chance(r, 0.08 + 0.13 * wild)) {
    f.pec = { ...f.pec, shape: 'fan', len: r4(clamp(f.pec.len * range(r, 1.45, 1.95), 0.10, 0.30)), incise: r4(range(r, 0.28, 0.42)), splay: 54, elev: -12, rays: 14 };
    notes.push({ icon: '❋', title: 'Fan pectorals', text: 'Broad, scalloped pectoral fans herd prey into crevices and stabilise hovering.' });
  }
  if (f.pel && !['shark', 'ray', 'flatfish', 'seahorse', 'sunfish'].includes(plan) && chance(r, 0.05 + 0.07 * wild)) {
    f.pel = { ...f.pel, shape: 'thread', len: r4(clamp(f.pel.len * range(r, 2.1, 3.2), 0.09, 0.44)), base: r4(f.pel.base * 0.45) };
    notes.push({ icon: '〰', title: 'Feeler pelvics', text: 'The pelvic fins are reduced to long taste-bud threads that probe ahead of the fish.' });
  }

  // 4 ── head and body signatures
  if (plan === 'shark' && !sp.rostrum && !b.wbumps && chance(r, 0.15 + 0.15 * wild)) {
    b.wbumps = [[0.035, r4(range(r, 0.09, 0.13)), 0.026]];
    notes.push({ icon: '⊤', title: 'Cephalofoil', text: 'The head is flattened into a hammer: eyes at the wing tips, a wide array of electroreceptors between them.' });
  } else if (plan === 'shark' && !sp.rostrum && chance(r, 0.07 + 0.1 * wild)) {
    sp.rostrum = { kind: 'saw', len: r4(range(r, 0.18, 0.28)), r: 0.024, flat: 0.75 };
    notes.push({ icon: '⫘', title: 'Saw rostrum', text: 'A flat, toothed blade projects from the snout to slash through schools and rake the sand.' });
  }
  if (plan === 'pike' && !sp.rostrum && H.id === 'pelagic' && chance(r, 0.06 + 0.08 * wild)) {
    sp.rostrum = { kind: 'bill', len: r4(range(r, 0.12, 0.19)), r: 0.015 };
    notes.push({ icon: '➶', title: 'Spear bill', text: 'The upper jaw runs on into a slender bill for slashing small fishes near the surface.' });
  }
  return sp;
}
