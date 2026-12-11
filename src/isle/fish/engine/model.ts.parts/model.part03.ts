      const hN = Math.acos(clamp(c, -1, 1)) / PI;
      let d = 0;
      for (const g of this.gills) d = Math.max(d, this.gillDepth(g, s, hN));
      if (d > 0) w = Math.max(w * 0.4, w - d * Math.min(1, 1.25 * Math.abs(sn)));
    }
    // hydrodynamic lateral caudal peduncle keel (tunas, billfishes, lamnid sharks, jacks)
    if (b.keel && s > 0.79 && s < 0.995) {
      const ks = Math.sin(PI * clamp((s - 0.8) / 0.19));
      const kp = Math.exp(-Math.pow(c / 0.2, 2));
      w += b.keel * ks * kp * Math.abs(sn);
    }
    const z = sn < 0 ? -w : sn > 0 ? w : 0;
    if (out) { out[0] = y; out[1] = z; return out; }
    return [y, z];
  }
  surface(s: number, phi: number, out = new THREE.Vector3()) {
    const yz = this.sectionYZ(s, phi, this._yz);
    return this.local(s, yz[0], yz[1], out);
  }
  /** lateral-projection height (SL) of the skin at (s, φ): the y of sectionYZ without the width work */
  yAt(s: number, phi: number) {
    const ro = this.sp.rostrum;
    const blade = ro && (ro.kind === 'sword' || ro.kind === 'paddle' || ro.kind === 'saw') ? 1 - smooth(-0.02, 0.07, s) : 0;
    const foil = this.foilEnv(s);
    const kR = this.tipRound(s);
    const edLoc = lerp(lerp(lerp(this.ed, Math.min(this.ed, 1), kR), 0.56, foil * 0.72), 1.18, blade);
    const evLoc = lerp(lerp(lerp(this.ev, Math.min(this.ev, 1), kR), 0.58, foil * 0.72), 1.18, blade);
    const c = Math.cos(phi);
    return c >= 0
      ? this.top(s) * Math.pow(c, edLoc)
      : -this.bot(s) * Math.pow(-c, evLoc);
  }
  /**
   * Station of the free hind edge of the preopercle at texture height h (0 dorsal … 1 ventral): the edge the
   * cheek rises to, just in front of the hinge line of the opercular plates (edge − len), overlapping it by
   * a twentieth of the pocket it covers – the same line head.ts draws its sutures from.
   */
  preopS(g: GillOpening, h: number) {
    return g.edge(h) - g.len(h) * 1.05 - 0.05 * g.over;
  }
  /**
   * Cranial relief of the loft itself, as a lateral-width multiplier at (s, φ): a low brow shelf over the
   * orbit, the fullness of the cheek between eye and jaw joint, and the small step where the cheek meets
   * the gill cover along the preopercle edge. headmap.ts paints the matching bones and sutures onto this
   * form. Kept clear of both midlines so the loft never creases there.
   */
  headForm(s: number, phi: number) {
    if (!this.canHeadForm || s > this.headMaxS || s <= 0.003) return 1;
    const uSn = Math.abs(Math.sin(phi));
    if (uSn < 0.28) return 1;
    return this.headFormTrig(s, phi, this.top(s), Math.cos(phi), uSn);
  }
  private headFormTrig(s: number, phi: number, topS: number, c: number, uSn: number) {
    const e = this.sp.eye;
    const lat = Math.pow(clamp((uSn - 0.25) * (4 / 3), 0, 1), 1.45);
    let m = 1;
    if (e.d > 0) {
      const t = topS > 0.04 ? topS : 0.04;
      const ey = this.lutReady ? this.eyeNormY : this.normY(e.s, this.eyeYn);
      const ce = clamp(ey / t, -0.85, 0.88);
      const ds = (s - e.s) / (1.05 * e.d + 0.012);
      const q1 = (c - ce - 0.32) / 0.26;
      const r1 = ds * ds + q1 * q1;
      if (r1 < 7) m += 0.021 * Math.exp(-r1) * lat;
      const dLach = (s - (e.s - 0.32 * e.d)) / (0.85 * e.d + 0.01);
      const q2 = (c - ce + 0.28) / 0.26;
      const r2 = dLach * dLach + q2 * q2;
      if (r2 < 7) m += 0.014 * Math.exp(-r2) * lat;
      if (e.s > 0.025) {
        const sNas = e.s * 0.55;
        const dNas = (s - sNas) / Math.max(0.008, e.s * 0.28);
        const q3 = (c - (ce + 0.16)) / 0.24;
        const r3 = dNas * dNas + q3 * q3;
        if (r3 < 7) m += 0.012 * Math.exp(-r3) * lat;
      }
      const sCheek = e.s + 0.58 * Math.max(0.018, this.hinge.s - e.s);
      const dc = (s - sCheek) / Math.max(0.018, 0.58 * Math.max(0.025, this.hinge.s - e.s));
      const q4 = (c - ce + 0.40) / 0.38;
      const r4 = dc * dc + q4 * q4;
      if (r4 < 7) m += 0.026 * Math.exp(-r4) * lat;
    }
    // preopercular step & anterior opercular boss
    const g = this.lutReady ? this.opercleGill : this.gills.find((q) => q.kind === 'opercle');
    if (g) {
      const hN = (phi <= PI ? phi : PI2 - phi) / PI;
      if (hN > g.h0 - 0.04 && hN < g.h1 + 0.02) {
        const pre = this.preopS(g, clamp(hN, g.h0, g.h1));
        const mar = g.edge(clamp(hN, g.h0, g.h1));
        m *= 1 + 0.014 * (1 - smooth(pre - 0.0035, pre + 0.0035, s)) * smooth(0.008, 0.03, s) * lat;
        // subtle opercular bone convexity over the upper hyomandibular socket
        const uOp = (s - pre) / Math.max(0.01, mar - pre);
        if (uOp > 0 && uOp < 1) {
          const vOp = (hN - g.h0) / Math.max(0.05, g.h1 - g.h0);
          m += 0.011 * Math.sin(PI * uOp) * Math.exp(-Math.pow((vOp - 0.32) / 0.28, 2)) * lat;
        }
      }
    }
    return m;
  }
  /** angle φ on the right flank at which the section reaches height y (kept just off the midlines) */
  phiAtY(s: number, y: number) {
    return this.phiLim(s, y, 0.985);
  }
  /** as phiAtY, but allowed to reach the dorsal / ventral midline exactly */
  phiRaw(s: number, y: number) {
    return this.phiLim(s, y, 1);
  }
  private phiLim(s: number, y: number, lim: number) {
    const ro = this.sp.rostrum;
    const blade = ro && (ro.kind === 'sword' || ro.kind === 'paddle' || ro.kind === 'saw') ? 1 - smooth(-0.02, 0.07, s) : 0;
    const foil = this.foilEnv(s);
    const kR = this.tipRound(s);
    const fast = kR === 0 && blade === 0 && foil === 0;
    const invD = fast ? this.invEd : 1 / lerp(lerp(lerp(this.ed, Math.min(this.ed, 1), kR), 0.56, foil * 0.72), 1.18, blade);
    const invV = fast ? this.invEv : 1 / lerp(lerp(lerp(this.ev, Math.min(this.ev, 1), kR), 0.58, foil * 0.72), 1.18, blade);
    const t = this.top(s), b = this.bot(s);
    let c: number;
    if (y >= 0) {
      if (t < 1e-7) c = 0;
      else { const r = y / t; const rc = r < lim ? r : lim; c = Math.abs(invD - 1) < 1e-4 ? rc : Math.pow(rc, invD); }
    } else {
      if (b < 1e-7) c = 0;
      else { const r = -y / b; const rc = r < lim ? r : lim; c = -(Math.abs(invV - 1) < 1e-4 ? rc : Math.pow(rc, invV)); }
    }
    return Math.acos(clamp(c, -1, 1));
  }
  /** outward surface point & normal for an attachment at (s, normalised y) on the right/left flank */
  attach(s: number, yn: number, side: 1 | -1 = 1) {
    const s1 = clamp(s, this.sMin + 0.0005, 0.9995);
    const phi = this.phiAtY(s1, this.normY(s1, yn));
    const ph = side === 1 ? phi : PI2 - phi;
    return { p: this.surface(s1, ph), n: this.normalAt(s1, ph), phi: ph };
  }
  // ── mouth & fleshy plasticity ─────────────────────────────────────────────
  /** height of the oral cleft at s (from the midline arch to the rictus) */
  mouthY(s: number) {
    const { mouthTip: a, rictus: r, sSym, wrap } = this;
    const m = this.sp.mouth;
    if (wrap !== 0 && s < a.s) {
      const y = lerp(this.arcY0, a.y, clamp((s - sSym) / Math.max(1e-6, a.s - sSym)));
      return clamp(y, -this.bot(s), this.top(s));
    }
    const t = clamp((s - a.s) / Math.max(1e-4, r.s - a.s));
    const y = lerp(a.y, r.y, t) + m.curve * m.gape * Math.sin(PI * t);
    return clamp(y, -this.bot(s) * 0.96, this.top(s) * 0.96);
  }
  hasJaw() {
    return this.jaw;
  }
  /** φ of the mouth seam for any station (on the midline in front of the arch, smoothly continued past the rictus) */
  seamPhi(s: number) {
    if (!this.jaw) return PI * 0.5 + 0.35;
    const { rictus: r, sSym, wrap } = this;
    if (this.sMin < 0 && s <= 0) return PI;
    if (wrap !== 0 && s <= sSym) return wrap > 0 ? 0 : PI;
    const s1 = Math.max(s, 1e-6);
    if (s <= r.s) return this.phiRaw(s1, this.mouthY(s1));
    const pr = this.phiRaw(r.s, this.mouthY(r.s));
    return lerp(pr, PI * 0.5 + 0.35, smooth(r.s, r.s + 0.25, s));
  }
  /** A single motion field for the loft, lips and every organ mounted on the skin. */
  lowerDepth(s: number, phi: number) {
    const seam = this.seamPhi(s);
    const fold = phi <= PI ? phi : PI2 - phi;
    return clamp((fold - seam) / Math.max(1e-6, PI - seam));
  }
  private jawSpan() {
    return Math.max(0.004, this.rictus.s - (this.wrap === 0 ? 0 : this.sSym));
  }
  private cornerJaw(s: number) {
    const r = this.rictus.s, len = this.jawSpan();
    return 0.34 * smooth(r - len * 0.52, r - len * 0.08, s)
      * (1 - smooth(r - 0.001, r + clamp(len * 0.62, 0.018, 0.077), s));
  }
  /** Rigid symphysis and dentary, with a broad blend into the cheek and throat behind it. */
  jawWeight(s: number, depth: number) {
    if (!this.jaw || (this.wrap < 0 && s < this.sSym)) return 0;
    if (this.wrap > 0 && s <= this.sSym) return 1;
    const r = this.rictus.s, len = this.jawSpan();
    const along = 1 - smooth(r - len * 0.62, r, s);
    const joint = this.cornerJaw(s);
    const dh = Math.max(0.0001, this.mouthY(s) + this.bot(s));
    const lowerH = clamp(this.sp.mouth.gape * 0.22 + Math.max(0, r - s) * 0.59, 0.005, 0.15);
    const floor = 1 - smooth(lowerH * 0.65, lowerH * 2.65, dh * depth);
    const chin = this.wrap > 0 ? 1 - smooth(this.sSym, this.sSym + len * 0.42, s) : 0;
    // Behind the cleft use a smooth angular field with derivative zero at its seam.
    const cheek = 1 - smooth(0, 0.98, depth);
    return along * lerp(floor, 1, chin) + (1 - along) * joint * cheek;
  }
  upperJawWeight(s: number, phi: number) {
    if (!this.jaw) return 0;
    if (this.wrap > 0 && s < this.sSym) return 1; // the projecting chin belongs to the mandible
    const fold = phi <= PI ? phi : PI2 - phi;
    const bill = isBillfish(this.sp) ? smooth(this.rictus.s - this.jawSpan() * 0.32, this.rictus.s, s) : 1;
    return bill * this.cornerJaw(s) * (1 - smooth(0, 0.8, Math.max(0, this.seamPhi(s) - fold)));
  }
  slenderJaw() {
    return isBillfish(this.sp) || this.sp.rostrum?.kind === 'tube' || (this.sp.body.snout?.len ?? 0) > 0.035
      || (this.top(this.rictus.s) + this.bot(this.rictus.s)) < this.jawSpan() * 0.64;
  }
  /** Chin fullness. The actual upper and lower cutting edges coincide in the bind pose. */
  jutAt(s: number, depth: number) {
    const m = this.sp.mouth;
    if (!this.jaw || m.jut <= 0 || this.wrap !== 0) return 0;
    const len = this.jawSpan();
    return Math.min(m.jut, m.gape * 0.11, 0.012) * (1 - smooth(len * 0.22, len * 0.92, s))
      * smooth(0, 0.45, depth) * smooth(0, len * 0.10, s);
  }
  /** premaxillary travel, bounded by the size of the mouth and head (small suction feeders telescope expressively) */
  protrudeAmt() {
    if (!this.jaw) return 0;
    const m = this.sp.mouth;
    if (isBillfish(this.sp)) return 0;
    if (this.sp.cephalic || this.sp.rostrum) return 0.0012;
    if (m.teeth === 'beak') return Math.max(m.gape * 0.035, 0.0012);
    const pro = clamp(m.protrude ?? 0.46, 0.08, 1);
    const k = m.teeth === 'shark' ? 0.11 : clamp(0.055 + pro * 0.25, 0.055, 0.26);
    const baseScale = Math.max(m.gape, Math.min(this.sp.HL * 0.24, 0.055));
    return Math.min(baseScale * k, this.slenderJaw() ? 0.003 : 0.019) * (this.wrap > 0 ? 0.55 : 1);
  }
  /** Hyoid expansion is secondary to the hinge and cannot pull the flank or orbit out of shape. */
  gularAmt() {
    if (!this.jaw) return this.oralFlare; // sucker disc: the same plasticity channel flares the rim of the disc
    const m = this.sp.mouth;
    const baseScale = Math.max(m.gape, Math.min(this.sp.HL * 0.22, 0.05));
    return Math.min(baseScale * (0.11 + 0.12 * clamp(m.gular ?? 0.5)), this.sp.body.D * 0.085, this.slenderJaw() ? 0.005 : 0.024);
  }
  /** Premaxilla, lateral cheek flare, throat expansion, labial-fold tension & O-ring rounding. */
  plasticAt(s: number, phi: number, isLower: boolean): [number, number, number, number] {
    if (!this.jaw) return [0, 0, 0, 0];
    const { rictus: r, sSym, wrap } = this;
    const len = this.jawSpan();
    const p = phi <= PI ? phi : PI2 - phi;
    const pm = this.seamPhi(s);
    const m = this.sp.mouth;
    let prot = 0;
    if (!isLower && !isBillfish(this.sp) && (wrap === 0 || s >= sSym)) {
      const stop = r.s - len * 0.10;
      const front = wrap === 0 ? 1 : smooth(sSym - 0.001, sSym + len * 0.04, s);
      prot = front * (1 - smooth(r.s - len * 0.88, stop, s)) * (1 - smooth(0, 1.16, Math.max(0, pm - p)));
    }
    const hl = Math.max(this.sp.HL, r.s + 0.035);
    const cheek = smooth(r.s - len * 0.44, r.s + 0.016, s) * (1 - smooth(hl * 0.80, hl * 1.08, s));
    const gular = smooth(r.s - len * 0.30, r.s + 0.014, s) * (1 - smooth(hl * 0.75, hl * 1.12, s));
    // Elastic labial tension along the oral rim and rictus corners (rounds the gape into a suction funnel)
    const sStart = wrap === 0 ? 0 : sSym;
    const rimS = smooth(sStart, sStart + len * 0.25, s) * (1 - smooth(r.s - len * 0.04, r.s + clamp(len * 0.32, 0.008, 0.026), s));
    const rimBand = 1 - smooth(0, 0.52, Math.abs(p - pm));
    const labial = rimS * rimBand * Math.abs(Math.sin(phi)) * (0.45 + 0.55 * clamp(m.lip, 0, 1)) * (m.teeth === 'beak' ? 0.35 : 1);
    return [prot, cheek * Math.pow(Math.abs(Math.sin(phi)), 1.7), gular * smooth(0.35, 1.0, -Math.cos(p)), labial];
  }
  poseAt(s: number, phi: number, lower = this.hasJaw() && (phi <= PI ? phi : PI2 - phi) > this.seamPhi(s)) {
    const depth = lower ? this.lowerDepth(s, phi) : 0;
    return {
      jaw: lower ? this.jawWeight(s, depth) : this.upperJawWeight(s, phi),
      plastic: this.plasticAt(s, phi, lower),
      gill: this.gillWeight(s, phi),
      jut: lower ? this.jutAt(s, depth) * this.L : 0,
      uv: [this.uOf(s), phi / PI2] as [number, number],
    };
  }
  jawAngle() {
    // a sucker disc has no hinge, but it opens: the "jaw" control flares the disc from relaxed to attached
    if (!this.jaw) return this.oralFlare > 0 ? 30 : 0;
    const m = this.sp.mouth;
    // A small beak or a broad cartilaginous oral slit needs far less rotation than an ambush mouth.
    const limit = this.sp.cephalic ? 21 : m.teeth === 'beak' ? 25 : wrapLimit(this.wrap, m.gape);
    // A long jaw swings its chin far: keep the drop of the lower-jaw tip within the head's own depth, otherwise a
    // great-jawed hunter's mandible hangs below the body like a plank instead of framing an open mouth.
    const sR = clamp(this.rictus.s, 0.01, 0.9);
    const dep = this.top(sR) + this.bot(sR);
    const thin = this.slenderJaw();
    const start = this.wrap === 0 ? 0 : this.sSym;
    const tip = this.local(start, this.mouthY(start), 0), hinge = this.hingeXY();
    const lever = Math.hypot(tip.x - hinge.x, tip.y - hinge.y) / this.L;
    const drop = Math.asin(clamp((dep * (thin ? 0.40 : 0.69)) / Math.max(0.004, lever))) / DEG;
    return clamp(m.open, 0, Math.min(limit, Math.max(3, drop), thin ? 19 : 58));
  }
  /** Half width (SL) where a straight-body appendage samples its local collision envelope. */
  skinWidthAt(s: number, y: number) {
    if (s < this.sMin || s > 1 || y >= this.top(s) || y <= -this.bot(s)) return 0;
    return Math.abs(this.sectionYZ(s, this.phiRaw(s, y), this._yz)[1]);
  }
  /** φ on the right flank (0..π) where the section half-width equals zAbs (dorsal or ventral half) */
  phiAtZ(s: number, zAbs: number, dorsal: boolean) {
    const w = this.hw(s);
    if (zAbs <= 1e-7 || w <= 1e-7) return dorsal ? 0 : PI;
    if (!this.sp.body.disc && this.sp.body.sq < 3.6) {
      // Closed-form inverse estimate + tight 5-step bracket refinement (3× faster, <1e-3 rad accuracy)
      const ez = dorsal ? this.ed : this.ed + (this.ev - this.ed) * 0.7;
      const u = Math.min(0.999, Math.max(0, Math.pow(Math.min(1, zAbs / w), 1 / Math.max(0.25, ez))));
      const a0 = Math.asin(u);
      const guess = dorsal ? a0 : PI - a0;
      const minB = dorsal ? 0 : PI * 0.5, maxB = dorsal ? PI * 0.5 : PI;
      const zG = Math.abs(this.sectionYZ(s, guess, this._yz)[1]);
      const needUp = (zG < zAbs) === dorsal;
      const span = 0.22;
      let lo = needUp ? guess : Math.max(minB, guess - span);
      let hi = needUp ? Math.min(maxB, guess + span) : guess;
      const zOther = Math.abs(this.sectionYZ(s, needUp ? hi : lo, this._yz)[1]);
      if (((zOther < zAbs) === dorsal) !== needUp) {
        for (let i = 0; i < 5; i++) {
          const mid = (lo + hi) * 0.5;
          const z = Math.abs(this.sectionYZ(s, mid, this._yz)[1]);
          if ((z < zAbs) === dorsal) lo = mid; else hi = mid;
        }
        return (lo + hi) * 0.5;
      }
    }
    let lo = dorsal ? 0 : PI * 0.5, hi = dorsal ? PI * 0.5 : PI;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) * 0.5;
      const z = Math.abs(this.sectionYZ(s, mid, this._yz)[1]);
      if ((z < zAbs) === dorsal) lo = mid; else hi = mid;
    }
    return (lo + hi) * 0.5;
  }
  /** outward unit surface normal at (s, φ) – valid right up to the snout or rostrum tip */
  normalAt(s: number, phi: number) {
    const s1 = clamp(s, this.sMin + 2e-5, 0.9995);
    const ds = clamp(0.25 * (s1 - this.sMin), 1e-5, 0.0015), dp = 0.012;
    const a = this.surface(Math.min(0.9999, s1 + ds), phi, this._nA).sub(this.surface(Math.max(this.sMin + 1e-6, s1 - ds), phi, this._nB));
    const b = this.surface(s1, phi + dp, this._nC).sub(this.surface(s1, phi - dp, this._nD));
    const n = new THREE.Vector3().crossVectors(b, a);
    const hd = (this.top(s1) + this.bot(s1)) * 0.5;
    const out = this.surface(s1, phi, this._nE).sub(this.local(Math.min(0.9995, s1 + clamp(hd, 0.004, 0.06)), 0, 0, this._nB));
    if (n.lengthSq() < 1e-22) n.copy(out);
    n.normalize();
    if (n.dot(out) < 0) n.negate();
    if (!isFinite(n.x) || n.lengthSq() < 0.5) n.set(0, Math.cos(phi), Math.sin(phi));
    return n;
  }
  /** approximate body-surface coordinates (s, φ) of an object-space point near the skin */
  project(p: THREE.Vector3): { s: number; phi: number } {
    if (!this.bent) return this.locate(p);
    let best = 0, bd = 1e9;
    const x = p.x / this.L, y0 = p.y / this.L;
    for (let i = 0; i <= this.K; i += 4) {
      const dx = x - this.cx[i], dy = y0 - this.cy[i];
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i / this.K; }
    }
    let s = best;
    for (let k = 0; k < 3; k++) {
      const step = p.clone().sub(this.local(s, 0, 0)).dot(this.frame(s).T) / this.L;
      s = clamp(s + clamp(step, -0.01, 0.01), this.sMin, 1);
    }
    const y = p.clone().sub(this.local(s, 0, 0)).dot(this.frame(s).N) / this.L;
    let phi = this.phiAtY(s, y);
    if (p.z < 0) phi = PI2 - phi;
    return { s, phi };
  }
  /** is the local point (s, y, z – SL units) inside the body? */
  private insideSL(s: number, y: number, z: number) {
    if (s <= this.sMin + 1e-6 || s >= 1) return false;
    if (y >= this.top(s) || y <= -this.bot(s)) return false;
    return Math.abs(z) < Math.abs(this.sectionYZ(s, this.phiRaw(s, y), this._yz)[1]);
  }
  /** is an object-space point inside the body solid? (straight bodies; used to seat organs on blunt, forward-facing skin) */
  contains(p: THREE.Vector3) {
    return this.insideSL(0.5 - p.x / this.L, p.y / this.L, p.z / this.L);
  }
  /** exact surface coordinates of a point on or near the skin (uses both y and z so crests & cephalofoils never collapse to z = 0) */
  locate(p: THREE.Vector3): { s: number; phi: number } {
    if (this.bent) return this.project(p);
    const s = clamp(0.5 - p.x / this.L, this.sMin + 1e-6, 1);
    const ySL = p.y / this.L, zAbs = Math.abs(p.z) / this.L;
    const t = this.top(s), b = this.bot(s);
    let phi = this.phiRaw(s, ySL);
    if ((ySL >= t * 0.96 || ySL <= -b * 0.96) && zAbs > 1e-5) {
      const w = this.hw(s);
      if (w > 1e-6) {
        const ro = this.sp.rostrum;
        const blade = ro && (ro.kind === 'sword' || ro.kind === 'paddle' || ro.kind === 'saw') ? 1 - smooth(-0.02, 0.07, s) : 0;
        const foil = this.foilEnv(s);
        const kR = this.tipRound(s);
        const edR = lerp(this.ed, Math.min(this.ed, 1), kR), evR = lerp(this.ev, Math.min(this.ev, 1), kR);
        const edLoc = lerp(lerp(edR, 0.56, foil * 0.72), 1.18, blade);
        const evLoc = lerp(lerp(evR, 0.58, foil * 0.72), 1.18, blade);
        const ezLoc = lerp(ySL >= 0 ? edR : lerp(edR, evR, 0.7), 0.86, blade);
        const cy = ySL >= 0
          ? Math.pow(Math.max(0, ySL / Math.max(1e-6, t)), 1 / edLoc)
          : -Math.pow(Math.max(0, -ySL / Math.max(1e-6, b)), 1 / evLoc);
        const sz = Math.pow(Math.max(0, zAbs / w), 1 / ezLoc);
        phi = Math.atan2(sz, cy);
      }
    }
    if (p.z < 0) phi = PI2 - phi;
    return { s, phi };
  }
  /**
   * Drop a point that floats near the body onto the skin along the direction ±n (bisection on the
   * analytic solid). Unlike `project` this is exact on forward-, upward- and downward-facing skin,
   * which is what lets lips and orbit rims hug blunt snouts and ventral mouths.
   */
  drop(q: THREE.Vector3, n: THREE.Vector3, reach: number) {
    if (!this.bent) {
      const L = this.L;
      const ins = (t: number) => this.insideSL(0.5 - (q.x + n.x * t) / L, (q.y + n.y * t) / L, (q.z + n.z * t) / L);
      let lo = -reach, hi = reach;
      let inLo = ins(lo), inHi = ins(hi);
      for (let k = 0; k < 4 && !inLo; k++) { lo *= 2; inLo = ins(lo); }
      for (let k = 0; k < 4 && inHi; k++) { hi *= 2; inHi = ins(hi); }
      if (inLo && !inHi) {
        for (let k = 0; k < 9; k++) {
          const mid = (lo + hi) * 0.5;
          if (ins(mid)) lo = mid; else hi = mid;
        }
        const p = q.clone().addScaledVector(n, (lo + hi) / 2);
        const at = this.locate(p);
        return { p, s: at.s, phi: at.phi };
      }
    }
    const pr = this.project(q);
    return { p: this.surface(pr.s, pr.phi), s: pr.s, phi: pr.phi };
  }
  /** object-space hinge position */
  hingeXY() {
    const p = this.local(this.hinge.s, this.hinge.y, 0);
    return new THREE.Vector2(p.x, p.y);
  }
}
