      const ph = model.phiAtY(sb, yb);
      const [y, z] = model.sectionYZ(sb, ph);
      return { sb, yb, y, z: Math.abs(z), ph };
    });
    const rc = (uu: number) => cache[Math.round(clamp(uu) * NU)];
    // Parabolic leading-edge rounding & smooth sinus notch for forked/lunate/emarginate/truncate/hetero lobes
    const evalLobe = (tRaw: number, lMax: number, lCenter: number, pExp: number, isTrunc: boolean) => {
      const t = clamp(tRaw);
      // Smooth C1 sinus curve at t = 0 so fork notches never form a sharp polygonal V-crease
      const tSm = Math.max(0, Math.sqrt(t * t + 0.004) - Math.sqrt(0.004)) / (Math.sqrt(1.004) - Math.sqrt(0.004));
      let ext = lCenter + (lMax - lCenter) * Math.pow(tSm, pExp);
      if (isTrunc) ext *= 1 - 0.065 * smooth(0.85, 1, t);
      return ext;
    };
    const sample = (uu: number, vv: number) => {
      const r = rc(uu);
      // Gentle S-fan distribution avoids bunching rays at top/bottom while rounding outer leading margins
      const uFan = uu < up
        ? up * (1 - Math.pow(1 - uu / up, 0.96))
        : up + (1 - up) * Math.pow((uu - up) / (1 - up), 0.96);
      let yE = lerp(cs.span * up, -cs.span * (1 - up), uFan) + sp.body.pedY;
      let xE: number;
      if (cc) {
        // Continuous parametric caudal morphogenesis (zero fixed shape templates)
        const cvx = clamp(cc.convex ?? 0, 0, 1);
        const uCos = 0.5 - 0.5 * Math.cos(uu * Math.PI);
        yE = lerp(cs.span * up, -cs.span * (1 - up), lerp(uFan, uCos, cvx * 0.72)) + sp.body.pedY;
        const isUp = uu < up;
        const t = isUp ? 1 - uu / Math.max(1e-4, up) : (uu - up) / Math.max(1e-4, 1 - up);
        const lobeBase = evalLobe(t, isUp ? lu : ld, lc, clamp(cc.forkPow, 0.35, 3.2), false);
        const fanBase = (isUp ? lerp(lc, lu, 0.45) : lerp(lc, ld, 0.45)) * Math.pow(Math.max(0.001, Math.sin(Math.PI * clamp(uu * 0.94 + 0.03))), lerp(0.85, 0.32, cvx));
        xE = lerp(lobeBase, Math.max(lobeBase * 0.4, fanBase), cvx * 0.65);
        // Optional selachian subterminal notch on the dominant lobe
        if (cc.subNotch && cc.subNotch > 0.01 && ((up >= 0.5 && isUp) || (up < 0.5 && !isUp))) {
          xE -= Math.max(0.01, (isUp ? lu : ld) - lc * 0.5) * cc.subNotch * Math.exp(-Math.pow((t - 0.80) / 0.058, 2));
        }
        // Central lobe / trilobe / whip filament extension
        if (cc.midTuft && cc.midTuft > 0.01) {
          const mw = Math.max(0.018, cc.midTuftW ?? 0.08);
          xE += cc.midTuft * Math.max(lc, (lu + ld) * 0.5, 0.04) * Math.exp(-Math.pow((uu - up) / mw, 2));
        }
        // Optional double-tail / bilobed central split
        if (cc.doubleSplit && cc.doubleSplit > 0.01) {
          xE *= 1 - clamp(cc.doubleSplit, 0, 0.78) * Math.exp(-Math.pow((uu - up) / 0.085, 2));
        }
        // Optional trailing filaments / swords / lyre streamers at arbitrary stations
        if (cc.filLen && cc.filLen > 0.005 && cc.filU !== undefined) {
          const fw = Math.max(0.014, cc.filW ?? 0.04);
          const fEnv = Math.exp(-Math.pow((uu - cc.filU) / fw, 2));
          xE += cc.filLen * fEnv;
          if (cc.filU > 0.85 && fEnv > 0.2) {
            yE = lerp(yE, -model.bot(0.96) * 1.05 + sp.body.pedY, fEnv * 0.52);
          }
        }
        if (cc.filLen2 && cc.filLen2 > 0.005 && cc.filU2 !== undefined) {
          const fw = Math.max(0.014, cc.filW ?? 0.04);
          xE += cc.filLen2 * Math.exp(-Math.pow((uu - cc.filU2) / fw, 2));
        }
        // Continuous harmonic scalloping (clavus lobes, crowntail spikes, ruffled veils)
        if (cc.scallopFreq && cc.scallopAmp && cc.scallopAmp > 0.01) {
          const sharp = clamp(cc.scallopSharp ?? 1.2, 0.5, 3.0);
          const wave = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * uu * cc.scallopFreq), sharp);
          xE *= (1 - cc.scallopAmp) + cc.scallopAmp * wave;
        }
        // Optional butterfly-wing radial lobe flare (sculpted dual butterfly wings with a graceful waist)
        if (flareC > 0.01) {
          const dMid = Math.abs(uu - up);
          const wingLobe = Math.sin(Math.PI * clamp(dMid / Math.max(0.1, up))) ** 0.7;
          xE *= 0.86 + flareC * 0.34 * wingLobe;
          yE += Math.sign(up - uu) * flareC * cs.span * 0.08 * wingLobe;
        }
        // Gravity / current drape on soft display membranes
        if (cc.drape) {
          yE -= cc.drape * xE * smooth(0.14, 1, vv);
        }
        xE = Math.max(0.008, xE);
      } else if (cs.type === 'rounded' || cs.type === 'halfmoon') {
        const th = (uu - 0.5) * Math.PI;
        const rLobe = cs.type === 'halfmoon' ? len * 1.04 : len * 1.14;
        xE = rLobe * Math.pow(Math.max(0, Math.cos(th * 0.95)), cs.type === 'halfmoon' ? 0.34 : 0.56);
        yE = lerp(cs.span * up, -cs.span * (1 - up), 0.5 - 0.5 * Math.cos(uu * Math.PI)) + sp.body.pedY;
      } else if (cs.type === 'delta') {
        const edgeRound = 1 - 0.18 * Math.pow(Math.max(0, (Math.abs(uu - 0.5) - 0.41) / 0.09), 1.8);
        xE = len * (0.86 + 0.14 * Math.cos((uu - 0.5) * Math.PI * 0.9)) * edgeRound;
      } else if (cs.type === 'spade') {
        const midPt = Math.pow(Math.max(0, Math.sin(Math.PI * uu)), 0.75);
        xE = len * (0.32 + 0.86 * Math.pow(midPt, 1.35));
      } else if (cs.type === 'double') {
        xE = len * (0.28 + 0.88 * Math.pow(Math.sin(Math.PI * uu), 0.58)) * (1 - 0.54 * Math.exp(-Math.pow((uu - 0.5) / 0.088, 2)));
      } else if (cs.type === 'crown') {
        const nR = Math.max(7, Math.round((cs.rays ?? 18) / 2));
        const base = len * 1.05 * Math.pow(Math.max(0, Math.cos((uu - 0.5) * Math.PI * 0.94)), 0.36);
        xE = base * (0.76 + 0.24 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * uu * nR), 2.2));
        yE = lerp(cs.span * up, -cs.span * (1 - up), 0.5 - 0.5 * Math.cos(uu * Math.PI)) + sp.body.pedY;
      } else if (cs.type === 'whip') {
        xE = len * 0.38 * Math.pow(Math.max(0, Math.sin(Math.PI * uu)), 0.72) + len * 2.25 * Math.exp(-Math.pow((uu - 0.5) / 0.036, 2));
      } else if (cs.type === 'clavus') {
        xE = len * (0.56 + 0.44 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * uu * 4.5), 0.85)) * Math.pow(Math.max(0, Math.sin(Math.PI * uu)), 0.25);
      } else if (cs.type === 'veil') {
        xE = len * (0.52 + 1.02 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(uu * 0.88 + 0.06))), 0.78));
        yE -= 0.28 * xE * smooth(0.15, 1, vv);
      } else if (cs.type === 'sword') {
        // Authentic Xiphophorus swordtail: rounded caudal fan whose ventral-most rays taper straight back into a sleek sword
        const fan = len * 0.88 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(uu * 0.92 + 0.04))), 0.42);
        const sword = len * 1.55 * Math.exp(-Math.pow((uu - 0.945) / 0.042, 2)) * smooth(0.82, 0.91, uu);
        xE = fan + sword;
        // Keep the sword aligned sleekly with the ventral body contour rather than flaring sharply downward
        if (uu > 0.84) yE = lerp(yE, -model.bot(0.96) * 1.08 + sp.body.pedY, smooth(0.84, 0.95, uu) * 0.68);
      } else if (cs.type === 'doubleEm') {
        const edgeRound = 1 - 0.16 * Math.pow(Math.max(0, (Math.abs(uu - 0.5) - 0.42) / 0.08), 1.8);
        xE = len * (0.80 + 0.20 * Math.cos(4 * Math.PI * (uu - 0.5))) * edgeRound;
      } else if (uu < up) {
        const t = 1 - uu / up;
        xE = evalLobe(t, lu, lc, d.p, cs.type === 'truncate' || cs.type === 'emarginate');
        if (cs.type === 'hetero') {
          // Authentic selachian subterminal notch + oval terminal lobe near the tip of the upper caudal lobe
          xE -= (lu - lc) * 0.11 * Math.exp(-Math.pow((t - 0.81) / 0.055, 2));
        }
        if (cs.type === 'lyre') yE += cs.span * 0.06 * Math.pow(t, 2.4);
      } else {
        const t = (uu - up) / Math.max(1e-4, 1 - up);
        xE = evalLobe(t, ld, lc, d.p, cs.type === 'truncate' || cs.type === 'emarginate');
        if (cs.type === 'lyre') yE -= cs.span * 0.06 * Math.pow(t, 2.4);
      }
      if (d.tuft) xE += d.tuft * len * Math.exp(-Math.pow((uu - up) / 0.085, 2)); // individual growth: unequal lobes, a wandering margin, every ray its own length, an unevenly spread fan
      xE *= tg.len(uu); yE -= cs.span * (tg.spread(uu) - uu);
      const B = model.local(r.sb, r.yb, 0);
      const E = model.local(1 + xE, yE, 0);
      // Natural hypural streamline: gentle convex leading-edge arch from the wrist straightening smoothly to the tip
      const fx = vv;
      const outer = Math.pow(Math.abs(uu - up) / Math.max(up, 1 - up), 1.4);
      const bow = uu < up ? tg.bowUp : tg.bowDn; const fy = vv + (convex ? 0.7 * bow : -bow) * Math.sin(Math.PI * vv) * outer;
      // Lunate & swallow hydrofoils (or parametric curves) sweep backward in a graceful parabolic arc along their outer rays
      const swCoeff = cc ? (cc.sweepArc ?? 0) : ((cs.type === 'lunate' || cs.type === 'swallow' || cs.type === 'hetero') ? 0.12 : 0);
      const sweepArc = swCoeff !== 0 ? swCoeff * xE * L * Math.sin(Math.PI * vv) * outer : 0;
      // Resting 3D set + lush multi-harmonic rosette silk ruffling on show tails (rosetail / feathertail / halfmoon)
      let zOff = tg.camber(uu, vv) * L;
      if (rufC > 0.01) {
        const vEnv = Math.pow(smooth(0.24, 1, vv), 1.72) * Math.sin(Math.PI * clamp(uu * 0.96 + 0.02));
        const rWave = Math.sin(Math.PI * 2 * rufFreqC * uu + tg.liv.seed)
          + 0.48 * Math.sin(Math.PI * 2 * (rufFreqC * 2.0 + 1.5) * uu + tg.liv.seed * 1.7)
          + 0.22 * Math.sin(Math.PI * 2 * (rufFreqC * 3.1) * uu + 0.8);
        zOff += rufC * Math.max(cs.span, len) * 0.092 * vEnv * rWave * L;
      }
      return new THREE.Vector3(lerp(B.x, E.x, fx) + sweepArc, lerp(B.y, E.y, fy), zOff);
    };
    const pedW = Math.max(0.006, model.hw(0.96)) * L;
    const thick = (uu: number, vv: number) => {
      const closeU = Math.sqrt(smooth(0, 0.028, uu) * smooth(1, 0.972, uu));
      const closeV = 1 - smooth(0.84, 1, vv);
      const tr = rc(uu).z * L;
      if (cart) {
        // Selachian heterocercal tail: muscular vertebral axis runs UP into the dorsal lobe, thin ceratotrichia web below
        const vertAxis = cs.type === 'hetero'
          ? 0.24 + 0.92 * Math.exp(-Math.pow((uu - 0.11) / 0.16, 2)) * (1 - 0.62 * Math.pow(vv, 0.72))
          : 0.65 * (1 - 0.75 * Math.pow(vv, 0.65));
        const cartilage = pedW * vertAxis * closeU * Math.pow(1 - smooth(0, 1, vv), 1.15);
        return (Math.max(tr * Math.pow(1 - smooth(0, 0.32, vv), 2), cartilage) + 0.00035 * L * closeU) * closeV;
      }
      // Rounded fleshy scaly hypural cushion extending farthest along the central caudal rays
      const midSheath = 0.20 + 0.10 * Math.sin(Math.PI * clamp(uu));
      const core = cs.type === 'lunate' || cs.type === 'swallow' || (cs.foil ?? 0) > 0
        ? pedW * 0.48 * (1 - smooth(0, 0.46, vv)) * Math.exp(-Math.pow((uu - 0.5) / 0.28, 2))
        : 0;
      return (Math.max(tr * Math.pow(1 - smooth(0, midSheath, vv), 1.8), core * smooth(0, 0.12, vv)) + 0.00065 * L * closeU) * closeV;
    };
    const spacing = (cs.span * L) / Math.max(1, rays);
    const g = finShell({
      nu: NU, nv: NV, rays, vPow: 1.32, sealSides: true,
      mid: (uu, vv) => ({ p: sample(uu, vv), n: Z }),
      thick, ridge: Math.min(0.12 * spacing, 0.0018 * L), pleat: Math.min(0.10 * spacing, 0.004 * L) * (flowing ? 1.45 : 1),
      root: (uu, sgn) => {
        const r = rc(uu);
        return { p: model.local(r.sb, r.y, sgn * r.z), n: model.normalAt(r.sb, sgn > 0 ? r.ph : 2 * Math.PI - r.ph) };
      },
      uv: (uu, vv, sgn) => {
        const r = rc(uu);
        const phi = sgn > 0 ? r.ph : 2 * Math.PI - r.ph;
        // Extend peduncle skin UVs slightly along the fleshy hypural base cushion
        const sSample = clamp(r.sb + 0.012 * smooth(0, 0.22, vv), 0.92, 0.999);
        return [model.uOf(sSample), phi / (2 * Math.PI)];
      },
      weight: (_u, vv) => Math.pow(clamp(vv), 1.22),
      kind: 3, side: 0,
    });
    const joint: Joint = { kind: 3, pivot: model.local(1, sp.body.pedY, 0), amp: cs.span * (cart ? 0.022 : flowing ? 0.085 : 0.048) };
    const mat = finMaterial(ctx, {
      color: cs.color, tip: cs.tip, mid: cs.mid, alpha: cart ? 1 : (cs.alpha ?? 0.90), rays, solid: cart,
      edge: cs.edge, edgeWidth: cs.edgeWidth, marks: cs.marks,
      spots: cs.spots ?? finSpots, spotCol: cs.spotCol, pattern: cs.pattern, fray: cs.fray, root: cart ? 0.34 : 0.18, liv: tg.liv, pig: pigOf(cs.color, cs.spotCol),
    }, joint);
    addMesh(g, mat, cart ? 2 : 4, true).name = 'fin:caudal';
  };
  if (!sp.body.bend) caudal(fs.caudal);

  // ── 3. paired fins, gliding wings & walking limbs: muscular actinost base, cambered hydrofoil arch, clean clearance stop ──
  const contact = fs.pec || fs.pel || fs.extraPaired?.length ? pairedEnvelope(ctx) : undefined;
  const paired = (f: PairedFin, which: 'pec' | 'pel' | 'extra', extraIdx = 0) => {
    const station = which === 'pec' ? model.pecStation : f.s;
    const at = model.attach(station, f.y, 1);
    const fr = model.frame(station);
    const isWing = f.shape === 'wing' || (f.curveSpec?.spread ?? 0) > 48;
    const ped = clamp(f.curveSpec?.peduncle ?? 0, 0, 1);
    const elbow = (f.curveSpec?.elbowBend ?? -22) * DEG;
    const el = f.elev * DEG, splay = f.splay * DEG;
    const sw = (f.sweep ?? (f.shape === 'shark' ? 24 : isWing ? 20 : f.shape === 'falcate' ? 16 : 8)) * DEG;
    const dir = fr.T.clone().multiplyScalar(Math.cos(splay) * Math.cos(el) + Math.sin(sw) * Math.sin(splay) * 0.46)
      .addScaledVector(fr.N, Math.sin(el)).addScaledVector(Z, Math.sin(splay) * Math.cos(el * 0.42)).normalize();
    const minOut = model.bent ? 0.44 : 0.30;
    dir.addScaledVector(at.n, Math.max(0, minOut - dir.dot(at.n)) * 1.55).normalize();
    const chord = fr.N.clone().multiplyScalar(-Math.cos(splay)).addScaledVector(fr.T, Math.sin(splay));
    chord.addScaledVector(dir, -chord.dot(dir)).normalize();
    const finN = new THREE.Vector3().crossVectors(chord, dir).normalize();
    if (finN.dot(Z.clone().multiplyScalar(Math.cos(splay)).addScaledVector(fr.N, Math.sin(splay))) < 0) finN.negate();
    const basal = chord.clone().addScaledVector(at.n, -chord.dot(at.n)).normalize();
    const localDepth = model.top(station) + model.bot(station);
    // Clamp effective base length to local body depth so paired-fin bases never wrap across the throat on slender fishes
    const effBase = Math.min(f.base, Math.max(0.016, localDepth * 0.56));
    const baseN = model.normY(station, f.y);
    const spread = (
      f.curveSpec?.spread !== undefined ? clamp(f.curveSpec.spread, 1.2, 80) :
      f.shape === 'fan' ? 48 :
      isWing ? 46 :
      f.shape === 'veil' ? 38 :
      f.shape === 'round' || f.shape === 'lobe' ? 28 :
      f.shape === 'falcate' || f.shape === 'shark' ? 19 :
      f.shape === 'thread' ? 1.2 : 17
    ) * DEG;
    const rufP = clamp(f.curveSpec?.ruffle ?? 0);
    const rufFreqP = f.curveSpec?.ruffleFreq ?? 5.5;
    const flareP = clamp(f.curveSpec?.flare ?? 0);
    const cart = f.shape === 'shark' || ((f.foil ?? 0) > 0 && (f.rays ?? 12) === 0);
    const lobe = f.shape === 'lobe' || ped > 0.25;
    const rays = cart ? 0 : (f.rays ?? (isWing ? 18 : 13));
    const NU = clamp((rays || 10) * 2, 14, rufP > 0.15 ? 30 : 24), NV = rufP > 0.15 ? 7 : 6;
    const baseAt = (uu: number) => {
      const offset = (uu - 0.40) * effBase;
      const s = clamp(station + offset * basal.dot(fr.T), 0.004, 0.98);
      const yTarget = clamp(baseN + offset * basal.dot(fr.N), -model.bot(s) * 0.90, model.top(s) * 0.88);
      const phi = clamp(model.phiAtY(s, yTarget), 0.08 * Math.PI, 0.92 * Math.PI);
      return { s, phi, p: model.surface(s, phi), n: model.normalAt(s, phi), pose: model.poseAt(s, phi) };
    };
    const cache = Array.from({ length: NU + 1 }, (_, i) => baseAt(i / NU));
    const base = (uu: number) => Math.abs(uu * NU - Math.round(uu * NU)) < 1e-6 ? cache[Math.round(uu * NU)] : baseAt(uu);
    const radius = Math.min(f.len * (cart ? 0.042 : lobe ? 0.056 : 0.036), effBase * (lobe ? 0.22 : 0.14), (lobe ? 0.011 : 0.0072)) * L;
    const mid = (uu: number, vv: number): ShellSample => {
      const b = base(uu);
      // For leg-like pedunculate walking fins, narrow the proximal stalk then flare distally into a hand/paddle
      const fanFactor = ped > 0.12 ? lerp(0.18, 1.15, smooth(ped * 0.35, ped * 0.72 + 0.18, vv)) : 1;
      const a = (uu - 0.38) * spread * fanFactor;
      const H = f.len * finHeight(f, uu) * L;
      const ray = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(chord, Math.sin(a));
      ray.addScaledVector(b.n, Math.max(0, minOut - ray.dot(b.n)) * 1.4).normalize();
      // Lift-generating cambered hydrofoil arch (pronounced on gliding wings and shark hydroplanes)
      const camber = (isWing ? 0.066 : cart ? 0.042 : 0.034) * Math.sin(vv * Math.PI * 0.84) * (1 - 0.32 * uu);
      const sweepBack = (isWing ? 0.17 : cart || f.shape === 'falcate' ? 0.15 : 0.082) * vv * vv;
      const p = b.p.clone().addScaledVector(b.n, -0.00075 * L + H * 0.095 * smooth(0, 0.26, vv) * (1 - vv * 0.48))
        .addScaledVector(ray, vv * H)
        .addScaledVector(chord, sweepBack * H)
        .addScaledVector(finN, camber * H);
      if (rufP > 0.01 || flareP > 0.01) {
        // 3D ruffled silk edges & billowing butterfly/dumbo-ear wing cup on ornamental paired wings
        const rEnv = Math.pow(smooth(0.24, 1, vv), 1.6) * Math.sin(Math.PI * clamp(uu));
        const rWave = Math.sin(Math.PI * 2 * rufFreqP * uu + 0.6) + 0.42 * Math.sin(Math.PI * 2 * (rufFreqP * 1.9) * uu + 1.4);
        const cupArch = flareP * Math.sin(Math.PI * uu) * Math.pow(vv, 1.4) * 0.11;
        p.addScaledVector(finN, H * (rufP * 0.095 * rEnv * rWave + cupArch));
      }
      if (ped > 0.12) {
        // Articulated elbow bend for bottom-walking frogfish/handfish/anglerfish limbs
        const kElbow = smooth(ped * 0.3, Math.min(0.95, ped * 0.75 + 0.2), vv);
        p.addScaledVector(fr.N, Math.sin(elbow) * ped * H * 0.38 * kElbow);
        p.addScaledVector(fr.T, -Math.cos(elbow) * ped * H * 0.18 * kElbow);
      }
      return { p, n: finN };
    };
    const thick = (uu: number, vv: number) => {
      // Stouter aerodynamic leading edge (uu ~ 0.12..0.28) tapering cleanly to a thin trailing edge
      const chordFoil = cart || isWing
        ? Math.pow(smooth(0, 0.16, uu), 0.55) * Math.pow(1 - smooth(0.22, 1, uu), 0.72) * 1.35 + 0.18 * Math.sin(Math.PI * uu)
        : Math.pow(Math.max(0, Math.sin(Math.PI * uu)), 0.55);
      const tipClose = 1 - smooth(0.80, 1, vv);
      if (cart) return radius * chordFoil * clamp(f.foil ?? 1, 0.6, 1.3) * Math.pow(1 - vv, 1.02) * tipClose;
      const lobeEnd = ped > 0.12 ? clamp(0.32 + ped * 0.44, 0.35, 0.78) : (lobe ? 0.50 : isWing ? 0.22 : 0.26);
      return chordFoil * tipClose * (radius * (1 + ped * 0.65) * Math.pow(1 - smooth(0, lobeEnd, vv), 1.85) + 0.00072 * L);
    };
    const spacing = (effBase * L + f.len * L * spread) / Math.max(1, rays);
    const weight = (_u: number, vv: number) => smooth(0.075, 0.75, vv);
    const skinRoot = (uu: number, sgn: 1 | -1) => {
      const b = base(uu);
      const target = b.p.clone().addScaledVector(finN, sgn * thick(uu, 0));
      const foot = model.drop(target, b.n, Math.max(0.005 * L, radius * 1.5));
      const normal = model.normalAt(foot.s, foot.phi);
      return { ...foot, p: foot.p.addScaledVector(normal, -0.00085 * L), n: normal };
    };
    const soles = [1, -1].map((sgn) => Array.from({ length: NU + 1 }, (_, i) => skinRoot(i / NU, sgn as 1 | -1)));
    const sole = (uu: number, sgn: 1 | -1) => soles[sgn > 0 ? 0 : 1][Math.round(uu * NU)];
    const rightG = finShell({
      nu: NU, nv: NV, rays, vPow: 1.42, mid, thick, sealSides: true,
      ridge: Math.min(0.14 * spacing, 0.0018 * L), pleat: Math.min(0.12 * spacing, 0.0038 * L),
      root: sole,
      shape: (uu, vv, sgn, q) => {
        const b = base(uu);
        const correction = sole(uu, sgn).p.clone().sub(b.p.clone().addScaledVector(b.n, -0.00075 * L).addScaledVector(finN, sgn * thick(uu, 0)));
        q.addScaledVector(correction, 1 - smooth(0, 0.19, vv));
        if (contact && vv > 0.02) {
          const skin = contact(q);
          if (skin > 0.0002 * L) q.z += Math.max(0, skin + 0.0016 * L - q.z) * smooth(0.02, 0.19, vv);
        }
        return q;
      },
      uv: (uu, _vv, sgn) => { const b = sole(uu, sgn); return [model.uOf(b.s), b.phi / (2 * Math.PI)]; },
      pose: (uu, vv, sgn) => {
        const b = sole(uu, sgn);
        return vv < 0.06 ? model.poseAt(b.s, b.phi) : base(uu).pose;
      },
      weight, kind: 2, side: 1,
    });
    const isPec = which === 'pec';
    const rowAxis = chord.clone();
    if (new THREE.Vector3().crossVectors(rowAxis, dir).dot(at.n) < 0) rowAxis.negate();
    const joint: Joint = {
      kind: 2, pivot: at.p.clone(), axis: rowAxis, axis2: dir.clone(),
      amp: (isPec ? (labriform ? 0.45 : cart ? 0.085 : isWing ? 0.20 : 0.26) : (cart ? 0.045 : 0.17)) * clamp(f.row ?? 1, 0.3, model.bent ? 0.78 : 1.2),
      amp2: isPec ? (labriform ? 0.35 : cart ? 0.052 : isWing ? 0.14 : 0.22) : 0.12,
      freq: labriform ? 6.2 : isWing ? 3.6 : 4.3, phase: isPec ? 0 : 1.7,
    };
    const rootCover = cart ? 0.26 : ped > 0.12 ? lerp(0.28, 0.62, ped) : lobe ? 0.38 : isWing ? 0.14 : 0.18;
    const mat = finMaterial(ctx, {
      ...f, rays,
      alpha: cart ? 1 : (isWing && sp.swim.mode !== 'ornate' ? Math.min(f.alpha ?? fs.alpha, 0.72) : (f.alpha ?? fs.alpha)),
      solid: cart,
      root: rootCover, liv: finLivery(tg.liv, 'paired', f, which === 'pec' ? 0 : which === 'pel' ? 1 : 2 + extraIdx), pig: pigOf(f.color, f.spotCol), }, joint);
    const tag = which === 'extra' ? `extra${extraIdx}` : which;
    addMesh(rightG, mat, cart ? 2 : 4, true).name = `fin:paired:${tag}:R`;
    addMesh(mirrorZ(rightG, -1, true), mat, cart ? 2 : 4, true).name = `fin:paired:${tag}:L`;
    if (!cart && (f.spine ?? (which === 'pel' && hasSpinyDorsal && f.shape !== 'thread'))) {
      const uSp = (0.5) / Math.max(1, rays);
      const pts = Array.from({ length: 16 }, (_, k) => mid(uSp, k / 15).p);
      const r0 = clamp(0.14 * spacing, 0.0007 * L, 0.0032 * L);
      const b = baseAt(uSp);
      const sg = tubeAlong(pts, (k) => r0 * Math.pow(1 - k / 15, 1.18), 8,
        (k) => ({ ...b.pose, fin: [weight(0, k / 15), uSp, k / 15, 2], side: 1 }));
      const sm = spineMat(f.color, joint);
      addMesh(sg, sm, 3, true);
      addMesh(mirrorZ(sg, -1, true), sm, 3, true);
    }
  };
  if (fs.pec) paired(fs.pec, 'pec');
  if (fs.pel) paired(fs.pel, 'pel');
  if (fs.extraPaired?.length) fs.extraPaired.forEach((ef, i) => paired(ef, 'extra', i));

  // ── 4. gonopodium (male livebearers): modified anal fin rod with a hooked tip ──
  if (fs.gono) {
    const go = fs.gono;
    const fr = model.frame(go.s);
    const base = model.local(go.s, -model.bot(go.s) * 0.92, 0);
    const K = 16;
    const pts = Array.from({ length: K + 1 }, (_, k) => {
      const t = k / K;
      return base.clone().addScaledVector(fr.T, t * go.len * L).addScaledVector(fr.N, (-0.22 * t + 0.16 * Math.pow(t, 5)) * go.len * L);
    });
    const r0 = 0.0072 * L;
    const g = tubeAlong(pts, (k) => r0 * (k === 0 ? 1.5 : 1) * (1 - 0.74 * (k / K)) * (k === K ? 0.25 : 1), 8,
      (k) => ({ fin: [Math.pow(k / K, 1.3), 0.5, k / K, 1], uv: [model.uOf(go.s), 0.5] }));
    const joint: Joint = { kind: 1, amp: 0.02, freq: 3.1, phase: 0.6 };
    const gm = patchMaterial(new THREE.MeshPhysicalMaterial({ color: go.color ?? fs.color, roughness: 0.36, clearcoat: 0.5 }), ctx.u, undefined, { joint });
    ctx.track(gm);
    addMesh(g, gm, 3, true);
  }
}
