import * as THREE from '../three';

export type WatercolorPresetId = 'botanical' | 'wetwash' | 'gouache';
export type StageMoodId = 'paper' | 'wash' | 'indigo';

export interface WatercolorStyle {
  id: WatercolorPresetId;
  label: string;
  /** UV wet-on-wet bleed amplitude around pigment boundaries */
  bleed: number;
  /** Capillary drying-margin (backrun / coffee-ring) darkening on pattern edges */
  edgePool: number;
  /** Mineral pigment granulation settling into paper tooth */
  granulation: number;
  /** Cold-press paper tooth visibility & dry-brush lift */
  paperTooth: number;
  /** Calligraphic sepia-indigo silhouette & contour ink strength */
  ink: number;
  /** Wet-in-wet large wash bloom & chromatic shadow glaze strength */
  bloom: number;
  /** Subtle scale-wash & fine ink crescent clarity */
  scaleInk: number;
  /** Luminosity / saved-paper highlight lift */
  paperLift: number;
}

export const WATERCOLOR_PRESETS: Record<WatercolorPresetId, WatercolorStyle> = {
  botanical: {
    id: 'botanical',
    label: 'Botanical',
    bleed: 0.72,
    edgePool: 0.85,
    granulation: 0.72,
    paperTooth: 0.78,
    ink: 0.88,
    bloom: 0.70,
    scaleInk: 0.85,
    paperLift: 0.78,
  },
  wetwash: {
    id: 'wetwash',
    label: 'Wet Wash',
    bleed: 1.35,
    edgePool: 1.18,
    granulation: 0.92,
    paperTooth: 0.90,
    ink: 0.52,
    bloom: 1.15,
    scaleInk: 0.52,
    paperLift: 0.95,
  },
  gouache: {
    id: 'gouache',
    label: 'Gouache',
    bleed: 0.35,
    edgePool: 0.55,
    granulation: 0.55,
    paperTooth: 0.58,
    ink: 1.05,
    bloom: 0.55,
    scaleInk: 0.96,
    paperLift: 0.62,
  },
};

let cachedPaper: THREE.DataTexture | null = null;
let cachedPaperUrl: string | null = null;

function hash2P(x: number, y: number, period: number, seed: number): number {
  const mask = period - 1;
  const px = x & mask;
  const py = y & mask;
  let h = Math.imul(px, 374761393) ^ Math.imul(py, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
}

function pNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2P(ix, iy, period, seed);
  const b = hash2P(ix + 1, iy, period, seed);
  const c = hash2P(ix, iy + 1, period, seed);
  const d = hash2P(ix + 1, iy + 1, period, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function pNoiseAniso(u: number, v: number, px: number, py: number, seed: number): number {
  const x = u * px;
  const y = v * py;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const ix0 = ((ix % px) + px) % px;
  const ix1 = (ix0 + 1) % px;
  const iy0 = ((iy % py) + py) % py;
  const iy1 = (iy0 + 1) % py;
  const h = (ax: number, ay: number) => {
    let q = Math.imul(ax, 374761393) ^ Math.imul(ay, 668265263) ^ Math.imul(seed, 1442695041);
    q = Math.imul(q ^ (q >>> 13), 1274126177);
    return ((q ^ (q >>> 16)) >>> 0) * 2.3283064365386963e-10;
  };
  const a = h(ix0, iy0), b = h(ix1, iy0), c = h(ix0, iy1), d = h(ix1, iy1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/**
 * Shared seamless 256×256 RGBA watercolor substrate atlas, built once (~4 ms) and reused across all fishes.
 *   R: 300gsm cold-press cotton rag paper tooth (dimples + subtle fiber crests)
 *   G: Mineral pigment granulation / flocculation
 *   B: Wet-in-wet cauliflower bloom & wash turbulence field
 *   A: Flowing directional watercolor brush grain
 */
export function getPaperTexture(): THREE.DataTexture {
  if (cachedPaper) return cachedPaper;
  const S = 256;
  const data = new Uint8Array(S * S * 4);
  const inv = 1 / S;
  for (let y = 0; y < S; y++) {
    const v = y * inv;
    for (let x = 0; x < S; x++) {
      const u = x * inv;
      // R: cold-press paper dimples (soft undulating grain with fine tooth)
      const p1 = pNoise(u, v, 16, 101);
      const p2 = pNoise(u, v, 32, 211);
      const p3 = pNoise(u, v, 64, 307);
      const p4 = pNoise(u, v, 128, 409);
      const tooth = Math.min(1, Math.max(0, 0.34 * p1 + 0.31 * p2 + 0.22 * p3 + 0.13 * p4));

      // G: pigment granulation (clumpy mineral settling + fine speckle, power-of-2 periods)
      const g1 = pNoise(u, v, 32, 521);
      const g2 = pNoise(u, v, 64, 619);
      const g3 = pNoise(u, v, 128, 733);
      const granRaw = 0.44 * g1 + 0.34 * g2 + 0.22 * g3;
      const gran = Math.min(1, Math.max(0, 0.5 + (granRaw - 0.5) * 1.45));

      // B: wet-on-wet bloom field (warped soft clouds for organic backruns & edge bleed)
      const wu = u + (pNoise(u, v, 4, 811) - 0.5) * 0.14;
      const wv = v + (pNoise(u, v, 4, 887) - 0.5) * 0.14;
      const b1 = pNoise(wu, wv, 4, 941);
      const b2 = pNoise(wu, wv, 8, 1031);
      const b3 = pNoise(wu, wv, 16, 1153);
      const bloom = Math.min(1, Math.max(0, 0.52 * b1 + 0.32 * b2 + 0.16 * b3));

      // A: soft horizontal brush-wash grain
      const a1 = pNoiseAniso(u, v, 8, 32, 1291);
      const a2 = pNoiseAniso(u, v, 16, 64, 1367);
      const brush = Math.min(1, Math.max(0, 0.62 * a1 + 0.38 * a2));

      const k = (y * S + x) * 4;
      data[k] = (tooth * 255) | 0;
      data[k + 1] = (gran * 255) | 0;
      data[k + 2] = (bloom * 255) | 0;
      data[k + 3] = (brush * 255) | 0;
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  (tex as unknown as { shared?: boolean; sharedId?: string }).shared = true;
  (tex as unknown as { shared?: boolean; sharedId?: string }).sharedId = 'paper';
  cachedPaper = tex;
  return tex;
}

/** Lightweight tileable data-URL paper overlay for the CSS stage backdrop (generated once). */
export function getPaperOverlayUrl(): string {
  if (cachedPaperUrl !== null) return cachedPaperUrl;
  if (typeof document === 'undefined') return '';
  const tex = getPaperTexture();
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d');
  if (!g) return '';
  const src = tex.image.data as Uint8Array;
  const img = g.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const sk = (y * 256 + x) * 4;
      const tooth = src[sk];
      const gran = src[sk + 1];
      const v = Math.max(0, Math.min(255, Math.round(tooth * 0.72 + gran * 0.28)));
      const dk = (y * S + x) * 4;
      // Warm neutral paper tooth for soft-light/multiply blending
      d[dk] = v;
      d[dk + 1] = Math.max(0, v - 2);
      d[dk + 2] = Math.max(0, v - 6);
      d[dk + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  cachedPaperUrl = cv.toDataURL('image/png');
  return cachedPaperUrl;
}
