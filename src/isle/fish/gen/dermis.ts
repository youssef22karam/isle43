// ─────────────────────────────────────────────────────────────────────────────
//  DERMAL KITS · which de-novo fishes grow skin outgrowths, and which ones.
//  Real fishes grow cirri, flaps, papillae, tubercles and prickles for a reason; each kit below is one of those
//  reasons, gated by construction, diet and water, and parameterised continuously so no two specimens match:
//   · rock mimicry      – stonefishes, scorpionfishes: papillae + ragged flaps + fringed lips + brow cirri
//   · brow tentacles    – blennies, sculpins: a branched tentacle pair above the eyes (+ nape filaments)
//   · puffer prickles   – pufferfishes: fine spinules lying back over the belly and flanks
//   · ring armour       – seahorses, pipefishes: tubercle ridges on bony rings, often with cirri
//   · lumpfish knobs    – lumpsuckers: rows of large blunt tubercles in cold rocky water
//   · abyssal filaments – deep anglerfishes: fine sensory skin filaments on soft, loose skin
//   · dermal lobes      – wobbegong-like benthic sharks: a fringe of branched lobes around the mouth
// ─────────────────────────────────────────────────────────────────────────────
import type { Species, TagField, TagForm } from '../engine/types';
import type { Habitat } from './habitats';
import type { Plan } from './genesis';
import type { Niche } from './lineages';
import type { Note } from './adapt';
import { chance, clamp, hashSeed, irange, makeRng, pick, r4, range, type Rnd } from './util';

const hex = (c: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return [128, 128, 128];
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const shade = (c: string, k: number, toward = 255) => '#' + hex(c).map((x) => Math.round(clamp(x + (toward - x) * k, 0, 255)).toString(16).padStart(2, '0')).join('');

export const KIT_NAMES = ['rock mimicry', 'brow tentacles', 'puffer prickles', 'ring armour', 'lumpfish knobs', 'abyssal filaments', 'dermal lobes', 'nasal cirri', 'lateral lappets'] as const;

export function growDermis(sp0: Species, plan: Plan, niche: Niche, H: Habitat, r: Rnd, novelty: number, notes: Note[]): Species {
  const wild = clamp((novelty - 0.25) / 0.75, 0, 1);
  const id = H.id;
  const shallowRock = ['reef', 'kelp', 'rocky', 'seagrass', 'estuary', 'sandflat', 'polar'].includes(id);
  const deep = ['twilight', 'abyss', 'hadal'].includes(id);
  const benthic = plan === 'benthic' || plan === 'flatfish' || plan === 'abyssalMaw' || plan === 'armored';
  const ambush = niche === 'ambush' || niche === 'cryptic' || niche === 'lure';
  const top = sp0.color.top, side = sp0.color.side;
  const tags: TagField[] = [];
  const say = (icon: string, title: string, text: string) => notes.push({ icon, title, text });
  let kits = 0;
  // anatomical detail of the kits is drawn from its own stream, so body, fins and livery of a seed are unchanged
  const q: Rnd = makeRng(hashSeed('dermis', id, plan, niche, Math.round(sp0.HL * 1e5), Math.round(sp0.body.D * 1e5), Math.round(sp0.eye.s * 1e5)));
  const FORMS: TagForm[] = ['antler', 'pinnate', 'palmate', 'bifid', 'tuft'];
  const jawed = sp0.mouth.kind !== 'tube' && sp0.mouth.kind !== 'disc' && sp0.mouth.kind !== 'none';
  /** tufted cirrus on the rim of each anterior nostril (blennies, scorpionfishes, sculpins) */
  const nasal = (len: number) => tags.push({ kind: 'cirrus', n: 2, len: r4(len), site: 'nasal', form: pick(q, ['tuft', 'bifid', 'palmate'] as TagForm[]), branch: r4(range(q, 0.3, 0.8)), lean: r4(range(q, -8, 6)), curl: 0.06, flat: 0.5, sym: true, jitter: 0.1 });
  /** mental cirri: a paired row of small barbel-like skin tabs under the chin */
  const chin = (n: number, len: number) => { if (jawed) tags.push({ kind: chance(q, 0.6) ? 'cirrus' : 'flap', n, len: r4(len), site: 'chin', form: pick(q, ['bifid', 'antler', 'tuft'] as TagForm[]), branch: r4(range(q, 0.2, 0.6)), lean: r4(range(q, 8, 26)), fringe: 0.6, flat: 0.6, sym: true, jitter: 0.3 }); };
  const sp: Species = { ...sp0, skin: { ...sp0.skin } };

  // rock mimicry
  if (kits < 2 && shallowRock && ambush && (plan === 'benthic' || (plan === 'perch' && niche === 'ambush')) && chance(r, 0.45 + 0.3 * wild)) {
    tags.push({ kind: 'wart', n: Math.round(irange(r, 90, 240) * 2.2), len: r4(range(r, 0.008, 0.013) * 0.66), site: 'body', clump: r4(range(r, 0.35, 0.7)), jitter: 0.7, fringe: r4(range(r, 0.3, 0.6)) });
    tags.push({ kind: 'flap', n: Math.round(irange(r, 12, 44) * 0.6), len: r4(range(r, 0.02, 0.04) * 0.72), site: 'body', fringe: r4(range(r, 0.5, 0.85)), clump: r4(range(r, 0.4, 0.7)), band: shade(top, 0.3, 0), jitter: 0.5 });
    if (chance(r, 0.65)) tags.push({ kind: 'flap', n: irange(r, 8, 16), len: r4(range(r, 0.016, 0.028)), site: 'jaw', fringe: 0.8, flat: 0.7 });
    if (chance(r, 0.55)) tags.push({ kind: 'cirrus', n: 2, len: r4(range(r, 0.025, 0.045) + 0 * irange(r, 2, 6)), site: 'brow', branch: r4(range(r, 0.3, 0.8)), form: pick(q, FORMS), sym: true, lean: r4(range(q, -4, 12)) });
    if (chance(q, 0.6)) nasal(range(q, 0.012, 0.02));
    if (chance(q, 0.5)) chin(irange(q, 6, 12), range(q, 0.012, 0.022));
    if (chance(q, 0.55)) tags.push({ kind: 'flap', n: irange(q, 10, 22), len: r4(range(q, 0.014, 0.024)), site: 'lateral', fringe: r4(range(q, 0.5, 0.85)), flat: 0.8, lean: r4(range(q, 18, 34)), jitter: 0.35, sym: true });
    if (chance(q, 0.45)) tags.push({ kind: 'flap', n: irange(q, 6, 10), len: r4(range(q, 0.012, 0.022)), site: 'preop', fringe: 0.7, lean: r4(range(q, 30, 48)), jitter: 0.3, sym: true });
    sp.skin = { ...sp.skin, kind: 'warty', scales: 0, bump: Math.max(sp.skin.bump, 1.2) };
    say('⛰', 'Living rock', 'The skin is drawn out into papillae, ragged flaps and fringed lips: an ambusher that is indistinguishable from encrusted stone until it strikes.');
    kits++;
  }
  // brow tentacles
  if (kits < 2 && ['rocky', 'reef', 'kelp', 'stream', 'estuary', 'polar', 'lake'].includes(id) && (plan === 'benthic' || plan === 'serpent' || plan === 'perch') && sp.eye.d > 0 && !tags.some((t) => t.site === 'brow') && chance(r, 0.24 + 0.2 * wild + (plan === 'benthic' ? 0.16 : 0))) {
    const branched = chance(r, 0.7);
    tags.push({ kind: branched ? 'cirrus' : 'flap', n: 2, len: r4(range(r, 0.04, 0.085)), site: 'brow', sym: true, branch: branched ? r4(range(r, 0.35, 0.95)) : 0, form: branched ? pick(q, FORMS) : undefined, flat: branched ? undefined : 0.55, lean: r4(range(r, -6, 12)), curl: 0.08, fringe: 0.4, c: shade(side, 0.25), band: chance(q, 0.5) ? shade(top, 0.35, 0) : undefined });
    if (chance(q, 0.6)) nasal(range(q, 0.01, 0.018));
    if (chance(q, 0.25)) chin(irange(q, 2, 6), range(q, 0.01, 0.018));
    if (chance(r, 0.4)) tags.push({ kind: 'cirrus', n: irange(r, 2, 6), len: r4(range(r, 0.015, 0.025)), site: 'nape', form: 'tuft', branch: 0.45, s0: sp.HL * 0.8, s1: sp.HL * 1.1, h0: 0.04, h1: 0.16, sym: true });
    say('ψ', 'Brow tentacles', `A ${branched ? 'branched' : 'leaf-like'} skin tentacle stands above each eye, breaking up the outline of the head as the fish watches from its crevice.`);
    kits++;
  }
  // puffer prickles
  if (kits < 2 && plan === 'armored' && (sp.body.sq ?? 2.2) < 2.8 && !sp.spines && ['crusher', 'picker', 'grazer', 'planktivore'].includes(niche) && chance(r, 0.45 + 0.25 * wild)) {
    const belly = chance(r, 0.55);
    tags.push({ kind: 'prickle', n: irange(r, 60, 170), len: r4(range(r, 0.013, 0.026)), site: belly ? 'belly' : 'body', lean: r4(range(r, 60, 70)), jitter: 0.35, c: shade(sp.color.belly, 0.4) });
    say('✳', 'Dermal prickles', `Fine spinules lie back along the ${belly ? 'belly' : 'whole body'}; when the fish gulps water and inflates, they stand erect.`);
    kits++;
  }
  // ring armour (seahorse / pipefish)
  if (kits < 2 && (plan === 'seahorse' || sp.swim.mode === 'syngnathiform')) {
    tags.push({ kind: 'tubercle', n: irange(r, 14, 24), len: r4(range(r, 0.008, 0.013)), rows: [0.16, 0.5, 0.84], s0: 0.2, s1: 0.97, r: 0.7, jitter: 0.2 });
    if (chance(r, 0.55)) tags.push({ kind: 'cirrus', n: irange(r, 8, 22), len: r4(range(r, 0.02, 0.035)), site: 'body', branch: r4(range(r, 0.5, 0.9)), form: pick(q, ['antler', 'bifid', 'pinnate'] as TagForm[]), clump: 0.3, c: shade(side, 0.35) });
    sp.skin = { ...sp.skin, kind: 'bony', scales: 0 };
    say('⌗', 'Ring armour', 'The body is encased in bony rings whose ridges carry rows of tubercles — the armour of seahorses and pipefishes.');
    kits++;
  }
  // lumpfish knobs
  if (kits < 2 && ['polar', 'rocky', 'kelp'].includes(id) && (plan === 'armored' || plan === 'benthic' || plan === 'sturgeon') && chance(r, 0.2 + 0.18 * wild)) {
    tags.push({ kind: 'tubercle', n: irange(r, 7, 13), len: r4(range(r, 0.018, 0.03)), rows: [0.06, 0.4, 0.74], s0: 0.12, s1: 0.85, r: 0.75, jitter: 0.3 });
    tags.push({ kind: 'wart', n: irange(r, 30, 80) * 2, len: r4(range(r, 0.006, 0.01) * 0.7), site: 'body', clump: 0.3, jitter: 0.6 });
    say('◉', 'Tubercle rows', 'Rows of large, blunt bony tubercles run along the back and flanks, as on a lumpsucker clinging to cold rock.');
    kits++;
  }
  // abyssal filaments
  if (kits < 2 && deep && (plan === 'abyssalMaw' || plan === 'grenadier' || plan === 'armored') && chance(r, 0.32 + 0.2 * wild)) {
    tags.push({ kind: 'filament', n: irange(r, 14, 46), len: r4(range(r, 0.02, 0.045)), site: 'body', curl: 0.45, jitter: 0.5 });
    if (chance(r, 0.4)) tags.push({ kind: 'wart', n: irange(r, 20, 60) * 2, len: r4(range(r, 0.005, 0.009) * 0.7), site: 'body', jitter: 0.6 });
    if (chance(q, 0.5)) chin(irange(q, 4, 10), range(q, 0.02, 0.04));
    say('⁂', 'Sensory filaments', 'Fine skin filaments, each a lateral-line organ on a stalk, feel the faintest water movement in the dark.');
    kits++;
  }
  // dermal lobes of benthic sharks
  if (kits < 2 && plan === 'shark' && ['reef', 'sandflat', 'kelp', 'rocky'].includes(id) && (niche === 'ambush' || niche === 'benthivore') && chance(r, 0.3 + 0.2 * wild)) {
    tags.push({ kind: 'cirrus', n: irange(r, 10, 18), len: r4(range(r, 0.02, 0.035)), site: 'jaw', branch: r4(range(r, 0.4, 0.9)), form: pick(q, ['palmate', 'antler', 'bifid'] as TagForm[]), flat: 0.6, fringe: 0.6 });
    if (chance(q, 0.6)) nasal(range(q, 0.016, 0.026));
    say('≋', 'Dermal lobes', 'A beard of branched skin lobes fringes the mouth and breaks up the outline of the head — a carpet shark lying in wait.');
    kits++;
  }
  // nasal & orbital cirri: the small, easily overlooked skin tabs most bottom-living reef and rock fishes carry
  if (kits === 0 && !tags.length && sp.eye.d > 0 && sp0.plan === 'fish' && ['perch', 'benthic', 'serpent'].includes(plan) && ['reef', 'rocky', 'kelp', 'seagrass', 'estuary', 'sandflat'].includes(id) && (benthic || ambush || niche === 'crevice' || niche === 'picker' || niche === 'grazer') && chance(q, 0.3 + 0.2 * wild)) {
    nasal(range(q, 0.009, 0.016));
    if (chance(q, 0.55)) tags.push({ kind: 'cirrus', n: 2, len: r4(range(q, 0.014, 0.03)), site: 'brow', form: pick(q, FORMS), branch: r4(range(q, 0.3, 0.8)), sym: true, lean: r4(range(q, -4, 10)), curl: 0.06, band: chance(q, 0.4) ? shade(top, 0.35, 0) : undefined });
    if (chance(q, 0.3)) tags.push({ kind: 'cirrus', n: irange(q, 2, 6), len: r4(range(q, 0.008, 0.014)), site: 'nape', form: 'tuft', branch: 0.4, s0: sp.HL * 0.8, s1: sp.HL * 1.1, h0: 0.04, h1: 0.16, sym: true });
    say('ψ', 'Nasal & orbital cirri', 'Small fringed skin tabs stand on the nostril rims and above the eyes — sensory, and just enough to blur the outline of the head.');
    kits++;
  }
  // lateral-line lappets on an otherwise plain cryptic fish (scorpionfishes carry them even without warts)
  if (kits < 2 && !tags.some((t) => t.site === 'lateral') && sp0.plan === 'fish' && shallowRock && ambush && ['perch', 'benthic'].includes(plan) && chance(q, 0.22 + 0.15 * wild)) {
    tags.push({ kind: 'flap', n: irange(q, 10, 20), len: r4(range(q, 0.012, 0.022)), site: 'lateral', fringe: r4(range(q, 0.5, 0.85)), flat: 0.8, lean: r4(range(q, 18, 34)), jitter: 0.35, sym: true });
    if (chance(q, 0.5)) chin(irange(q, 4, 8), range(q, 0.01, 0.02));
    say('≈', 'Lateral-line lappets', 'A row of small fringed skin flaps stands on the pored scales of the lateral line and softens the contour of the flank.');
    kits++;
  }
  if (tags.length) sp.tags = [...(sp.tags ?? []), ...tags];
  return sp;
}
