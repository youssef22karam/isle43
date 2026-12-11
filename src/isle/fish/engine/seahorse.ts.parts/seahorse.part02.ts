            depth: 1, branch: 0.62,
            tipCol: dragon ? new THREE.Color(g.leaf.colA) : cB.clone().lerp(paleC, 0.48),
            bandCol, glow: glow * 0.4,
          });
      } else if (hasBrowSpines) {
        const sLen = hs.skull * (0.20 + 0.26 * g.headSpines);
        const sDir = hb.n.clone().addScaledVector(hs.U, 0.35).normalize();
        hSpineRooted(headCrest, hb.P, hb.n, sDir, sLen, hs.skull * 0.088, cB, tipC, rigid(), {
          shape: g.spineShape ?? (g.bulb > 0.4 ? 'polyp' : 'thorn'),
          bulb: g.bulb * 0.7, bulbCol: knobC, glow: glow * 0.6,
          rootSampler: headSampler(hB, pB), prefTan: hs.A,
        });
      }
      // Cheek / jowl spines or throat skin tags
      if (g.headSpines > 0.35 || (g.mane ?? 0) > 0.32 || g.cirri > 0.32 || (g.tags ?? 0) > 0.32) {
        const hJ = clamp(hs.eyeH + 0.12, 0.42, 0.86), pJ = sd * 2.38;
        const hj = hs.surfHit(hJ, pJ), cJ = headCol(hJ, pJ);
        if (Math.max(g.mane ?? 0, g.cirri, g.tags ?? 0) > 0.30 && !dragon) {
          const jLen = hs.skull * (0.28 + 0.18 * hRnd());
          hCirrusRooted(headCrest, hj.P, hj.n, hj.n.clone().addScaledVector(hs.A, -0.35).normalize(), jLen, hs.skull * 0.055, hRnd, cJ,
            swayOf(Z, jLen * 0.12, 1.5, hRnd), {
              style: g.tagStyle === 'lappet' ? 'lappet' : 'moss',
              rootSampler: headSampler(hJ, pJ), prefTan: hs.A, droop: hs.A.clone().negate(),
              depth: 1, branch: 0.52, tipCol: cJ.clone().lerp(paleC, 0.42), glow: glow * 0.3,
            });
        } else if (g.headSpines > 0.38) {
          hSpineRooted(headCrest, hj.P, hj.n, hj.n.clone().addScaledVector(hs.A, -0.25).normalize(), hs.skull * 0.25 * g.headSpines, hs.skull * 0.082, cJ, tipC, rigid(), {
            shape: g.spineShape ?? 'thorn', bulb: g.bulb * 0.6, bulbCol: knobC, glow: glow * 0.5,
            rootSampler: headSampler(hJ, pJ), prefTan: hs.A,
          });
        }
      }
    }
    // Chin / snout dermal beard tendril on leafy/weedy seadragons (Image 6 & 7!) and mossy/maned seahorses
    if ((dragon && g.fronds > 0.18) || (g.mane ?? 0) > 0.55 || (g.tags ?? 0) > 0.52) {
      const hSn = clamp(hs.sn * 0.68, 0.24, 0.52);
      const hsn = hs.surfHit(hSn, PI), cSn = headCol(hSn, PI);
      const sLen = hs.skull * (dragon ? 0.52 : 0.26);
      hCirrusRooted(headCrest, hsn.P, hsn.n, hsn.n.clone().addScaledVector(hs.U, -0.45).normalize(), sLen, hs.skull * 0.048, hRnd, cSn,
        swayOf(Z, sLen * 0.14, 1.6, hRnd), {
          style: dragon ? 'moss' : 'lappet',
          rootSampler: headSampler(hSn, PI), prefTan: hs.A, droop: hs.U.clone().negate(),
          depth: dragon ? 1 : 0, branch: 0.62,
          tipCol: dragon ? new THREE.Color(g.leaf.colA) : cSn.clone().lerp(paleC, 0.45), glow: glow * 0.3,
        });
    }
  }

  // ── 5. BROODING EGG CLUTCH ON VENTRAL TAIL (Seadragons & Pipehorses — Image 6!) ──
  const eggAmt = Math.max(g.eggBrood ?? 0, dragon ? (g.pouch ?? 0) : 0);
  if (eggAmt > 0.2) {
    const eRnd = mulberry(seed ^ 0xe99b700d);
    eggs.curHead = 0;
    const eggA = new THREE.Color(g.pal.knob).lerp(new THREE.Color('#ff4f86'), 0.72);
    const eggB = eggA.clone().lerp(new THREE.Color('#ffd0df'), 0.42);
    const count = Math.round(30 + 42 * eggAmt);
    for (let i = 0; i < count; i++) {
      const K = nT + 0.4 + eRnd() * 6.4;
      const phi = PI + (eRnd() - 0.5) * 1.68;
      const q = surf(K, phi);
      const rr = q.r * (0.105 + 0.045 * eRnd());
      hBall(eggs, q.P.clone().addScaledVector(q.n, rr * 0.18), rr, eggA.clone().lerp(eggB, eRnd()), rigid(), 0, 5, 3, 0.16 + glow * 0.3);
    }
  }

  // ── 6. FINS: sculling dorsal fan, ear-like pectorals & tiny anal fin ──
  const f0 = new THREE.Color(g.pal.fin[0]), f1 = new THREE.Color(g.pal.fin[1]), f2 = new THREE.Color(g.pal.fin[2]);
  const rc = g.rayCols ? g.rayCols.map((c) => new THREE.Color(c)) : null;
  const tmpC = new THREE.Color();
  const finCol = (root: THREE.Color, soft: number) => (u: number, v: number, out: THREE.Color) => {
    out.copy(root).lerp(f0, sm(v * 6));
    out.lerp(f1, sm((v - 0.28) / 0.3) * (1 - sm((v - 0.74) / 0.16)) * 0.95);
    out.lerp(f2, sm((v - 0.7) / 0.18));
    if (rc) { const t = clamp(u) * 2; tmpC.copy(t < 1 ? rc[0] : rc[1]).lerp(t < 1 ? rc[1] : rc[2], t < 1 ? t : t - 1); out.lerp(tmpC, 0.72 * sm((v - 0.08) / 0.28)); }
    out.lerp(paleC, sm((v - 0.94) / 0.06) * 0.45);
    out.lerp(paleC, soft);
  };
  fins.curHead = 0;
  const ff = clamp(g.finFlare ?? 1, 0.72, 1.65);
  const fShape = g.finShape ?? 'fan';
  const dorsalProf = (u: number) => {
    if (fShape === 'sail') return 0.45 + 0.65 * Math.pow(Math.sin(PI * Math.pow(u, 0.68)), 0.65);
    if (fShape === 'butterfly') return 0.42 + 0.62 * Math.pow(Math.sin(PI * u), 0.48) * (0.86 + 0.18 * Math.cos(PI2 * u * 2));
    if (fShape === 'scallop') return 0.52 + 0.48 * Math.pow(Math.sin(PI * u), 0.55) * (0.90 + 0.12 * Math.cos(PI2 * u * 4));
    if (fShape === 'plume') return 0.40 + 0.68 * Math.pow(u, 0.72) * Math.pow(1 - u, 0.32) * 2.1;
    return 0.52 + 0.48 * Math.pow(Math.sin(PI * Math.pow(u, 0.85)), 0.55);
  };
  const pecProf = (u: number) => {
    if (fShape === 'butterfly') return 0.62 + 0.44 * Math.sin(PI * u) * (0.86 + 0.18 * Math.cos(PI2 * u * 1.5));
    if (fShape === 'sail' || fShape === 'plume') return 0.58 + 0.48 * Math.pow(Math.sin(PI * Math.pow(u, 0.78)), 0.62);
    return 0.72 + 0.28 * Math.sin(PI * u);
  };

  if (g.dorsalH > 0.005) {
    hFin(fins, {
      at: (u) => { const q = surf(lerp(dK0, dK1, u), 0); return { P: q.P.clone().addScaledVector(q.n, -0.0025), out: q.n.clone().addScaledVector(q.T, 0.1).normalize(), fwd: q.T.clone() }; },
      h: g.dorsalH, rays: g.dorsalRays, spread: (fShape === 'butterfly' ? 0.72 : 0.56) * ff, profile: dorsalProf,
      col: finCol(skinCol((dK0 + dK1) / 2, 0), 0), a: { dir: Z, amp: g.dorsalH * 0.13, phase: 0, fq: 32, bend: 0 }, waves: 2.4, glow: glow * 0.82,
    });
  }
  if (g.pecR > 0.005) {
    for (const sd of [1, -1]) {
      const qm = surf(0.6, sd * 1.8);
      fins.curHead = headW(qm.u);
      const outOf = (q: Surf) => q.n.clone().multiplyScalar(0.8).addScaledVector(q.N, 0.5).addScaledVector(q.T, 0.15).normalize();
      const nrm = new V3().crossVectors(outOf(qm), qm.T).normalize();
      hFin(fins, {
        at: (u) => { const q = surf(lerp(0.3, 0.95, u), sd * 1.8); return { P: q.P.clone().addScaledVector(q.n, -0.002), out: outOf(q), fwd: q.T.clone() }; },
        h: g.pecR * Math.sqrt(ff), rays: Math.round(12 + 4 * ff), spread: (fShape === 'butterfly' ? 1.18 : 1.0) * ff, profile: pecProf,
        col: finCol(skinCol(0.6, sd * 1.8), 0.18), a: { dir: nrm, amp: g.pecR * 0.16, phase: sd, fq: 28, bend: 0 }, waves: 1.5, glow: glow * 0.65,
      });
    }
    fins.curHead = 0;
  }
  hFin(fins, {
    at: (u) => { const q = surf(lerp(nT - 0.9, nT - 0.15, u), PI); return { P: q.P.clone().addScaledVector(q.n, -0.0015), out: q.n.clone().addScaledVector(q.T, 0.35).normalize(), fwd: q.T.clone() }; },
    h: g.dorsalH * 0.2, rays: 4, spread: 0.6, profile: (u) => 0.6 + 0.4 * Math.sin(PI * u), col: finCol(skinCol(nT - 0.5, PI), 0.1),
    a: { dir: Z, amp: g.dorsalH * 0.03, phase: 1, fq: 24, bend: 0 }, waves: 1, sub: 6, nv: 5,
  });

  // ── 7. EYES: turrets on the sculpted orbits ──
  const eyes: { c: Vec; out: Vec }[] = [];
  for (const sd of [1, -1]) {
    const q = hs.surf(hs.eyeH, sd * hs.phiE);
    eyes.push({ c: q.P.clone().addScaledVector(q.n, -hs.er * 0.49), out: q.n.clone().addScaledVector(hs.A, 0.18).normalize() });
  }
  return { bp, armour, cirri, lobes, headCrest, eggs, fins, eyes };
}

// ── mesh utilities ──────────────────────────────────────────────────────────
function orientOut(pos: ArrayLike<number>, idx: number[]) {
  const n = pos.length / 3;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2]; }
  cx /= n; cy /= n; cz /= n;
  let vol = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ax = pos[a] - cx, ay = pos[a + 1] - cy, az = pos[a + 2] - cz;
    const bx = pos[b] - cx, by = pos[b + 1] - cy, bz = pos[b + 2] - cz;
    const qx = pos[c] - cx, qy = pos[c + 1] - cy, qz = pos[c + 2] - cz;
    vol += ax * (by * qz - bz * qy) - ay * (bx * qz - bz * qx) + az * (bx * qy - by * qx);
  }
  if (vol < 0) for (let t = 0; t < idx.length; t += 3) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
}
function weldSeam(geo: THREE.BufferGeometry, rows: number, cols: number) {
  const N = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i <= rows; i++) {
    const a = i * (cols + 1), b = a + cols;
    const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1;
    N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l);
  }
  N.needsUpdate = true;
}
function shareNeckNormal(a: THREE.BufferAttribute, b: THREE.BufferAttribute, start: number, cols: number) {
  const n = new V3(), t = new V3();
  for (let j = 0; j <= cols; j++) {
    n.fromBufferAttribute(a, j).add(t.fromBufferAttribute(b, start + j)).normalize();
    a.setXYZ(j, n.x, n.y, n.z); b.setXYZ(start + j, n.x, n.y, n.z);
  }
}
function setMorph(geo: THREE.BufferGeometry, pB: Float32Array, fix?: (g: THREE.BufferGeometry) => void) {
  const pA = geo.getAttribute('position') as THREE.BufferAttribute;
  if (pB.length !== pA.count * 3) return;
  const arr = pA.array as Float32Array;
  let diff = 0;
  for (let i = 0; i < pB.length; i++) diff = Math.max(diff, Math.abs(pB[i] - arr[i]));
  if (diff < 1e-5) return;
  const t = new THREE.BufferGeometry();
  t.setAttribute('position', new THREE.BufferAttribute(pB, 3));
  t.setIndex(geo.getIndex());
  t.computeVertexNormals();
  fix?.(t);
  geo.morphAttributes.position = [t.getAttribute('position') as THREE.BufferAttribute];
  geo.morphAttributes.normal = [t.getAttribute('normal') as THREE.BufferAttribute];
}
function ensure(geo: THREE.BufferGeometry) {
  const n = geo.getAttribute('position').count;
  const need = (name: string, size: number) => { if (!geo.getAttribute(name)) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size)); };
  need('aSway', 4); need('aFq', 1); need('aHead', 1); need('aGlow', 1); need('aFuv', 2);
}

interface HorseU { uT: { value: number }; uAct: { value: number }; uNod: { value: number }; uPivot: { value: THREE.Vector2 }; uGlowK: { value: number } }
interface PatchOpt { sss?: number; glow?: number; fin?: number; tip?: boolean; dermal?: number; leaf?: boolean; eye?: boolean }

/**
 * Unified stylized watercolor + calligraphic ink shader for seahorses & seadragons.
 * All scalar tuning runs as uniforms so shader programs compile ONCE and are reused across every specimen.
 */
function patch<M extends THREE.Material>(m: M, U: HorseU, fu: FishUniforms, o: PatchOpt = {}): M {
  configureHorseMaterial(m, U, fu, o);
  return m;
}

function makeHorseInkMat(U: HorseU, fu: FishUniforms): THREE.Material {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.BackSide, transparent: false, depthWrite: true });
  configureHorseInkMaterial(mat, U, fu);
  return mat;
}

export function buildHorse(sp: Species, seed = 1): FishBuild {
  const g = sp.horse!;
  const axA = horseAxis(g), axB = axisRaw(g, axA.curl * 0.8);
  const hs = headShape(g, axA);
  const pig = makePigment(g, hs.info);
  const Ktot = axA.Ktot, uT = axA.uT, Z = new V3(0, 0, 1);
  const rows = Math.round(clamp(Ktot * 2.8, 76, 116)), cols = 20;
  const gs = (g.seed ^ Math.imul(seed | 0, 0x9e3779b1)) >>> 0;
  const plan = buildDermalPlan(g, axA, gs);
  const A = grow(g, axA, hs, pig, gs, rows, cols, plan);
  const B = grow(g, axB, hs, pig, gs, rows, cols, plan);

  // ── body loft topology (shared by both postures) ──
  const buv = new Float32Array(((rows + 1) * (cols + 1) + 1) * 2);
  const bhd = new Float32Array((rows + 1) * (cols + 1) + 1);
  let bk = 0;
  for (let i = 0; i <= rows; i++) {
    const hw = 1 - sm(axA.uOfK((Ktot * i) / rows) / 0.095);
    const ui = i / rows;
    for (let j = 0; j <= cols; j++, bk++) { buv[bk * 2] = ui; buv[bk * 2 + 1] = j / cols; bhd[bk] = hw; }
  }
  buv[bk * 2] = 1; buv[bk * 2 + 1] = 0.5; bhd[bk] = 0;
  const bi: number[] = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1; bi.push(a, c, b, b, c, d); }
  { const tip = (rows + 1) * (cols + 1), o = rows * (cols + 1); for (let j = 0; j < cols; j++) bi.push(o + j, tip, o + j + 1); }
  orientOut(A.bp, bi);

  const nH = 28;
  const head = cranialLoft(hs, nH, cols);

  // ── fast watercolor pigment maps (192×48 body, 112×56 head — GPU handles granulation & capillary edges!) ──
  const BW = 192, BH = 48;
  const colU = new Float32Array(BW), colTw = new Float32Array(BW), colTx = new Float32Array(BW), colTy = new Float32Array(BW);
  for (let x = 0; x < BW; x++) {
    const K = ((x + 0.5) / BW) * Ktot, u = axA.uOfK(K), r = axA.rad(u), dK = (Ktot / BW) * 0.5;
    colU[x] = u; colTw[x] = r.tw;
    colTx[x] = Math.max(1e-5, axA.uOfK(K + dK) - axA.uOfK(K - dK));
    colTy[x] = (PI * ((r.rd + r.rv) / 2 + r.w)) / BH;
  }
  const bodyT = paintMaps(BW, BH, (x, y, o) => pig.body(((x + 0.5) / BW) * Ktot, colU[x], colTw[x], (y + 0.5) / BH, o), (x) => [colTx[x], colTy[x]], g.girth * 0.07);
  const HW = 112, HH = 56;
  const throat = new Float32Array(6);
  const headT = paintMaps(HW, HH, (x, y, o) => {
    const h = (x + 0.5) / HW, v = (y + 0.5) / HH;
    pig.head(h, v, o);
    const t = sm((h - 0.86) / 0.14);
    if (t > 0) { pig.body(0.5 * Ktot / BW, 0, 0, v, throat); for (let i = 0; i < 6; i++) o[i] = lerp(o[i], throat[i], t); }
  }, (x) => { const h = (x + 0.5) / HW; return [g.head / HW, (PI * ((hs.top(h) + hs.bot(h)) / 2 + hs.hw(h)) + 1e-4) / HH]; }, hs.skull * 0.049);

  // ── fit to viewer scale, centre ──
  const box = new THREE.Box3(), tmp = new V3();
  const expand = (arr: ArrayLike<number>) => { for (let i = 0; i < arr.length; i += 3) box.expandByPoint(tmp.set(arr[i], arr[i + 1], arr[i + 2])); };
  expand(A.bp); expand(head.rest); expand(head.open);
  expand(A.lobes.pos); expand(A.cirri.pos); expand(A.headCrest.pos); expand(A.eggs.pos); expand(A.fins.pos); expand(A.armour.pos);
  const size = box.getSize(new V3()), ctr = box.getCenter(new V3());
  ctr.z = 0;
  const k = 2.3 / Math.max(size.x, size.y, 0.2);
  const xf = (arr: ArrayLike<number>) => { const o = new Float32Array(arr.length); for (let i = 0; i < arr.length; i += 3) { o[i] = (arr[i] - ctr.x) * k; o[i + 1] = (arr[i + 1] - ctr.y) * k; o[i + 2] = arr[i + 2] * k; } return o; };
  const world = (p: Vec) => new V3((p.x - ctr.x) * k, (p.y - ctr.y) * k, p.z * k);

  const U: HorseU = { uT: { value: 0 }, uAct: { value: 1 }, uNod: { value: 0 }, uPivot: { value: new THREE.Vector2() }, uGlowK: { value: 1.5 } };
  { const p = axA.pos(0.015); U.uPivot.value.set((p[0] - ctr.x) * k, (p[1] - ctr.y) * k); }

  const bodyG = new THREE.BufferGeometry();
  bodyG.setAttribute('position', new THREE.BufferAttribute(xf(A.bp), 3));
  bodyG.setAttribute('uv', new THREE.Float32BufferAttribute(buv, 2));
  bodyG.setAttribute('aHead', new THREE.Float32BufferAttribute(bhd, 1));
  bodyG.setIndex(bi);
  bodyG.computeVertexNormals();
  weldSeam(bodyG, rows, cols);
  setMorph(bodyG, xf(B.bp), (t) => weldSeam(t, rows, cols));
  ensure(bodyG);

  const headG = new THREE.BufferGeometry();
  headG.setAttribute('position', new THREE.BufferAttribute(xf(head.rest), 3));
  headG.setAttribute('uv', new THREE.Float32BufferAttribute(head.uv, 2));
  headG.setAttribute('color', new THREE.Float32BufferAttribute(head.color, 3));
  headG.setAttribute('aHead', new THREE.BufferAttribute(new Float32Array(head.rest.length / 3).fill(1), 1));
  headG.setIndex(head.idx);
  headG.addGroup(0, head.interiorIndex, 0);
  headG.addGroup(head.interiorIndex, head.idx.length - head.interiorIndex, 1);
  headG.computeVertexNormals();
  weldSeam(headG, nH + head.oralRows, cols);
  setMorph(headG, xf(head.open), (t) => weldSeam(t, nH + head.oralRows, cols));
  const neckRow = nH * (cols + 1);
  const bn = bodyG.getAttribute('normal') as THREE.BufferAttribute, hn = headG.getAttribute('normal') as THREE.BufferAttribute;
  shareNeckNormal(bn, hn, neckRow, cols);
  for (const n of [bodyG.morphAttributes.normal?.[0], headG.morphAttributes.normal?.[0]]) {
    if (!(n instanceof THREE.BufferAttribute)) continue;
    const isBody = n === bodyG.morphAttributes.normal?.[0];
    const start = isBody ? 0 : neckRow, q = new V3();
    for (let j = 0; j <= cols; j++) { q.fromBufferAttribute(bn, j); n.setXYZ(start + j, q.x, q.y, q.z); }
  }
  ensure(headG);

  /** Build outgrowth geometry with root-normal welding applied cleanly to BOTH coiled & relaxed postures. */
  const accGeo = (a: HAcc, b: HAcc) => {
    const geo = a.geometry();
    geo.setAttribute('position', new THREE.BufferAttribute(xf(a.pos), 3));
    const sw = geo.getAttribute('aSway') as THREE.BufferAttribute;
    for (let i = 0; i < sw.count; i++) sw.setXYZ(i, sw.getX(i) * k, sw.getY(i) * k, sw.getZ(i) * k);
    geo.computeVertexNormals();
    a.applyWelds(geo.getAttribute('normal') as THREE.BufferAttribute);
    setMorph(geo, xf(b.pos), (t) => b.applyWelds(t.getAttribute('normal') as THREE.BufferAttribute));
    ensure(geo);
    return geo;
  };

  // ── materials: unified lean watercolor Lambert shader + glossy jewel-like Physical eyes ──
  const fu = makeUniforms();
  fu.uInkCol.value.copy(new THREE.Color('#242738')).lerp(new THREE.Color(g.pal.ramp[0]).multiplyScalar(0.28), 0.38);
  const glowK = clamp(g.glow ?? 0);
  const skinMat = (t: SkinMaps, vertexColors = false, opt: PatchOpt = {}) => patch(new THREE.MeshLambertMaterial({
    map: t.map, vertexColors,
    emissiveMap: t.glow, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.2 + 1.4 * glowK,
  }), U, fu, { sss: opt.sss ?? 0.16, ...opt });

  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  for (const t of [bodyT, headT]) disposables.push(t.map, t.glow);
  const morphed: THREE.Mesh[] = [];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], name: string, order = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = true; mesh.renderOrder = order;
    if (geo !== headG && geo.morphAttributes.position) morphed.push(mesh);
    group.add(mesh); disposables.push(geo, ...(Array.isArray(mat) ? mat : [mat]));
    return mesh;
  };

  add(bodyG, skinMat(bodyT), 'body', 1);
  const oralMat = patch(new THREE.MeshLambertMaterial({ color: new THREE.Color(g.pal.ramp[0]).lerp(new THREE.Color('#3b1724'), 0.64), vertexColors: true }), U, fu);
  const headMesh = add(headG, [skinMat(headT, true), oralMat], 'head', 1);
  // Zero-cost calligraphic dip-pen silhouette hull reusing bodyG & headG
  const bodyInkMat = makeHorseInkMat(U, fu);
  const headInkMat = makeHorseInkMat(U, fu);
  const bodyInk = new THREE.Mesh(bodyG, bodyInkMat);
  bodyInk.name = 'body:ink'; bodyInk.frustumCulled = false; bodyInk.renderOrder = 0;
  if (bodyG.morphAttributes.position) morphed.push(bodyInk);
  group.add(bodyInk);
  const headInk = new THREE.Mesh(headG, headInkMat);
  headInk.name = 'head:ink'; headInk.frustumCulled = false; headInk.renderOrder = 0;
  group.add(headInk);
  disposables.push(bodyInkMat, headInkMat);

  // Every body outgrowth wears bodyT; every head outgrowth wears headT — ZERO texture seams!
  if (!A.armour.empty) add(accGeo(A.armour, B.armour), skinMat(bodyT, false, { tip: true, dermal: 0.22, sss: 0.18 }), 'armour', 1);
  if (!A.cirri.empty) add(accGeo(A.cirri, B.cirri), skinMat(bodyT, false, { tip: true, dermal: 0.85, sss: 0.24 }), 'skin:cirri', 1);
  if (!A.lobes.empty) add(accGeo(A.lobes, B.lobes), skinMat(bodyT, false, { tip: true, dermal: 0.95, sss: 0.30, leaf: true }), 'skin:marine-lobes', 1);
  if (!A.headCrest.empty) add(accGeo(A.headCrest, B.headCrest), skinMat(headT, false, { tip: true, dermal: 0.72, sss: 0.22 }), 'skin:head-crest', 1);
  if (!A.eggs.empty) {
    const eggMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), U, fu, { sss: 0.34, glow: 0.08 });
    add(accGeo(A.eggs, B.eggs), eggMat, 'skin:brood-eggs', 2);
  }
  if (!A.fins.empty) add(accGeo(A.fins, B.fins), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false }), U, fu, { sss: 0.24, glow: 0.06, fin: 0.58 }), 'fins', 3);

  // ── high-quality glossy turret eyes ──
  const o6 = new Float32Array(6);
  pig.head(hs.eyeH, hs.phiE / PI2, o6);
  const skinE = new THREE.Color().setRGB(clamp(o6[0] / 255), clamp(o6[1] / 255), clamp(o6[2] / 255), THREE.SRGBColorSpace);
  const eg = eyeGeometry(hs.er * k, new THREE.Color(g.pal.iris), new THREE.Color(g.pal.iris2), skinE, g.pat.headRays > 0.2 ? new THREE.Color(g.pal.line) : null, g.orbit ? new THREE.Color(g.orbit) : null);
  ensure(eg);
  const eyeMat = patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.025, iridescence: 0.25, iridescenceIOR: 1.3 }), U, fu, { eye: true });
  disposables.push(eg, eyeMat);
  const eyeState = A.eyes.map((e) => {
    const mesh = new THREE.Mesh(eg, eyeMat);
    mesh.name = 'eye'; mesh.frustumCulled = false; mesh.renderOrder = 1;
    const p0 = world(e.c);
    mesh.position.copy(p0);
    const base = new THREE.Quaternion().setFromUnitVectors(Z, e.out);
    mesh.quaternion.copy(base);
    group.add(mesh);
    return { mesh, p0, base, y: 0, p: 0, ty: 0, tp: 0, next: Math.random() * 2 };
  });

  const radius = (size.length() * k) / 2;
  const headAt = world(hs.at(hs.opH)), mouthAt = world(hs.at(0.20)), tailAt = world(new V3(...axA.pos(uT + (1 - uT) * 0.62), 0));
  const mouthDir = hs.A.clone().multiplyScalar(0.70).addScaledVector(hs.Z, 0.72).addScaledVector(hs.U, 0.25);
  const pivot = new V3(U.uPivot.value.x, U.uPivot.value.y, 0);
  const eul = new THREE.Euler(), qq = new THREE.Quaternion(), qn = new THREE.Quaternion();
  let rock = 0;
  return {
    group, model: new BodyModel(sp, 2), uniforms: fu, radius, wing: 0, maxGape: 1,
    swim: { amp: 0, wave: 1, freq: 1, a0: 0, pow: 1, flap: 0, finWave: 0 },
    dispose: (retainMaterial) => {
      for (const d of disposables) {
        if (retainMaterial && d instanceof THREE.Material && retainMaterial(d)) continue;
        d.dispose();
      }
    },
    focus: (view) => view === 'front' ? { at: mouthAt, size: g.head * 0.75 * k, dir: mouthDir } : view === 'tail' ? { at: tailAt, size: (1 - uT) * 0.61 * k } : view === 'portrait' || view === 'gills' ? { at: headAt, size: g.head * 1.10 * k } : undefined,
    tick: ({ ft, clock, dt, fins: finsOn, eyes: eyesOn, swim, gape }) => {
      U.uT.value = ft;
      U.uAct.value += ((finsOn ? 1 : 0) - U.uAct.value) * Math.min(1, dt * 4);
      rock += ((swim ? 1 : 0) - rock) * Math.min(1, dt * 2);
      group.rotation.z = rock * 0.04 * Math.sin(clock * 0.52);
      group.rotation.y = rock * 0.07 * Math.sin(clock * 0.31 + 1);
      const curl = rock * (0.5 - 0.5 * Math.cos(clock * 0.42));
      for (const m of morphed) if (m.morphTargetInfluences) m.morphTargetInfluences[0] = curl;
      if (headMesh.morphTargetInfluences) headMesh.morphTargetInfluences[0] = clamp(gape);
      if (headInk.morphTargetInfluences) headInk.morphTargetInfluences[0] = clamp(gape);
      const nod = rock * (0.036 * Math.sin(clock * 0.73) + 0.017 * Math.sin(clock * 1.9 + 1.2)) + gape * 0.045;
      U.uNod.value = nod;
      qn.setFromAxisAngle(Z, nod);
      const kk = 1 - Math.exp(-dt * 16);
      for (const e of eyeState) {
        if (eyesOn) { e.next -= dt; if (e.next <= 0) { e.next = 0.5 + Math.random() * 2.6; e.ty = (Math.random() - 0.5) * 0.9; e.tp = (Math.random() - 0.5) * 0.6; } }
        else { e.ty = 0; e.tp = 0; }
        e.y += (e.ty - e.y) * kk; e.p += (e.tp - e.p) * kk;
        e.mesh.position.copy(e.p0).sub(pivot).applyQuaternion(qn).add(pivot);
        e.mesh.quaternion.copy(qn).multiply(e.base).multiply(qq.setFromEuler(eul.set(e.p, e.y, 0)));
      }
    },
  };
}

/** Lateral silhouette for thumbnails and the morphometric plate (SVG paths in a w × h box, head to the right). */
export function horseGlyph(g: HorseGenome, w: number, h: number, pad = 3) {
  const ax = horseAxis(g), hs = headShape(g, ax);
  const pts: [number, number][] = [], back: [number, number][] = [];
  const N = 90;
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = ax.th(u), p = ax.pos(u), r = ax.rad(u);
    pts.push([p[0] + Math.sin(a) * r.rd, p[1] - Math.cos(a) * r.rd]);
    back.push([p[0] - Math.sin(a) * r.rv, p[1] + Math.cos(a) * r.rv]);
  }
  const head: [number, number][] = [], hb: [number, number][] = [];
  for (let i = 0; i <= 72; i++) {
    const a = hs.point(i / 72, 0), b = hs.point(i / 72, PI);
    head.push([a.x, a.y]); hb.push([b.x, b.y]);
  }
  const body = [...head, ...pts.slice(1), ...back.reverse(), ...hb.reverse().slice(1)];
  const leaves: [number, number][][] = [];
  const leaf = (x: number, y: number, dx: number, dy: number, len: number) => {
    const a: [number, number][] = [], b: [number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, lw = len * (0.045 * Math.exp(-t * 7) + 0.16 * Math.sin(PI * t ** 1.35) ** 0.68 * (1 - 0.18 * Math.sin(t * PI * 4) ** 2));
      a.push([x + dx * len * t - dy * lw, y + dy * len * t + dx * lw]);
      b.push([x + dx * len * t + dy * lw, y + dy * len * t - dx * lw]);
    }
    leaves.push([...a, ...b.reverse()]);
  };
  if (isSeadragon(g) && g.fronds > 0.02) {
    const n = Math.round(lerp(5, 13, g.fronds));
    for (let i = 0; i < n; i++) {
      const u = lerp(0.05, 0.90, (i + 0.5) / n), a = ax.th(u), p = ax.pos(u), r = ax.rad(u), sd = i % 2 ? -1 : 1, rr = sd > 0 ? r.rd : r.rv;
      const nx = Math.sin(a) * sd, ny = -Math.cos(a) * sd, len = g.frondLen * lerp(1.12, 0.44, u);
      const dx = nx + Math.cos(a) * 0.4, dy = ny + Math.sin(a) * 0.4, dl = Math.hypot(dx, dy);
      leaf(p[0] + nx * rr * 0.8, p[1] + ny * rr * 0.8, dx / dl, dy / dl, len);
      if (g.form === 'leafy') {
        const ang = 0.32 * sd;
        const bx = (dx * Math.cos(ang) - dy * Math.sin(ang)) / dl, by = (dx * Math.sin(ang) + dy * Math.cos(ang)) / dl;
        leaf(p[0] + nx * rr * 0.8 + (dx / dl) * len * 0.35, p[1] + ny * rr * 0.8 + (dy / dl) * len * 0.35, bx, by, len * 0.62);
      }
    }
  }
  const uF = ax.uOfK(g.ringsT - 0.8), aF = ax.th(uF), pF = ax.pos(uF), rF = ax.rad(uF).rd;
  const fin: [number, number][] = [];
  for (let i = 0; i <= 10; i++) { const an = aF - PI / 2 + lerp(-0.78, 0.78, i / 10); fin.push([pF[0] + Math.sin(aF) * rF * 0.7 + Math.cos(an) * g.dorsalH, pF[1] - Math.cos(aF) * rF * 0.7 + Math.sin(an) * g.dorsalH]); }
  fin.push([pF[0] + Math.sin(aF) * rF * 0.5, pF[1] - Math.cos(aF) * rF * 0.5]);
  const all = [...body, ...leaves.flat(), ...fin];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const kx = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (y1 - y0));
  const ox = (w - (x1 - x0) * kx) / 2, oy = (h - (y1 - y0) * kx) / 2;
  const X = (x: number) => ox + (x - x0) * kx, Y = (y: number) => oy + (y1 - y) * kx;
  const path = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join('') + 'Z';
  const pair = (x: number, y: number) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`;
  const rings: string[] = [];
  for (let K = 1.25; K < ax.Ktot - 4; K += K < g.ringsT ? 1 : 2.5) {
    const u = ax.uOfK(K), a = ax.th(u), [x, y] = ax.pos(u), r = ax.rad(u);
    const nx = Math.sin(a), ny = -Math.cos(a), bow = (r.rd + r.rv) * 0.26;
    rings.push(`M${pair(x + nx * r.rd, y + ny * r.rd)}Q${pair(x + Math.cos(a) * bow, y + Math.sin(a) * bow)} ${pair(x - nx * r.rv, y - ny * r.rv)}`);
  }
  const e = hs.point(hs.eyeH, hs.phiE);
  return { body: path(body), rings, leaves: leaves.map(path), fin: path(fin), eye: { x: X(e.x), y: Y(e.y), r: Math.max(0.8, hs.er * kx) } };
}
