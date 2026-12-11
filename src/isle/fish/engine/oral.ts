// ─────────────────────────────────────────────────────────────────────────────
//  Jawless sucker-disc mouth (lampreys) – built as the organ is built.
//
//  A lamprey has no jaws. Its head ends in the ORAL HOOD (BodyModel's oral-hood law gives the head that blunt
//  form), and the antero-ventral face of the hood is the ORAL DISC:
//    · a fleshy collar that rises out of the head skin (welded to it: same texture, same normals at its root)
//      into a soft marginal lip fringed with ORAL FIMBRIAE (leaf-like papillae that seal the sucker);
//    · inside the lip the concave BUCCAL FUNNEL, a real cavity sunk into the head (the skin is opened over it,
//      like an eye socket), lined with pale mucosa that darkens toward the throat;
//    · horny (keratin) teeth on the funnel wall, all hooked toward the mouth: the SUPRAORAL LAMINA (a bar with two
//      stout cusps in front of the mouth), the INFRAORAL LAMINA (a curved bar with seven cusps behind it), four
//      bicuspid LATERAL CIRCUMORALS on each side, curved radiating rows of disc teeth that shrink toward the rim,
//      and a ring of tiny MARGINALS;
//    · in the centre the mouth opening with the rasping TONGUE (piston) and its serrated lingual laminae.
//  The disc is seated by measuring the head it sits on (support point, footprint and skin height in every
//  direction around its axis), so it can never float off the head or sink through it, whatever the genome.
//  Behind the eye lie the seven BRANCHIAL PORES, and on top of the head the single median NOSTRIL.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from '../three';
import { clamp, hashStr, lerp, rng, smooth } from './math';
import { Batch, faceOut, grid, type C3, type Q4 } from './geom';
import { patchMaterial } from './shader';
import type { Ctx } from './ctx';

const PI = Math.PI, PI2 = Math.PI * 2;
/** the disc faces forward and down: angle of its axis below the long axis of the head */
const TILT = (58 * PI) / 180;

export function buildOral(ctx: Ctx) {
  const { sp, model } = ctx;
  if ((sp.mouth.kind ?? 'jaw') !== 'disc' || sp.plan !== 'fish' || model.bent || sp.body.disc) return;
  suckerDisc(ctx);
  branchialPores(ctx);
}

function suckerDisc(ctx: Ctx) {
  const { sp, model, L, u, seed, addMesh } = ctx;
  const rnd = rng(((seed | 0) ^ hashStr(sp.id)) + 0x0d15c);
  const fr = model.frame(0.01);
  const fwd = fr.T.clone().negate(), up = fr.N.clone();
  // disc frame: n = axis (out of the mouth), eA = toward the snout tip ("above" the mouth), eZ = lateral
  const n = fwd.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(up, -Math.sin(TILT)).normalize();
  const eA = fwd.clone().multiplyScalar(Math.sin(TILT)).addScaledVector(up, Math.cos(TILT)).normalize();
  const eZ = new THREE.Vector3(0, 0, 1);
  const dirOf = (th: number) => eA.clone().multiplyScalar(Math.cos(th)).addScaledVector(eZ, Math.sin(th));

  // ── 1. seat: the point of the hood that lies furthest along the disc axis (where the skin faces along n) ──
  const C = new THREE.Vector3(), tmp = new THREE.Vector3();
  let sC = 0, best = -Infinity;
  const sMax = Math.max(0.02, model.hoodLen * 3);
  for (let i = 1; i <= 240; i++) {
    const s = sMax * Math.pow(i / 240, 1.6);
    model.surface(s, PI, tmp); tmp.z = 0;
    const d = tmp.dot(n);
    if (d > best) { best = d; C.copy(tmp); sC = s; }
  }
  const sH = Math.max(model.hoodLen * 1.6, sC * 2, 0.01);
  const Rs = 0.5 * (model.top(sH) + model.bot(sH)) * L; // radius of the head behind the hood
  if (!(Rs > 1e-4)) return;

  // ── 2. measure the head around the axis: (ρ, θ, h) = radius, bearing, height along n ─────────────────────
  const inside = (rho: number, th: number, h: number) => {
    tmp.copy(C).addScaledVector(eA, rho * Math.cos(th)).addScaledVector(eZ, rho * Math.sin(th)).addScaledVector(n, h);
    return model.contains(tmp);
  };
  /** height of the skin facing the disc at (ρ, θ); null where the head does not reach */
  const near = (rho: number, th: number): number | null => {
    const top = 0.08 * Rs, span = 2 * Rs, N = 26;
    if (inside(rho, th, top)) return top;
    let prev = top;
    for (let i = 1; i <= N; i++) {
      const h = top - (i / N) * span;
      if (inside(rho, th, h)) {
        let lo = h, hi = prev;
        for (let k = 0; k < 10; k++) { const mid = (lo + hi) / 2; if (inside(rho, th, mid)) lo = mid; else hi = mid; }
        return (lo + hi) / 2;
      }
      prev = h;
    }
    return null;
  };
  /** height at which a line down the axis leaves the head again (the far skin: skull roof, flanks) */
  const exit = (rho: number, th: number, h0: number) => {
    const step = 0.1 * Rs;
    let h = h0 - 0.04 * Rs;
    for (let k = 0; k < 60 && inside(rho, th, h); k++) h -= step;
    return h + step;
  };
  const NT = 72, HALF = NT / 2; // bearings; the head is bilaterally symmetric, so one half is measured
  const idx = (i: number) => (i <= HALF ? i : NT - i);
  const thOf = (i: number) => (PI2 * i) / NT;
  // footprint of the head seen along the axis (unbounded behind the disc, where the throat runs on)
  const F: number[] = [];
  for (let i = 0; i <= HALF; i++) {
    let lo = 0.02 * Rs, hi = 1.9 * Rs;
    if (near(hi, thOf(i)) !== null) lo = hi;
    else for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2; if (near(mid, thOf(i)) !== null) lo = mid; else hi = mid; }
    F.push(lo);
  }
  // the disc is about as wide as the head; its collar stays in front of the orbit
  const e = sp.eye;
  const backMax = e.d > 0 ? Math.max(0, ((e.s - 0.55 * e.d - sC) * L) / Math.sin(TILT)) : Infinity;
  const R = Math.min(0.88 * Math.min(...F), backMax / 1.14);
  if (!(R > 0.0025 * L)) return;
  // root of the collar on the skin, and the skin height under the collar
  const rr: number[] = [];
  for (let i = 0; i <= HALF; i++) {
    const c = Math.cos(thOf(i));
    let v = Math.min(1.34 * R, 0.95 * F[i]);
    if (c < -0.05) v = Math.min(v, backMax / -c);
    rr.push(Math.max(v, 1.05 * R));
  }
  const NO = 8;
  const hSk: number[][] = [];
  for (let i = 0; i <= HALF; i++) {
    const row: number[] = new Array(NO + 1);
    let last = -0.5 * R;
    for (let j = NO; j >= 0; j--) {
      const h = near(lerp(rr[i], R, j / NO), thOf(i));
      row[j] = last = h ?? last - 0.05 * R;
    }
    hSk.push(row);
  }
  // crest of the lip: stands proud of the skin everywhere, close to one plane (a sucker seals on a flat rim)
  const lipH = 0.17 * R;
  const hs = hSk.map((row) => row[NO]);
  const ringMean = (a: number[]) => { let m = 0; for (let i = 0; i < NT; i++) m += a[idx(i)]; return m / NT; };
  const hsMax = Math.max(...hs);
  let hc = hs.map((v) => lerp(v, hsMax, 0.86) + lipH);
  for (let pass = 0; pass < 2; pass++) hc = hc.map((v, i) => 0.25 * hc[Math.abs(i - 1)] + 0.5 * v + 0.25 * hc[i === HALF ? HALF - 1 : i + 1]);
  hc = hc.map((v, i) => Math.max(v, hs[i] + 0.75 * lipH));
  const hcMean = ringMean(hc);
  const hcAt = (th: number) => {
    let f = ((((th / PI2) * NT) % NT) + NT) % NT;
    if (f > HALF) f = NT - f;
    const i0 = Math.min(HALF - 1, Math.floor(f));
    return lerp(hc[i0], hc[i0 + 1], f - i0);
  };

  // ── 3. buccal funnel: a shallow bowl from the lip to the mouth opening, then the throat ───────────────────
  const Df = 0.44 * R, QM = 0.21; // depth of the bowl, radius of the mouth opening (÷ R)
  const bowl = (q: number, th: number) => lerp(hcMean, hcAt(th), smooth(0.35, 1, q)) - Df * smooth(0, 0.92, 1 - q);
  const fp = (q: number, th: number) => C.clone().addScaledVector(dirOf(th), q * R).addScaledVector(n, bowl(q, th));
  const fN = (q: number, th: number) => {
    const a = fp(q + 0.02, th).sub(fp(q - 0.02, th)), b = fp(q, th + 0.03).sub(fp(q, th - 0.03));
    const nn = new THREE.Vector3().crossVectors(a, b).normalize();
    return nn.dot(n) < 0 ? nn.negate() : nn;
  };
  const hm = bowl(QM, 0); // rim of the mouth opening
  // the skin is opened over the funnel on the near side only; the cavity stays inside the head
  const Rc = 0.97 * R;
  let nearMax = 0, farMin = Infinity;
  for (let i = 0; i <= HALF; i += 3) for (const f of [0.02, 0.5, 1]) {
    const h = near(f * Rc, thOf(i));
    if (h === null) continue;
    nearMax = Math.max(nearMax, -h);
    farMin = Math.min(farMin, -exit(f * Rc, thOf(i), h));
  }
  if (!(farMin < Infinity)) return;
  const room = Math.max(0, farMin - nearMax);
  const cutDepth = nearMax + Math.max(0.3 * room, Math.min(0.02 * Rs, 0.5 * room));
  const farC = -exit(0.02 * R, 0, near(0.02 * R, 0) ?? 0);
  const throatD = clamp(farC + hm - 0.25 * Rs, 0.15 * R, 0.55 * R);
  u.uOralC.value.set(C.x, C.y, C.z, Rc);
  u.uOralN.value.set(n.x, n.y, n.z, cutDepth);
  // opening the "jaw" flares the disc from relaxed to attached: the rim spreads sideways and the hind lip drops
  model.oralFlare = (0.2 * R) / (0.62 * L);
  const flare = (w: number, th: number): Q4 => [0, w * Math.abs(Math.sin(th)), 0.5 * w * Math.max(0, -Math.cos(th)), 0];
  const weldSeam = (g: THREE.BufferGeometry, rows: number) => {
    const N = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let j = 0; j <= rows; j++) {
      const a = j * (NT + 1), b = a + NT;
      const m = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, m.x, m.y, m.z); N.setXYZ(b, m.x, m.y, m.z);
    }
    return N;
  };
  const crestN = (th: number) => n.clone().addScaledVector(dirOf(th), 0.15).normalize();

  // ── 4. hood collar: head skin rising into the marginal lip ───────────────────────────────────────────────
  const lipMat = ctx.skinMat({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { mouth: 1 });
  ctx.track(lipMat);
  const rootN: THREE.Vector3[] = [];
  const hood = grid(NT, NO, (uu, vv) => {
    const i = Math.round(uu * NT), j = Math.round(vv * NO), k = idx(i), t = j / NO;
    const th = thOf(i), dir = dirOf(th);
    const skin = C.clone().addScaledVector(dir, lerp(rr[k], R, t)).addScaledVector(n, hSk[k][j]);
    // skin coordinates of the point below this vertex (measured on the right flank, mirrored for the left)
    const at = model.locate(tmp.set(skin.x, skin.y, Math.abs(skin.z)));
    const phi = i <= HALF ? at.phi : PI2 - at.phi;
    if (j === 0) rootN[i] = model.normalAt(at.s, phi);
    // the wall leaves the skin tangentially and rolls over into a rounded, slightly flared lip
    const lift = (hc[k] - hSk[k][NO]) * t * t * (3 - 2 * t);
    const p = skin.addScaledVector(n, lift).addScaledVector(dir, 0.05 * R * Math.sin(PI * t) * t);
    const tint = smooth(0.25, 1, t), crease = 1 - 0.14 * Math.exp(-Math.pow((t - 0.14) / 0.1, 2));
    const col: C3 = [crease, crease * lerp(1, 0.9, tint), crease * lerp(1, 0.86, tint)];
    return {
      p, col, uv: [model.uOf(at.s), phi / PI2] as [number, number], plastic: flare(t * t, th),
      // lip coordinates for the tissue shader; 1 at the crest pins it there (the lining shares that edge and must not part from it)
      eye: [0.6 * (1 - Math.abs((2 * i) / NT - 1)), t, 0.85, 1] as Q4,
    };
  }, false, true);
  faceOut(hood, (NO >> 1) * (NT + 1) + (NT >> 2), dirOf(PI / 2).add(n).normalize());
  {
    const N = weldSeam(hood, NO);
    for (let i = 0; i <= NT; i++) {
      // root: shades exactly like the head skin it grows from; crest: shared with the funnel
      const rn = rootN[i];
      N.setXYZ(i, rn.x, rn.y, rn.z);
      const k2 = i + NT + 1;
      const m = new THREE.Vector3(N.getX(k2), N.getY(k2), N.getZ(k2)).lerp(rn, 0.5).normalize();
      N.setXYZ(k2, m.x, m.y, m.z);
      const cn = crestN(thOf(i));
      N.setXYZ(NO * (NT + 1) + i, cn.x, cn.y, cn.z);
    }
  }
  addMesh(hood, lipMat, 2, true).name = 'oral:hood';

  // ── 5. funnel lining, throat and tongue ──────────────────────────────────────────────────────────────────
  const side = new THREE.Color(sp.color.side), belly = new THREE.Color(sp.color.belly);
  const lum = 0.2126 * side.r + 0.7152 * side.g + 0.0722 * side.b;
  const dark = clamp((0.22 - lum) / 0.18);
  const mucosa = new THREE.Color('#dcbcae').lerp(belly, 0.45).lerp(new THREE.Color('#2a181c'), 0.72 * dark);
  const liningMat = patchMaterial(
    new THREE.MeshPhysicalMaterial({
      color: mucosa, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4, specularIntensity: 0.35,
      envMapIntensity: 0.3, side: THREE.DoubleSide, vertexColors: true,
    }),
    u, undefined, { mouth: 3 },
  );
  ctx.track(liningMat);
  const NB = 14, NTH = 6, NV = NB + NTH;
  const funnel = grid(NT, NV, (uu, vv) => {
    const i = Math.round(uu * NT), j = Math.round(vv * NV);
    const th = thOf(i), dir = dirOf(th);
    let q: number, h: number, shade: number;
    if (j <= NB) {
      q = lerp(1, QM, Math.pow(j / NB, 0.9));
      h = lerp(hcMean, hc[idx(i)], smooth(0.35, 1, q)) - Df * smooth(0, 0.92, 1 - q);
      shade = lerp(0.5, 1, smooth(QM, 0.9, q));
    } else {
      const tt = (j - NB) / NTH;
      q = QM * (1 - tt * tt);
      h = hm - throatD * tt;
      shade = lerp(0.5, 0.04, Math.pow(tt, 0.6));
    }
    const warm = smooth(0.3, 1, q); // the lining reddens toward the well-perfused centre
    return {
      p: C.clone().addScaledVector(dir, q * R).addScaledVector(n, h),
      col: [shade, shade * lerp(0.78, 0.96, warm), shade * lerp(0.74, 0.94, warm)] as C3,
      plastic: flare(smooth(0.3, 1, q), th),
      eye: [(34 / 36) * th, q, 0, 0] as Q4,
    };
  }, false, true);
  faceOut(funnel, (NB >> 1) * (NT + 1) + (NT >> 2), n);
  {
    const N = weldSeam(funnel, NV);
    for (let i = 0; i <= NT; i++) { const cn = crestN(thOf(i)); N.setXYZ(i, cn.x, cn.y, cn.z); }
  }
  const lining = addMesh(funnel, liningMat, 2, true);
  lining.name = 'oral:funnel'; lining.castShadow = false;
  // tongue: the rasping piston that fills the mouth opening
  const tongueAt = (f: number, a: number) => C.clone().addScaledVector(dirOf(a), 0.17 * R * f).addScaledVector(n, hm - 0.06 * R - 0.05 * R * f * f);
  const tongue = grid(18, 6, (uu, f) => {
    const sh = lerp(0.7, 0.34, f);
    return { p: tongueAt(f, PI2 * uu), col: [sh, sh * 0.58, sh * 0.58] as C3, eye: [uu, f, 1, 0] as Q4 };
  }, false, true);
  faceOut(tongue, 3 * 19 + 4, n);
  addMesh(tongue, liningMat, 2, true).name = 'oral:tongue';

  // ── 6. horny teeth ───────────────────────────────────────────────────────────────────────────────────────
  // a keratin cone: flared base, sharp tip hooked toward the mouth (+z of its frame)
  const cone = new THREE.ConeGeometry(0.27, 1, 10, 5, true);
  cone.translate(0, 0.5, 0);
  {
    const P = cone.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      const y = clamp(P.getY(i), 0, 1);
      const k = y < 0.999 ? (y < 0.14 ? lerp(1.22, 1, y / 0.14) : Math.pow(1 - (y - 0.14) / 0.86, 0.85) / Math.max(1e-4, 1 - y)) : 1;
      P.setXYZ(i, P.getX(i) * k, y, P.getZ(i) * k + 0.12 * y * y);
    }
    cone.computeVertexNormals();
  }
  // the pad a lamina's cusps grow from
  const pad = new THREE.SphereGeometry(1, 12, 8);
  { const U = pad.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < U.count; i++) U.setXY(i, 0.5, 0.05); }
  const teeth = new Batch();
  const frameAt = (q: number, th: number, tilt: number) => {
    const nn = fN(q, th), dir = dirOf(th);
    const y = nn.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(dir, -Math.sin(tilt)).normalize();
    const x = new THREE.Vector3().crossVectors(y, dir);
    if (x.lengthSq() < 1e-8) x.copy(eZ);
    x.normalize();
    const z = new THREE.Vector3().crossVectors(x, y).normalize(); // toward the mouth
    return { p: fp(q, th), nn, x, y, z };
  };
  const tooth = (q: number, th: number, h: number, rad = 1, tilt = 0.5) => {
    const f = frameAt(q, th, tilt);
    const m4 = new THREE.Matrix4().makeBasis(f.x.multiplyScalar(h * rad), f.y.multiplyScalar(h), f.z.multiplyScalar(h * rad))
      .setPosition(f.p.addScaledVector(f.nn, -0.1 * h));
    teeth.add(cone, m4, 0, undefined, 0, flare(smooth(0.3, 1, q), th));
  };
  const lamina = (q: number, th: number, w: number) => {
    const f = frameAt(q, th, 0);
    const m4 = new THREE.Matrix4().makeBasis(f.x.multiplyScalar(w), f.y.multiplyScalar(0.05 * R), f.z.multiplyScalar(0.07 * R))
      .setPosition(f.p.addScaledVector(f.nn, -0.012 * R));
    teeth.add(pad, m4, 0, undefined, 0, flare(smooth(0.3, 1, q), th));
  };
  // supraoral lamina: two stout cusps on a bar in front of the mouth
  lamina(0.33, 0, 0.13 * R);
  for (const s of [-1, 1]) tooth(0.33, s * 0.22, 0.15 * R, 1.2, 0.35);
  // infraoral lamina: a curved bar with seven cusps behind the mouth
  for (const a of [-0.32, 0, 0.32]) lamina(0.34, PI + a, 0.085 * R);
  for (let k = -3; k <= 3; k++) tooth(0.34, PI + k * 0.155, (0.095 - 0.008 * Math.abs(k)) * R, 1.15, 0.35);
  // lateral circumorals: four bicuspid teeth on each side of the mouth
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const th = s * (0.62 + 0.52 * k);
    for (const d of [-0.075, 0.075]) tooth(0.39, th + d, 0.11 * R, 1.05, 0.45);
  }
  // disc teeth: curved rows radiating from the mouth, shrinking toward the rim; longest rows in front
  const rows = 10 + Math.floor(rnd() * 4), curl = 0.4 + 0.4 * rnd();
  for (let r = 0; r < rows; r++) {
    const th0 = (PI * (r + 0.5)) / rows, c = Math.cos(th0);
    const K = c > 0.3 ? 6 : c > -0.45 ? 5 : 4, q1 = c > -0.45 ? 0.87 : 0.82;
    for (let k = 0; k < K; k++) {
      const t = k / (K - 1), q = lerp(0.5, q1, t);
      const th = th0 + curl * (q - 0.5) * (1 + 0.15 * (rnd() - 0.5));
      const h = lerp(0.105, 0.046, Math.pow(t, 0.8)) * R * (0.92 + 0.16 * rnd());
      for (const s of [-1, 1]) tooth(q, s * th, h, 1, 0.5);
    }
  }
  // marginals: a ring of tiny teeth just inside the lip
  const nM = 52 + 2 * Math.floor(rnd() * 8);
  for (let k = 0; k < nM; k++) tooth(0.935, (PI2 * (k + 0.5)) / nM, 0.03 * R, 1, 0.55);
  // lingual laminae on the tongue: a serrated transverse blade in front, two longitudinal blades behind
  const lingual = (f: number, a: number, h: number) => {
    const dir = dirOf(a), x = new THREE.Vector3().crossVectors(n, dir).normalize(), z = dir.clone().negate();
    teeth.add(cone, new THREE.Matrix4().makeBasis(x.multiplyScalar(h), n.clone().multiplyScalar(h), z.multiplyScalar(h)).setPosition(tongueAt(f, a).addScaledVector(n, -0.1 * h)));
  };
  for (let k = -3; k <= 3; k++) lingual(0.62, k * 0.3, (0.04 - 0.004 * Math.abs(k)) * R);
  for (const s of [-1, 1]) for (const f of [0.3, 0.55, 0.8]) lingual(f, PI + s * 0.5, 0.032 * R);
  cone.dispose(); pad.dispose();
  // keratin: dark amber at the gum, golden shaft, pale translucent point
  const tData = new Uint8Array(64 * 4);
  for (let y = 0; y < 64; y++) {
    const v = y / 63, a = smooth(0, 0.45, v), b = smooth(0.5, 1, v), o = y * 4;
    tData[o] = Math.round(lerp(lerp(168, 232, a), 250, b));
    tData[o + 1] = Math.round(lerp(lerp(104, 176, a), 226, b));
    tData[o + 2] = Math.round(lerp(lerp(40, 80, a), 150, b));
    tData[o + 3] = 255;
  }
  const toothTex = new THREE.DataTexture(tData, 1, 64, THREE.RGBAFormat);
  toothTex.colorSpace = THREE.SRGBColorSpace;
  toothTex.magFilter = toothTex.minFilter = THREE.LinearFilter;
  toothTex.needsUpdate = true;
  ctx.track(toothTex);
  const toothMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: toothTex, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }), u);
  addMesh(teeth.build(), toothMat, 3).name = 'oral:teeth';

  // ── 7. oral fimbriae: the fringe of soft papillae around the lip ─────────────────────────────────────────
  const leaf = new THREE.SphereGeometry(0.5, 8, 6);
  leaf.translate(0, 0.42, 0);
  const fringe = new Batch();
  const nF = 76 + 2 * Math.floor(rnd() * 10);
  for (let k = 0; k < nF; k++) {
    const th = (PI2 * (k + 0.5)) / nF + 0.015 * (rnd() - 0.5), dir = dirOf(th);
    const len = R * (0.075 + 0.035 * rnd()) * (k % 2 ? 1 : 0.8);
    const y = dir.clone().multiplyScalar(0.92).addScaledVector(n, 0.4).normalize();
    const x = new THREE.Vector3().crossVectors(n, dir).normalize();
    const z = new THREE.Vector3().crossVectors(x, y).normalize();
    const at = C.clone().addScaledVector(dir, 0.975 * R).addScaledVector(n, hcAt(th) - 0.025 * R);
    fringe.add(leaf, new THREE.Matrix4().makeBasis(x.multiplyScalar(len * 0.52), y.multiplyScalar(len), z.multiplyScalar(len * 0.3)).setPosition(at), 0, undefined, 0, flare(1, th));
  }
  leaf.dispose();
  const fringeMat = patchMaterial(
    new THREE.MeshPhysicalMaterial({ color: side.clone().lerp(belly, 0.6).lerp(mucosa, 0.45), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    u, undefined, { mouth: 3 },
  );
  addMesh(fringe.build(), fringeMat, 2).name = 'oral:fimbriae';
}

/** Seven branchial pores in a row behind each eye, and the single median nostril on top of the head. */
function branchialPores(ctx: Ctx) {
  const { sp, model, L, addMesh } = ctx;
  const e = sp.eye, D = sp.body.D;
  const mat = ctx.skinMat({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  ctx.track(mat);
  /** a pit in the skin: the skin's own texture darkening into the opening, inside a low raised rim.
   *  half ≠ 0 builds one half of a pit that straddles the dorsal midline (the two flanks own separate texture halves) */
  const pit = (s0: number, phi0: number, rS: number, rH: number, half: 0 | 1 | -1, name: string) => {
    const sC = clamp(s0, 0.004, 0.98);
    const nrm = model.normalAt(sC, phi0);
    const dp = 0.02;
    const girth = model.surface(sC, phi0 + dp).distanceTo(model.surface(sC, phi0 - dp)) / (2 * dp * L); // SL per radian
    if (!(girth > 1e-5)) return;
    const NA = half === 0 ? 16 : 10, NR = 5;
    const g = grid(NA, NR, (uu, f) => {
      const a = (half === 0 ? PI2 : PI) * uu;
      const dphi = (rH * f * Math.sin(a)) / girth;
      const phi = half === 0 ? phi0 + dphi : half === 1 ? dphi : PI2 - dphi;
      const s = sC + rS * f * Math.cos(a);
      const rim = Math.exp(-Math.pow((f - 0.7) / 0.16, 2));
      const v = lerp(lerp(0.07, 0.92, smooth(0.38, 0.62, f)), 1, smooth(0.78, 1, f));
      return {
        p: model.surface(s, phi).addScaledVector(nrm, (0.00022 + 0.0005 * rim) * L),
        uv: [model.uOf(s), phi / PI2] as [number, number],
        col: [v, v * 0.96, v * 0.95] as C3,
      };
    }, false, true);
    faceOut(g, 2 * (NA + 1) + 2, nrm);
    const N = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < N.count; i++) N.setXYZ(i, nrm.x, nrm.y, nrm.z);
    const mesh = addMesh(g, mat, 2, true);
    mesh.name = name; mesh.castShadow = false;
  };
  const pitch = clamp(0.2 * D, 0.007, 0.018);
  const r = clamp(e.d > 0 ? 0.2 * e.d : 0.05 * D, 0.0012, 0.0042);
  const s1 = (e.d > 0 ? e.s + 0.5 * e.d : Math.max(model.hoodLen * 2.6, 0.03)) + Math.max(0.7 * pitch, 2.2 * r);
  const yn0 = e.d > 0 ? clamp(model.eyeYn - 0.38, -0.2, 0.3) : 0.05;
  for (const sd of [1, -1] as const) for (let k = 0; k < 7; k++) {
    const s = s1 + k * pitch;
    if (s > 0.6) break;
    pit(s, model.attach(s, yn0 - 0.012 * k, sd).phi, 0.8 * r, 1.15 * r, 0, 'pore:branchial');
  }
  const sN = e.d > 0 ? Math.max(e.s - 0.85 * e.d, model.hoodLen * 1.25) : Math.max(model.hoodLen * 1.9, 0.012);
  const rN = clamp(e.d > 0 ? 0.2 * e.d : 0.045 * D, 0.0011, 0.0034);
  for (const half of [1, -1] as const) pit(sN, 0, 1.15 * rN, 0.9 * rN, half, 'nostril');
}
