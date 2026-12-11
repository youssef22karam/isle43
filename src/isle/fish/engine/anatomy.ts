import type { Species } from './types';
import { clamp } from './math';

export function cephalofoilOf(sp: Species) {
  if (sp.plan !== 'fish') return undefined;
  return sp.body.wbumps?.filter((b) => b[1] > 0.045 && b[0] < sp.HL * 0.85)
    .sort((a, b) => b[1] - a[1])[0];
}

export const isBillfish = (sp: Species) => sp.rostrum?.kind === 'bill' || sp.rostrum?.kind === 'sword';

/** Keep specialized organs coherent without replacing the generated body, fins, or pigment. */
export function constrainAnatomy(source: Species): Species {
  let sp = source;
  const foil = cephalofoilOf(sp);
  if (foil) {
    const [s, , chord] = foil;
    sp = {
      ...sp,
      eye: { ...sp.eye, s: s + chord * 0.1, y: 0.02, d: clamp(sp.eye.d, 0.009, 0.023), bulge: 0.08, pupil: 'round' },
      mouth: {
        ...sp.mouth, s: s + chord * 1.32, y: -0.92,
        gape: clamp(sp.mouth.gape, sp.HL * 0.22, sp.HL * 0.34),
        angle: 7, curve: 0.025, open: Math.min(sp.mouth.open, 28),
        jut: 0, lip: Math.min(sp.mouth.lip, 0.3), sup: false, protrude: 0.08, gular: 0.18,
      },
    };
  }
  // Jawless sucker-disc heads (lampreys): the oral hood occupies the whole front of the head, so the orbit lies well
  // behind it – never on the hood or inside the collar of the disc. (BodyModel's oral-hood law builds a hood about
  // 0.45 body depths long; the disc and its collar reach to ≈ 0.6 body depths.)
  if ((sp.mouth.kind ?? 'jaw') === 'disc' && sp.plan === 'fish' && sp.eye.d > 0) {
    const d = Math.min(sp.eye.d, Math.max(0.006, 0.27 * sp.body.D)); // small eyes: about a quarter of the body depth
    const sMin = Math.min(0.7 * sp.body.D + 0.55 * d, Math.max(sp.eye.s, sp.HL * 0.85));
    if (sp.eye.s < sMin - 1e-6 || d < sp.eye.d - 1e-6) sp = { ...sp, eye: { ...sp.eye, d: Math.round(d * 1e4) / 1e4, s: Math.round(Math.max(sp.eye.s, sMin) * 1e4) / 1e4 } };
  }
  if (isBillfish(sp)) {
    const sword = sp.rostrum!.kind === 'sword';
    sp = {
      ...sp,
      mouth: {
        ...sp.mouth, s: 0.004, y: -0.86, sup: false, jut: 0,
        gape: clamp(sp.mouth.gape, sp.HL * 0.34, sp.HL * 0.56),
        angle: clamp(sp.mouth.angle, 3, 9), curve: clamp(sp.mouth.curve, -0.02, 0.03),
        open: Math.min(sp.mouth.open, 28), lip: Math.min(sp.mouth.lip, 0.22), protrude: 0, gular: 0.12,
        ...(sword ? { teeth: 'none' as const, tn: 0, ts: 0 } : {}),
      },
    };
  }
  return sp;
}

/** Monotone cubic fillet with matching endpoint tangents, in standard-length units. */
export function anatomicalFillet(x: number, x0: number, x1: number, y0: number, y1: number, d0: number, d1: number) {
  const span = x1 - x0, t = clamp((x - x0) / span);
  const secant = (y1 - y0) / span;
  const slope = (d: number) => secant >= 0 ? clamp(d, 0, secant * 3) : clamp(d, secant * 3, 0);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * span * slope(d0)
    + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * span * slope(d1);
}