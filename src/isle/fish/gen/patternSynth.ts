// ─────────────────────────────────────────────────────────────────────────────
//  Continuous Procedural Pattern & Fin-Livery Synthesizer
//
//  Enriches the biologically gamut-mapped OKLCH base coat with open-ended,
//  parameterized chromatophore layers derived from (morphospace, lifestyle,
//  habitat) so no two fish ever repeat a canned skin pattern.
// ─────────────────────────────────────────────────────────────────────────────
import type { FinPattern, Layer, Species } from '../engine/types';
import type { Habitat } from './habitats';
import type { MorphCoords, LifestyleId } from './morphospace';
import { chance, clamp, darker, irange, lighter, mix, pick, r4, range, type Rnd } from './util';

export function synthesizeProceduralPattern(
  sp: Species,
  coords: MorphCoords,
  lifestyle: LifestyleId,
  H: Habitat,
  r: Rnd,
  novelty: number,
): { sp: Species; motifs: string[] } {
  const motifs: string[] = [];
  const layers: Layer[] = [...(sp.color.layers ?? [])];
  const top = sp.color.top;
  const side = sp.color.side;
  const belly = sp.color.belly;
  const deep = H.light < 0.16 && H.id !== 'cave';
  const cryptic = ['benthic_ambush', 'benthic_walker', 'kelp_mimic', 'mudflat_amphib', 'current_clinger'].includes(lifestyle);
  const display = lifestyle === 'display_drifter' || lifestyle === 'reef_maneuver' || coords.ornament > 0.56;
  const fast = lifestyle === 'open_predator' || lifestyle === 'surface_glider';

  // 1. Continuous chromatophore layer stack driven by lifestyle & habitat
  if (!deep && H.id !== 'cave') {
    const accent = display
      ? lighter(mix(top, side, 0.35), range(r, 0.14, 0.34))
      : darker(mix(top, side, 0.5), range(r, 0.22, 0.44));
    const darkInk = darker(top, range(r, 0.32, 0.55));
    const paleInk = lighter(belly, range(r, 0.08, 0.22));

    // A) Organic warped vermiculation / labyrinthine marbling
    if ((cryptic || display) && chance(r, 0.28 + 0.28 * novelty)) {
      layers.push({
        k: 'vermic',
        c: chance(r, 0.5) ? darkInk : accent,
        sc: r4(range(r, 0.045, 0.135)),
        w: r4(range(r, 0.14, 0.34)),
        a: r4(range(r, 0.32, 0.72)),
        h0: r4(range(r, 0.0, 0.14)),
        h1: r4(range(r, 0.58, 0.88)),
        s0: r4(range(r, 0.06, 0.22)),
        s1: r4(range(r, 0.84, 0.99)),
        seed: Math.floor(r() * 1e5),
        st: [r4(range(r, 0.65, 1.85)), r4(range(r, 0.65, 1.85))],
      });
      motifs.push('labyrinthine vermiculation');
    }

    // B) Continuous warped chromatophore flow lines (streamlines around eye/flank)
    if ((display || fast || coords.compression > 0.6) && chance(r, 0.24 + 0.24 * novelty)) {
      layers.push({
        k: 'flow',
        n: irange(r, 4, 14),
        c: chance(r, 0.55) ? accent : paleInk,
        w: r4(range(r, 0.008, 0.026)),
        amp: r4(range(r, 0.025, 0.095)),
        freq: r4(range(r, 1.2, 4.2)),
        s0: r4(range(r, 0.06, 0.26)),
        s1: r4(range(r, 0.82, 0.98)),
        h0: r4(range(r, 0.08, 0.28)),
        h1: r4(range(r, 0.62, 0.88)),
        slant: r4(range(r, -0.35, 0.45)),
        a: r4(range(r, 0.34, 0.74)),
        seed: Math.floor(r() * 1e5),
      });
      motifs.push('chromatophore streamlines');
    }

    // C) Constellation lattice / stippled flank spots
    if (chance(r, 0.22 + 0.22 * novelty)) {
      layers.push({
        k: 'lattice',
        cols: irange(r, 6, 18),
        rows: irange(r, 3, 9),
        r: r4(range(r, 0.007, 0.022)),
        c: chance(r, 0.55) ? paleInk : darkInk,
        s0: r4(range(r, 0.14, 0.30)),
        s1: r4(range(r, 0.84, 0.97)),
        h0: r4(range(r, 0.08, 0.24)),
        h1: r4(range(r, 0.56, 0.82)),
        jitter: r4(range(r, 0.35, 0.85)),
        skip: r4(range(r, 0.12, 0.44)),
        a: r4(range(r, 0.38, 0.82)),
        seed: Math.floor(r() * 1e5),
      });
      motifs.push('constellation spotting');
    }

    // D) Multi-scale mottled substrate camouflage clouds for benthic/ambush/kelp forms
    if (cryptic && chance(r, 0.68)) {
      layers.push({
        k: 'mottle',
        c: darkInk,
        sc: r4(range(r, 0.06, 0.18)),
        th: r4(range(r, 0.42, 0.62)),
        a: r4(range(r, 0.42, 0.78)),
        h0: 0,
        h1: r4(range(r, 0.68, 0.94)),
        seed: Math.floor(r() * 1e5),
      });
      motifs.push('substrate-matched mottling');
    }

    // E) Disruptive eye-camouflaging mask bar on reef/kelp/display fishes
    if (sp.eye.d > 0 && (display || cryptic) && sp.plan === 'fish' && chance(r, 0.24 + 0.18 * coords.ornament)) {
      layers.push({
        k: 'eyeband',
        w: r4(clamp(sp.eye.d * range(r, 1.15, 1.9), 0.022, 0.065)),
        c: darkInk,
        edge: chance(r, 0.5) ? paleInk : undefined,
        ew: 0.006,
        slant: r4(range(r, -0.18, 0.24)),
        a: r4(range(r, 0.62, 0.92)),
      });
      motifs.push('disruptive eye-mask');
    }
  }

  // 2. Deep-sea / gelatinous translucency & photophore flank streaks
  if (deep || lifestyle === 'deep_hover') {
    if (coords.armorRigidity < 0.25 && chance(r, 0.48)) {
      sp.color.trans = r4(clamp((sp.color.trans ?? 0) + range(r, 0.25, 0.58), 0.2, 0.75));
      motifs.push('translucent bathypelagic tissue');
    }
    if (sp.photophores && chance(r, 0.65)) {
      layers.push({
        k: 'photo',
        h: r4(range(r, 0.72, 0.88)),
        n: irange(r, 10, 24),
        c: sp.photophores.color,
        s0: r4(sp.HL + 0.05),
        s1: 0.88,
        r: r4(range(r, 0.005, 0.011)),
      });
    }
  }

  // 3. Coherent continuous fin pigmentation, decorative edges & false-eye ocelli
  const finPat: FinPattern = pick(r, ['none', 'spots', 'bands', 'reticulate', 'rayspots', 'leopard'] as FinPattern[]);
  const finTint = mix(sp.fins.color, sp.color.side, range(r, 0.15, 0.45));
  const finTip = display
    ? lighter(mix(sp.color.top, sp.fins.color, 0.4), range(r, 0.12, 0.34))
    : darker(sp.fins.color, range(r, 0.12, 0.32));
  const edgeCol = chance(r, 0.45 + 0.3 * coords.ornament)
    ? (chance(r, 0.5) ? lighter(sp.color.belly, 0.14) : darker(sp.color.top, 0.45))
    : undefined;

  if (sp.fins.dorsal?.length) {
    sp.fins.dorsal = sp.fins.dorsal.map((d, idx) => {
      const addOcellus = display && idx === sp.fins.dorsal!.length - 1 && (d.s1 - d.s0) > 0.14 && chance(r, 0.18 + 0.22 * coords.ornament);
      return {
        ...d,
        color: d.color ?? finTint,
        tip: d.tip ?? finTip,
        ...(edgeCol && !d.edge ? { edge: edgeCol, edgeWidth: r4(range(r, 0.05, 0.13)) } : {}),
        ...(finPat !== 'none' && !d.pattern && chance(r, 0.42 + 0.25 * coords.ornament) ? { pattern: finPat, spots: irange(r, 4, 11) } : {}),
        ...(addOcellus ? { ocellus: { u: r4(range(r, 0.62, 0.84)), v: r4(range(r, 0.36, 0.64)), r: r4(range(r, 0.14, 0.24)), col: '#0c1016', ring: lighter(sp.color.belly, 0.15) } } : {}),
      };
    });
  }
  if (sp.fins.anal?.length) {
    sp.fins.anal = sp.fins.anal.map((a) => ({
      ...a,
      color: a.color ?? finTint,
      tip: a.tip ?? finTip,
      ...(edgeCol && !a.edge ? { edge: edgeCol, edgeWidth: r4(range(r, 0.05, 0.12)) } : {}),
      ...(finPat !== 'none' && !a.pattern && chance(r, 0.38) ? { pattern: finPat, spots: irange(r, 3, 9) } : {}),
    }));
  }
  if (sp.fins.caudal && sp.fins.caudal.type !== 'none') {
    sp.fins.caudal = {
      ...sp.fins.caudal,
      color: sp.fins.caudal.color ?? finTint,
      tip: sp.fins.caudal.tip ?? finTip,
      ...(edgeCol && !sp.fins.caudal.edge ? { edge: edgeCol, edgeWidth: r4(range(r, 0.05, 0.12)) } : {}),
      ...(finPat !== 'none' && !sp.fins.caudal.pattern && chance(r, 0.40 + 0.22 * coords.ornament) ? { pattern: finPat, spots: irange(r, 4, 12) } : {}),
    };
  }
  if (sp.fronds) {
    sp.fronds = { ...sp.fronds, c: mix(sp.color.side, sp.color.top, 0.45) };
  }

  sp.color = { ...sp.color, layers };
  return { sp, motifs };
}
