  const lobAmp = clamp(leaf.scallop + (leaf.arch === 'pinnate' || leaf.arch === 'palmate' ? 0.20 : 0.08), 0.05, 0.42);
  const widest = clamp(leaf.widest + (rnd() - 0.5) * 0.14, 0.28, 0.72);
  const ptExp = lerp(0.55, 1.35, clamp(leaf.point));

  const q = new V3(), p = new V3(), c = new THREE.Color(), tmp = new THREE.Color();
  const g0 = acc.curGlow, t0 = acc.curTip;
  acc.curUV = uv;

  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    // Asymmetric kelp silhouette: slender petiole neck -> broad sculpted lamina -> rounded/pointed tip
    const shapeT = t <= widest
      ? Math.pow(clamp(t / widest), 0.68)
      : Math.pow(clamp((1 - t) / (1 - widest)), ptExp);
    const petiole = 0.11 * Math.exp(-t * 9);
    const bladeW = width * (petiole + Math.max(0.015, shapeT) * (0.94 + 0.12 * Math.sin(t * PI * 2.5 + ph)));
    const angle = twist * sm(t) + 0.22 * Math.sin(6.5 * t + ph2) * sm(t * 2.5);
    const ca = Math.cos(angle), sa = Math.sin(angle);

    // Gently arched organic centreline
    q.copy(root)
      .addScaledVector(d, len * t)
      .addScaledVector(z, curl * len * t * t)
      .addScaledVector(side, 0.14 * ruffle * len * t * t * Math.sin(5.2 * t + ph));

    const wVert = clamp(w0 + wSpan * Math.pow(t, 1.25));
    acc.curGlow = glow * sm((t - 0.35) / 0.65) * 0.35;

    for (let j = 0; j < sides; j++) {
      const phi = (j / sides) * PI2;
      const across = Math.cos(phi); // -1..+1 left to right blade edge
      const face = Math.sin(phi);   // -1..+1 bottom to top blade face
      const edgeF = Math.abs(across);
      const sideMult = across >= 0 ? asymR : asymL;
      // Organic asymmetrical kelp margin indentations (deepest on outer blade edges)
      const marginLobe = 1 - lobAmp * Math.pow(0.5 + 0.5 * Math.cos(PI2 * lobN * t + (across >= 0 ? ph : ph2)), 1.55) * sm((t - 0.14) / 0.22) * (1 - sm((t - 0.90) / 0.10)) * Math.pow(edgeF, 1.8);
      const x = across * bladeW * sideMult * marginLobe;
      // Sculpted central midrib vein tapering smoothly to gossamer backlit edges
      const midrib = Math.exp(-((across / 0.26) ** 2)) * (1 - 0.72 * t);
      const thick = Math.max(width * 0.012, bladeW * lerp(0.28, 0.045, sm(t * 4.5)) * (0.38 + 0.92 * midrib));
      const cupZ = cup * bladeW * 0.22 * (across * across) * sm(t * 3);
      const rufZ = ruffle * bladeW * 0.38 * (edgeF * edgeF) * Math.sin(11.5 * t + ph + across * 1.4) * sm(t * 2.8);
      const y = face * thick + cupZ + rufZ;

      p.copy(q)
        .addScaledVector(side, x * ca - y * sa)
        .addScaledVector(z, x * sa + y * ca);

      // Rich botanical coloration: stalk skin -> kelp mottled base -> cross-bands -> translucent backlit rim + midrib vein
      c.copy(skin).lerp(colA, sm((t - 0.04) / 0.32));
      c.lerp(colB, sm((t - 0.36) / 0.62) * 0.68);
      if (leaf.bands > 0) {
        const bWave = Math.sin(PI * t) ** 1.6 * Math.pow(0.5 + 0.5 * Math.sin(PI2 * (t * (leaf.bands * 0.9 + 0.6) + 0.12 * across) + ph), 2.2);
        c.lerp(bandC, clamp(bWave * 0.68));
      }
      // Subtle organic seaweed blotching along the lamina
      const blotch = 0.5 + 0.5 * Math.sin(t * 14 + ph) * Math.cos(across * 5.2 + ph2);
      c.lerp(edgeC, blotch * 0.22 * sm(t * 2));
      // Raised vascular midrib tint & translucent margin contrast
      c.lerp(veinC, midrib * 0.35 * sm((t - 0.08) / 0.2));
      c.lerp(tmp.copy(edgeC).lerp(colB, 0.35), Math.pow(edgeF, 2.4) * 0.42 * sm(t * 2.5));

      acc.curU = t;
      acc.curV = edgeF;
      acc.curTip = [c.r, c.g, c.b, lerp(0.52, 0.94, sm((t - 0.04) / 0.35))];
      acc.v(p, c, a, wVert, wVert * 2.0 + t * 0.8);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < sides; j++) {
      const a0 = start + i * sides + j, b0 = start + i * sides + ((j + 1) % sides);
      acc.quad(a0, b0, a0 + sides, b0 + sides);
    }
  }
  acc.curU = 1; acc.curV = 0;
  const tip = acc.v(q.clone().addScaledVector(d, Math.max(0.0002, width * 0.025)), c, a, clamp(w0 + wSpan), clamp(w0 + wSpan) * 2.0 + 0.8);
  const lastRow = start + rows * sides;
  for (let j = 0; j < sides; j++) acc.idx.push(lastRow + j, lastRow + ((j + 1) % sides), tip);
  acc.curGlow = g0;
  acc.curTip = t0;
  acc.curU = 0; acc.curV = 0;
}

/**
 * Multi-bladed botanical Seadragon frond cluster (Phycodurus / Phyllopteryx / Haliichthys):
 * A curved dermal pedicel stalk grows seamlessly out of a sculpted body/head skin boss
 * (conformal root skirt + welded normals + exact skin UVs) and blooms into 1–6 asymmetrically
 * lobed translucent seaweed/kelp blades with midribs, ruffles, mottling and backlit margins.
 */
export function hLeafyFrondRooted(acc: HAcc, o: FrondOpt) {
  const { leaf, rnd, length, baseR, skin, a } = o;
  const [u1, u2] = tangentFrame(o.n0, o.prefTan);
  const hit0 = o.rootSampler(0, 0);
  const colA = new THREE.Color(leaf.colA);
  const colB = new THREE.Color(leaf.colB);
  const edgeC = new THREE.Color(leaf.edge);
  const bandC = new THREE.Color(leaf.band);
  const veinC = new THREE.Color(leaf.vein);
  const gl = o.glow ?? 0;

  // 1. Curved dermal-bony pedicel stalk seamlessly rooted in the body/head skin
  const arch = leaf.arch;
  const stalkShare = arch === 'ribbon' ? 0.24 : arch === 'paddle' ? clamp(leaf.stalk, 0.34, 0.56) : clamp(leaf.stalk + 0.28, 0.44, 0.74);
  const stalkLen = length * stalkShare;
  const stalkN = 6;
  const stalkPts: Vec[] = [o.root.clone()];
  const stalkDirs: Vec[] = [o.n0.clone()];
  const side0 = new V3().crossVectors(o.normal, o.dir);
  if (side0.lengthSq() < 1e-6) side0.copy(u2);
  side0.normalize();
  const z0 = new V3().crossVectors(o.dir, side0).normalize();
  const sCurl = (rnd() - 0.5) * 0.42;
  const sCurve = (rnd() - 0.5) * 0.32;
  const cur = o.root.clone();
  for (let i = 1; i <= stalkN; i++) {
    const t = Math.pow(i / stalkN, 1.38);
    const dt = t - Math.pow((i - 1) / stalkN, 1.38);
    const sd = o.n0.clone().lerp(o.dir, sm(t / 0.36))
      .addScaledVector(z0, sCurl * t)
      .addScaledVector(side0, sCurve * t)
      .normalize();
    cur.addScaledVector(sd, stalkLen * dt);
    stalkPts.push(cur.clone());
    stalkDirs.push(sd.clone());
  }
  const stalkR0 = Math.max(baseR * 0.72, length * clamp(leaf.stalkR, 0.013, 0.026));
  const stalkCol = skin.clone().lerp(colA, 0.55);
  htube(acc, stalkPts, (t) => stalkR0 * lerp(1.0, arch === 'paddle' ? 0.42 : 0.36, Math.pow(t, 0.85)),
    (t, out) => out.copy(skin).lerp(stalkCol, sm((t - 0.24) / 0.6)), 6, a, {
      w0: 0, w1: 0.45,
      alignE1: o.prefTan,
      tipA: (t) => sm((t - 0.22) / 0.62) * 0.58,
      glow: (t) => gl * t * 0.25,
      fuvAt: (t, an) => [t * 0.5, Math.abs(Math.cos(an))],
      root: { sample: o.rootSampler, u1, u2, rootR: stalkR0 * 2.25, tFillet: 0.28, sink: Math.min(stalkR0 * 0.15, 0.0003) },
    });

  // 2. Branching kelp/seaweed leaf blades blooming organically from the stalk
  const bladeAspect = clamp(leaf.aspect, 1.5, 8.0);
  const nBlades = arch === 'ribbon' ? 1 : arch === 'paddle' ? clamp(Math.round(leaf.lobes), 1, 2) : clamp(Math.round(leaf.lobes), 2, 6);

  if (arch === 'paddle' || arch === 'ribbon') {
    const mainLen = length * (1 - stalkShare * 0.72);
    const mainW = (mainLen / bladeAspect) * (arch === 'ribbon' ? 1.05 : 1.15);
    addLeafBlade(acc, stalkPts[stalkN].clone().addScaledVector(stalkDirs[stalkN], -stalkR0 * 0.5),
      stalkDirs[stalkN], o.normal, mainLen, mainW, stalkCol, colA, colB, edgeC, bandC, veinC,
      leaf, a, 0.38, 0.62, hit0.uv, rnd, gl);
    if (nBlades >= 2) {
      const idx = Math.round(stalkN * 0.64);
      const sd = rnd() < 0.5 ? 1 : -1;
      const bDir = stalkDirs[idx].clone().multiplyScalar(0.76).addScaledVector(side0, sd * 0.65).normalize();
      addLeafBlade(acc, stalkPts[idx], bDir, o.normal, mainLen * 0.64, mainW * 0.72, stalkCol, colA, colB, edgeC, bandC, veinC,
        leaf, a, 0.28, 0.58, hit0.uv, rnd, gl);
    }
    return;
  }

  if (arch === 'palmate') {
    // Hand-like fan of 3–5 radiating lobed seaweed blades at the stalk crown (classic leafy seadragon!)
    const tipPt = stalkPts[stalkN];
    const tipDir = stalkDirs[stalkN];
    for (let k = 0; k < nBlades; k++) {
      const f = nBlades > 1 ? k / (nBlades - 1) - 0.5 : 0;
      const ang = f * 1.48 + (rnd() - 0.5) * 0.16;
      const bDir = tipDir.clone().multiplyScalar(Math.cos(ang)).addScaledVector(side0, Math.sin(ang)).addScaledVector(z0, (rnd() - 0.5) * 0.28).normalize();
      const bLen = length * (1 - stalkShare * 0.55) * (0.76 + 0.32 * (1 - Math.abs(f))) * (0.85 + 0.3 * rnd());
      const bW = (bLen / bladeAspect) * (0.95 + 0.32 * rnd());
      const bNorm = o.normal.clone().addScaledVector(side0, (rnd() - 0.5) * 0.45).normalize();
      addLeafBlade(acc, tipPt.clone().addScaledVector(tipDir, -stalkR0 * 0.35), bDir, bNorm, bLen, bW,
        stalkCol, colA, colB, edgeC, bandC, veinC, leaf, a, 0.36, 0.64, hit0.uv, rnd, gl);
    }
    return;
  }

  // Pinnate / Feather: alternating lateral seaweed blades along the distal stalk + lush terminal leaf!
  const latCount = Math.max(2, nBlades - 1);
  for (let k = 0; k < latCount; k++) {
    const frac = lerp(0.36, 0.90, k / Math.max(1, latCount - 1));
    const idx = clamp(Math.round(Math.pow(frac, 1 / 1.38) * stalkN), 4, stalkN - 1);
    const sd = k % 2 === 0 ? 1 : -1;
    const spread = lerp(0.92, 0.52, k / Math.max(1, latCount - 1)) + (rnd() - 0.5) * 0.18;
    const bDir = stalkDirs[idx].clone().multiplyScalar(Math.cos(spread)).addScaledVector(side0, sd * Math.sin(spread)).addScaledVector(z0, (rnd() - 0.5) * 0.28).normalize();
    const bLen = length * lerp(0.56, 0.36, k / Math.max(1, latCount - 1)) * (0.84 + 0.32 * rnd());
    const bW = (bLen / bladeAspect) * (arch === 'feather' ? 0.78 : 1.05) * (0.86 + 0.28 * rnd());
    const bNorm = o.normal.clone().addScaledVector(stalkDirs[idx], (rnd() - 0.5) * 0.35).normalize();
    addLeafBlade(acc, stalkPts[idx], bDir, bNorm, bLen, bW, stalkCol, colA, colB, edgeC, bandC, veinC,
      leaf, a, frac * 0.42, 0.58, hit0.uv, rnd, gl);
  }
  // Terminal leaf crowning the stalk tip
  const termLen = length * (0.48 + 0.16 * rnd());
  const termW = (termLen / bladeAspect) * 1.05;
  addLeafBlade(acc, stalkPts[stalkN].clone().addScaledVector(stalkDirs[stalkN], -stalkR0 * 0.4),
    stalkDirs[stalkN], o.normal, termLen, termW, stalkCol, colA, colB, edgeC, bandC, veinC,
    leaf, a, 0.42, 0.58, hit0.uv, rnd, gl);
}

export interface CoronetOpt {
  kind: 'crown' | 'star' | 'knob' | 'spire' | 'antler' | 'leaf' | 'fan';
  h: number; n: number; flare: number;
  skull: number;
  surfAt: (h: number, phi: number) => RootHit;
  samplerAt: (h: number, phi: number) => RootSampler;
  crestH: number;
  headFwd: Vec; headUp: Vec;
  skinCol: Col; tipCol: Col; knobCol: Col;
  leaf: LeafStyle;
  a: Anim; rnd: Rnd; glow: number;
}

/**
 * True sculptural 3D Coronet grown seamlessly out of the cranial occiput using headT UVs & welded head normals.
 */
export function hCoronet(acc: HAcc, o: CoronetOpt) {
  const { kind, skull, surfAt, samplerAt, crestH, headFwd, headUp, skinCol, tipCol, knobCol, a, rnd, glow } = o;
  if (kind === 'knob') {
    // Low sculptural coral-polyp boss integrated onto the crown
    const c = surfAt(crestH, 0);
    hSpineRooted(acc, c.P, c.n, c.n, skull * clamp(o.h * 0.42, 0.18, 0.44), skull * 0.22, skinCol, knobCol, a, {
      shape: 'polyp', bulb: 0.75, bulbCol: knobCol, glow: glow * 0.5, tipAmt: 0.6, rootSampler: samplerAt(crestH, 0), prefTan: headFwd,
    });
    return;
  }

  if (kind === 'leaf') {
    // Iconic curling leafy/antler crown tendrils of Leafy & Weedy Seadragons (Images 6 & 7!)
    const count = clamp(Math.round(o.n), 2, 4);
    for (let i = 0; i < count; i++) {
      const f = count > 1 ? i / (count - 1) - 0.5 : 0;
      const h0 = clamp(crestH + f * 0.08, 0.52, 0.90);
      const phi0 = (i % 2 === 0 ? 1 : -1) * (0.18 + 0.14 * Math.abs(f));
      const hit = surfAt(h0, phi0);
      const dir = hit.n.clone().addScaledVector(headUp, 0.55).addScaledVector(headFwd, 0.25 - f * 0.5).normalize();
      const len = skull * (0.72 + 0.45 * o.h) * (0.8 + 0.35 * rnd());
      hCirrusRooted(acc, hit.P, hit.n, dir, len, skull * 0.068, rnd, skinCol, a, {
        style: i === 0 ? 'moss' : 'plume',
        rootSampler: samplerAt(h0, phi0),
        prefTan: headFwd,
        droop: headFwd.clone().negate(),
        depth: 1, branch: 0.65,
        tipCol: new THREE.Color(o.leaf.colA).lerp(tipCol, 0.35),
        bandCol: new THREE.Color(o.leaf.band),
        glow: glow * 0.4,
      });
    }
    return;
  }

  if (kind === 'spire') {
    // Dramatic tall sculpted fluted unicorn-like dorsal spire with flanking basal buttresses
    const c = surfAt(crestH, 0);
    const dir = c.n.clone().addScaledVector(headFwd, -0.34).addScaledVector(headUp, 0.45).normalize();
    const len = skull * clamp(0.45 + 0.52 * o.h, 0.45, 1.35);
    hSpineRooted(acc, c.P, c.n, dir, len, skull * 0.21, skinCol, tipCol, a, {
      shape: 'hook', hook: headFwd.clone().negate(), bulb: 0.12, bulbCol: knobCol, glow: glow * 0.65,
      tipAmt: 0.65, rootSampler: samplerAt(crestH, 0), prefTan: headFwd,
    });
    for (const sd of [1, -1]) {
      const hS = clamp(crestH - 0.04, 0.45, 0.90), pS = sd * 0.36;
      const hs = surfAt(hS, pS);
      const dS = hs.n.clone().addScaledVector(headUp, 0.4).normalize();
      hSpineRooted(acc, hs.P, hs.n, dS, len * 0.44, skull * 0.12, skinCol, tipCol, a, {
        shape: 'thorn', glow: glow * 0.4, tipAmt: 0.55, rootSampler: samplerAt(hS, pS), prefTan: headFwd,
      });
    }
    return;
  }

  if (kind === 'fan') {
    // Sweeping dorsal comb-crest of graduated fluted bony-dermal blades along the occiput
    const count = clamp(Math.round(o.n), 4, 7);
    for (let i = 0; i < count; i++) {
      const f = i / Math.max(1, count - 1);
      const h0 = clamp(lerp(crestH - 0.09, crestH + 0.08, f), 0.42, 0.92);
      const hit = surfAt(h0, 0);
      const env = Math.sin(PI * (0.18 + 0.68 * f));
      const len = skull * clamp(0.32 + 0.42 * o.h, 0.3, 1.05) * (0.55 + 0.55 * env);
      const dir = hit.n.clone().addScaledVector(headFwd, lerp(0.25, -0.45, f)).normalize();
      hSpineRooted(acc, hit.P, hit.n, dir, len, skull * 0.115, skinCol, tipCol, a, {
        shape: 'blade', hook: headFwd.clone().negate(), glow: glow * 0.55, tipAmt: 0.6,
        rootSampler: samplerAt(h0, 0), prefTan: headFwd,
      });
    }
    return;
  }

  if (kind === 'antler') {
    // Paired sculpted branching antler coronets rising gracefully above the crown
    for (const sd of [1, -1]) {
      const p0 = sd * 0.28;
      const hit = surfAt(crestH, p0);
      const dir = hit.n.clone().addScaledVector(headUp, 0.5).addScaledVector(headFwd, -0.2).normalize();
      const len = skull * clamp(0.45 + 0.46 * o.h, 0.45, 1.2);
      hCirrusRooted(acc, hit.P, hit.n, dir, len, skull * 0.095, rnd, skinCol, a, {
        style: 'moss', rootSampler: samplerAt(crestH, p0), prefTan: headFwd,
        droop: headFwd.clone().negate(), depth: 1, branch: 0.72,
        tipCol: tipCol.clone().lerp(knobCol, 0.35), glow: glow * 0.6,
      });
    }
    return;
  }

  // 'crown' or 'star': sculpted royal ring of 4–7 radiating coronet tines rising from the occiput
  const count = clamp(Math.round(o.n), 4, 7);
  const spread = lerp(0.22, 0.52, clamp(o.flare));
  const isStar = kind === 'star';
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * PI2;
    const h0 = clamp(crestH + Math.cos(ang) * 0.055, 0.45, 0.92);
    const phi0 = Math.sin(ang) * (isStar ? 0.44 : 0.34);
    const hit = surfAt(h0, phi0);
    const radial = new V3(0, 0, Math.sin(ang)).addScaledVector(headFwd, -Math.cos(ang));
    const dir = hit.n.clone().addScaledVector(headUp, 0.35).addScaledVector(radial, spread).normalize();
    const tall = (isStar ? 0.72 : 1.0) * (0.85 + 0.25 * (i % 2 === 0 ? 1 : 0.7));
    const len = skull * clamp(0.32 + 0.42 * o.h, 0.3, 1.05) * tall;
    hSpineRooted(acc, hit.P, hit.n, dir, len, skull * 0.115, skinCol, tipCol, a, {
      shape: isStar ? 'lotus' : 'thorn', bulb: isStar ? 0.55 : 0.18, bulbCol: knobCol, glow: glow * 0.65,
      tipAmt: 0.65, rootSampler: samplerAt(h0, phi0), prefTan: headFwd,
    });
  }
}

export interface FinOpt {
  /** base point, ray direction (before the fan spread) and the along-base direction at u ∈ [0, 1] */
  at: (u: number) => { P: Vec; out: Vec; fwd: Vec };
  h: number; rays: number; spread: number; profile: (u: number) => number;
  col: (u: number, v: number, out: Col) => void; a: Anim; waves: number; pleat?: number; sub?: number; nv?: number; glow?: number;
}
/** A rayed membrane fin: pleated like a folding fan, scalloped between the rays, a wave runs along its base. */
export function hFin(acc: HAcc, o: FinOpt) {
  const sub = Math.min(o.sub ?? 2, 2), cols = Math.max(2, Math.round(o.rays * sub)), nv = Math.min(o.nv ?? 5, 5);
  const start = acc.count, P = new V3(), d = new V3(), side = new V3(), c = new THREE.Color(), g0 = acc.curGlow;
  for (let i = 0; i <= cols; i++) {
    const u = i / cols, b = o.at(u);
    const ang = (u - 0.5) * o.spread;
    d.copy(b.out).multiplyScalar(Math.cos(ang)).addScaledVector(b.fwd, Math.sin(ang)).normalize();
    side.crossVectors(d, b.fwd).normalize();
    const fu = u * o.rays, onRay = Math.cos(PI2 * fu);
    const L = o.h * o.profile(u) * (1 - 0.045 * (1 - onRay));
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      P.copy(b.P).addScaledVector(d, v * L).addScaledVector(side, (o.pleat ?? 0.011) * o.h * Math.pow(v, 0.85) * onRay);
      o.col(u, v, c);
      acc.curU = fu; acc.curV = v; acc.curGlow = o.glow ?? 0;
      acc.v(P, c, o.a, Math.pow(v, 1.2), u * o.waves * PI2 + v * 0.9);
    }
  }
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < nv; j++) {
      const q = start + i * (nv + 1) + j;
      acc.quad(q, q + 1, q + nv + 1, q + nv + 2);
    }
  acc.curU = 0; acc.curV = 0; acc.curGlow = g0;
}

/** The eyeball: pupil, golden pupillary ring, fibrous iris, dark limbus and the striped skin of the turret. */
export function eyeGeometry(r: number, iris: Col, iris2: Col, skin: Col, rayCol: Col | null, orbit: Col | null): THREE.BufferGeometry {
  const nu = 32, nv = 20, pupil = 0.3;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const c = new THREE.Color(), dark = new THREE.Color(0.006, 0.007, 0.01), teal = new THREE.Color(0.02, 0.06, 0.07);
  for (let j = 0; j <= nv; j++) {
    const th = (j / nv) * PI * 0.78;
    for (let i = 0; i <= nu; i++) {
      const ph = (i / nu) * PI2;
      pos.push(Math.sin(th) * Math.cos(ph) * r, Math.sin(th) * Math.sin(ph) * r, Math.cos(th) * r);
      if (th < pupil) c.copy(dark).lerp(teal, sm((th - pupil * 0.6) / (pupil * 0.4)) * 0.6);
      else if (th < pupil + 0.07) c.copy(iris2).multiplyScalar(1.1);
      else if (th < 0.95) {
        const fib = Math.pow(0.5 + 0.5 * Math.cos(ph * 15 + Math.sin(ph * 4) * 2 + th * 7), 3);
        const crypt = Math.pow(0.5 + 0.5 * Math.cos(ph * 7 - th * 11), 6);
        c.copy(iris).lerp(iris2, 0.5 * fib + 0.2 * sm((0.6 - th) / 0.25)).multiplyScalar(1 - 0.35 * crypt - 0.4 * sm((th - 0.78) / 0.17));
      } else if (th < 1.06) c.copy(iris).multiplyScalar(0.18);
      else {
        c.copy(orbit ?? skin).lerp(skin, sm((th - 1.12) / 0.4));
        if (rayCol) c.lerp(rayCol, 0.85 * Math.pow(0.5 + 0.5 * Math.cos(ph * 9 + 0.5), 8) * sm((th - 1.1) / 0.2));
        c.multiplyScalar(1 - 0.25 * (1 - sm((th - 1.06) / 0.12)));
      }
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const q = j * (nu + 1) + i;
      idx.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
