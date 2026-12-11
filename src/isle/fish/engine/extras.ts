import * as THREE from '../three';
import { clamp, lerp, smooth } from './math';
import { Batch, faceOut, finShell, grid, mirrorZ, orient, tubeAlong, type Q4 } from './geom';
import { patchMaterial } from './shader';
import type { Ctx } from './ctx';
import { buildOral } from './oral';

/** Sawfish rostral denticles, lamprey disc (oral.ts), barbels / lures / cirri, spikes & spines.
 *  (Bills, swords, paddles, saws and forceps/pipette snouts are lofted directly as part of BodyModel.) */
export function buildExtras(ctx: Ctx) {
  const { sp, model, L, u, addMesh } = ctx;
  const disposables = { push: (d: { dispose: () => void }) => ctx.track(d) };
  // ── SAWFISH ROSTRAL TEETH (socketed along the body-lofted saw margin) ──────
  if (sp.rostrum?.kind === 'saw') {
    const ro = sp.rostrum;
    const batch = new Batch();
    const cone = new THREE.ConeGeometry(0.28, 1, 6); cone.translate(0, 0.5, 0);
    const n = 24;
    for (let i = 0; i < n; i++) {
      const s = lerp(-ro.len * 0.94, -ro.len * 0.06, i / (n - 1));
      const w = model.hw(s);
      for (const sd of [1, -1] as const) {
        const p = model.local(s, 0, sd * w * 0.92);
        batch.add(cone, orient(p, new THREE.Vector3(0.18, 0, sd).normalize(), 0.0065 * L, 0.028 * L, 0.004 * L));
      }
    }
    cone.dispose();
    addMesh(batch.build(), patchMaterial(new THREE.MeshPhysicalMaterial({ color: '#f1ead9', roughness: 0.28, clearcoat: 0.45 }), u), 2);
  }

  // ── mobulid cephalic lobes ─────────────────────────────────────────────────
  // Continuations of the leading edge of the wing, with two converging skin faces.
  // The feeding lobe is a shallow, recurved scoop, not a fleshy tube or a barbel.
  if (sp.plan === 'ray' && sp.cephalic && sp.body.disc) {
    const d = sp.body.disc, lobe = sp.cephalic;
    const NU = 34, NV = 40;
    const head = d.head ?? 0.092;
    const length = lobe.length * L;
    const widthSL = clamp(lobe.width, head * 0.45, head * 0.76);
    const centerZ = head * 0.99;
    const roots = Array.from({ length: NU + 1 }, (_, i) => {
      const t = i / NU;
      const z = centerZ + (t - 0.5) * widthSL;
      let lo = 0.002, hi = Math.min(d.pW, 0.22);
      for (let k = 0; k < 22; k++) {
        const s = (lo + hi) * 0.5;
        if (model.hw(s) * 0.967 < z) lo = s; else hi = s;
      }
      const s = hi;
      const width = Math.min(z, model.hw(s) * 0.967);
      const top = model.phiAtZ(s, width, true), bottom = model.phiAtZ(s, width, false);
      const surfaceAt = (phi: number) => ({ p: model.surface(s, phi), n: model.normalAt(s, phi), pose: model.poseAt(s, phi), phi });
      const dorsal = surfaceAt(top), oral = surfaceAt(bottom);
      return { dorsal, oral, s, p: dorsal.p.clone().lerp(oral.p, 0.5) };
    });
    const root = (a: number) => roots[Math.round(a * NU)];
    const middle = root(0.5).p;
    const baseFace = (a: number, side: number) => side > 0 ? root(a).dorsal : root(a).oral;
    const mid = (a: number, t: number) => {
      const foot = root(a), k = a - 0.5;
      const spread = Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.65)));
      const roll = lobe.curl * (0.18 + 0.85 * smooth(0, 0.95, t));
      const theta = roll * k;
      const width = widthSL * L * (1 + 0.12 * Math.sin(Math.PI * t));
      const twist = 0.22 + 0.48 * smooth(0, 1, t);
      const cup = width * spread * (1 - Math.cos(theta)) / Math.max(0.15, roll);
      const lateral = width * spread * Math.sin(theta) / Math.max(0.15, roll);
      const p = middle.clone().lerp(foot.p, 1 - smooth(0, 0.34, t));
      const style = smooth(0, 0.34, t);
      const arc = Math.sin(t * Math.PI * 0.5);
      p.x += length * (0.99 * arc - 0.05 * arc * arc) - style * cup * 0.22;
      p.y += length * (-0.20 * arc - 0.32 * arc * arc) + style * (-cup + lateral * Math.sin(twist));
      p.z += length * (0.085 * Math.sin(Math.PI * arc) - 0.152 * arc * arc) + style * lateral * Math.cos(twist);
      const n = new THREE.Vector3(0.18 + 0.35 * t, Math.cos(twist), -Math.sin(twist) + theta * style).normalize();
      return { p, n };
    };
    const g = finShell({
      nu: NU, nv: NV, rays: 0, mid, kind: 0, side: 1, ridge: 0, pleat: 0, sealSides: true,
      thick: (a, t) => 0.0018 * L * Math.pow(Math.max(0, Math.sin(Math.PI * a)), 0.65) * (1 - smooth(0.35, 1, t)),
      root: (a, side) => {
        const b = baseFace(a, side);
        return { n: b.n, p: b.p.clone().addScaledVector(b.n, -0.00042 * L) };
      },
      shape: (a, t, side, p) => {
        const b = baseFace(a, side);
        const offset = b.p.clone().sub(root(a).p);
        return p.addScaledVector(offset, 1 - smooth(0, 0.24, t));
      },
      uv: (a, t, side) => {
        const b = baseFace(a, side);
        const v = lerp(b.phi, side > 0 ? 0.66 : 2.51, smooth(0, 0.58, t));
        return [model.uOf(root(a).s + 0.013 * Math.sin(Math.PI * t)), v / (Math.PI * 2)];
      },
      pose: (a, _t, side) => baseFace(a, side).pose,
      flap: (_a, t) => Math.pow(t, 1.62) * 0.57,
      weight: () => 0,
    });
    const mat = ctx.skinMat({ roughness: 0.53, clearcoat: 0.09 });
    ctx.track(mat);
    addMesh(g, mat, 2, true).name = 'cephalic:R';
    addMesh(mirrorZ(g, -1, true), mat, 2, true).name = 'cephalic:L';
  }

  // ── jawless sucker disc, branchial pores, median nostril (lampreys) ───────
  buildOral(ctx);

  // ── BARBELS, LURES, CIRRI ─────────────────────────────────────────────────
  const barbelMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: sp.color.side, roughness: 0.5, clearcoat: 0.3 }), u);
  disposables.push(barbelMat);
  const bulbBatch = new Batch();
  let bulbColor = '#9ff';
  const barbelList = [...(sp.barbels ?? [])];
  for (const bb of barbelList) {
    for (const side of (bb.pairs === false ? [1] : [1, -1]) as (1 | -1)[]) {
      const at = model.attach(bb.s, bb.y, side);
      const fr = model.frame(bb.s);
      if (bb.pairs === false) {
        at.phi = bb.y < 0 ? Math.PI : 0;
        at.p = model.surface(bb.s, at.phi);
        at.n = model.normalAt(bb.s, at.phi);
      }
      const d = fr.T.clone().multiplyScalar(-bb.dir[0]).addScaledVector(fr.N, bb.dir[1]).add(new THREE.Vector3(0, 0, side * bb.dir[2])).normalize();
      d.addScaledVector(at.n, Math.max(0, 0.24 - d.dot(at.n))).normalize();
      const K = 29;
      const spec = model.poseAt(bb.s, at.phi);
      const jw = spec.jaw, pl: Q4 = [...spec.plastic];
      const pts = Array.from({ length: K + 1 }, (_, k) => {
        const t = k / K;
        return at.p.clone().addScaledVector(at.n, -bb.r * L * 0.43 + bb.len * L * 0.05 * Math.sin(Math.PI * t))
          .addScaledVector(d, t * bb.len * L)
          .addScaledVector(fr.N, -bb.droop * t * t * bb.len * L)
          .addScaledVector(fr.T, (bb.bulb ? 0.06 : 0.17) * t * t * bb.len * L);
      });
      if (bb.pairs === false) pts.forEach((p) => (p.z = 0));
      const geo = tubeAlong(pts, (k) => bb.r * L * (0.065 + 0.935 * Math.pow(1 - k / K, 1.15)), 11,
        (k) => ({ jaw: jw, plastic: pl, flap: Math.pow(k / K, 1.55) * (bb.bulb ? 0 : 0.31), side: bb.pairs === false ? 0 : side }));
      addMesh(geo, barbelMat, 2, true).name = 'barbel';
      if (bb.bulb) {
        bulbColor = bb.bulb;
        const bulb = new THREE.SphereGeometry(1, 16, 12);
        bulbBatch.add(bulb, new THREE.Matrix4().compose(pts[K], new THREE.Quaternion(), new THREE.Vector3(1, 1, 1).multiplyScalar(bb.r * L * 2.6)), jw, undefined, 0, pl);
        bulb.dispose();
      }
      if (bb.pairs === false) break;
    }
  }
  if (!bulbBatch.empty) addMesh(bulbBatch.build(), patchMaterial(new THREE.MeshStandardMaterial({ color: bulbColor, emissive: bulbColor, emissiveIntensity: 1.6 }), u), 3);

  // ── SPIKES / HORNS / SCUTES / SPINES (symmetrically paired) ───────────────
  const spikeB = new Batch();
  const spikeCone = new THREE.ConeGeometry(0.35, 1, 6); spikeCone.translate(0, 0.5, 0);
  for (const k of sp.spikes ?? []) {
    for (const side of (k.mirror === false ? [1] : [1, -1]) as (1 | -1)[]) {
      const at = model.attach(k.s, k.y, side);
      if (k.mirror === false) {
        at.phi = k.y >= 0 ? 0 : Math.PI;
        at.p = model.surface(k.s, at.phi);
        at.n = model.normalAt(k.s, at.phi);
      }
      const fr = model.frame(k.s);
      const d = fr.T.clone().multiplyScalar(-k.dir[0]).addScaledVector(fr.N, k.dir[1]).add(new THREE.Vector3(0, 0, side * k.dir[2]));
      if (d.lengthSq() < 1e-8) d.copy(at.n);
      d.normalize().addScaledVector(at.n, Math.max(0, 0.24 - d.dot(at.n))).normalize();
      const hornK = clamp(k.horn ?? 0, 0, 1);
      const h = k.len * L, r = Math.min(h * (k.r ?? 0.26) * 0.56, (0.029 + 0.006 * hornK) * L);
      const tangent = fr.T.clone().addScaledVector(at.n, -fr.T.dot(at.n));
      if (tangent.lengthSq() < 1e-8) tangent.crossVectors(fr.N, at.n);
      tangent.normalize();
      const binormal = new THREE.Vector3().crossVectors(at.n, tangent).normalize();
      const N = 32, R = 30;
      const joint = model.poseAt(k.s, at.phi);
      const centers = Array.from({ length: R + 1 }, (_, j) => {
        const t = j / R;
        return at.p.clone().addScaledVector(d, h * t)
          .addScaledVector(at.n, h * 0.15 * (1 - Math.exp(-t * 5)) * (1 - t * 0.42))
          .addScaledVector(fr.N, hornK * h * 0.1 * t * t * Math.sign(k.dir[1] || 1));
      });
      const frames = centers.map((_, j) => new THREE.Quaternion().setFromUnitVectors(at.n,
        centers[Math.min(j + 1, R)].clone().sub(centers[Math.max(j - 1, 0)]).normalize()));
      const seams = Array.from({ length: N + 1 }, (_, i) => {
        const a = i / N * 2 * Math.PI;
        const dir = tangent.clone().multiplyScalar(Math.cos(a)).addScaledVector(binormal, Math.sin(a));
        const root = model.drop(at.p.clone().addScaledVector(dir, r * (1.51 + 0.2 * hornK)), at.n, r * (1.5 + 0.25 * hornK) + 0.002 * L);
        return { dir, at: root, n: model.normalAt(root.s, root.phi), skin: model.poseAt(root.s, root.phi) };
      });
      const horn = grid(N, R, (a, t) => {
        const base = seams[Math.round(a * N)], j = Math.round(t * R);
        const taper = (1 - t) ** lerp(0.82, 0.92, hornK);
        // horn: a broad cone whose root flares out into the carapace, with faint growth annuli
        const profile = r * (lerp(0.80, 0.74, hornK) + lerp(0.46, 0.9, hornK) * Math.exp(-t * lerp(12, 9, hornK))) * taper
          * (1 + hornK * 0.035 * Math.sin(t * 46) * smooth(0.12, 0.3, t) * (1 - t));
        const ring = centers[j].clone().addScaledVector(base.dir.clone().applyQuaternion(frames[j]), profile);
        const fade = smooth(0, lerp(0.31, 0.2, hornK), t);
        const p = base.at.p.clone().addScaledVector(base.n, -0.00031 * L + h * t * 0.30).lerp(ring, fade);
        // The first ring carries the exact texture and normal of the carapace.
        let vDelta = joint.uv[1] - base.skin.uv[1];
        if (vDelta > 0.5) vDelta -= 1;
        if (vDelta < -0.5) vDelta += 1;
        const uv: [number, number] = [lerp(base.skin.uv[0], joint.uv[0], fade), base.skin.uv[1] + vDelta * fade];
        p.x += lerp(base.skin.jut, joint.jut, fade);
        const pl = base.skin.plastic.map((v, i) => lerp(v, joint.plastic[i], fade)) as Q4;
        return { p, uv, jaw: lerp(base.skin.jaw, joint.jaw, fade), plastic: pl, gill: lerp(base.skin.gill, joint.gill, fade) };
      }, false, true);
      const probe = Math.round(R * 0.18) * (N + 1);
      faceOut(horn, probe, seams[0].dir);
      const normals = horn.getAttribute('normal');
      for (let i = 0; i <= N; i++) {
        const n = seams[i].n;
        normals.setXYZ(i, n.x, n.y, n.z);
        const j = i + N + 1;
        const n1 = new THREE.Vector3().fromBufferAttribute(normals, j).lerp(n, 0.59).normalize();
        normals.setXYZ(j, n1.x, n1.y, n1.z);
      }
      addMesh(horn, ctx.tintMat, 2, true).name = 'horn';
    }
  }
  spikeCone.dispose();
  if (!spikeB.empty) addMesh(spikeB.build(), patchMaterial(new THREE.MeshPhysicalMaterial({ color: sp.spines?.c ?? sp.color.side, roughness: 0.4, clearcoat: 0.3 }), u), 2);

  // ── SUCTION DISCS (dorsal laminated remora sucker & ventral pelvic adhesive cup) ──
  if (sp.suckers?.length) {
    for (const sk of sp.suckers) {
      if (sk.site === 'dorsal') continue; // the crown sucker read as a bolted-on plate; omitted
      const isDorsal = false as boolean;
      const s0 = clamp(sk.s0, 0.03, 0.85), s1 = clamp(sk.s1, s0 + 0.04, 0.92);
      const sm = (s0 + s1) * 0.5;
      const maxW = Math.min(sk.width, model.hw(sm) * 0.94);
      const rimH = Math.max(0.004, sk.rimH) * L;
      const sign = isDorsal ? 1 : -1;
      const phiMid = isDorsal ? 0 : Math.PI;
      // Outer oval fleshy suction rim following the body contour
      const NA = 44, NR = 10;
      const rimGeo = grid(NA, NR, (uu, vv) => {
        const ang = uu * Math.PI * 2;
        const cs = Math.cos(ang), sn = Math.sin(ang);
        const rad = lerp(0.58, 1.04, vv);
        const s = clamp(sm + cs * (s1 - s0) * 0.5 * rad, 0.015, 0.96);
        const zTarget = sn * maxW * rad;
        const ph0 = model.phiAtZ(s, Math.min(Math.abs(zTarget), model.hw(s) * 0.96), isDorsal);
        const phi = zTarget >= 0 ? ph0 : Math.PI * 2 - ph0;
        const surf = model.surface(s, phi);
        const nrm = model.normalAt(s, phi);
        const fr = model.frame(s);
        const ridge = Math.sin(Math.PI * vv);
        const p = surf.clone()
          .addScaledVector(fr.N, sign * rimH * (0.28 + 0.95 * ridge))
          .addScaledVector(nrm, rimH * 0.22 * ridge);
        const pose = model.poseAt(s, phi);
        return { p, uv: pose.uv, jaw: pose.jaw, plastic: pose.plastic, gill: pose.gill };
      }, true, false);
      const rimCol = new THREE.Color(sk.color ?? (isDorsal ? sp.color.top : sp.color.belly)).lerp(new THREE.Color('#c8c2b6'), 0.25);
      const rimMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: rimCol, roughness: 0.56, clearcoat: 0.16 }), u);
      addMesh(rimGeo, rimMat, 2);

      // Transverse laminated ridges (remora) or recessed inner cup membrane
      if (sk.lamellae > 0) {
        const lamBatch = new Batch();
        const bar = new THREE.BoxGeometry(1, 1, 1);
        const nL = Math.round(clamp(sk.lamellae, 5, 26));
        for (let i = 0; i < nL; i++) {
          const t = (i + 0.5) / nL;
          const xNorm = t * 2 - 1;
          const halfSpan = Math.sqrt(Math.max(0.04, 1 - xNorm * xNorm)) * maxW * 0.84;
          const s = lerp(s0 + (s1 - s0) * 0.08, s1 - (s1 - s0) * 0.08, t);
          const surf = model.surface(s, phiMid);
          const fr = model.frame(s);
          const p = surf.clone().addScaledVector(fr.N, sign * rimH * 0.72);
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), fr.N.clone().multiplyScalar(sign));
          const sx = ((s1 - s0) / nL) * 0.36 * L;
          lamBatch.add(bar, new THREE.Matrix4().compose(p, q, new THREE.Vector3(sx, rimH * 0.55, halfSpan * 2 * L)));
        }
        bar.dispose();
        const lamCol = rimCol.clone().multiplyScalar(0.68);
        addMesh(lamBatch.build(), patchMaterial(new THREE.MeshPhysicalMaterial({ color: lamCol, roughness: 0.5 }), u), 2);
      }
    }
  }

  // ── BONY ARMOR PLATES / DERMAL SCUTE RIDGES ───────────────────────────────
  if (sp.armorPlates && sp.armorPlates.count > 0 && sp.armorPlates.rows.length > 0) {
    const ap = sp.armorPlates;
    const scuteBatch = new Batch();
    const plateGeo = new THREE.ConeGeometry(0.62, 1, 4);
    plateGeo.rotateY(Math.PI / 4);
    plateGeo.translate(0, 0.42, 0);
    const nC = Math.round(clamp(ap.count, 3, 28));
    for (const h of ap.rows) {
      const midline = h < 0.04 || h > 0.96;
      const sides: (1 | -1)[] = midline ? [1] : [1, -1];
      for (const sd of sides) {
        for (let i = 0; i < nC; i++) {
          const t = nC === 1 ? 0.5 : i / (nC - 1);
          const s = clamp(lerp(ap.s0, ap.s1, t), 0.05, 0.96);
          const phi = midline ? (h < 0.5 ? 0 : Math.PI) : (sd > 0 ? h * Math.PI : Math.PI * 2 - h * Math.PI);
          const p = model.surface(s, phi);
          const n = model.normalAt(s, phi);
          const fr = model.frame(s);
          const taper = Math.pow(Math.sin(Math.PI * clamp(t * 0.84 + 0.08)), 0.45);
          const sz = ap.size * L * taper;
          const keel = clamp(ap.keel ?? 0.55, 0.1, 1);
          const dir = n.clone().addScaledVector(fr.T, 0.35 * keel).normalize();
          const m4 = orient(p.clone().addScaledVector(n, -sz * 0.18), dir, sz * lerp(1.4, 0.72, keel), sz * lerp(0.55, 1.35, keel), sz * lerp(1.15, 0.58, keel));
          const pose = model.poseAt(s, phi);
          scuteBatch.add(plateGeo, m4, pose.jaw, undefined, 0, pose.plastic);
        }
      }
    }
    plateGeo.dispose();
    if (!scuteBatch.empty) {
      const col = new THREE.Color(ap.color ?? sp.color.top).lerp(new THREE.Color('#cfc6b2'), 0.38);
      addMesh(scuteBatch.build(), patchMaterial(new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.42, clearcoat: 0.25 }), u), 2);
    }
  }

  // ── 3D BIOLUMINESCENT PHOTOPHORE ORGANS ───────────────────────────────────
  if (sp.photophores) {
    const ph = sp.photophores;
    const glowBatch = new Batch();
    const rimBatch = new Batch();
    const sph = new THREE.SphereGeometry(1, 10, 8);
    const placeOrgan = (s: number, phi: number, radSL: number) => {
      const p = model.surface(s, phi);
      const n = model.normalAt(s, phi);
      const pose = model.poseAt(s, phi);
      const rad = Math.max(0.0018, radSL) * L;
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      glowBatch.add(sph, new THREE.Matrix4().compose(p.clone().addScaledVector(n, rad * 0.22), q, new THREE.Vector3(rad * 1.15, rad * 0.52, rad * 1.15)), pose.jaw, undefined, 0, pose.plastic);
      rimBatch.add(sph, new THREE.Matrix4().compose(p.clone().addScaledVector(n, -rad * 0.08), q, new THREE.Vector3(rad * 1.48, rad * 0.32, rad * 1.48)), pose.jaw, undefined, 0, pose.plastic);
    };
    for (const st of ph.sites ?? []) {
      const sides: (1 | -1)[] = st.mirror === false ? [1] : [1, -1];
      for (const sd of sides) {
        const at = model.attach(clamp(st.s, 0.02, 0.96), clamp(st.y, -0.96, 0.96), sd);
        placeOrgan(clamp(st.s, 0.02, 0.96), at.phi, st.r);
      }
    }
    for (const rw of ph.rows ?? []) {
      const n = Math.round(clamp(rw.n, 2, 36));
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const s = clamp(lerp(rw.s0, rw.s1, t), 0.06, 0.94);
        for (const sd of [1, -1] as const) {
          const phi = sd > 0 ? rw.h * Math.PI : Math.PI * 2 - rw.h * Math.PI;
          placeOrgan(s, phi, rw.r);
        }
      }
    }
    sph.dispose();
    if (!rimBatch.empty) addMesh(rimBatch.build(), patchMaterial(new THREE.MeshStandardMaterial({ color: '#0c1018', roughness: 0.7 }), u), 2);
    if (!glowBatch.empty) addMesh(glowBatch.build(), patchMaterial(new THREE.MeshStandardMaterial({ color: ph.color, emissive: ph.color, emissiveIntensity: 1.9, roughness: 0.2 }), u), 3);
  }
}
