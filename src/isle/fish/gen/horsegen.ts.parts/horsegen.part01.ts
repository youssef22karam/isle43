// ─────────────────────────────────────────────────────────────────────────────
//  SEAHORSE & SEADRAGON GENOMES — ultra-varied, open-ended procedural synthesis.
//  17 living & dreamlike Syngnathidae archetypes with continuous anatomical,
//  dermal-tag, coronet, spine-profile, fin-shape and chromatic morphogenesis:
//   classic · thorny · maned · jewel · leafy · weedy · ribbon · ruby · pygmy ·
//   potbelly · crowned · zebra · hedgehog · sargassum · harlequin · seraph ·
//   gorgonian.
//  Every continuous gene, pattern frequency, tag style, spine profile and
//  chromatic harmony is drawn from the specimen seed so no two animals match.
// ─────────────────────────────────────────────────────────────────────────────
import type { HorseGenome, LeafStyle, Species } from '../engine/types';
import type { Note } from './adapt';
import type { Ornamental } from './ornamental';
import { chance, clamp, colorWord, darker, hsl, irange, lighter, mix, pick, r4, range, wpick, type Rnd } from './util';

type Form =
  | 'classic' | 'thorny' | 'maned' | 'jewel' | 'leafy' | 'weedy' | 'ribbon' | 'ruby'
  | 'pygmy' | 'potbelly' | 'crowned' | 'zebra' | 'hedgehog'
  | 'sargassum' | 'harlequin' | 'seraph' | 'gorgonian';

const FORM_W: Record<Form, number> = {
  classic: 0.72, thorny: 0.95, maned: 1.25, jewel: 1.45, leafy: 1.45, weedy: 1.1, ribbon: 0.55, ruby: 0.65,
  pygmy: 0.65, potbelly: 0.65, crowned: 0.8, zebra: 0.58, hedgehog: 0.95,
  sargassum: 1.05, harlequin: 0.85, seraph: 0.95, gorgonian: 0.85,
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

interface Look {
  ramp: string[]; back: number; belly: string; ring: string; knob: string; tip: string; spot: string; spot2: string; line: string;
  fin: [string, string, string]; iris: string; iris2: string; glow: number; iri: number;
  rayCols?: [string, string, string]; orbit?: string; snoutTip?: string; chest?: { c: string; n: number; w: number }; leafA?: string; leafB?: string;
}

function look(r: Rnd, form: Form): Look {
  const iris = () => pick(r, ['#e8b030', '#d84a20', '#f0d060', '#c8d8e0', '#e07040', '#54c8e8', '#f07090']);
  switch (form) {
    case 'jewel': {
      const scheme = wpick(r, { sunset: 1.5, ultraviolet: 1.1, lagoon: 0.9, ember: 0.9, candy: 0.9, aurora: 1.0, opal: 0.8, reef: 1.1, coral: 1.0 });
      const q = range(r, -22, 22);
      const ramp = scheme === 'sunset' ? [hsl(318 + q, 0.86, 0.58), hsl(24 + q, 0.95, 0.55), hsl(38 + q, 0.96, 0.55), hsl(328 + q, 0.84, 0.54)]
        : scheme === 'ultraviolet' ? [hsl(282 + q, 0.82, 0.56), hsl(318 + q, 0.85, 0.56), hsl(252 + q, 0.78, 0.52), hsl(190 + q, 0.86, 0.50)]
        : scheme === 'lagoon' ? [hsl(176 + q, 0.82, 0.48), hsl(116 + q, 0.76, 0.48), hsl(50 + q, 0.95, 0.54), hsl(22 + q, 0.90, 0.52)]
        : scheme === 'ember' ? [hsl(8 + q, 0.92, 0.52), hsl(28 + q, 0.95, 0.55), hsl(48 + q, 0.98, 0.58), hsl(346 + q, 0.86, 0.48)]
        : scheme === 'aurora' ? [hsl(150 + q, 0.82, 0.48), hsl(185 + q, 0.86, 0.50), hsl(265 + q, 0.78, 0.55), hsl(315 + q, 0.85, 0.56)]
        : scheme === 'opal' ? [hsl(200 + q, 0.58, 0.76), hsl(320 + q, 0.62, 0.74), hsl(48 + q, 0.72, 0.72), hsl(170 + q, 0.58, 0.70)]
        : scheme === 'coral' ? [hsl(338 + q, 0.90, 0.58), hsl(18 + q, 0.96, 0.55), hsl(35 + q, 0.96, 0.54), hsl(298 + q, 0.82, 0.54)]
        : scheme === 'reef' ? [hsl(300 + q, 0.86, 0.58), hsl(20 + q, 0.95, 0.56), hsl(36 + q, 0.98, 0.55), hsl(14 + q, 0.92, 0.52)]
        : [hsl(330 + q, 0.90, 0.68), hsl(286 + q, 0.72, 0.64), hsl(196 + q, 0.82, 0.58), hsl(330 + q, 0.86, 0.60)];
      const dh = scheme === 'lagoon' ? range(r, 285, 325) : range(r, 178, 208);
      return {
        ramp, back: range(r, 0.04, 0.22), belly: lighter(ramp[1], 0.3), ring: darker(ramp[2], 0.35),
        knob: hsl(range(r, 250, 305), 0.95, 0.62), tip: hsl(range(r, 295, 335), 0.95, 0.66),
        spot: hsl(dh, 1, 0.60), spot2: hsl(dh + 28, 0.95, 0.80), line: hsl(range(r, 195, 228), 0.95, 0.66),
        fin: [hsl(52, 1, 0.68), hsl(range(r, 95, 145), 0.92, 0.54), hsl(range(r, 205, 238), 0.95, 0.58)],
        rayCols: [hsl(range(r, 45, 58), 1, 0.60), hsl(range(r, 100, 145), 0.95, 0.52), hsl(range(r, 200, 234), 1, 0.58)],
        iris: pick(r, ['#f2c94c', '#9be15d', '#56ccf2', '#ff8ad8']), iris2: '#fff6c8',
        orbit: hsl(range(r, 295, 330), 0.9, 0.64), glow: range(r, 0.52, 0.96), iri: range(r, 0.45, 0.90),
      };
    }
    case 'maned': {
      const k = wpick(r, { crimson: 2.3, maroon: 1.1, rust: 0.8, gold: 0.7, olive: 0.6, plum: 0.5 });
      const H = k === 'crimson' ? range(r, 352, 368) : k === 'maroon' ? range(r, 334, 350) : k === 'rust' ? range(r, 10, 24) : k === 'gold' ? range(r, 30, 44) : k === 'olive' ? range(r, 58, 82) : range(r, 274, 298);
      const ramp = [hsl(H, 0.76, 0.38), hsl(H - 6, 0.78, 0.32), hsl(H - 10, 0.72, 0.27), hsl(H - 14, 0.68, 0.31)];
      return {
        ramp, back: range(r, 0.28, 0.58), belly: hsl(H + 10, 0.64, 0.48), ring: darker(ramp[1], 0.42),
        knob: hsl(H + 12, 0.58, 0.74), tip: hsl(H + 16, 0.58, 0.86),
        spot: '#fff3ea', spot2: hsl(H + 12, 0.62, 0.80), line: hsl(H + 14, 0.58, 0.84),
        fin: [hsl(H + 12, 0.42, 0.82), hsl(H, 0.52, 0.62), hsl(H - 8, 0.62, 0.44)],
        iris: iris(), iris2: '#fff2b0', glow: 0, iri: range(r, 0.05, 0.16),
      };
    }
    case 'sargassum': {
      const k = wpick(r, { amber: 1.4, kelp: 1.2, moss: 1.0, rust: 0.7 });
      const H = k === 'amber' ? range(r, 32, 46) : k === 'kelp' ? range(r, 54, 76) : k === 'moss' ? range(r, 82, 110) : range(r, 16, 30);
      const ramp = [hsl(H + 6, 0.74, 0.48), hsl(H, 0.70, 0.40), hsl(H - 8, 0.66, 0.34), hsl(H - 14, 0.62, 0.30)];
      return {
        ramp, back: range(r, 0.22, 0.48), belly: hsl(H + 10, 0.68, 0.58), ring: darker(ramp[2], 0.48),
        knob: hsl(H + 14, 0.72, 0.66), tip: hsl(H + 20, 0.65, 0.78),
        spot: '#f9f0d4', spot2: hsl(H + 16, 0.75, 0.72), line: '#f5e8c4',
        fin: [hsl(H + 12, 0.55, 0.76), hsl(H + 4, 0.64, 0.56), hsl(H - 8, 0.68, 0.38)],
        iris: '#e8a828', iris2: '#fff4c0', glow: 0, iri: range(r, 0.06, 0.16),
      };
    }
    case 'harlequin': {
      const k = wpick(r, { mandarin: 1.2, tiger: 1.1, reef: 1.0, royal: 0.9 });
      const H = k === 'mandarin' ? range(r, 18, 34) : k === 'tiger' ? range(r, 38, 54) : k === 'reef' ? range(r, 178, 206) : range(r, 255, 290);
      const comp = (H + 180 + range(r, -25, 25)) % 360;
      const ramp = [hsl(H, 0.88, 0.52), hsl(H - 8, 0.86, 0.46), hsl(H - 16, 0.82, 0.42)];
      return {
        ramp, back: range(r, 0.16, 0.36), belly: lighter(ramp[0], 0.30), ring: hsl(comp, 0.85, 0.24),
        knob: hsl(comp, 0.92, 0.58), tip: hsl(comp, 0.95, 0.66),
        spot: hsl(comp, 0.95, 0.62), spot2: '#fff8e8', line: hsl(comp, 0.88, 0.72),
        fin: [hsl(H + 14, 0.85, 0.66), hsl(comp, 0.88, 0.54), darker(hsl(comp, 0.85, 0.42), 0.35)],
        rayCols: [hsl(H, 0.95, 0.62), hsl((H + 60) % 360, 0.92, 0.58), hsl(comp, 0.95, 0.58)],
        iris: iris(), iris2: '#fff6cc', glow: range(r, 0.08, 0.32), iri: range(r, 0.32, 0.68),
      };
    }
    case 'seraph': {
      const k = wpick(r, { pearl: 1.2, azure: 1.1, sakura: 1.0, gold: 1.0, amethyst: 0.9 });
      const H = k === 'pearl' ? range(r, 185, 220) : k === 'azure' ? range(r, 196, 224) : k === 'sakura' ? range(r, 330, 355) : k === 'gold' ? range(r, 38, 52) : range(r, 268, 296);
      const S = k === 'pearl' ? 0.45 : 0.78, L0 = k === 'pearl' ? 0.76 : k === 'sakura' ? 0.72 : 0.58;
      const ramp = [hsl(H, S, L0), hsl(H + 14, S * 0.95, L0 - 0.06), hsl(H + 28, S * 0.9, L0 - 0.10)];
      const accent = hsl(H + pick(r, [40, -40, 150]), 0.92, 0.68);
      return {
        ramp, back: range(r, 0.06, 0.22), belly: lighter(ramp[0], 0.35), ring: darker(ramp[1], 0.32),
        knob: accent, tip: lighter(accent, 0.45), spot: '#ffffff', spot2: accent, line: lighter(ramp[0], 0.55),
        fin: [lighter(ramp[0], 0.4), accent, hsl(H + 55, 0.9, 0.62)],
        rayCols: [lighter(ramp[0], 0.35), accent, hsl(H - 35, 0.92, 0.64)],
        iris: '#56ccf2', iris2: '#ffffff', orbit: accent, glow: range(r, 0.18, 0.48), iri: range(r, 0.55, 0.92),
      };
    }
    case 'gorgonian': {
      const k = wpick(r, { pink: 1.3, saffron: 1.1, lavender: 0.9, peach: 1.0, crimson: 0.8 });
      const H = k === 'pink' ? range(r, 322, 346) : k === 'saffron' ? range(r, 34, 50) : k === 'lavender' ? range(r, 272, 300) : k === 'peach' ? range(r, 12, 26) : range(r, 348, 364);
      const ramp = [hsl(H, 0.62, 0.68), hsl(H - 6, 0.60, 0.62), hsl(H - 12, 0.56, 0.56)];
      const polyp = hsl(H + pick(r, [18, -18, 32]), 0.88, 0.50);
      return {
        ramp, back: range(r, 0.06, 0.20), belly: lighter(ramp[0], 0.28), ring: darker(ramp[1], 0.24),
        knob: polyp, tip: lighter(polyp, 0.35), spot: lighter(ramp[0], 0.62), spot2: '#ffffff', line: lighter(ramp[0], 0.52),
        fin: [lighter(ramp[0], 0.45), ramp[1], polyp], iris: '#f0b840', iris2: '#fff4c0', glow: range(r, 0, 0.15), iri: range(r, 0.12, 0.32),
      };
    }
    case 'thorny': {
      const H = pick(r, [range(r, 40, 54), range(r, 14, 28), range(r, 354, 366), range(r, 88, 130), range(r, 262, 292)]);
      const ramp = [hsl(H, 0.82, 0.54), hsl(H - 8, 0.80, 0.47), hsl(H - 16, 0.76, 0.41)];
      return {
        ramp, back: range(r, 0.2, 0.55), belly: lighter(ramp[0], 0.35), ring: darker(ramp[2], 0.45),
        knob: lighter(ramp[0], 0.4), tip: chance(r, 0.5) ? darker(ramp[2], 0.6) : lighter(ramp[0], 0.7),
        spot: lighter(ramp[0], 0.75), spot2: '#ffffff', line: lighter(ramp[0], 0.6),
        fin: [lighter(ramp[0], 0.55), ramp[1], darker(ramp[2], 0.3)], iris: iris(), iris2: '#fff2b0', glow: 0, iri: range(r, 0.06, 0.20),
      };
    }
    case 'leafy': {
      // Both classic golden-olive Phycodurus (Image 7) AND rose-magenta brooding morphs (Image 6)!
      const morph = wpick(r, { gold: 1.5, rose: 1.1, emerald: 0.7 });
      const H = morph === 'rose' ? range(r, 346, 366) : morph === 'emerald' ? range(r, 78, 108) : range(r, 28, 44);
      const ramp = morph === 'rose'
        ? [hsl(H + 14, 0.80, 0.58), hsl(H, 0.76, 0.52), hsl(H - 8, 0.70, 0.44), hsl(H - 16, 0.64, 0.40)]
        : morph === 'emerald'
          ? [hsl(H + 8, 0.72, 0.46), hsl(H, 0.74, 0.40), hsl(H - 10, 0.68, 0.36), hsl(H - 18, 0.62, 0.32)]
          : [hsl(H + 10, 0.90, 0.56), hsl(H, 0.92, 0.50), hsl(H - 8, 0.84, 0.44), hsl(H - 14, 0.74, 0.38)];
      const leafA = morph === 'rose' ? hsl(range(r, 310, 342), 0.52, 0.38) : morph === 'emerald' ? hsl(range(r, 95, 132), 0.64, 0.38) : hsl(range(r, 56, 86), 0.68, 0.40);
      const leafB = morph === 'rose' ? hsl(range(r, 332, 360), 0.62, 0.58) : morph === 'emerald' ? hsl(range(r, 64, 92), 0.72, 0.52) : hsl(range(r, 36, 54), 0.82, 0.54);
      return {
        ramp, back: range(r, 0.1, 0.32), belly: lighter(ramp[0], 0.3), ring: darker(ramp[2], 0.4),
        knob: lighter(ramp[0], 0.45), tip: lighter(ramp[1], 0.52),
        spot: lighter(ramp[0], 0.7), spot2: '#fff8e8',
        line: morph === 'rose' ? '#ffdbe8' : chance(r, 0.45) ? '#f8f0d8' : hsl(range(r, 260, 292), 0.42, 0.82),
        fin: [lighter(ramp[0], 0.6), lighter(ramp[1], 0.3), ramp[2]],
        iris: pick(r, ['#e05a28', '#d84a20', '#f08030']), iris2: '#ffd27a', glow: 0, iri: range(r, 0.10, 0.24), leafA, leafB,
      };
    }
    case 'weedy': {
      const ramp = [hsl(range(r, 48, 56), 0.92, 0.56), hsl(range(r, 32, 40), 0.92, 0.52), hsl(range(r, 8, 18), 0.86, 0.48), hsl(range(r, 348, 358), 0.76, 0.42)];
      return {
        ramp, back: range(r, 0.15, 0.4), belly: hsl(range(r, 40, 52), 0.85, 0.62), ring: darker(ramp[2], 0.45),
        knob: hsl(50, 0.95, 0.66), tip: hsl(50, 0.95, 0.7),
        spot: hsl(range(r, 46, 56), 1, 0.66), spot2: '#fffbe0',
        line: chance(r, 0.6) ? hsl(range(r, 215, 250), 0.85, 0.62) : hsl(50, 0.9, 0.72),
        fin: [hsl(48, 0.6, 0.8), hsl(30, 0.7, 0.62), hsl(12, 0.75, 0.5)],
        iris: '#f0b030', iris2: '#fff2b0', glow: 0, iri: range(r, 0.12, 0.28),
        snoutTip: hsl(range(r, 48, 58), 0.95, 0.62),
        chest: { c: hsl(range(r, 210, 236), 0.9, 0.56), n: irange(r, 3, 4), w: r4(range(r, 0.8, 1.2)) },
        leafA: hsl(range(r, 325, 350), 0.62, 0.38), leafB: hsl(range(r, 15, 40), 0.76, 0.52),
      };
    }
    case 'ruby': {
      const H = range(r, 344, 360);
      const ramp = [hsl(H + 4, 0.88, 0.46), hsl(H, 0.86, 0.38), hsl(H - 6, 0.82, 0.32), hsl(H - 12, 0.78, 0.28)];
      return {
        ramp, back: range(r, 0.18, 0.36), belly: hsl(H + 10, 0.82, 0.56), ring: darker(ramp[2], 0.46),
        knob: hsl(H + 14, 0.90, 0.68), tip: '#ffb8cc',
        spot: '#ff96b4', spot2: '#ffe4ec', line: '#ffb0c8',
        fin: ['#ff9ab8', ramp[0], darker(ramp[2], 0.3)],
        iris: '#ff7050', iris2: '#ffe0a0', glow: range(r, 0.05, 0.18), iri: range(r, 0.22, 0.44),
        leafA: hsl(H - 10, 0.72, 0.34), leafB: hsl(H + 8, 0.82, 0.50),
      };
    }
    case 'pygmy': {
      const yellow = chance(r, 0.35), H = yellow ? range(r, 44, 56) : range(r, 315, 345);
      const ramp = [hsl(H, yellow ? 0.68 : 0.52, 0.72), hsl(H - 6, yellow ? 0.62 : 0.48, 0.66), hsl(H - 10, 0.46, 0.62)];
      const kn = yellow ? hsl(range(r, 20, 36), 0.88, 0.54) : hsl(range(r, 345, 362), 0.84, 0.50);
      return { ramp, back: range(r, 0.05, 0.2), belly: lighter(ramp[0], 0.25), ring: darker(ramp[1], 0.2), knob: kn, tip: kn, spot: lighter(ramp[0], 0.6), spot2: '#ffffff', line: lighter(ramp[0], 0.5), fin: [lighter(ramp[0], 0.5), ramp[1], kn], iris: '#e8b030', iris2: '#fff2b0', glow: 0, iri: range(r, 0.06, 0.16) };
    }
    case 'potbelly': {
      const H = range(r, 28, 52), ramp = [hsl(H, 0.64, 0.56), hsl(H - 6, 0.58, 0.46), hsl(H - 10, 0.52, 0.38)];
      return { ramp, back: range(r, 0.3, 0.6), belly: lighter(ramp[0], 0.35), ring: darker(ramp[2], 0.5), knob: lighter(ramp[0], 0.4), tip: lighter(ramp[0], 0.6), spot: darker(ramp[1], 0.55), spot2: darker(ramp[0], 0.45), line: lighter(ramp[0], 0.55), fin: [lighter(ramp[0], 0.6), ramp[1], darker(ramp[2], 0.3)], iris: iris(), iris2: '#fff2b0', glow: 0, iri: range(r, 0.04, 0.14) };
    }
    case 'zebra': {
      const cream = pick(r, ['#f6f2e6', '#f2ece0', '#eef2f4']), ink = pick(r, ['#141418', '#1c1410', '#101820']);
      return { ramp: [cream, mix(cream, '#e8dcc8', 0.4), mix(cream, '#d8ccb8', 0.5)], back: 0.1, belly: '#fbf8f0', ring: ink, knob: cream, tip: ink, spot: cream, spot2: '#ffffff', line: ink, fin: ['#f4f0e8', '#d8d0c4', '#2a2420'], iris: '#c8a040', iris2: '#fff2b0', glow: 0, iri: range(r, 0.06, 0.18) };
    }
    case 'hedgehog': {
      const H = pick(r, [range(r, 350, 366), range(r, 8, 22), range(r, 330, 345), range(r, 22, 34)]);
      const ramp = [hsl(H + 4, 0.72, 0.50), hsl(H, 0.74, 0.42), hsl(H - 6, 0.68, 0.34), hsl(H - 10, 0.62, 0.30)];
      return {
        ramp, back: range(r, 0.25, 0.5), belly: hsl(H + 10, 0.62, 0.60), ring: darker(ramp[2], 0.45),
        knob: hsl(H + 12, 0.58, 0.80), tip: hsl(H + 15, 0.52, 0.90),
        spot: '#fff1ea', spot2: hsl(H + 8, 0.72, 0.78), line: hsl(H + 14, 0.56, 0.86),
        fin: [hsl(H + 10, 0.45, 0.84), hsl(H + 4, 0.55, 0.64), hsl(H - 6, 0.6, 0.44)],
        iris: iris(), iris2: '#fff2b0', glow: 0, iri: range(r, 0.06, 0.20),
      };
    }
    default: {
      const k = wpick(r, { yellow: 1.3, orange: 1.1, black: 0.8, brown: 0.8, red: 0.7, teal: 0.6, violet: 0.5 });
      const H = k === 'yellow' ? range(r, 44, 56) : k === 'orange' ? range(r, 20, 34) : k === 'black' ? range(r, 200, 260) : k === 'brown' ? range(r, 20, 36) : k === 'red' ? range(r, 352, 366) : k === 'teal' ? range(r, 170, 192) : range(r, 265, 295);
      const S = k === 'black' ? 0.12 : k === 'brown' ? 0.45 : 0.82, Lb = k === 'black' ? 0.16 : k === 'brown' ? 0.36 : 0.52;
      const ramp = [hsl(H, S, Lb + 0.04), hsl(H - 6, S, Lb), hsl(H - 12, S * 0.95, Lb - 0.06)];
      return {
        ramp, back: range(r, 0.15, 0.55), belly: lighter(ramp[0], range(r, 0.25, 0.5)), ring: darker(ramp[2], 0.45),
        knob: lighter(ramp[0], 0.45), tip: lighter(ramp[0], 0.6),
        spot: k === 'black' ? '#f4f0e6' : lighter(ramp[0], 0.7), spot2: '#ffffff', line: k === 'black' ? '#e8e4dc' : lighter(ramp[0], 0.6),
        fin: [lighter(ramp[0], 0.6), lighter(ramp[1], 0.25), ramp[2]], iris: iris(), iris2: '#fff2b0', glow: 0, iri: range(r, 0.06, 0.22),
      };
    }
  }
}

function leafStyle(r: Rnd, arch: LeafStyle['arch'], colA: string, colB: string): LeafStyle {
  return {
    arch,
    lobes: arch === 'paddle' ? (chance(r, 0.65) ? 1 : 2) : arch === 'palmate' ? irange(r, 3, 6) : arch === 'pinnate' ? irange(r, 3, 6) : arch === 'feather' ? irange(r, 3, 5) : 1,
    aspect: r4(arch === 'ribbon' ? range(r, 5.2, 8.8) : arch === 'paddle' ? range(r, 1.8, 2.8) : arch === 'feather' ? range(r, 2.3, 3.3) : range(r, 1.7, 2.9)),
    widest: r4(arch === 'paddle' ? range(r, 0.50, 0.68) : range(r, 0.36, 0.62)),
    point: r4(range(r, 0.1, arch === 'paddle' ? 0.5 : 0.85)),
    scallop: r4(chance(r, 0.78) ? range(r, 0.10, 0.34) : 0.05),
    scallopN: irange(r, 2, 6),
    ruffle: r4(range(r, 0.08, arch === 'ribbon' ? 0.52 : 0.34)),
    cup: r4(range(r, -0.28, 0.38)),
    twist: r4(range(r, -0.75, 0.75) * (arch === 'ribbon' ? 2 : 1)),
    stalk: r4(arch === 'paddle' ? range(r, 0.36, 0.56) : range(r, 0.22, 0.42)),
    stalkR: r4(range(r, 0.014, 0.025)),
    colA, colB,
    edge: darker(colA, range(r, 0.40, 0.68)),
    vein: chance(r, 0.65) ? darker(colA, 0.48) : lighter(colB, 0.38),
    band: chance(r, 0.45) ? lighter(colA, 0.45) : darker(colB, 0.55),
    bands: chance(r, 0.78) ? irange(r, 2, 4) : 0,
  };
}

const HORSE_NAMES: Record<Form, { adj: string[]; noun: string[]; genus: string[]; clade: string }> = {
  classic: { adj: ['Lagoon', 'Slender', 'Smooth', 'Estuary', 'Longsnout'], noun: ['Seahorse'], genus: ['Hippocampus'], clade: 'Seahorses' },
  thorny: { adj: ['Thorny', 'Spiny', 'Bristled', 'Thistle'], noun: ['Seahorse'], genus: ['Hippocampus', 'Acanthocampus'], clade: 'Thorny seahorses' },
  maned: { adj: ['Maned', 'Moss-frilled', 'Shaggy', 'Feathered'], noun: ['Seahorse'], genus: ['Hippocampus'], clade: 'Maned seahorses' },
  jewel: { adj: ['Jewelled', 'Opal', 'Sequin', 'Gem-studded', 'Lotus', 'Prism'], noun: ['Seahorse', 'Sea-pony'], genus: ['Hippocampus', 'Gemmocampus'], clade: 'Jewel seahorses' },
  leafy: { adj: ['Leafy', 'Frond', 'Foliate', 'Glauert’s', 'Kelp'], noun: ['Seadragon'], genus: ['Phycodurus', 'Phyllocampus'], clade: 'Leafy seadragons' },
  weedy: { adj: ['Weedy', 'Paddle', 'Lucas’', 'Common'], noun: ['Seadragon'], genus: ['Phyllopteryx'], clade: 'Weedy seadragons' },
  ribbon: { adj: ['Ribbon', 'Whip', 'Slender', 'Flagtail'], noun: ['Pipehorse', 'Seadragon'], genus: ['Haliichthys', 'Solegnathus'], clade: 'Pipehorses' },
  ruby: { adj: ['Ruby', 'Scarlet', 'Crimson', 'Garnet'], noun: ['Seadragon'], genus: ['Phyllopteryx'], clade: 'Ruby seadragons' },
  pygmy: { adj: ['Pygmy', 'Gorgonian', 'Bargibant’s', 'Coral'], noun: ['Seahorse'], genus: ['Hippocampus'], clade: 'Pygmy seahorses' },
  potbelly: { adj: ['Pot-bellied', 'Big-belly', 'Stately'], noun: ['Seahorse'], genus: ['Hippocampus'], clade: 'Big-belly seahorses' },
  crowned: { adj: ['Crowned', 'Tiara', 'Regal', 'Spired'], noun: ['Seahorse'], genus: ['Hippocampus', 'Coronocampus'], clade: 'Crowned seahorses' },
  zebra: { adj: ['Zebra', 'Banded', 'Barred', 'Tiger'], noun: ['Seahorse'], genus: ['Hippocampus'], clade: 'Zebra seahorses' },
  hedgehog: { adj: ['Hedgehog', 'Frilled', 'Lace-spined', 'Coral-thorn', 'Fringed'], noun: ['Seahorse'], genus: ['Hippocampus', 'Echinocampus'], clade: 'Frilled seahorses' },
  sargassum: { adj: ['Sargassum', 'Kelp-lappet', 'Weed-mimic', 'Driftwood'], noun: ['Seahorse'], genus: ['Hippocampus', 'Sargassocampus'], clade: 'Weed-mimic seahorses' },
  harlequin: { adj: ['Harlequin', 'Mandarin', 'Labyrinth', 'Mosaic'], noun: ['Seahorse'], genus: ['Hippocampus', 'Pictocampus'], clade: 'Harlequin seahorses' },
  seraph: { adj: ['Seraph', 'Sail-fin', 'Plumed', 'Celestial', 'Butterfly-fin'], noun: ['Seahorse', 'Sea-pony'], genus: ['Hippocampus', 'Velicampus'], clade: 'Sail-fin seahorses' },
  gorgonian: { adj: ['Sea-fan', 'Polyp', 'Pontohi', 'Reef-dwarf'], noun: ['Seahorse'], genus: ['Hippocampus'], clade: 'Gorgonian seahorses' },
};
const LATIN_COL: [string, string][] = [['Gold', 'aureus'], ['Amber', 'succineus'], ['Orange', 'aurantius'], ['Crimson', 'coccineus'], ['Red', 'ruber'], ['Scarlet', 'miniatus'], ['Rose', 'roseus'], ['Pink', 'roseus'], ['Magenta', 'purpurascens'], ['Violet', 'violaceus'], ['Purple', 'purpureus'], ['Blue', 'caeruleus'], ['Azure', 'azureus'], ['Teal', 'thalassinus'], ['Turquoise', 'turcosus'], ['Green', 'viridis'], ['Olive', 'olivaceus'], ['Yellow', 'flavus'], ['Pearl', 'margaritifer'], ['Ebony', 'niger'], ['Bronze', 'aeneus'], ['Copper', 'cupreus'], ['Ivory', 'eburneus'], ['Coral', 'corallinus']];
const latinOf = (word: string, r: Rnd, extra: string[]) => { const hit = LATIN_COL.find(([w]) => word.toLowerCase().includes(w.toLowerCase())); return chance(r, 0.55) && hit ? hit[1] : pick(r, extra); };

export function growHorse(r: Rnd, seed: number, novelty: number, forcedForm?: Form): Ornamental {
  const wild = clamp(novelty);
  const form: Form = forcedForm ?? (wpick(r, FORM_W) as Form);
  const dragon = form === 'leafy' || form === 'weedy' || form === 'ribbon' || form === 'ruby';
  const L = look(r, form);
  const R = (a: number, b: number) => r4(range(r, a, b));
  const notes: Note[] = [];
  const motifs: string[] = [];

  const g: HorseGenome = {
    seed: seed >>> 0, form,
    trunk: R(0.35, 0.45), neck: R(-132, -104), loin: R(-88, -68), curl: R(330, 580), tight: R(1.1, 2.0),
    girth: R(0.056, 0.080), neckR: R(0.48, 0.64), belly: R(0.10, 0.48), width: R(0.58, 0.76), tailR: R(0.40, 0.52),
    head: R(0.20, 0.27), snout: R(0.40, 0.54), snoutR: R(0.015, 0.023), flare: R(1.12, 1.38), nod: R(18, 44), skull: R(0.046, 0.057), eye: R(0.0115, 0.0152),
    ringsT: irange(r, 10, 12), ringsC: irange(r, 32, 42), ring: R(0.55, 0.96), ridge: R(0.50, 0.96), knob: R(0.25, 0.72),
    spine: R(0, 0.12), spineEvery: irange(r, 1, 3), bulb: 0, cirri: 0, cirriLen: R(0.95, 1.7),
    coronet: { kind: pick(r, ['knob', 'crown', 'star', 'crown', 'spire'] as const), h: R(0.58, 1.05), n: irange(r, 4, 7), flare: R(0.42, 0.92) },
    headSpines: R(0.16, 0.54), fronds: 0, frondLen: R(0.11, 0.18), frondPair: R(0, 0.45),
    leaf: leafStyle(r, 'pinnate', L.ramp[1], L.ramp[L.ramp.length - 1]),
    dorsalH: R(0.066, 0.098), dorsalRays: irange(r, 16, 24), pecR: R(0.048, 0.068),
    pal: { ramp: L.ramp, back: r4(L.back), belly: L.belly, ring: L.ring, knob: L.knob, tip: L.tip, spot: L.spot, spot2: L.spot2, line: L.line, fin: L.fin, iris: L.iris, iris2: L.iris2 },
    pat: { spots: 0, spotN: pick(r, [8, 12, 12, 16]), ocel: 0, speck: 0, speckN: pick(r, [24, 32]), ringBand: 0, bandEvery: irange(r, 2, 4), saddle: 0, bars: 0, mottle: 0, ridgeLine: 0, headRays: 0, snoutBands: 0, lines: 0, net: 0 },
    glow: r4(L.glow), iri: r4(L.iri), gran: R(0.38, 0.92), pouch: !dragon && chance(r, 0.5) ? R(0.35, 0.85) : 0, mane: 0, tags: 0,
    rayCols: L.rayCols, orbit: L.orbit, snoutTip: L.snoutTip, chest: L.chest,
    tagStyle: 'mixed', tagScale: R(0.85, 1.25), spineShape: 'thorn', finShape: pick(r, ['fan', 'fan', 'scallop', 'sail'] as const),
    eggBrood: 0, lichen: 0, striations: 0,
  };

  const thorns = () => {
    g.spine = R(0.42, 0.92); g.spineEvery = irange(r, 1, 2); g.headSpines = R(0.62, 1); g.knob = R(0.52, 0.92);
    g.spineShape = pick(r, ['thorn', 'hook', 'blade'] as const);
    motifs.push('sculpted thorn armour');
    notes.push({ icon: '✶', title: 'Thorn armour', text: 'Bony ring crossings swell into confluent dermal bosses and curve out into hooked, skin-clad spines.' });
  };
  const cirri = (style?: HorseGenome['tagStyle']) => {
    g.cirri = R(0.36, 0.92); g.cirriLen = R(1.1, 2.1);
    if (style) g.tagStyle = style;
    motifs.push(style === 'plume' ? 'sea-fern plumes' : style === 'lappet' ? 'fleshy kelp lappets' : 'branching mossy cirri');
    notes.push({ icon: '❋', title: 'Seamless skin filaments', text: 'Supple dermal cirri rise smoothly from raised skin bosses along the ridges and brow, carrying the body’s own pigment into translucent tips.' });
  };
  const maneOn = (a: number, b: number, style: HorseGenome['tagStyle'] = 'moss') => {
    g.mane = R(a, b); g.cirriLen = Math.max(g.cirriLen, R(1.55, 2.5)); g.tagStyle = style;
    motifs.push(style === 'plume' ? 'feathered dorsal plume' : 'algal filament mane');
    notes.push({ icon: '≋', title: 'Dermal mane', text: 'Lush branching filaments flow seamlessly from the coronet and dorsal ridge down into the outer spiral of the tail.' });
  };
  const tagsOn = (a: number, b: number, style: HorseGenome['tagStyle'] = 'lappet') => {
    g.tags = R(a, b); g.tagStyle = style; g.tagScale = R(0.95, 1.48);
    motifs.push('blended fleshy skin tags');
    notes.push({ icon: '❀', title: 'Fleshy skin tags', text: 'Flattened, ruffled dermal lappets are drawn seamlessly out of the ridge skin with continuous skin texture and normal-welded root fillets.' });
  };
  const jewels = () => {
    g.spine = R(0.36, 0.74); g.bulb = R(0.62, 1); g.spineEvery = 1; g.knob = R(0.72, 1);
    g.spineShape = pick(r, ['polyp', 'lotus', 'pearl'] as const);
    g.pat.spots = R(0.74, 0.98); g.pat.spotN = pick(r, [8, 10, 12, 14, 16]);
    g.pat.speck = R(0.42, 0.82); g.pat.speckN = pick(r, [32, 40]);
    motifs.push('jewel polyp studs');
    notes.push({ icon: '◈', title: 'Jewel studs', text: 'Confluent skin pedestals taper into pearlescent coral-polyp clubs and lotus crowns dusted with iridescent polka-dots.' });
  };
  const leaves = (arch: LeafStyle['arch'], dens: [number, number], len: [number, number], pair: [number, number]) => {
    g.fronds = R(dens[0], dens[1]); g.frondLen = R(len[0], len[1]); g.frondPair = R(pair[0], pair[1]);
    g.leaf = leafStyle(r, arch, L.leafA ?? mix(L.ramp[1], hsl(range(r, 46, 92), 0.62, 0.42), range(r, 0.25, 0.7)), L.leafB ?? mix(L.ramp[0], hsl(range(r, 60, 120), 0.65, 0.42), range(r, 0.3, 0.8)));
    motifs.push(`${arch === 'ribbon' ? 'ribbon' : 'multi-bladed kelp'} fronds`);
    notes.push({ icon: '❦', title: 'Botanical kelp camouflage', text: 'Branching vascular stalks grow seamlessly out of body bosses and bloom into veined, asymmetrically lobed seaweed blades.' });
  };
  const dragonPosture = (loose: number) => {
    g.neck = R(-128, -110); g.loin = R(-180, -150); g.curl = R(38, 125) * loose; g.tight = R(1.6, 2.8); g.trunk = R(0.31, 0.39);
    g.girth = R(0.048, 0.062); g.belly = R(0.24, 0.60); g.tailR = R(0.33, 0.43); g.neckR = R(0.44, 0.54);
    g.head = R(0.26, 0.34); g.snout = R(0.56, 0.69); g.snoutR = R(0.0115, 0.0175); g.nod = R(4, 26); g.skull = R(0.040, 0.048); g.eye = R(0.0108, 0.0132);
    g.ringsT = irange(r, 12, 15); g.ringsC = irange(r, 26, 36); g.knob = R(0.12, 0.36); g.dorsalH = R(0.046, 0.068); g.dorsalRays = irange(r, 22, 30);
    notes.push({ icon: '∿', title: 'Seadragon posture', text: 'An elongated, level trunk behind an arched neck and a trailing tail: a drifting kelp-mimic rather than a clinging seahorse.' });
  };

  switch (form) {
    case 'classic':
      g.pat.speck = chance(r, 0.7) ? R(0.3, 0.8) : 0; g.pat.saddle = chance(r, 0.55) ? R(0.4, 0.85) : 0;
      g.pat.spots = chance(r, 0.4) ? R(0.2, 0.6) : 0; g.pat.lines = chance(r, 0.35) ? R(0.3, 0.7) : 0;
      g.pat.mottle = chance(r, 0.45) ? R(0.2, 0.55) : 0; g.pat.headRays = chance(r, 0.45) ? R(0.3, 0.75) : 0;
      if (chance(r, 0.4)) tagsOn(0.16, 0.42, pick(r, ['lappet', 'moss'] as const));
      break;
    case 'thorny':
      thorns(); if (chance(r, 0.65)) cirri('moss'); if (chance(r, 0.4)) tagsOn(0.22, 0.52, 'lappet');
      g.snout = R(0.48, 0.58); g.coronet = { kind: pick(r, ['crown', 'antler', 'spire', 'fan'] as const), h: R(0.95, 1.65), n: irange(r, 4, 7), flare: R(0.5, 1) };
      g.pat.speck = R(0.25, 0.65); g.pat.ridgeLine = chance(r, 0.55) ? R(0.3, 0.75) : 0; g.pat.mottle = chance(r, 0.45) ? R(0.25, 0.55) : 0;
      break;
    case 'maned':
      maneOn(0.62, 1, 'moss'); g.cirri = R(0.42, 0.82); g.spine = R(0.14, 0.32); g.spineEvery = 1; g.knob = R(0.42, 0.82);
