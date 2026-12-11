// ─────────────────────────────────────────────────────────────────────────────
//  Analytical Anatomical Coherence Solver
//
//  Given ANY continuously synthesized Species (even extreme morphospace blends
//  or extrapolations), this module evaluates the actual 3D BodyModel surface
//  and verifies/solves coherent placement for:
//    · Mouth position, gape, cleft angle, and rostrum/tube clearance
//    · Eye station, height, diameter, and clearance from jaw cleft, opercle,
//      snout tip, tube base, dorsal skull roof, and skull half-width
//    · Fin and suction-disc non-overlap invariants
// ─────────────────────────────────────────────────────────────────────────────
import type { Species } from './types';
import { BodyModel } from './model';
import { clamp, DEG } from './math';
import { cephalofoilOf, constrainAnatomy, isBillfish } from './anatomy';

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const fin = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);

export function solveHeadCoherence(source: Species): Species {
  const sp = constrainAnatomy(source);
  sp.HL = r4(clamp(fin(sp.HL, 0.25), 0.06, 0.50));
  sp.lenM = r4(clamp(fin(sp.lenM, 0.3), 0.015, 16));

  const m = sp.mouth;
  const e = sp.eye;
  const b = sp.body;
  const foil = cephalofoilOf(sp);

  // ── 1. Mouth geometric coherence ──────────────────────────────────────────
  if (sp.plan !== 'fish') {
    // rays and flatfishes are grown on the engine's own tuned constructions: their heads are already coherent
    m.open = Math.round(clamp(fin(m.open, 24), 12, 60));
  } else if (m.kind === 'disc') {
    m.s = r4(clamp(fin(m.s, 0.02), 0.005, 0.06));
    m.y = r4(clamp(fin(m.y, -0.55), -0.85, -0.15));
    m.gape = r4(clamp(fin(m.gape, 0.03), 0.018, sp.HL * 0.45));
    m.open = Math.round(clamp(fin(m.open, 18), 10, 30));
  } else if (sp.plan === 'fish') {
    const snoutLen = b.snout?.len ?? 0;
    const isTube = snoutLen > 0.035;
    if (isTube) {
      // Pipette / forceps / seahorse tube snout: compact terminal mouth at tip of tube
      m.s = 0;
      m.y = r4(clamp(m.y, -0.18, 0.28));
      const tubeR = b.snout?.r ?? 0.02;
      m.gape = r4(clamp(fin(m.gape, tubeR * 1.55), Math.max(0.016, tubeR * 1.1), Math.min(snoutLen * 0.75, tubeR * 2.6)));
      m.angle = r4(clamp(fin(m.angle, 14), 4, 34));
      m.open = Math.round(clamp(fin(m.open, 26), 16, 40));
    } else if (isBillfish(sp)) {
      // Already constrained by constrainAnatomy; ensure safe gape < HL
      m.gape = r4(clamp(m.gape, sp.HL * 0.28, sp.HL * 0.65));
    } else if (sp.rostrum) {
      // Paddlefish / sawfish / needle-rostrum: mouth sits right under rostrum base
      m.s = r4(clamp(fin(m.s, 0.02), 0.004, 0.065));
      m.y = r4(clamp(fin(m.y, -0.68), -0.86, -0.25));
      m.sup = false;
      m.gape = r4(clamp(fin(m.gape, sp.HL * 0.45), sp.HL * 0.22, sp.HL * 0.78));
    } else if (!foil) {
      // General fish jaws: enforce strict head-proportional gape & logical tip position
      const angRad = Math.abs(fin(m.angle, 16)) * DEG;
      const cosA = Math.max(0.35, Math.cos(angRad));
      const isInf = m.y < -0.32 && !m.sup;
      const isSup = m.sup === true || m.y > 0.16;
      if (isInf) {
        m.s = r4(clamp(fin(m.s, 0.025), 0.012, Math.min(0.095, sp.HL * 0.34)));
        m.y = r4(clamp(m.y, -0.86, -0.32));
        m.sup = false;
        m.jut = 0;
      } else if (isSup) {
        m.s = r4(clamp(fin(m.s, 0), 0, 0.005));
        m.y = r4(clamp(m.y, -0.06, 0.38));
        m.angle = r4(clamp(fin(m.angle, 34), 22, 62));
        m.jut = r4(clamp(fin(m.jut, 0.008), 0.002, Math.min(0.024, sp.HL * 0.08)));
      } else {
        m.s = r4(clamp(fin(m.s, 0), 0, 0.018));
        m.y = r4(clamp(m.y, -0.30, 0.16));
      }
      // Keep rictus strictly ahead of gill opening (HL * 0.88) and never let jaws collapse to a tiny pinhole
      const maxGapeByHL = Math.max(0.036, (sp.HL * 0.88 - m.s) / cosA);
      const maxGapeByDepth = Math.max(0.068, b.D * 0.94, sp.HL * 0.84);
      const minGape = Math.min(maxGapeByHL * 0.84, Math.max(0.038, sp.HL * 0.21));
      m.gape = r4(clamp(fin(m.gape, sp.HL * 0.36), minGape, Math.min(maxGapeByHL, maxGapeByDepth)));
      m.lip = r4(clamp(fin(m.lip, 0.42), 0.18, 1.0));
    }
    m.open = Math.round(clamp(fin(m.open, 34), 16, 76));
  }

  // ── 2. Eye geometric coherence against actual 3D BodyModel ────────────────
  if (e.d > 0 && sp.plan === 'fish' && !foil) {
    const md = new BodyModel(sp, 1);
    const snoutLen = b.snout?.len ?? 0;
    const isBent = !!(b.bend && b.bend.length > 1);
    const isTurret = (e.bulge ?? 0) >= 0.72 && e.y >= 0.82;
    const isDorsal = e.y >= 0.68;

    // Eye must sit behind snout tip (and behind any elongated pipette tube!) and ahead of opercle
    const sMinEye = Math.max(
      0.014,
      snoutLen > 0.02 ? snoutLen + e.d * 0.62 + 0.008 : 0.014,
      m.s + (m.y < -0.35 ? 0.006 : e.d * 0.45),
    );
    const sMaxEye = Math.max(sMinEye + 0.012, sp.HL * (isBent ? 0.76 : 0.78));
    e.s = r4(clamp(fin(e.s, (sMinEye + sMaxEye) * 0.5), sMinEye, sMaxEye));

    // Iteratively ensure eye sits cleanly inside skull silhouette and above jaw cleft
    for (let iter = 0; iter < 18; iter++) {
      const top = md.top(e.s);
      const bot = md.bot(e.s);
      const depth = top + bot;
      const hw = md.hw(e.s);
      if (!Number.isFinite(depth) || depth < 0.005) break;

      // Upper & lower anatomical bounds
      const maxDByDepth = depth * (isTurret ? 0.62 : isBent ? 0.52 : 0.44);
      const maxDByWidth = isTurret ? Math.max(hw * 2.1, depth * 0.5) : hw * 1.28;
      const maxDByHL = sp.HL * 0.42;
      const maxD = Math.max(0.008, Math.min(maxDByDepth, maxDByWidth, maxDByHL));
      if (e.d > maxD) e.d = r4(maxD);

      // Compute vertical jaw seam height at eye station e.s
      const yc = md.normY(e.s, clamp(e.y, -0.5, 0.98));
      let minEyeY = -bot * 0.72;
      if (md.hasJaw() && e.s <= md.rictus.s + e.d * 0.55) {
        // Linear interpolation of cleft y from mouthTip to rictus
        const tJaw = clamp((e.s - md.mouthTip.s) / Math.max(1e-4, md.rictus.s - md.mouthTip.s));
        const yJaw = md.mouthTip.y + (md.rictus.y - md.mouthTip.y) * tJaw;
        // Eye bottom must clear the jaw cleft by at least a thin suborbital cheek margin
        minEyeY = Math.max(minEyeY, yJaw + e.d * 0.58 + 0.004);
      }

      const maxEyeY = isTurret ? top * 1.08 : isDorsal ? top * 1.02 : top * 0.96 - e.d * 0.48;
      let changed = false;

      if (yc < minEyeY && !isTurret) {
        e.y = r4(clamp(e.y + 0.07, -0.2, 0.94));
        changed = true;
      }
      if (!isTurret && yc > maxEyeY) {
        if (yc < minEyeY + e.d * 0.15) {
          // Squeezed between jaw cleft and dorsal roof -> shrink eye slightly & nudge aft where head is deeper
          e.d = r4(Math.max(0.008, e.d * 0.88));
          e.s = r4(clamp(e.s + 0.008, sMinEye, sMaxEye));
        } else {
          e.y = r4(clamp(e.y - 0.06, -0.1, 0.94));
        }
        changed = true;
      }
      // Keep cornea behind snout tip so it never pokes through the nose
      const minFront = Math.max(sMinEye, e.d * 0.62 + 0.007);
      if (e.s < minFront && minFront <= sMaxEye) {
        e.s = r4(minFront);
        changed = true;
      }
      if (!changed) break;
    }
  }

  // ── 3. Non-overlapping dorsal/anal fins & suction discs ───────────────────
  const dorsalSucker = sp.suckers?.find((sk) => sk.site === 'dorsal');
  const dorsalFloor = dorsalSucker ? Math.min(0.75, dorsalSucker.s1 + 0.03) : 0.06;
  const tidyMedian = (arr: Species['fins']['dorsal'], lo: number) => {
    if (!arr) return arr;
    const out = arr
      .map((f) => ({
        ...f,
        s0: r4(clamp(f.s0, lo, 0.96)),
        s1: r4(clamp(f.s1, lo + 0.015, 0.988)),
        h: r4(clamp(fin(f.h, 0.05), 0.005, 0.48)),
      }))
      .filter((f) => f.s1 > f.s0 + 0.012)
      .sort((a, c) => a.s0 - c.s0);
    for (let i = 1; i < out.length; i++) {
      if (out[i].s0 < out[i - 1].s1 + 0.005) {
        out[i].s0 = r4(Math.min(out[i].s1 - 0.014, out[i - 1].s1 + 0.005));
      }
    }
    return out.filter((f) => f.s1 > f.s0 + 0.01);
  };
  sp.fins.dorsal = tidyMedian(sp.fins.dorsal, dorsalFloor);
  sp.fins.anal = tidyMedian(sp.fins.anal, 0.16);

  // If a ventral pelvic suction disc is present, remove conflicting standard pelvics
  if (sp.suckers?.some((sk) => sk.site === 'ventral')) {
    delete sp.fins.pel;
  }

  return sp;
}
