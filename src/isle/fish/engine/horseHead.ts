import * as THREE from '../three';
import { clamp, DEG, lerp } from './math';
import type { HorseAxis } from './seahorse';
import type { HorseGenome } from './types';
import type { HeadInfo } from './horsePaint';

const PI = Math.PI, TAU = PI * 2, Z = new THREE.Vector3(0, 0, 1);
const ease = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
const bell = (x: number) => Math.exp(-x * x);

export const isSeadragon = (g: HorseGenome) => g.form === 'leafy' || g.form === 'weedy' || g.form === 'ribbon' || g.form === 'ruby';

export function headShape(g: HorseGenome, ax: HorseAxis) {
  const dragon = isSeadragon(g), pygmy = g.form === 'pygmy';
  const sn = clamp(g.snout, pygmy ? 0.27 : 0.34, dragon ? 0.69 : 0.56);
  const neck = ax.rad(0), skull = clamp(g.skull, 0.038, 0.062);
  const Lh = g.head, er = Math.min(g.eye * 0.85, skull * 0.27);
  const eyeH = lerp(sn, 1, 0.24), opH = lerp(eyeH, 1, 0.50), phiE = 1.18;
  const a0 = -clamp(g.nod, 5, dragon ? 28 : 35) * DEG + PI;
  const a1 = ax.th(0) + TAU, A = new THREE.Vector3(-Math.cos(a0), -Math.sin(a0), 0);
  const U = new THREE.Vector3(-A.y, A.x, 0);
  const bend = clamp(eyeH - 0.02, 0.54, 0.74);
  const arc = Math.max(skull * 1.55, neck.rv * 1.44, 0.062) * (a1 - a0);
  const axial = (h: number) => {
    const t = clamp((h - bend) / (1 - bend)), ramp = 0.13;
    const turn = t < ramp ? t * t / (2 * ramp) : t > 1 - ramp ? 1 - (1 - t) ** 2 / (2 * ramp) - ramp : t - ramp / 2;
    return lerp(a0, a1, turn / (1 - ramp));
  };
  const n = 128, xs = new Float32Array(n + 1), ys = new Float32Array(n + 1);
  [xs[n], ys[n]] = ax.pos(0);
  for (let i = n - 1; i >= 0; i--) {
    const a = axial(lerp(bend, 1, (i + 0.5) / n));
    xs[i] = xs[i + 1] - Math.cos(a) * arc / n;
    ys[i] = ys[i + 1] - Math.sin(a) * arc / n;
  }
  const muzzle = Math.min(g.snoutR * (pygmy ? 0.68 : 0.76), skull * (pygmy ? 0.38 : 0.33));
  const at = (h: number) => {
    if (h <= bend) {
      const lift = muzzle * (0.28 * bell(h / 0.11) - 0.29 * bell((h - sn * 0.6) / 0.22)) * (1 - ease((h / bend - 0.73) / 0.27));
      return new THREE.Vector3(xs[0], ys[0], 0).addScaledVector(A, (bend - h) * Lh).addScaledVector(U, lift);
    }
    const x = ((h - bend) / (1 - bend)) * n, i = Math.min(n - 1, Math.floor(x));
    return new THREE.Vector3(lerp(xs[i], xs[i + 1], x - i), lerp(ys[i], ys[i + 1], x - i), 0);
  };
  const tube = (h: number) => muzzle * (0.80 + 0.36 * ease(h / sn) + (0.15 + clamp(g.flare - 1, 0, 0.42) * 0.25) * bell(h / 0.038));
  const intoNeck = (h: number) => ease((h - Math.max(eyeH + 0.03, 0.68)) / (1 - Math.max(eyeH + 0.03, 0.68)));
  const top = (h: number) => lerp(lerp(tube(h) * 0.78, skull * 0.99, ease((h - sn * 0.58) / (eyeH - sn * 0.58))), neck.rd, intoNeck(h));
  const bot = (h: number) => lerp(lerp(tube(h) * 0.72, skull * 0.64, ease((h - sn * 0.88) / Math.max(0.14, eyeH + 0.075 - sn * 0.88))), neck.rv, intoNeck(h));
  const hw = (h: number) => lerp(lerp(tube(h), skull * 0.72, ease((h - sn * 0.68) / (eyeH - sn * 0.68))), neck.w, intoNeck(h));

  const crown = dragon ? 0.09 : clamp(g.coronet.h * (g.coronet.kind === 'knob' ? 0.24 : 0.32), 0, 0.49);
  const crestH = clamp(eyeH + 0.19, 0.73, 0.88);
  const crestWidth = lerp(0.39, 0.74, clamp(g.coronet.flare));
  const tines = g.coronet.kind === 'knob' || dragon ? 0 : Math.round(clamp(g.coronet.n - 1, 2, 5));
  const point = (h: number, phi: number) => {
    const a = axial(h), N = new THREE.Vector3(Math.sin(a), -Math.cos(a), 0), P = at(h);
    const c = Math.cos(phi), s = Math.sin(phi), ex = lerp(1, 2 / 2.3, intoNeck(h));
    const d = c >= 0 ? top(h) : bot(h), w = hw(h);
    const n = N.clone().multiplyScalar(c * w).addScaledVector(Z, s * d).normalize();
    const ph = Math.acos(clamp(c, -1, 1));
    const orbital = Math.hypot((h - eyeH) * Lh, (ph - phiE) * skull * 0.78);
    const orbit = er * (0.32 * bell(orbital / (er * 1.6)) + 0.14 * bell((orbital - er * 0.98) / (er * 0.31)));
    const cheek = skull * 0.075 * bell((h - opH) / 0.12) * bell((ph - 1.78) / 0.65);
    const cn = (h - crestH) / 0.118;
    const knobs = tines ? 0.63 + 0.37 * bell(Math.sin(cn * tines * 1.6) * 1.5) : 1;
    const coronet = crown * skull * bell(cn) * bell(ph / crestWidth) * knobs;
    const brow = (0.22 + g.headSpines * 0.78) * er * 0.34 * bell((h - eyeH - 0.035) / 0.052) * bell((ph - 0.68) / 0.25);
    const nose = g.headSpines * er * 0.24 * bell((h - sn * 0.72) / 0.058) * bell(ph / 0.26);
    const jowl = (g.headSpines * 0.55 + (g.cirri ?? 0) * 0.45) * er * 0.22 * bell((h - opH + 0.05) / 0.065) * bell((ph - 2.38) / 0.28);
    const relief = (orbit + cheek + coronet + brow + nose + jowl) * ease((h - sn * 0.52) / 0.18) * (1 - ease((h - 0.89) / 0.11));
    P.addScaledVector(N, Math.sign(c) * Math.abs(c) ** ex * d).addScaledVector(Z, Math.sign(s) * Math.abs(s) ** ex * w);
    return P.addScaledVector(n, relief);
  };
  const surf = (h: number, phi: number) => {
    const P = point(h, phi);
    const along = point(Math.min(1, h + 0.0015), phi).sub(point(Math.max(0, h - 0.0015), phi));
    const across = point(h, phi + 0.006).sub(point(h, phi - 0.006));
    const n = along.cross(across);
    const rad = P.clone().sub(at(h));
    if (n.dot(rad) < 0) n.negate();
    if (n.lengthSq() < 1e-10) n.copy(rad);
    return { P, n: n.normalize() };
  };
  const surfHit = (h: number, phi: number) => {
    const q = surf(h, phi);
    return { P: q.P, n: q.n, uv: [clamp(h, 0.002, 0.998), (((phi / TAU) % 1) + 1) % 1] as [number, number] };
  };
  const info: HeadInfo = { sn, eyeH, opH, phiE, skull, len: Lh, eye: er };
  return { A, U, Z, at, point, surf, surfHit, crestH, sn, muzzle, eyeH, opH, phiE, skull, er, top, bot, hw, info };
}

export type HorseHead = ReturnType<typeof headShape>;

export function cranialLoft(hs: HorseHead, rows: number, cols: number) {
  const rest: number[] = [], open: number[] = [], uv: number[] = [], color: number[] = [], idx: number[] = [];
  const stride = cols + 1;
  const push = (p: THREE.Vector3, q: THREE.Vector3, u: number, v: number, r = 1, g = 1, b = 1) => {
    rest.push(p.x, p.y, p.z); open.push(q.x, q.y, q.z); uv.push(u, v); color.push(r, g, b);
  };
  for (let i = 0; i <= rows; i++) {
    const h = (i / rows) ** 1.25, mask = 1 - ease(h / 0.095);
    for (let j = 0; j <= cols; j++) {
      const p = hs.point(h, (j / cols) * TAU), mid = hs.at(h), q = p.clone().sub(mid);
      q.addScaledVector(hs.U, q.dot(hs.U) * mask * 0.12).addScaledVector(hs.A, mask * hs.muzzle * 0.10).add(mid);
      push(p, q, h, j / cols);
    }
  }
  const join = (from: number, to: number) => {
    for (let j = 0; j < cols; j++) idx.push(from + j, to + j, from + j + 1, from + j + 1, to + j, to + j + 1);
  };
  for (let i = 0; i < rows; i++) join(i * stride, (i + 1) * stride);

  // The pipette ends in a rolled lip and a recessed, dark oral tube. Only its tiny aperture expands.
  const center = hs.at(0);
  const rings = [
    [0.21, 0.98, 0.93, 0.97, 0.99], [0.32, 0.85, 0.69, 0.88, 0.89],
    [0.28, 0.71, 0.20, 0.73, 0.48], [0.07, 0.64, 0.090, 0.64, 0.18],
    [-0.34, 0.53, 0.064, 0.49, 0.052], [-0.86, 0.26, 0.034, 0.26, 0.016],
  ];
  let previous = 0;
  for (let i = 0; i < rings.length; i++) {
    const [advance, width, closedHeight, openHeight, dye] = rings[i];
    const row = rest.length / 3;
    for (let j = 0; j <= cols; j++) {
      const phi = (j / cols) * TAU, outer = hs.point(0, phi).sub(center);
      const b = center.clone().addScaledVector(hs.A, hs.muzzle * advance).addScaledVector(hs.Z, outer.z * width);
      const y = outer.dot(hs.U);
      const closed = b.clone().addScaledVector(hs.U, y * closedHeight);
      const opened = b.clone().addScaledVector(hs.U, y * openHeight).addScaledVector(hs.A, hs.muzzle * 0.10);
      push(closed, opened, -0.008 * (i + 1), j / cols, dye, dye ** 1.22, dye ** 1.13);
    }
    join(row, previous);
    previous = row;
  }
  const cap = rest.length / 3, p = center.clone().addScaledVector(hs.A, -hs.muzzle * 0.93);
  push(p, p, 0.004, 0.5, 0.009, 0.007, 0.008);
  for (let j = 0; j < cols; j++) idx.push(cap, previous + j, previous + j + 1);
  return { rest, open, color, uv, idx, oralRows: rings.length, interiorIndex: (rows + 2) * cols * 6 };
}