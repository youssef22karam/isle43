import * as THREE from '../three';
import { clamp, lerp, rng, smooth } from './math';
import { Batch, faceOut, grid, type C3, type Q4 } from './geom';
import { patchMaterial } from './shader';
import type { Ctx } from './ctx';
const PI = Math.PI, PI2 = Math.PI * 2;
/** fused dental plates: enamel gradient, median suture, growth lines, tooth mosaic at the cutting edge */
function beakTexture(color: string, seed: number) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d')!;
  const R = rng(seed + 4711);
  const base = new THREE.Color(color), white = new THREE.Color('#fbf7ea');
  const css = (c: THREE.Color) => '#' + c.getHexString();
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, css(base.clone().lerp(white, 0.78)));
  gr.addColorStop(0.22, css(base.clone().lerp(white, 0.4)));
  gr.addColorStop(1, css(base.clone().multiplyScalar(0.82)));
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 128);
  // growth lines running from the base to the cutting edge
  for (let x = 0; x < 256; x += 2 + R() * 3) {
    g.fillStyle = `rgba(0,0,0,${0.02 + R() * 0.07})`;
    g.fillRect(x, 0, 1 + R(), 128);
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `rgba(255,255,255,${0.03 + R() * 0.05})`;
    g.fillRect(0, 24 + i * 17 + R() * 6, 256, 2);
  }
  // mosaic of fused teeth along the cutting edge
  for (let i = 0; i < 150; i++) {
    const x = R() * 256, y = R() * R() * 34;
    g.fillStyle = `rgba(255,255,250,${0.1 + R() * 0.22})`;
    g.beginPath(); g.ellipse(x, y, 2 + R() * 2.5, 1.5 + R() * 2, 0, 0, PI2); g.fill();
  }
  // median suture between the left and right plate
  g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(124, 0, 8, 128);
  g.fillStyle = 'rgba(8,10,10,0.62)'; g.fillRect(127, 0, 2, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
/** Lips, chamber and dentition follow the same oral rim and motion field as the body loft. */
export function buildMouth(ctx: Ctx) {
  const { sp, model, L, u, seed, addMesh } = ctx;
  if (!model.hasJaw()) return;
  const m = sp.mouth, c = sp.color;
  const { rictus: rc, sSym, wrap } = model;
  const s00 = wrap === 0 ? 0 : sSym;
  const fold = (phi: number) => (phi <= PI ? phi : PI2 - phi);
  const blendWeights = (from: Q4, to: Q4, t: number): Q4 =>
    [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t), lerp(from[3], to[3], t)];
  // ── the oral rim by arc length: 0 on the midline … 1 at the rictus ────────
  const NR = 32;
  const rs: number[] = [], rl: number[] = [];
  {
    let prev: THREE.Vector3 | null = null, acc = 0;
    for (let i = 0; i <= NR; i++) {
      const t = i / NR, s = s00 + (rc.s - s00) * t * t;
      const p = model.surface(s, model.seamPhi(s));
      if (i === 0) p.z = 0;
      if (prev) acc += p.distanceTo(prev);
      rs.push(s); rl.push(acc); prev = p;
    }
  }
  const rimLen = Math.max(1e-6, rl[NR]);
  const rimS = (uu: number) => {
    const target = clamp(uu) * rimLen;
    let lo = 0, hi = NR;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (rl[mid] < target) lo = mid; else hi = mid; }
    return lerp(rs[lo], rs[hi], (target - rl[lo]) / Math.max(1e-9, rl[hi] - rl[lo]));
  };
  interface Rim { s: number; phi: number; p: THREE.Vector3 }
  /** signed rim parameter: + right flank, − left flank */
  const rimAt = (sg: number): Rim => {
    const uu = Math.min(1, Math.abs(sg));
    const s = rimS(uu);
    const pf = model.seamPhi(s);
    const phi = sg >= 0 ? pf : PI2 - pf;
    const p = model.surface(s, phi);
    if (uu < 1e-6) p.z = 0;
    return { s, phi, p };
  };
  interface Col { A: Rim; N: THREE.Vector3; Bup: THREE.Vector3; u: number }
  const colAt = (sg: number): Col => {
    const A = rimAt(sg);
    const T = rimAt(sg + 0.008).p.sub(rimAt(sg - 0.008).p);
    if (T.lengthSq() < 1e-14) T.set(0, 0, 1);
    T.normalize();
    const N = model.normalAt(A.s, A.phi);
    if (Math.abs(sg) < 1e-6) { N.z = 0; T.set(0, 0, 1); }
    N.addScaledVector(T, -N.dot(T));
    if (N.lengthSq() < 1e-10) N.copy(model.frame(A.s).T).negate();
    N.normalize();
    const B = new THREE.Vector3().crossVectors(N, T).normalize();
    // which way lies the upper jaw? probe the skin on both sides of the seam
    const probe = Math.max(0.0015 * L, 0.03 * rimLen);
    const upperness = (sign: number) => {
      const q = model.drop(A.p.clone().addScaledVector(B, sign * probe), N, probe);
      return model.seamPhi(q.s) - fold(q.phi);
    };
    if (upperness(1) < upperness(-1)) B.negate();
    return { A, N, Bup: B, u: Math.min(1, Math.abs(sg)) };
  };
  // ── proportions ──────────────────────────────────────────────────────────
  const fleshy = clamp(m.lip, 0, 1);
  const isShark = sp.skin.kind === 'placoid';
  const slender = model.slenderJaw();
  // Natural lip scale: compact/small-mouthed teleosts (wrasses, tangs, carp, puffers, bluegill) have
  // proportionally plump, cushiony lips rather than razor-thin seams; sharks have leaner muscular labial folds.
  const lipRef = Math.max(m.gape, Math.min(sp.HL * 0.22, 0.052), (rimLen / L) * 0.67);
  const lipW0 = clamp(lipRef * (slender ? 0.036 + 0.055 * fleshy : isShark ? 0.048 + 0.065 * fleshy : 0.072 + 0.14 * fleshy), 0.0011, slender ? 0.0054 : 0.0128) * L;
  const seat = (C: Col, d: number, lower: boolean) => {
    if (d < 1e-8) return { ...C.A, p: C.A.p.clone() };
    const q = model.drop(C.A.p.clone().addScaledVector(C.Bup, lower ? -d : d), C.N, 0.55 * d + 0.001 * L);
    const onSide = (fold(q.phi) - model.seamPhi(q.s)) * (lower ? 1 : -1) >= -1e-5;
    const wrapping = wrap !== 0 && q.s < s00 && lower === (wrap > 0);
    if ((onSide || wrapping) && q.p.distanceTo(C.A.p) < d * 2.4 + 0.001 * L) return q;
    const { s, phi } = C.A;
    const sign = phi <= PI ? 1 : -1;
    const span = (model.top(s) + model.bot(s) + model.hw(s)) * 0.42 * L;
    const f = clamp(fold(phi) + (lower ? 1 : -1) * d / Math.max(0.002 * L, span), 0, PI);
    const ph = sign === 1 ? f : PI2 - f;
    return { s, phi: ph, p: model.surface(s, ph) };
  };
  const lipH0 = lipW0 * (isShark ? 0.22 + 0.18 * fleshy : 0.30 + 0.40 * fleshy);
  const isBeak = m.teeth === 'beak';
  const beakU = 0.74; // dental plates span this much of the rim either side of the midline
  const beakH = clamp(m.gape * 0.19, 0.0016, 0.011) * L; // exposed plate height at the midline
  const beakT = beakH * 0.26;
  const beakHat = (uu: number, lower: boolean) =>
    isBeak && uu < beakU ? beakH * Math.pow(Math.cos((PI / 2) * (uu / beakU)), 0.55) * (lower ? 0.85 : 1) : 0;
  /** thickness of a dental plate above the gum at distance d from its cutting edge */
  const plateT = (d: number, H: number, lower: boolean) => {
    if (H <= 1e-9) return 0;
    const x = clamp(d / (H * 1.25));
    const k = x < 0.3 ? lerp(lower ? 0.2 : 0.55, 1, smooth(0, 0.3, x)) : lerp(1, 0.04, smooth(0.3, 1, x));
    return beakT * Math.sqrt(H / beakH) * k;
  };
  // ── 1. FLESHY ELASTIC LIPS ────────────────────────────────────────────────
  const NA = 20, OUT = 3, INN = 2, NV = OUT + INN;
  const cols: Col[] = new Array(NA + 1);
  const midC = NA >> 1;
  // Bilateral mirror symmetry for lip rim frames (2× faster!)
  for (let i = midC; i <= NA; i++) {
    const cr = colAt((i / NA) * 2 - 1);
    cols[i] = cr;
    if (i > midC) {
      cols[NA - i] = {
        A: { s: cr.A.s, phi: PI2 - cr.A.phi, p: new THREE.Vector3(cr.A.p.x, cr.A.p.y, -cr.A.p.z) },
        N: new THREE.Vector3(cr.N.x, cr.N.y, -cr.N.z),
        Bup: new THREE.Vector3(cr.Bup.x, cr.Bup.y, -cr.Bup.z),
        u: cr.u,
      };
    }
  }
  const triggerLips = sp.id === 'clown-triggerfish';
  const lipMat = triggerLips
    ? patchMaterial(
        new THREE.MeshPhysicalMaterial({ color: '#e6b422', roughness: 0.3, clearcoat: 0.72, clearcoatRoughness: 0.2, vertexColors: true }),
        u, undefined, { mouth: 1 },
      )
    : ctx.skinMat({ vertexColors: true }, { mouth: 1 });
  ctx.track(lipMat);
  const sideLum = (() => { const q = new THREE.Color(c.side); return 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b; })();
  const darkMouth = clamp((0.22 - sideLum) / 0.18, 0, 1);
  const flesh: C3 = [
    lerp(1, 0.84, darkMouth * 0.55),
    lerp(1, 0.76, 0.28 + 0.52 * fleshy) * lerp(1, 0.78, darkMouth * 0.45),
    lerp(1, 0.73, 0.28 + 0.52 * fleshy) * lerp(1, 0.80, darkMouth * 0.45),
  ];
  const inside: C3 = [lerp(0.46, 0.16, darkMouth), lerp(0.19, 0.07, darkMouth), lerp(0.20, 0.09, darkMouth)];
  for (const isLower of [false, true]) {
    const sgn = isLower ? -1 : 1;
    const rootN: THREE.Vector3[] = [];
    const edge: { p: THREE.Vector3; s: number; phi: number }[] = [];
    // Natural jaw asymmetry: upper lip is slightly fuller on terminal/inferior mouths; lower lip fuller on superior mouths
    const asym = wrap > 0 ? (isLower ? 1.08 : 0.94) : (isLower ? 0.91 : 1.06);
    const g = grid(NA, NV, (uu, vv) => {
      const i = Math.round(uu * NA), k = Math.round(vv * NV);
      const C = cols[i];
      // Subtle organic midline fullness (medial labial cushion) tapering smoothly into the fleshy rictus corner
      const medialPad = 1 + (0.14 + 0.16 * fleshy) * Math.exp(-Math.pow(C.u / 0.38, 2));
      const cornerFold = 0.018 + 0.982 * (1 - smooth(0.61, 1, C.u));
      const taper = cornerFold * asym * medialPad;
      const localScale = (model.top(C.A.s) + model.bot(C.A.s) + model.hw(C.A.s)) * L;
      const fit = slender ? clamp(localScale / Math.max(1e-6, lipW0 * 8), 0.26, 1) : 1;
      const w = lipW0 * taper * fit, hmax = lipH0 * taper * fit;
      const Hb = beakHat(C.u, isLower);
      const off = Hb * 0.56; // on beaked fishes the lip is drawn back and rests on the dental plate
      const hEdge = 0.48 * hmax + plateT(off, Hb, isLower) * 1.05;
      let q: { p: THREE.Vector3; s: number; phi: number }, h: number, tint: number, col: C3;
      const crossParam = k <= OUT ? (k / OUT) * 0.76 : 0.76 + ((k - OUT) / INN) * 0.24;
      if (k <= OUT) {
        const e = k / OUT; // 0 root on the skin … 1 free edge at the seam
        const d = off + w * Math.pow(1 - e, 1.12);
        q = seat(C, d, isLower);
        // Sculpted anatomical lip cross-section: slight labial sulcus indentation near e=0.14,
        // plump rolled fleshy cushion peaking around e=0.58, gently turning inward to meet the opposite lip
        const sulcusDip = isShark ? 0 : -0.10 * fleshy * Math.exp(-Math.pow((e - 0.14) / 0.085, 2)) * smooth(0, 0.08, e);
        const cushion = e < 0.58
          ? Math.pow(smooth(0.04, 0.58, e), 0.88)
          : 1 - 0.52 * Math.pow((e - 0.58) / 0.42, 1.85);
        h = hmax * (cushion + sulcusDip) + plateT(d, Hb, isLower) * 1.05 * smooth(0, 0.45, e);
        if (slender) h -= 0.00010 * L * (1 - smooth(0, 0.24, e));
        if (k === 0) rootN[i] = model.normalAt(q.s, q.phi);
        if (k === OUT) edge[i] = { p: q.p.clone(), s: q.s, phi: q.phi };
        tint = smooth(0.10, 0.74, e);
        col = [lerp(1, flesh[0], tint), lerp(1, flesh[1], tint), lerp(1, flesh[2], tint)];
        // Upper lip rolls slightly proud over the oral seam (natural seal)
        const lipOver = (wrap > 0 ? (isLower ? 0.03 : 0.015) : (isLower ? 0.015 : 0.032)) * w * smooth(0.76, 1, e);
        q.p.addScaledVector(C.N, h).addScaledVector(C.Bup, sgn * lipOver);
      } else {
        const t = (k - OUT) / INN; // rolling smoothly inward into the moist oral margin
        const eb = edge[i];
        q = { p: eb.p.clone(), s: eb.s, phi: eb.phi };
        q.p.addScaledVector(C.N, hEdge - t * (hEdge + 1.25 * hmax + 0.37 * w)).addScaledVector(C.Bup, sgn * 0.025 * w);
        const f = Math.pow(t, 0.68);
        col = [lerp(flesh[0], inside[0], f), lerp(flesh[1], inside[1], f), lerp(flesh[2], inside[2], f)];
      }
      const skin = model.poseAt(q.s, q.phi, isLower);
      const bite = model.poseAt(C.A.s, C.A.phi, isLower);
      const e = smooth(0, OUT, k);
      q.p.x += lerp(skin.jut, bite.jut, e);
      const pl = blendWeights(skin.plastic, bite.plastic, e);
      // Strengthen elastic O-ring rounding & forward roll along the fleshy lip rim
      pl[3] = Math.max(pl[3], (0.35 + 0.65 * fleshy) * Math.sin(PI * clamp(crossParam)) * (1 - smooth(0.70, 1, C.u)) * (slender ? 0.22 : 0.68));
      return {
        p: q.p,
        jaw: lerp(skin.jaw, bite.jaw, e),
        plastic: pl,
        uv: skin.uv,
        col,
        eye: [C.u, crossParam, fleshy, sgn] as Q4,
      };
    }, false, true);
    const probe = Math.round(NA * 0.75);
    faceOut(g, 4 * (NA + 1) + probe, cols[probe].N);
    // weld the root of the fold to the head skin: same position, same shading normal → no visible join
    const GN = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i <= NA; i++) {
      const n = rootN[i];
      if (!n) continue;
      GN.setXYZ(i, n.x, n.y, n.z);
      const k2 = i + NA + 1;
      const mm = new THREE.Vector3(GN.getX(k2), GN.getY(k2), GN.getZ(k2)).lerp(n, 0.55).normalize();
      GN.setXYZ(k2, mm.x, mm.y, mm.z);
    }
    addMesh(g, lipMat, 2, true).name = isLower ? 'lip:lower' : 'lip:upper';
  }
  const mucosa = new THREE.Color('#60333a').lerp(new THREE.Color(c.belly), 0.22).multiplyScalar(lerp(0.68, 0.39, darkMouth));
  const insideMat = patchMaterial(new THREE.MeshPhysicalMaterial({
    color: mucosa, roughness: 0.72, clearcoat: 0.09, clearcoatRoughness: 0.65,
    specularIntensity: 0.16, envMapIntensity: 0.25, side: THREE.DoubleSide, vertexColors: true,
  }), u);
  ctx.track(insideMat);
  const mountInside = (geo: THREE.BufferGeometry, name: string) => {
    const mesh = addMesh(geo, insideMat, 1, true);
    mesh.name = name; mesh.receiveShadow = false; mesh.castShadow = false;
  };

  const bite = (rim: Rim, lower: boolean) => {
    const motion = model.poseAt(rim.s, rim.phi, lower);
    const p = rim.p.clone(); p.x += motion.jut;
    return { p, ...motion };
  };
  const tintCavity = (n: number): C3 => [n, n * 0.83, n * 0.85];
  for (const lower of [false, true]) {
    const shell = grid(8, 12, (uu, vv) => {
      const l = bite(rimAt(-vv), lower), r = bite(rimAt(vv), lower), s = rimS(vv);
      const arch = Math.sin(PI * uu) ** 1.08;
      const dep = lower ? model.mouthY(s) + model.bot(s) : model.top(s) - model.mouthY(s);
      const inset = smooth(0, 0.34, vv) * (1 - smooth(0.68, 1, vv));
      const profile = inset * (slender ? 0.36 : lower ? 0.52 : 0.46);
      const p = l.p.lerp(r.p, uu).addScaledVector(model.frame(s).N, (lower ? -1 : 1) * Math.max(0, dep) * profile * arch * L);
      // At each lateral edge, the roof and floor use the exact bind pose of the matching lip.
      const pl = blendWeights(l.plastic, r.plastic, uu);
      pl[1] *= 1 - arch * 0.83; pl[3] *= 1 - arch * 0.91;
      const shade = lerp(0.69, 0.032, smooth(0.08, 0.96, vv)) * (0.94 - 0.40 * arch);
      return { p, jaw: lerp(l.jaw, r.jaw, uu), plastic: pl, col: tintCavity(shade) };
    }, lower, true);
    mountInside(shell, lower ? 'oral:floor' : 'oral:palate');
  }
  for (const side of [1, -1]) {
    const corner = grid(6, 4, (uu, vv) => {
      const edge = Math.sin(PI * vv), start = slender ? 0.85 : 0.74;
      const a = rimAt(side * lerp(start + (1 - start) * edge * 0.40, 1, uu));
      const up = bite(a, false), low = bite(a, true);
      const p = up.p.lerp(low.p, vv);
      const inward = (0.00043 + (1 - uu) * (0.0015 + 0.004 * edge)) * L;
      p.addScaledVector(model.normalAt(a.s, a.phi), -inward);
      return { p, jaw: lerp(up.jaw, low.jaw, vv), plastic: blendWeights(up.plastic, low.plastic, vv), col: tintCavity(0.12 + 0.29 * (1 - edge) * (1 - uu)) };
    }, false, true);
    mountInside(corner, side === 1 ? 'oral:corner:R' : 'oral:corner:L');
  }
  // ── 4. DENTITION ──────────────────────────────────────────────────────────
  if (isBeak) {
    // Fused dental plates (parrotfishes, puffers): two veneers that grow out of the gum and END at the
    // cleft. The upper plate overbites the lower by a few percent and stands slightly prouder, so the
    // closed beak shows one bite line – the plates can no longer pass through each other.
    const tex = beakTexture(m.beak ?? '#ece3ce', seed);
    const beakMat = patchMaterial(
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: tex, roughness: 0.26, clearcoat: 0.85, clearcoatRoughness: 0.12 }),
      u,
    );
    ctx.track(beakMat); ctx.track(tex);
    const NB = 14, NVB = 3;
    const bcols: Col[] = [];
    for (let i = 0; i <= NB; i++) bcols.push(colAt(((i / NB) * 2 - 1) * beakU));
    for (const isLower of [false, true]) {
      const sgn = isLower ? -1 : 1;
      const g = grid(NB, NVB, (uu, vv) => {
        const i = Math.round(uu * NB), k = Math.round(vv * NVB);
        const C = bcols[i];
        const H = beakHat(C.u, isLower);
        const edgeD = (isLower ? 0.018 : -0.024) * H; // + = on its own jaw, − = overbite across the cleft
        let d: number, t: number;
        if (k === 0) { d = edgeD + 0.14 * H; t = -0.9 * beakT * Math.sqrt(H / beakH); } // inner face of the cutting edge
        else if (k === 1) { d = edgeD + 0.03 * H; t = plateT(0, H, isLower) * 0.4; }
        else {
          const x = (k - 2) / (NVB - 2);
          d = lerp(edgeD, H * 1.25, Math.pow(x, 1.15));
          t = plateT(Math.max(0, d), H, isLower);
        }
        const q = Math.abs(d) < 1e-7 ? { p: C.A.p.clone() }
          : model.drop(C.A.p.clone().addScaledVector(C.Bup, sgn * d), C.N, 0.5 * Math.abs(d) + 0.002 * L);
        const p = q.p.addScaledVector(C.N, t);
        const jw = isLower ? model.jawWeight(C.A.s, 0) : model.upperJawWeight(C.A.s, C.A.phi);
        if (isLower) p.x += model.jutAt(C.A.s, 0) * L;
        return { p, jaw: jw, plastic: model.plasticAt(C.A.s, C.A.phi, isLower), uv: [uu, clamp((k - 1) / (NVB - 1))] as [number, number] };
      });
      const probe = Math.round(NB * 0.5);
      faceOut(g, Math.floor(NVB * 0.5) * (NB + 1) + probe, bcols[probe].N);
      addMesh(g, beakMat, 2, true);
    }
  } else if (m.teeth !== 'none' && m.tn > 0) {
    const batch = new Batch();
    // Sculpted, tapered tooth crown with pinched alveolar root neck and slight lingual recurve
    const cone = new THREE.ConeGeometry(0.24, 1, 6, 2);
    cone.translate(0, 0.5, 0);
    {
      const P = cone.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < P.count; i++) {
        const y = clamp(P.getY(i), 0, 1);
        // Root collar narrows at y=0, swells slightly at y=0.14, then tapers smoothly to a sharp apex at y=1
        const profile = y < 0.999 ? (y < 0.15 ? lerp(0.72, 1.04, y / 0.15) : Math.pow(1 - (y - 0.15) / 0.85, 0.82) / Math.max(1e-4, 1 - y)) : 1;
        const curveZ = -0.055 * y * y * (1 - 0.35 * y);
        P.setXYZ(i, P.getX(i) * profile, y, P.getZ(i) * profile + curveZ);
      }
      cone.computeVertexNormals();
    }
    const tr = rng(seed + 77);
    const rows = m.teeth === 'shark' ? 2 : 1; // functional outer row + inner replacement row in sharks
    // snaggle-toothed: only deep-sea fang hunters and shortfin mako expose fangs outside the closed lips
    const snaggle = ['shortfin-mako', 'sloane-s-viperfish', 'black-dragonfish', 'humpback-anglerfish'].some((id) => sp.id === id || sp.id.startsWith(id + '~'))
      || (m.teeth === 'fang' && m.ts >= 0.017 && /Deep sea/.test(sp.group));
    const lipR = Math.max(lipH0 * 1.35, 0.0011 * L);
    // Fast analytic superellipse skin ceiling and floor at (station s, lateral offset zAbs in SL)
    const sqP = clamp(sp.body.sq, 1.2, 6), invSq = 1 / sqP;
    const jawEnvelopeAt = (s0: number, zAbsSL: number) => {
      const s = clamp(s0, Math.max(0.0015, model.sMin + 0.001), 0.96);
      const wMax = model.hw(s);
      const frac = wMax > 1e-6 ? Math.min(zAbsSL / wMax, 0.82) : 0;
      const kY = Math.pow(Math.max(0, 1 - Math.pow(frac, sqP)), invSq);
      return { s, wMax: wMax * L, yCeil: model.top(s) * kY * L, yFloor: -model.bot(s) * kY * L };
    };
    for (let row = 0; row < rows; row++)
      for (const side of [1, -1] as const)
        for (const upper of [true, false]) {
          const n = m.tn;
          for (let i = 0; i < n; i++) {
            const t = ((i + 0.5) / (n + 0.45)) * 0.84;
            const R0 = rimAt(side * t);
            const ctr = model.local(R0.s, model.mouthY(Math.min(R0.s, rc.s)), 0);
            const inset = (snaggle ? 0.10 : m.teeth === 'shark' ? 0.24 : 0.20) + row * 0.085;
            const f = model.frame(R0.s);
            const backOff = lipR * (snaggle ? 0.45 : m.teeth === 'shark' ? 1.45 : 1.25) + row * lipR * 0.6;
            const pBite = R0.p.clone().lerp(ctr, inset).addScaledVector(f.T, backOff);
            if (!upper) pBite.x += model.jutAt(R0.s, 0) * L;
            const sLoc = model.project(pBite).s;
            const env = jawEnvelopeAt(sLoc, Math.abs(pBite.z) / L);
            // Keep dental arch strictly inside lateral cheek skin
            const maxZ = env.wMax * (snaggle ? 0.82 : 0.74);
            if (Math.abs(pBite.z) > maxZ) pBite.z = side * maxZ;
            const spanY = env.yCeil - env.yFloor;
            if (spanY < 0.0022 * L) continue;
            const frameY = pBite.clone().sub(model.local(env.s, 0, 0)).dot(model.frame(env.s).N);
            const ySeam = clamp(frameY, env.yFloor + 0.14 * spanY, env.yCeil - 0.14 * spanY);
            const availUp = Math.max(0, env.yCeil - ySeam);
            const availLo = Math.max(0, ySeam - env.yFloor);
            const availOwn = upper ? availUp : availLo;
            const availOpp = upper ? availLo : availUp;
            if (availOwn < 0.001 * L || availOpp < 0.0009 * L) continue;
            let h = m.ts * L * (row === 0 ? 1 : 0.72) * (slender && !snaggle ? 0.65 : 1);
            let rad = 1, flatK = 1;
            switch (m.teeth) {
              case 'fang': h *= (i % 3 === 0 ? 1.42 : 0.64) * (1.16 - t * 0.52) * (0.9 + tr() * 0.2); rad = 0.46; break;
              case 'tri': rad = 1.42; flatK = 0.30; h *= 1.02 - 0.32 * t; break;
              case 'shark': rad = 1.45; flatK = 0.26; h *= (upper ? 1.04 : 0.84) * (1.05 - 0.42 * t); break;
              case 'needle': rad = 0.42; h *= 0.82 + tr() * 0.34; break;
              case 'fine': h *= 0.55; rad = 0.65; break;
            }
            // Seat the tooth base `lp` on the alveolar ridge inside its own jaw, leaving >= 68% of the jaw thickness outside the root!
            const rootDepth = Math.min(h * (snaggle ? 0.14 : 0.26), availOwn * 0.30);
            const lp = model.local(env.s, (ySeam + (upper ? 1 : -1) * rootDepth) / L, pBite.z / L);
            const dir = f.N.clone()
              .multiplyScalar(upper ? -1 : 1)
              .addScaledVector(f.T, (m.teeth === 'shark' || m.teeth === 'tri' ? 0.22 : 0.30) + row * 0.22)
              .add(new THREE.Vector3(0, 0, -side * (0.20 + 0.12 * t)))
              .normalize();
            const vCos = Math.max(0.35, Math.abs(dir.dot(f.N)));
            // Bound tooth height so closed-mouth teeth never pierce the opposite jaw skin (chin or snout)
            const maxCross = snaggle ? availOpp * 0.84 : Math.min(availOpp * 0.44, spanY * 0.34);
            const maxH = (rootDepth + maxCross) / vCos;
            h = Math.min(h, maxH, availOwn * 1.45);
            if (h < 0.0007 * L) continue;
            // Verify 3D tip clearance at the tip station so curved/subterminal snouts never expose tips at 0° gape
            const tip = lp.clone().addScaledVector(dir, h);
            const sTip = model.project(tip).s;
            const envTip = jawEnvelopeAt(sTip, Math.abs(tip.z) / L);
            const margin = (snaggle ? 0.08 : 0.21) * (envTip.yCeil - envTip.yFloor);
            const section = model.frame(envTip.s), origin = model.local(envTip.s, 0, 0);
            const tipY = tip.clone().sub(origin).dot(section.N), rootY = lp.clone().sub(origin).dot(section.N), dirY = dir.dot(section.N);
            if (!snaggle) {
              if (upper && tipY < envTip.yFloor + margin) {
                const safeY = envTip.yFloor + margin;
                if (rootY > safeY && dirY < -1e-4) h = Math.min(h, (rootY - safeY) / -dirY);
                else continue;
              } else if (!upper && tipY > envTip.yCeil - margin) {
                const safeY = envTip.yCeil - margin;
                if (rootY < safeY && dirY > 1e-4) h = Math.min(h, (safeY - rootY) / dirY);
                else continue;
              }
            }
            if (h < 0.0007 * L) continue;
            // Align the tooth's wide mesio-distal blade along the dental arch tangent and its thin labio-lingual axis across the jaw
            const tA = rimAt(side * Math.min(0.98, t + 0.025)).p.sub(rimAt(side * Math.max(0.001, t - 0.025)).p);
            if (tA.lengthSq() < 1e-12) tA.set(0, 0, side);
            const yAx = dir.clone().normalize();
            const xAx = tA.addScaledVector(yAx, -tA.dot(yAx));
            if (xAx.lengthSq() < 1e-10) xAx.set(0, 0, 1).addScaledVector(yAx, -yAx.z);
            xAx.normalize();
            const zAx = new THREE.Vector3().crossVectors(xAx, yAx).normalize();
            // Ensure +zAx points lingually (into the mouth cavity) so the lingual recurve hooks inward
            const toCenter = ctr.clone().sub(lp);
            if (zAx.dot(toCenter) < 0) { xAx.negate(); zAx.negate(); }
            const mat4 = new THREE.Matrix4().makeBasis(
              xAx.multiplyScalar(h * rad),
              yAx.multiplyScalar(h),
              zAx.multiplyScalar(h * rad * flatK),
            ).setPosition(lp);
            const jw = upper ? model.upperJawWeight(R0.s, R0.phi) : model.jawWeight(R0.s, 0);
            batch.add(cone, mat4, jw, undefined, 0, model.plasticAt(R0.s, R0.phi, !upper));
          }
        }
    // Enameloid gradient from warm dentine root collar (v=0) to gleaming translucent white cusp (v=1)
    const tData = new Uint8Array(64 * 4);
    for (let y = 0; y < 64; y++) {
      const v = y / 63;
      const r = Math.round(lerp(210, 255, Math.pow(v, 0.55)));
      const g = Math.round(lerp(196, 254, Math.pow(v, 0.58)));
      const b = Math.round(lerp(172, 250, Math.pow(v, 0.65)));
      const o = y * 4;
      tData[o] = r; tData[o + 1] = g; tData[o + 2] = b; tData[o + 3] = 255;
    }
    const toothTex = new THREE.DataTexture(tData, 1, 64, THREE.RGBAFormat);
    toothTex.colorSpace = THREE.SRGBColorSpace;
    toothTex.magFilter = THREE.LinearFilter;
    toothTex.minFilter = THREE.LinearFilter;
    toothTex.needsUpdate = true;
    const toothMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: toothTex, roughness: 0.18, clearcoat: 0.78, clearcoatRoughness: 0.12 }), u);
    ctx.track(toothTex);
    cone.dispose();
    if (!batch.empty) addMesh(batch.build(), toothMat, 2).name = 'teeth';
  }
}
