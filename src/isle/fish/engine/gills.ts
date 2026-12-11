import * as THREE from '../three';
import { mergeGeometries } from '../three';
import { clamp, lerp, smooth } from './math';
import { faceOut, grid, mirrorZ, type C3, type Q4 } from './geom';
import { patchMaterial } from './shader';
import type { Ctx } from './ctx';
import type { GillOpening } from './model';

const PI = Math.PI, PI2 = Math.PI * 2;
const STAND = 0.0008; // a narrow respiratory aperture remains visible at rest

/**
 * Gills, built as the organ is built – not painted:
 *  - the body model recesses the flank under every gill cover into a GILL CHAMBER (BodyModel.gillDepth);
 *  - the COVER (operculum + soft opercular membrane, or the septal flap of a shark's slit) is a thin shell
 *    that continues the head skin exactly (same texture, scales and deformation at its welded borders) and
 *    ends in a free hind margin that overlaps the shoulder girdle and stands proud of it;
 *  - in the chamber sit the GILL ARCHES: bony arch + rakers carrying combs of blood-red filaments, stacked
 *    like roof tiles so that each arch shows behind the one outside it. A dark vascular lining closes the
 *    chamber; the inside of the cover is pale membrane;
 *  - breathing swings the cover out about its front hinge (vertex shader, aGill weights): the slit opens,
 *    the arches fan out into it, light falls into the chamber; a feeding strike flares everything wide.
 * The pectoral fin is seated on the shoulder girdle behind the opening (BodyModel.pecStation), so cover and
 * fin can never overlap.
 */
export function buildGills(ctx: Ctx) {
  const { model, u } = ctx;
  if (!model.gills.length) return;
  const coverMat = ctx.skinMat(
    { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 },
    { cover: true },
  );
  const gillMat = patchMaterial(
    new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }),
    u, undefined, { gill: true },
  );
  ctx.track(coverMat); ctx.track(gillMat);
  const total = model.gills.length;
  // Build right-flank gill anatomy once, mirror across z = 0, and batch into 2 single GPU draw calls!
  const coverGeos: THREE.BufferGeometry[] = [];
  const gillGeos: THREE.BufferGeometry[] = [];
  const dummyMesh = new THREE.Mesh();
  const mirrorCtx: Ctx = {
    ...ctx,
    addMesh: (geo, mat) => {
      const isCover = mat === coverMat;
      const gL = mirrorZ(geo, 0, isCover);
      if (isCover) coverGeos.push(geo, gL); else gillGeos.push(geo, gL);
      return dummyMesh;
    },
  };
  model.gills.forEach((g, idx) => {
    const slitPhase = total > 1 ? idx / (total - 1) : 0;
    opening(mirrorCtx, g, 1, coverMat, gillMat, slitPhase);
  });
  const flushBatch = (list: THREE.BufferGeometry[], mat: THREE.Material, order: number, name: string) => {
    if (!list.length) return;
    const buckets = new Map<string, THREE.BufferGeometry[]>();
    for (const g of list) {
      const k = g.getAttribute('color') ? 'c' : 'n';
      const arr = buckets.get(k);
      if (arr) arr.push(g); else buckets.set(k, [g]);
    }
    for (const grp of buckets.values()) {
      const merged = grp.length > 1 ? mergeGeometries(grp, false) : grp[0];
      if (merged && merged !== grp[0]) {
        grp.forEach((g) => g.dispose());
        ctx.addMesh(merged, mat, order, true).name = name;
      } else {
        for (const g of grp) ctx.addMesh(g, mat, order, true).name = name;
      }
    }
  };
  flushBatch(coverGeos, coverMat, 2, 'gill:covers');
  flushBatch(gillGeos, gillMat, 1, 'gill:chambers');
}

function opening(
  ctx: Ctx,
  g: GillOpening,
  side: 1 | -1,
  coverMat: THREE.Material,
  gillMat: THREE.Material,
  slitPhase: number,
) {
  const { model, L, addMesh } = ctx;
  const big = g.kind === 'opercle';
  const NA = big ? 20 : g.kind === 'slit' ? 10 : 8;
  // un-recessed skin (+ offset along its normal, SL): the surface the cover follows
  const base = (s: number, h: number, off: number) => {
    const phi = side === 1 ? h * PI : PI2 - h * PI;
    const s1 = clamp(s, 0.002, 0.995);
    model.rawMode = true;
    let p: THREE.Vector3, n: THREE.Vector3;
    try { p = model.surface(s1, phi); n = model.normalAt(s1, phi); } finally { model.rawMode = false; }
    return { p: p.addScaledVector(n, off * L), n, phi, s: s1 };
  };
  // the chamber and its cover follow jaw rotation and head plasticity exactly like the skin they belong to
  const soft = (s: number, phi: number) => {
    const pm = model.seamPhi(s), pf = phi <= PI ? phi : PI2 - phi;
    const lower = pf > pm;
    const jaw = !model.hasJaw() ? 0 : lower ? model.jawWeight(s, (pf - pm) / Math.max(1e-4, PI - pm)) : model.upperJawWeight(s, phi);
    return { jaw, plastic: model.plasticAt(s, phi, lower) as Q4 };
  };
  const withGill = (geo: THREE.BufferGeometry, w: number[]) => {
    geo.setAttribute('aGill', new THREE.Float32BufferAttribute(w, 1));
    return geo;
  };
  const tie = (v: number) => smooth(0, 0.14, v) * (1 - smooth(0.86, 1, v)); // the cover is tied down at both ends
  // Natural teleost opercular flap lobe: slightly fuller mid-ventrally where the soft branchiostegal membrane sweeps back
  const overV = (v: number) => {
    const lobe = big ? 0.86 + 0.24 * Math.exp(-Math.pow((v - 0.56) / 0.28, 2)) : 1;
    return g.over * lobe * Math.sqrt(Math.max(0, Math.sin(PI * v)));
  };
  const hOf = (v: number) => lerp(g.h0, g.h1, v);
  const outOff = (v: number, frac: number) => tie(v) * (g.thick + STAND) * smooth(0.05, 0.88, frac);
  const sMid = clamp(g.edge((g.h0 + g.h1) / 2), 0.01, 0.99);
  const nFil = clamp(Math.round(((g.h1 - g.h0) * model.halfPerim(sMid)) / 0.00088), 20, 280);

  // ── 1. cover: bony opercular plate + tapered flexible posterior sealing membrane + rolled inner margin ──
  {
    const NB = big ? 6 : 4, NF = 2, NV = NB + NF + 2;
    const w: number[] = [], nrm: THREE.Vector3[] = [];
    const geo = grid(NA, NV, (a, rv) => {
      const j = Math.round(rv * NV), h = hOf(a), t = tie(a);
      const E = g.edge(h), len = g.len(h), ov = overV(a);
      const sBoneEnd = E + ov * 0.42;
      const sM = E + ov;
      let s: number, off: number, sh: number, frac: number, memFlex = 0;
      if (j <= NB) {
        frac = 1 - Math.pow(1 - j / NB, 1.45);
        s = lerp(E - len, sBoneEnd, frac);
        off = outOff(a, frac * 0.92);
        sh = 1 - 0.09 * smooth(0.82, 1, frac) * t;
        memFlex = smooth(0.76, 1.0, frac) * 0.35 * t;
      } else if (j <= NB + NF) {
        // Thin, supple posterior opercular sealing flap tapering gracefully over the shoulder girdle
        const tf = (j - NB) / NF;
        frac = 1;
        s = lerp(sBoneEnd, sM, tf);
        // Gently thins down toward the flexible sealing lip so it hugs the shoulder contour
        off = outOff(a, 1) * lerp(1, 0.72, Math.pow(tf, 1.3));
        sh = lerp(0.91, 0.74, tf) * (1 - 0.06 * (1 - t));
        memFlex = lerp(0.35, 1.0, tf) * t;
      } else if (j === NB + NF + 1) {
        frac = 1;
        s = sM + 0.36 * g.thick * t;
        off = outOff(a, 1) * 0.64 - 0.38 * g.thick * t;
        sh = 0.44;
        memFlex = t;
      } else {
        frac = 1;
        s = sM;
        off = Math.max(outOff(a, 1) * 0.56 - g.thick * t, 0.35 * STAND * t);
        sh = 0.22;
        memFlex = 0.85 * t;
      }
      const b = base(s, h, off);
      const sf = soft(b.s, b.phi);
      w.push(model.gillSwing(g, s, h));
      nrm.push(b.n);
      const col: C3 = [sh, sh * 0.97, sh * 0.96];
      // the texture under the overhang belongs to the shoulder: the cover samples its own skin only
      return {
        p: b.p,
        uv: [model.uOf(Math.min(s, E - 0.0012)), b.phi / PI2],
        jaw: sf.jaw,
        plastic: sf.plastic,
        col,
        eye: [a, frac, slitPhase, memFlex] as Q4,
      };
    }, false, true);
    const mid = Math.round(NB / 2) * (NA + 1) + Math.round(NA / 2);
    faceOut(geo, mid, nrm[mid]);
    // welded borders shade exactly like the head skin they continue
    const N = geo.getAttribute('normal') as THREE.BufferAttribute;
    for (let j = 0; j <= NB; j++)
      for (let i = 0; i <= NA; i++) {
        const k = j * (NA + 1) + i;
        const edge = j === 0 || i === 0 || i === NA ? 1 : j === 1 || i === 1 || i === NA - 1 ? 0.5 : 0;
        if (edge <= 0) continue;
        const m = new THREE.Vector3(N.getX(k), N.getY(k), N.getZ(k)).lerp(nrm[k], edge).normalize();
        N.setXYZ(k, m.x, m.y, m.z);
      }
    addMesh(withGill(geo, w), coverMat, 1, true).name = `gill:${g.kind}:cover:${side}`;
  }

  // A recessed, dark venous-slate aperture pocket gives the free margin crisp biological depth even between breaths.
  {
    const w: number[] = [];
    const mat = patchMaterial(new THREE.MeshStandardMaterial({
      color: new THREE.Color(ctx.sp.color.side).lerp(new THREE.Color('#1a060a'), 0.65).multiplyScalar(0.18),
      roughness: 0.52, side: THREE.DoubleSide, vertexColors: true,
    }), ctx.u);
    const geo = grid(NA, 5, (a, v) => {
      const h = hOf(a), taper = tie(a);
      const s = g.edge(h) + overV(a) * lerp(0.85, 1.0, v) + v * (big ? 0.0028 : 0.0020) * taper;
      const b = base(s, h, STAND * taper * (1 - 0.78 * v) - 0.00025 * Math.sin(PI * v) * taper);
      const sf = soft(b.s, b.phi);
      w.push(model.gillSwing(g, s, h) * (1 - v) * 0.92);
      const tone = lerp(0.24, 1, v);
      return { p: b.p, jaw: sf.jaw, plastic: sf.plastic, col: [tone, tone * 0.92, tone * 0.92] };
    }, false, true);
    addMesh(withGill(geo, w), mat, 1).name = `gill:${g.kind}:aperture:${side}`;
  }

  // ── 2. inside of the cover: pearlescent opercular mucosa + dorsal pseudobranch, darkening into the chamber ──
  {
    const NI = big ? 4 : 3;
    const w: number[] = [];
    const geo = grid(NA, NI, (a, rv) => {
      const h = hOf(a), t = tie(a);
      const E = g.edge(h), len = g.len(h), ov = overV(a);
      const frac = lerp(1, 0.10, rv);
      const s = E - len + (len + ov) * frac;
      const off = Math.max(outOff(a, frac) * 0.75 - g.thick * t, s >= E ? 0.35 * STAND * t : -0.36 * model.gillDepth(g, s, h));
      const b = base(s, h, off);
      const sf = soft(b.s, b.phi);
      w.push(model.gillSwing(g, s, h));
      return { p: b.p, jaw: sf.jaw, plastic: sf.plastic, eye: [a * nFil, (1 - frac) * 0.95, 5, a] as Q4 };
    });
    addMesh(withGill(geo, w), gillMat, 1, true);
  }

  // ── 3. chamber lining: dark vascular floor rising into the cleithrum shoulder wall ──────
  {
    const NL = big ? 5 : 3;
    const w: number[] = [];
    const geo = grid(NA, NL, (a, rv) => {
      const h = hOf(a);
      const E = g.edge(h), len = g.len(h);
      const s = lerp(E - len, E + 0.001, rv);
      const d = model.gillDepth(g, Math.min(s, E - 1e-4), h);
      const b = base(s, h, -0.76 * d - 0.00035);
      const sf = soft(b.s, b.phi);
      w.push(model.gillFloor(g, Math.min(s, E - 1e-4), h));
      return { p: b.p, jaw: sf.jaw, plastic: sf.plastic, eye: [a * nFil, 0.25 + 0.75 * (d / Math.max(1e-4, g.depth)), 6, slitPhase] as Q4 };
    });
    addMesh(withGill(geo, w), gillMat, 1, true);
  }

  // ── 4. curved 3D holobranch gill arches: cartilaginous arch + rakers + double-feathered crimson filament combs ──
  const n = g.arches;
  for (let k = 0; k < n; k++) {
    const NR = big ? 5 : 4;
    const w: number[] = [];
    const tier = (n - 1 - k + 0.5) / n; // 1 just under the cover … 0 on the chamber floor
    const f = lerp(0.64, 0.11, tier);
    const tierDepth = n > 1 ? k / (n - 1) : 0.2;
    const geo = grid(NA, NR, (a, bt) => {
      const v = lerp(0.06, 0.94, a), h = hOf(v);
      const E = g.edge(h), len = g.len(h);
      const wall = Math.min(0.005, 0.28 * len);
      // Stacked roof-tile arrangement: each deeper arch reaches slightly further aft so all 4 arches fan into view
      const tipS = E - 0.36 * wall - len * 0.048 * (n - 1 - k);
      const archSpan = (big ? 0.56 : 0.62) * len;
      const s = lerp(tipS - archSpan, tipS, bt);
      const d = model.gillDepth(g, clamp(s, E - len + 1e-4, E - 1e-4), h);
      // Sculpted outward curved bow along the holobranch filament comb so it reads with true 3D volume
      const bow = 0.12 * d * Math.sin(PI * bt) * Math.sin(PI * v);
      const off = Math.min(-0.04 * d, -f * d + bow);
      const b = base(s, h, off);
      const sf = soft(b.s, b.phi);
      // Outer arches fan out briskly behind the lifting cover; distal feather tips trail slightly more
      const archSwing = model.gillSwing(g, s, h) * (0.86 - 0.48 * (k / Math.max(1, n))) * Math.pow(bt, 1.32);
      w.push(archSwing);
      return {
        p: b.p,
        jaw: sf.jaw,
        plastic: sf.plastic,
        eye: [a * nFil + k * 0.41, bt, tierDepth, slitPhase] as Q4,
      };
    });
    addMesh(withGill(geo, w), gillMat, 1, true).name = `gill:${g.kind}:arch:${k}:${side}`;
  }
}
