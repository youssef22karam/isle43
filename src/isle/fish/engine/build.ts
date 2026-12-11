import * as THREE from '../three';
import { BodyModel } from './model';
import type { Species } from './types';
import { clamp, DEG, lerp } from './math';
import { ensureAttrs, makeInkMaterial, makeUniforms, patchMaterial, type FishUniforms } from './shader';
import { makeSkinLook, paintBump, paintSkin, recycleSkinCanvas } from './skin';
import { buildMouth } from './mouth';
import { buildEyes } from './eyes';
import { buildGills } from './gills';
import { buildFins } from './fins';
import { buildExtras } from './extras';
import { buildDermis } from './dermis';
import type { Ctx } from './ctx';
import { constrainAnatomy } from './anatomy';
import { buildHorse } from './seahorse';
const SWIM: Record<string, { amp: number; wave: number; freq: number; a0: number; pow: number; flap: number; finWave: number }> = {
  carangiform: { amp: 0.05, wave: 7, freq: 7, a0: 0.1, pow: 2.2, flap: 0.012, finWave: 0.003 },
  subcarangiform: { amp: 0.06, wave: 6.5, freq: 6, a0: 0.14, pow: 1.8, flap: 0.012, finWave: 0.003 },
  thunniform: { amp: 0.045, wave: 5.5, freq: 9, a0: 0.04, pow: 3.6, flap: 0.004, finWave: 0.0 },
  anguilliform: { amp: 0.065, wave: 12, freq: 6, a0: 0.3, pow: 1.1, flap: 0.01, finWave: 0.004 },
  ostraciiform: { amp: 0.06, wave: 2.5, freq: 8, a0: 0, pow: 7, flap: 0.03, finWave: 0.006 },
  labriform: { amp: 0.018, wave: 5, freq: 4, a0: 0.1, pow: 2, flap: 0.035, finWave: 0.004 },
  rajiform: { amp: 0.01, wave: 6, freq: 3, a0: 0, pow: 3, flap: 0.004, finWave: 0 },
  syngnathiform: { amp: 0.0, wave: 4, freq: 2, a0: 0, pow: 2, flap: 0.02, finWave: 0.015 },
  // sharks & sawfishes: stiff head and trunk, less than one wavelength on the body, the tail does the work
  selachian: { amp: 0.058, wave: 5.2, freq: 4.4, a0: 0.035, pow: 2.1, flap: 0.008, finWave: 0.002 },
  still: { amp: 0.012, wave: 5, freq: 3, a0: 0.1, pow: 2, flap: 0.01, finWave: 0.002 },
  // ornamental display fishes: a slow, elegant body wave while long veil fins ripple and billow
  ornate: { amp: 0.034, wave: 5.4, freq: 3.1, a0: 0.12, pow: 1.9, flap: 0.034, finWave: 0.0125 },
};
export interface FishBuild {
  group: THREE.Group;
  model: BodyModel;
  uniforms: FishUniforms;
  swim: (typeof SWIM)[string];
  wing: number;
  radius: number;
  maxGape?: number;
  dispose: (retainMaterial?: (m: THREE.Material) => boolean) => void;
  /** constructions with their own articulation (seahorses) are advanced once per frame */
  tick?: (s: { ft: number; clock: number; dt: number; fins: boolean; eyes: boolean; swim: boolean; gape: number }) => void;
  /** where a close-up view should look, and how large the framed part is */
  focus?: (view: string) => { at: THREE.Vector3; size: number; dir?: THREE.Vector3 } | undefined;
}
const PI = Math.PI, PI2 = Math.PI * 2;
/** An eyeball never outgrows the skull that houses it (generated, hybrid and measured heads alike). Oversized globes on a
 *  narrow forehead made the two orbital collars cross the dorsal midline and fold the skull into shards, and pushed the
 *  cornea out of the head like a bubble. The globe is limited by the local skull half-width and depth and kept behind
 *  the snout tip; turret eyes, bent bodies and batoids keep their own laws. */
export const EYE_FIT = { w: 1.3, d: 0.46 };
export function fitEye(sp: Species, L = 2): Species {
  const e = sp.eye, b = sp.body;
  if (!(e.d > 0) || sp.plan !== 'fish' || b.disc || (b.bend && b.bend.length > 1) || e.y >= 0.72) return sp;
  const m = new BodyModel(sp, L);
  const s = clamp(e.s, 0.01, 0.6);
  const depth = m.top(s) + m.bot(s), hw = m.hw(s);
  const dMax = Math.max(0.006, Math.min(EYE_FIT.w * hw, EYE_FIT.d * depth));
  const d = Math.min(e.d, dMax);
  const sNew = Math.max(e.s, d * 0.6 + 0.006);
  if (d >= e.d - 1e-6 && sNew <= e.s + 1e-6) return sp;
  return { ...sp, eye: { ...e, d: +d.toFixed(4), s: +sNew.toFixed(4) } };
}
// ─────────────────────────────────────────────────────────────────────────────
export function buildFish(sp: Species, seed = 1, { paint = true }: { paint?: boolean } = {}): FishBuild {
  if (sp.horse) return buildHorse(sp, seed);
  const L = 2;
  sp = constrainAnatomy(sp);
  // measured atlas species keep their photographed proportions; generated, hybrid and offspring heads are fitted
  if (sp.id.includes('~') || sp.id.startsWith('novo-')) sp = fitEye(sp, L);
  const model = new BodyModel(sp, L).ensureLUT();
  const u = makeUniforms();
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const addMesh = (g: THREE.BufferGeometry, m: THREE.Material, order = 0, shareMat = false) => {
    ensureAttrs(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    disposables.push(g);
    if (!shareMat) disposables.push(m);
    return mesh;
  };
  const { rictus: rc, sSym, wrap } = model;
  const jawed = model.hasJaw();
  // ── BODY LOFT ──────────────────────────────────────────────────────────────
  // rings run continuously from the true anterior tip (sMin = −rostrum.len on billfishes/paddlefish/sawfish,
  // 0 otherwise) to the caudal base, packed at the tip and head and snapped onto jaw landmarks
  const NS0 = 56, nU = 9, nL = 8;
  const ring = 2 * (nU + nL) + 4;
  const sAt: number[] = [];
  if (model.sMin < 0) {
    const NR = 18;
    for (let i = 0; i < NR; i++) {
      const f = 0.5 - 0.5 * Math.cos((PI * i) / NR);
      sAt.push(lerp(model.sMin, 0, f));
    }
  }
  for (let i = 0; i <= NS0; i++) sAt.push(Math.pow(i / NS0, 1.55));
  // the rounded snout cap leaves the axis like √s: a few extra rings right at the pole keep it smooth
  if (model.sMin >= 0) {
    sAt.push(1.2e-5, 4.5e-5, 9.5e-5, 3.3e-4, 7.2e-4);
    sAt.sort((a, b) => a - b);
  }
  if (jawed) {
    // Explicit landmark stations prevent any triangle from straddling the point where the cleft starts.
    for (const v of [sSym, model.mouthTip.s, rc.s, model.hinge.s]) {
      if (v <= model.sMin || v >= 1) continue;
      const close = sAt.findIndex((s) => Math.abs(s - v) < 1e-5);
      if (close > 0) sAt[close] = v;
      else if (close < 0) sAt.push(v);
    }
    sAt.sort((a, b) => a - b);
  }
  const NS = sAt.length - 1;
  const nV = (NS + 1) * ring;
  const pos = new Float32Array(nV * 3);
  const uvs = new Float32Array(nV * 2);
  const jaw = new Float32Array(nV);
  const gill = new Float32Array(nV);
  const plastic = new Float32Array(nV * 4);
  const v3 = new THREE.Vector3();
  // Evaluate right flank [0..PI] once per ring and mirror-copy across z = 0 (2× faster, exact bilateral symmetry)
  const half = nU + nL + 2;
  for (let i = 0; i <= NS; i++) {
    const s = sAt[i];
    const pm = model.seamPhi(s);
    const uS = model.uOf(s);
    const o = i * ring;
    for (let q = 0; q < 2; q++) {
      const a = q === 0 ? 0 : pm, b = q === 0 ? pm : PI, n = q === 0 ? nU : nL, isLo = q === 1;
      const base = q === 0 ? 0 : nU + 1;
      const mirBase = q === 0 ? ring - 1 : half + nL;
      for (let j = 0; j <= n; j++) {
        const phi = lerp(a, b, j / n);
        model.surface(s, phi, v3);
        const pose = model.poseAt(s, phi, isLo);
        const x = v3.x + pose.jut, y = v3.y, z = v3.z, vU = phi / PI2;
        const pl = pose.plastic;
        const k = o + base + j, k3 = k * 3, k2 = k * 2, k4 = k * 4;
        pos[k3] = x; pos[k3 + 1] = y; pos[k3 + 2] = z;
        uvs[k2] = uS; uvs[k2 + 1] = vU;
        jaw[k] = pose.jaw; gill[k] = pose.gill;
        plastic[k4] = pl[0]; plastic[k4 + 1] = pl[1]; plastic[k4 + 2] = pl[2]; plastic[k4 + 3] = pl[3];
        const m = o + mirBase - j, m3 = m * 3, m2 = m * 2, m4 = m * 4;
        pos[m3] = x; pos[m3 + 1] = y; pos[m3 + 2] = -z;
        uvs[m2] = uS; uvs[m2 + 1] = 1 - vU;
        jaw[m] = pose.jaw; gill[m] = pose.gill;
        plastic[m4] = pl[0]; plastic[m4 + 1] = pl[1]; plastic[m4 + 2] = pl[2]; plastic[m4 + 3] = pl[3];
      }
    }
  }
  const idx: number[] = [];
  const segStart = [0, nU + 1, nU + nL + 2, nU + 2 * nL + 3];
  const segN = [nU, nL, nL, nU];
  for (let i = 0; i < NS; i++)
    for (let q = 0; q < 4; q++)
      for (let j = 0; j < segN[q]; j++) {
        // No ribbon of collapsed vertices in front of a wrapped mouth: once the
        // jaws separate that ribbon would become a visible triangular flap.
        if (jawed && sAt[i + 1] <= sSym + 1e-9 && (wrap > 0 ? q === 0 || q === 3 : wrap < 0 && (q === 1 || q === 2))) continue;
        const a = i * ring + segStart[q] + j, b = a + 1, c = a + ring, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
  const bodyG = new THREE.BufferGeometry();
  bodyG.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  bodyG.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  bodyG.setAttribute('aJaw', new THREE.BufferAttribute(jaw, 1));
  bodyG.setAttribute('aGill', new THREE.BufferAttribute(gill, 1));
  bodyG.setAttribute('aPlastic', new THREE.BufferAttribute(plastic, 4));
  bodyG.setIndex(idx);
  bodyG.computeVertexNormals();
  {
    // weld the shading across the four seams of every ring. Coincident vertices share one normal, except
    // across the open cleft where the upper and lower lip must keep their own (that crease IS the mouth).
    const N = bodyG.getAttribute('normal') as THREE.BufferAttribute;
    const cleft0 = wrap === 0 ? 0 : sSym;
    for (let i = 0; i <= NS; i++) {
      const o = i * ring;
      const open = jawed && sAt[i] >= cleft0 - 1e-9 && sAt[i] < rc.s - 1e-9;
      const J: [number, boolean][] = [
        [o, false], [o + nU, false], [o + nU + 1, true], [o + nU + nL + 1, true],
        [o + nU + nL + 2, true], [o + nU + 2 * nL + 2, true], [o + nU + 2 * nL + 3, false], [o + ring - 1, false],
      ];
      const used = J.map(() => false);
      for (let a = 0; a < J.length; a++) {
        if (used[a]) continue;
        const grp = [J[a][0]];
        const ax = pos[J[a][0] * 3], ay = pos[J[a][0] * 3 + 1], az = pos[J[a][0] * 3 + 2];
        for (let b = a + 1; b < J.length; b++) {
          if (used[b]) continue;
          const dx = pos[J[b][0] * 3] - ax, dy = pos[J[b][0] * 3 + 1] - ay, dz = pos[J[b][0] * 3 + 2] - az;
          if (dx * dx + dy * dy + dz * dz < 1e-14 && (!open || J[a][1] === J[b][1])) { grp.push(J[b][0]); used[b] = true; }
        }
        if (grp.length < 2) continue;
        let x = 0, y = 0, z = 0;
        for (const q of grp) { x += N.getX(q); y += N.getY(q); z += N.getZ(q); }
        const l = Math.hypot(x, y, z) || 1;
        for (const q of grp) N.setXYZ(q, x / l, y / l, z / l);
      }
    }
    N.needsUpdate = true;
  }
  // Geometry diagnostics may skip rasterizing pigments; the lofts and the shader pose are identical.
  const bump = paintBump(model, seed);
  const skin: { tex: THREE.Texture; canvas?: HTMLCanvasElement } = paint ? paintSkin(model, seed) : { tex: bump };
  const look = makeSkinLook(model, bump, seed, paint);
  if (look.headMap) disposables.push(look.headMap);
  const c = sp.color;
  // Harmonize calligraphic dip-pen ink color with the specimen's own dorsal pigment (deep warm sepia-indigo, never harsh black)
  {
    const topC = new THREE.Color(c.top);
    const inkBase = new THREE.Color('#242738');
    u.uInkCol.value.copy(inkBase).lerp(topC.multiplyScalar(0.28), 0.36);
  }
  // Keep every fish body, lip, orbit, gill cover & dermal tag strictly opaque so background & internal oral meshes never bleed through.
  const lambertParams = (extra?: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterialParameters => ({
    map: extra?.map !== undefined ? extra.map : skin.tex,
    color: extra?.color ?? 0xffffff,
    metalness: extra?.metalness ?? (c.metal ?? 0),
    iridescence: extra?.iridescence ?? (c.iri ?? 0),
    iridescenceIOR: 1.38,
    vertexColors: extra?.vertexColors ?? false,
    transparent: extra?.transparent ?? false,
    opacity: extra?.opacity ?? 1,
    side: extra?.side ?? THREE.FrontSide,
    depthWrite: extra?.depthWrite ?? true,
    polygonOffset: extra?.polygonOffset ?? false,
    polygonOffsetFactor: extra?.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: extra?.polygonOffsetUnits ?? 0,
  });
  const bodyMat = patchMaterial(new THREE.MeshLambertMaterial(lambertParams()), u, undefined, { skin: look, cutSockets: true });
  const tintMat = patchMaterial(new THREE.MeshLambertMaterial(lambertParams({ vertexColors: true })), u, undefined, { skin: look });
  const tagMat = patchMaterial(new THREE.MeshLambertMaterial(lambertParams({ vertexColors: true })), u, undefined, { skin: look, tag: true });
  addMesh(bodyG, bodyMat, 1).name = 'body';
  // Calligraphic hand-drawn ink silhouette hull reusing bodyG directly (0 ms geometry build time!)
  const inkMat = makeInkMaterial(u, true);
  const inkMesh = new THREE.Mesh(bodyG, inkMat);
  inkMesh.name = 'body:ink';
  inkMesh.renderOrder = 0;
  inkMesh.frustumCulled = false;
  inkMesh.castShadow = false;
  group.add(inkMesh);
  if (paint) disposables.push({ dispose: () => { skin.tex.dispose(); recycleSkinCanvas(skin.canvas); } });
  disposables.push(tintMat, tagMat, inkMat);
  // ── anatomical sub-builders (all positioned through the same BodyModel) ──
  const ctx: Ctx = {
    sp, model, L, u, seed, addMesh, bodyMat, tintMat, tagMat, skinLook: look, skinTex: skin.tex, bump,
    skinMat: (extra, opt) => patchMaterial(new THREE.MeshLambertMaterial(lambertParams(extra)), u, undefined, { skin: look, ...opt }),
    track: (d) => disposables.push(d),
  };
  if (jawed) buildMouth(ctx);
  buildEyes(ctx);
  buildGills(ctx);
  buildFins(ctx);
  buildExtras(ctx);
  buildDermis(ctx);
  // ── animation constants & plan orientation ────────────────────────────────
  const swim = SWIM[sp.swim.mode] ?? SWIM.carangiform;
  const fwd0 = model.frame(0).T.clone().negate();
  u.uFwd.value.set(fwd0.x, fwd0.y).normalize();
  u.uHinge.value.copy(model.hingeXY());
  u.uMaxGape.value = model.jawAngle() * DEG;
  u.uProtrude.value = model.protrudeAmt();
  u.uGular.value = model.gularAmt();
  {
    // opercular pump: amplitude of the free margin and the head ellipse that gives the outward direction
    const sH = clamp(sp.HL, 0.03, 0.9);
    const t = model.top(sH), b = model.bot(sH), w = model.hw(sH);
    u.uGillAmp.value = model.gills.length ? sp.skin.kind === 'placoid' ? clamp(w * 0.18, 0.0042, 0.012) : clamp(w * 0.28, 0.0065, 0.022) : 0;
    u.uGillE.value.set(model.local(sH, (t - b) / 2, 0).y, 1 / Math.pow(Math.max(1e-3, ((t + b) / 2) * L), 2), 1 / Math.pow(Math.max(1e-3, w * L), 2));
  }
  u.uL.value = L;
  u.uX0.value = model.local(0, 0, 0).x;
  u.uAmp.value = sp.body.bend ? 0 : swim.amp;
  u.uWave.value = swim.wave;
  u.uFreq.value = swim.freq;
  u.uA0.value = swim.a0;
  u.uPow.value = swim.pow;
  u.uFlap.value = swim.flap;
  u.uFinWave.value = swim.finWave;
  let wing = 0;
  if (sp.plan === 'ray') {
    const soaring = !!sp.cephalic || (sp.body.disc?.span ?? 0.4) > 0.62;
    wing = soaring ? 0.22 : 0.11;
    u.uSpan.value = (sp.body.disc?.span ?? 0.5) * L;
    u.uWingF.value = soaring ? 1.45 : 2.3;
  }
  u.uWing.value = wing;
  if (sp.plan === 'flatR') group.rotation.x = -Math.PI / 2;
  if (sp.plan === 'flatL') group.rotation.x = Math.PI / 2;
  const box = new THREE.Box3().setFromObject(group);
  const radius = box.getSize(new THREE.Vector3()).length() / 2;
  const ctr = box.getCenter(new THREE.Vector3());
  const localCtr = ctr.clone().applyQuaternion(group.quaternion.clone().invert());
  // preserve exact z = 0 symmetry plane for all bilateral fishes & rays!
  if (sp.plan === 'fish' || sp.plan === 'ray') localCtr.z = 0;
  group.children.forEach((ch) => ch.position.sub(localCtr));
  return {
    group, model, uniforms: u, swim, wing, radius,
    dispose: (retainMaterial) => {
      for (const d of disposables) {
        if (retainMaterial && d instanceof THREE.Material && retainMaterial(d)) continue;
        d.dispose();
      }
    },
  };
}
