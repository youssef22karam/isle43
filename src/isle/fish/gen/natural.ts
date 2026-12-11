// ─────────────────────────────────────────────────────────────────────────────
//  NATURAL PIGMENT GAMUT
//  A fish is not painted with ink. Its colour is a stack of cells: black melanophores, yellow xanthophores, red
//  erythrophores, and guanine iridophores / leucophores that add structural blue, green, silver and white.
//  That stack cannot produce a uniform, fully saturated sRGB primary – a "hot pink" or "lime" fish reads as an
//  inflatable toy. This module maps every generated livery colour into the gamut living skin actually reaches
//  (in OKLCH, per hue), nudges impossible hues to their biological neighbours (magenta → rose / coral,
//  lime → olive-emerald), and rebuilds the countershading: a melanin-loaded back, a paler iridophore belly.
// ─────────────────────────────────────────────────────────────────────────────
import type { ColorSpec, Layer } from '../engine/types';

type V3 = [number, number, number];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const gam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

function parse(c: string): { rgb: V3; a: number | null } | null {
  const s = c.trim();
  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) return { rgb: m[1].split('').map((x) => parseInt(x + x, 16) / 255) as V3, a: null };
  m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) { const v = parseInt(m[1], 16); return { rgb: [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255], a: null }; }
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) { const v = m[1].split(',').map((x) => parseFloat(x)); if (v.length >= 3 && v.every(Number.isFinite)) return { rgb: [v[0] / 255, v[1] / 255, v[2] / 255], a: v.length > 3 ? v[3] : null }; }
  return null;
}
const fmt = (rgb: V3, a: number | null) => {
  const q = rgb.map((x) => Math.round(clamp(x) * 255));
  return a === null ? '#' + q.map((x) => x.toString(16).padStart(2, '0')).join('') : `rgba(${q[0]},${q[1]},${q[2]},${a})`;
};
function toLab([r, g, b]: V3): V3 {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromLab([L, a, b]: V3): V3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
/** maximum OKLCH chroma living chromatophore stacks reach, by hue (deg) – cyclic control points */
const CAP: [number, number][] = [
  [0, 0.112], [28, 0.158], [58, 0.168], [95, 0.16], [118, 0.118], [145, 0.098], [185, 0.082],
  [225, 0.098], [262, 0.138], [295, 0.112], [328, 0.1], [360, 0.112],
];
const capAt = (h: number) => {
  for (let i = 0; i + 1 < CAP.length; i++) if (h >= CAP[i][0] && h <= CAP[i + 1][0]) {
    const t = (h - CAP[i][0]) / (CAP[i + 1][0] - CAP[i][0]);
    return CAP[i][1] + (CAP[i + 1][1] - CAP[i][1]) * (t * t * (3 - 2 * t));
  }
  return 0.11;
};
const bell = (h: number, c: number, w: number) => { let d = Math.abs(h - c) % 360; if (d > 180) d = 360 - d; return Math.exp(-(d * d) / (w * w)); };

/** one colour → the natural gamut. `gain` > 1 keeps structural (iridophore) signal colours a little hotter. */
export function natural(c: string, gain = 1): string {
  const p = parse(c);
  if (!p) return c;
  let [L, a, b] = toLab(p.rgb);
  let C = Math.hypot(a, b);
  if (C < 0.02) return c;
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  // hues no pigment cell makes: magenta/hot pink drifts to rose–coral, lime to olive-emerald, pure cyan to teal-blue
  const hot = clamp((C - 0.07) / 0.12);
  h += hot * (bell(h, 338, 26) * 26 - bell(h, 132, 20) * 14 + bell(h, 196, 22) * 16);
  h = ((h % 360) + 360) % 360;
  // light, saturated colours are structural white + pigment: the chroma ceiling falls toward both ends of lightness
  const cap = capAt(h) * gain * (0.62 + 0.38 * Math.sin(Math.PI * clamp((L - 0.12) / 0.86)));
  const knee = cap * 0.6;
  if (C > knee) C = knee + (cap - knee) * (1 - Math.exp(-(C - knee) / (cap - knee)));
  // very saturated mid-tones also lose a little lightness (pigment absorbs)
  L = L - 0.035 * hot * clamp((L - 0.5) / 0.3);
  const rad = (h * Math.PI) / 180;
  return fmt(fromLab([L, C * Math.cos(rad), C * Math.sin(rad)]), p.a);
}
const mixHex = (c: string, to: string, t: number) => {
  const p = parse(c), q = parse(to);
  if (!p || !q) return c;
  const A = toLab(p.rgb), B = toLab(q.rgb);
  return fmt(fromLab([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]), p.a);
};
const lightness = (c: string) => { const p = parse(c); return p ? toLab(p.rgb)[0] : 0.5; };
const warm = (c: string) => { const p = parse(c); if (!p) return true; const [, a, b] = toLab(p.rgb); return a + b * 0.6 > 0; };

const COLOR_KEYS = new Set(['c', 'edge', 'ring', 'shade', 'color', 'tip', 'mid', 'spotCol', 'col', 'fl']);
/** walk any paint structure (layers, fin paints, ocelli, marks) and naturalise every pigment colour in it */
function walk<T>(o: T, gain: number): T {
  if (Array.isArray(o)) return o.map((x) => walk(x, gain)) as unknown as T;
  if (o && typeof o === 'object') {
    const src = o as Record<string, unknown>, out: Record<string, unknown> = {};
    // luminous organs and iridophore "neon" stripes are light sources / structural mirrors, not pigment
    const g = src.glow === true || src.k === 'photo' ? Math.max(gain, 1.45) : gain;
    for (const k of Object.keys(src)) {
      const v = src[k];
      out[k] = typeof v === 'string' && COLOR_KEYS.has(k) ? (src.k === 'photo' ? v : natural(v, g)) : typeof v === 'object' ? walk(v, g) : v;
    }
    return out as T;
  }
  return o;
}

const VIVID = new Set(['reef', 'jewel', 'streamDisplay', 'tiger', 'iridescent', 'pelagicBold', 'neon', 'grass', 'kelp', 'disruptive']);
const DEEP = new Set(['deepBlack', 'deepRed', 'ghost', 'deepSilver']);

/** Map a whole generated paint job into the natural gamut and restore biological countershading. */
export function naturalizePaint<P extends { color: ColorSpec; fins: object }>(p: P, strategy: string): P {
  const gain = strategy === 'neon' || strategy === 'iridescent' || strategy === 'jewel' ? 1.14 : DEEP.has(strategy) ? 1.1 : 1;
  const color = { ...p.color } as ColorSpec;
  color.top = natural(color.top, gain);
  color.side = natural(color.side, gain);
  color.belly = natural(color.belly, gain);
  if (color.blind) color.blind = natural(color.blind);
  if (color.layers) color.layers = walk(color.layers, gain) as Layer[];
  if (VIVID.has(strategy)) {
    // dorsal melanophores: the back is always the darkest, least chromatic part of a vivid fish
    const melanin = warm(color.side) ? '#3a2f26' : '#22303a';
    const dTop = lightness(color.top) - lightness(color.side);
    color.top = mixHex(color.top, melanin, dTop > -0.06 ? 0.34 : 0.16);
    // ventral iridophores / leucophores: pearl, with a memory of the flank colour
    const lb = lightness(color.belly);
    if (lb < 0.9) color.belly = mixHex(color.belly, warm(color.side) ? '#f1e9dc' : '#e9edf0', clamp((0.92 - lb) * 1.5, 0.12, 0.58));
  }
  return { ...p, color, fins: walk(p.fins, gain) };
}
