    const ring = C(t).addScaledVector(fr.e1, Math.cos(th) * rr * (kind === 'prickle' ? 1 : bx)).addScaledVector(fr.e2, Math.sin(th) * rr * (1 - flat) * sy);
    // a lappet is a thin, limp sheet: its margins ruffle out of plane and it cups slightly along the midrib
    if (kind === 'flap') ring.addScaledVector(fr.e2, rr * (0.3 * Math.cos(th) * Math.sin(t * PI * (1.3 + 0.35 * lobes) + ph) + 0.22 * Math.cos(th) * Math.cos(th)) * smooth(0.05, 0.4, t));
    const fade = smooth(0, tF, t);
    const p = sm.p.clone().addScaledVector(sm.n, -0.00035 * L).lerp(ring, fade);
    let dv = joint.uv[1] - sm.pose.uv[1];
    if (dv > 0.5) dv -= 1;
    if (dv < -0.5) dv += 1;
    p.x += lerp(sm.pose.jut, joint.jut, fade);
    return {
      p,
      uv: [lerp(sm.pose.uv[0], joint.uv[0], fade), sm.pose.uv[1] + dv * fade] as [number, number],
      jaw: lerp(sm.pose.jaw, joint.jaw, fade),
      plastic: sm.pose.plastic.map((x, k) => lerp(x, joint.plastic[k], fade)) as Q4,
      gill: lerp(sm.pose.gill, joint.gill, fade),
      col: v === 0 ? [1, 1, 1] as C3 : (() => {
        const q = colAt(t);
        if (kind !== 'flap' && kind !== 'cirrus') return q;
        // thin margins let light through (paler, warmer); the fleshy midrib keeps its pigment
        const edge = Math.pow(Math.abs(Math.cos(th)), 3) * smooth(tF * 0.6, tF * 1.6, t) * (kind === 'flap' ? 1 : 0.5);
        const k = 1 + (kind === 'flap' ? 0.07 : 0.16) * edge - 0.12 * (1 - edge) * smooth(tF, 0.5, t);
        return [q[0] * k * (1 + 0.04 * edge), q[1] * k, q[2] * k * (1 - 0.05 * edge)] as C3;
      })(),
      fin: finAt(t),
    };
  }, false, true);
  const probeJ = Math.round(Rn * 0.5), probe = probeJ * (N + 1);
  const Pp = new THREE.Vector3().fromBufferAttribute(trunk.getAttribute('position') as THREE.BufferAttribute, probe);
  faceOut(trunk, probe, Pp.sub(C(tAt(probeJ / Rn))));
  weld(trunk, N, Rn, seams.map((q) => q.n));
  const out = [trunk];

  // antler branching of cirri: tines leave the trunk and curve outward, each finer than its parent
  const branch = kind === 'cirrus' ? clamp(f.branch ?? (f.form && f.form !== 'antler' ? 0.6 : 0)) : 0;
  if (branch > 0.05) {
    const nB = Math.max(1, Math.round(branch * 3.4 * (0.6 + 0.8 * tR(st.key, 10))));
    const tine = (from: (t: number) => THREE.Vector3, fromR: (t: number) => number, fromTau: (t: number) => THREE.Vector3, t0: number, t1: number, lenP: number, depth: number, k0: number, wBase: (t: number) => number, cBase: (t: number) => number) => {
      for (let j = 0; j < (depth === 0 ? nB : Math.max(0, Math.round(branch * 1.6 * tR(st.key, 20 + k0)))); j++) {
        const kk = k0 * 7 + j * 3 + depth * 31;
        const tb = lerp(t0, t1, (j + 0.3 + 0.4 * tR(st.key, 30 + kk)) / Math.max(1, depth === 0 ? nB : 2));
        const start = from(tb), tg = fromTau(tb);
        const side = new THREE.Vector3().crossVectors(tg, n);
        if (side.lengthSq() < 1e-8) side.copy(b);
        side.normalize().applyAxisAngle(tg, (j % 2 ? 1 : -1) * (0.5 + 1.1 * tR(st.key, 40 + kk)) + (depth ? 1.3 : 0));
        const ang = (0.5 + 0.45 * tR(st.key, 50 + kk));
        const dir = tg.clone().multiplyScalar(Math.cos(ang)).addScaledVector(side, Math.sin(ang)).normalize();
        const lc = lenP * (1 - tb) * (0.55 + 0.4 * tR(st.key, 60 + kk));
        const rc = fromR(tb) * 0.82;
        const Cc = (t: number) => start.clone().addScaledVector(dir, lc * t).addScaledVector(d, 0.28 * lc * t * t);
        const tc = (t: number) => Cc(Math.min(1, t + 0.02)).sub(Cc(Math.max(0, t - 0.02))).normalize();
        const w0 = wBase(tb), c0 = cBase(tb);
        const Nc = Math.max(4, N - 2 - depth), Rc = Math.max(4, Math.round(Rn * 0.6));
        const prc = (t: number) => rc * Math.pow(1 - 0.75 * t, 1.1) * roundTip(t, 0.86);
        const g = grid(Nc, Rc, (a, t) => {
          const th = a * PI2, tg2 = tc(t);
          const e1 = b.clone().addScaledVector(tg2, -b.dot(tg2));
          if (e1.lengthSq() < 1e-8) e1.crossVectors(tg2, n);
          e1.normalize();
          const e2 = new THREE.Vector3().crossVectors(tg2, e1);
          const p = Cc(t).addScaledVector(e1, Math.cos(th) * prc(t)).addScaledVector(e2, Math.sin(th) * prc(t) * (1 - flat));
          p.x += joint.jut;
          const tg = lerp(c0, 1, t);
          return { p, uv: joint.uv, jaw: joint.jaw, plastic: joint.plastic, gill: joint.gill, col: colAt(tg, kk), fin: amp > 0 ? [lerp(w0, 1, Math.pow(t, 1.2)), tR(st.key, 8), amp, 0.3] as Q4 : Z4 };
        }, false, true);
        const pi = Math.round(Rc * 0.4) * (Nc + 1);
        faceOut(g, pi, new THREE.Vector3().fromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute, pi).sub(Cc(0.4)));
        weld(g, Nc, Rc);
        out.push(g);
        if (depth < 1 && branch > 0.45) tine(Cc, prc, tc, 0.35, 0.8, lc, depth + 1, kk + 1, (t) => lerp(w0, 1, Math.pow(t, 1.2)), (t) => lerp(c0, 1, t));
      }
    };
    const trunkR = (t: number) => r0 * prof(t);
    const form: TagForm = f.form ?? 'antler';
    if (form === 'antler') tine(C, trunkR, tau, 0.38, 0.82, len, 0, 0, (t) => Math.pow(smooth(tF, 1, t), 1.35), (t) => t);
    else {
      // ordered architectures: every tine is described by where it leaves the stalk (tb), its azimuth around the
      // stalk measured from the blade axis (az), its divergence (ang) and its length / calibre relative to the stalk
      const tines: { tb: number; az: number; ang: number; lf: number; rf: number }[] = [];
      const q = (k: number) => tR(st.key, 70 + k);
      if (form === 'pinnate') {
        const np = 3 + Math.round(branch * 4);
        for (let i = 0; i < np; i++) {
          const u = i / Math.max(1, np - 1);
          for (const sd of [0, 1]) tines.push({ tb: lerp(0.22, 0.86, u) + sd * 0.035, az: sd * PI + (q(i * 2 + sd) - 0.5) * 0.35, ang: 1.0 - 0.3 * u, lf: (0.36 - 0.17 * u) * (0.85 + 0.3 * q(20 + i * 2 + sd)), rf: 0.62 });
        }
      } else if (form === 'palmate') {
        const nf = 2 + Math.round(branch * 3.2);
        for (let i = 0; i < nf; i++) {
          const u = nf > 1 ? i / (nf - 1) - 0.5 : 0.25;
          tines.push({ tb: 0.48 + 0.1 * q(i), az: u < 0 ? PI : 0, ang: Math.abs(u) * 1.7 + 0.12, lf: 0.52 + 0.22 * q(10 + i) - 0.15 * Math.abs(u), rf: 0.8 });
        }
      } else if (form === 'bifid') {
        for (const sd of [0, 1]) tines.push({ tb: 0.5 + 0.12 * q(1), az: sd * PI, ang: 0.42 + 0.2 * q(2 + sd), lf: 0.48 + 0.15 * q(4 + sd), rf: 0.86 });
      } else {
        const nf = 3 + Math.round(branch * 5);
        for (let i = 0; i < nf; i++) tines.push({ tb: 0.05 + 0.14 * q(i), az: (i / nf) * PI2 + q(10 + i), ang: 0.18 + 0.38 * q(20 + i), lf: 0.5 + 0.45 * q(30 + i), rf: 0.74 });
      }
      tines.forEach((tn, k) => {
        const tb = clamp(tn.tb, 0.04, 0.92), fr = frameAt(tb), start = C(tb);
        const lat = fr.e1.clone().multiplyScalar(Math.cos(tn.az)).addScaledVector(fr.e2, Math.sin(tn.az));
        const dir = fr.tg.clone().multiplyScalar(Math.cos(tn.ang)).addScaledVector(lat, Math.sin(tn.ang)).normalize();
        const lc = len * tn.lf, rc = trunkR(tb) * tn.rf;
        const Cc = (t: number) => start.clone().addScaledVector(dir, lc * t).addScaledVector(fr.tg, 0.3 * lc * t * t).addScaledVector(back, 0.12 * lc * t * t);
        const tc = (t: number) => Cc(Math.min(1, t + 0.02)).sub(Cc(Math.max(0, t - 0.02))).normalize();
        const w0 = Math.pow(smooth(tF, 1, tb), 1.35);
        const Nc = Math.max(4, N - 3), Rc = Math.max(4, Math.round(Rn * 0.55));
        const prc = (t: number) => rc * Math.pow(1 - 0.8 * t, 1.1) * roundTip(t, 0.88);
        const gT = grid(Nc, Rc, (a, t) => {
          const th = a * PI2, tg2 = tc(t);
          const e1 = fr.e1.clone().addScaledVector(tg2, -fr.e1.dot(tg2));
          if (e1.lengthSq() < 1e-8) e1.crossVectors(tg2, n);
          e1.normalize();
          const e2 = new THREE.Vector3().crossVectors(tg2, e1);
          const p = Cc(t).addScaledVector(e1, Math.cos(th) * prc(t)).addScaledVector(e2, Math.sin(th) * prc(t) * (1 - flat * 0.8));
          p.x += joint.jut;
          return { p, uv: joint.uv, jaw: joint.jaw, plastic: joint.plastic, gill: joint.gill, col: colAt(lerp(tb, 1, t), k), fin: amp > 0 ? [lerp(w0, 1, Math.pow(t, 1.2)), tR(st.key, 8), amp, 0.3] as Q4 : Z4 };
        }, false, true);
        const pi = Math.round(Rc * 0.4) * (Nc + 1);
        faceOut(gT, pi, new THREE.Vector3().fromBufferAttribute(gT.getAttribute('position') as THREE.BufferAttribute, pi).sub(Cc(0.4)));
        weld(gT, Nc, Rc);
        out.push(gT);
      });
    }
  }
  return out;
}

/** average the duplicated seam column and weld the root ring to the body normals */
function weld(g: THREE.BufferGeometry, N: number, Rn: number, rootN?: THREE.Vector3[]) {
  const nr = g.getAttribute('normal') as THREE.BufferAttribute;
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let j = 0; j <= Rn; j++) {
    const a = j * (N + 1), z = a + N;
    v.fromBufferAttribute(nr, a).add(w.fromBufferAttribute(nr, z));
    if (v.lengthSq() > 1e-12) { v.normalize(); nr.setXYZ(a, v.x, v.y, v.z); nr.setXYZ(z, v.x, v.y, v.z); }
  }
  if (rootN) {
    for (let i = 0; i <= N; i++) {
      const q = rootN[i];
      nr.setXYZ(i, q.x, q.y, q.z);
      const j = i + N + 1;
      v.fromBufferAttribute(nr, j).lerp(q, 0.55).normalize();
      nr.setXYZ(j, v.x, v.y, v.z);
    }
  }
  nr.needsUpdate = true;
}
