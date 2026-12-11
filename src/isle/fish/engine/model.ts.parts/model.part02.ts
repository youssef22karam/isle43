    return this.tipW > 0 ? 1 - smooth(this.tipQ * 0.6, Math.max(this.tipS * 0.9, this.tipQ * 1.7), s) : 0;
  }
  /** rounded nose: an elliptical cap of half-height H that the outline joins smoothly (see the snout-tip law) */
  private noseCap(v: number, s: number, H: number) {
    if (H <= 0 || s <= 0 || s >= this.tipQ * 2.2) return v;
    const a = 1.15 * H;
    const cap = H * Math.sqrt(clamp(1 - Math.pow(1 - Math.min(1, s / a), 2))) * (1 - smooth(this.tipQ, this.tipQ * 2.2, s));
    return smax(v, cap, 0.45 * Math.min(v, cap));
  }
  /**
   * Outline-driven silhouette: the measured dorsal / ventral curve, the hypural flare at the caudal base and
   * the orbit roof. Snouts, humps and napes are part of the curve itself, so nothing is unioned on afterwards.
   */
  private olEdge(s: number, dorsal: boolean) {
    if (s <= 0) return 0;
    const o = this.ol!;
    // snouts end in a rounded cap (lips, rostral cartilage), not in a cone
    const sb = this.bluntS(s, o.q);
    let v = (dorsal ? o.top(sb) : o.bot(sb)) * this.olK * this.hypuralFlare(s);
    if (dorsal && this.orbRoof > 0) {
      const eS = this.sp.eye.s, hl = Math.max(this.sp.HL, eS + this.sp.eye.d);
      const env = Math.pow(smooth(0.004, eS * 0.88, s), 0.75) * (1 - smooth(lerp(eS, hl, 0.5), hl * 1.25, s));
      v = smax(v, this.orbRoof * env, 0.014);
    }
    const foil = this.foilEnv(s);
    if (foil > 0.02 && this.sp.eye.d > 0) {
      v = smax(v, this.sp.eye.d * (dorsal ? 0.78 : 0.72) * foil, 0.006);
    }
    return this.noseCap(v, s, dorsal ? this.tipHT : this.tipHB);
  }
  /**
   * Head-fairing law. A skull is a wedge closed by a rounded nose, never a wall: the lips, the premaxillae and the
   * rostral cartilage sit at the front of a head whose profile rakes back at 25–55° and only then rolls over into
   * the nape or the belly. The measured / analytic outlines of deep, blunt bauplans reached half of their body
   * depth within one or two percent of the standard length, which stood a tall flat plate (a 'flat face') in front
   * of a narrow skull. The outline may not leave the axis faster than the hyperbola
   *     h(s) = k · √( s · (s + 2·ρ) ),   ρ = R / k²
   * – a parabolic nose of radius R that is asymptotic to the rake line of slope k – and is joined to the original
   * curve by a smooth minimum, so that everything behind the head is untouched.
   */
  private fairEdge(v: number, s: number, k: number, R: number, floor = 0) {
    if (s <= 0 || k <= 0) return v;
    const rho = R / (k * k);
    const lim = Math.max(k * Math.sqrt(s * (s + 2 * rho)), floor);
    if (lim >= v * 1.6 + 0.02) return v;
    const kk = 0.32 * Math.min(v, lim) + 1e-5;
    const h = Math.max(kk - Math.abs(v - lim), 0) / kk;
    return Math.min(v, lim) - h * h * kk * 0.25;
  }
  /** dorsal height above the axis (SL units) */
  top(s: number): number {
    if (!this.lutReady) return this.topExact(s);
    if (s !== this._cS) this.fillStation(s);
    return this._cT;
  }
  private topExact(s: number): number {
    const v = this.topRaw(s);
    if (this.hoodLen > 0) return this.hoodEdge(v, s, 1.3 * this.hoodLen, this.hoodT, this.hoodRT);
    if (this.rakeT <= 0) return v;
    let floor = 0;
    if (this.orbRoof > 0) {
      const eS = this.sp.eye.s;
      floor = 0.98 * this.orbRoof * Math.pow(smooth(0.004, eS * 0.88, s), 0.75);
    }
    return this.fairEdge(v, s, this.rakeT, this.noseR, floor);
  }
  /** ventral depth below the axis (SL units) */
  bot(s: number): number {
    if (!this.lutReady) return this.botExact(s);
    if (s !== this._cS) this.fillStation(s);
    return this._cB;
  }
  private botExact(s: number): number {
    const v = this.botRaw(s);
    if (this.hoodLen > 0) return this.hoodEdge(v, s, 0.8 * this.hoodLen, this.hoodB, this.hoodRB);
    return this.rakeB > 0 ? this.fairEdge(v, s, this.rakeB, this.noseR) : v;
  }
  /** oral-hood law: the outline may not fall below a quarter-ellipse cap of length a that runs on as a tube of
   *  half-depth H, held until the measured outline overtakes it at the neck (hoodRef), then released; the trunk is untouched */
  private hoodEdge(v: number, s: number, a: number, H: number, ref: number) {
    if (s <= 0) return 0;
    const sR = this.hoodRef;
    if (s >= sR * 1.3) return v;
    const x = Math.min(1, s / a);
    const cap = Math.sqrt(Math.max(0, 1 - (1 - x) * (1 - x)));
    const tgt = cap * Math.min(H, ref) * (1 - smooth(sR, sR * 1.3, s));
    return smax(v, tgt, 0.25 * Math.min(v, tgt));
  }
  private topRaw(s: number) {
    if (this.ol) return this.rostralOutline(s, true);
    const b = this.sp.body;
    const ro = this.sp.rostrum && this.sp.rostrum.kind !== 'tube' ? this.sp.rostrum : undefined;
    const Dt = b.D * b.df;
    const Pt = (b.P / 2 + b.pedY) * this.hypuralFlare(s);
    const s0 = b.snout ? b.snout.len * 0.88 : ro ? -Math.min(0.042, ro.len * 0.18) : 0;
    let v: number;
    if (s <= s0) {
      v = 0;
    } else if (s <= b.pD) {
      const t = clamp((this.bluntS(s, clamp(1.12 - 0.76 * b.bD, 0.36, 1.12)) - s0) / Math.max(1e-4, b.pD - s0));
      v = Dt * this.front(t, b.bD);
      const nape = b.nape ?? (b.disc || b.bend ? 0 : clamp(0.5 - b.bD, -0.15, 0.34) * 0.24);
      if (nape !== 0) v -= Dt * nape * Math.sin(PI * Math.pow(t, 0.82)) * (1 - smooth(0.45, 0.95, t));
    } else {
      v = Pt + (Dt - Pt) * this.back((s - b.pD) / Math.max(1e-4, 1 - b.pD), b.tD);
    }
    v = Math.max(0, v + this.bumps(s, 1) * smooth(0, 0.04, s));
    if (this.orbRoof > 0) {
      const eS = this.sp.eye.s, hl = Math.max(this.sp.HL, eS + this.sp.eye.d);
      const env = Math.pow(smooth(0.004, eS * 0.88, s), 0.75) * (1 - smooth(lerp(eS, hl, 0.5), hl * 1.25, s));
      v = smax(v, this.orbRoof * env, 0.014);
    }
    const sf = this.snoutFlatEnv(s);
    if (sf > 0) v *= 1 - 0.34 * sf;
    if (ro) {
      const fade = 1 - smooth(0.03, Math.max(0.15, this.sp.HL * 0.75), s);
      v = smax(v, this.rostH(s) * fade, ro.r * 2.1 * smooth(-0.045, 0.09, s));
    }
    return b.snout ? this.withSnout(v, s) : this.noseCap(v, s, this.tipHT);
  }
  private botRaw(s: number) {
    if (this.ol) return this.rostralOutline(s, false);
    const b = this.sp.body;
    const ro = this.sp.rostrum && this.sp.rostrum.kind !== 'tube' ? this.sp.rostrum : undefined;
    const Dv = b.D * (1 - b.df);
    const Pb = (b.P / 2 - b.pedY) * this.hypuralFlare(s);
    const s0 = b.snout ? b.snout.len * 0.88 : 0;
    let v: number;
    if (s <= s0) {
      v = 0;
    } else if (s <= b.pV) {
      const t = clamp((this.bluntS(s, clamp(1.12 - 0.76 * b.bV, 0.36, 1.12)) - s0) / Math.max(1e-4, b.pV - s0));
      const bVeff = ro && (ro.kind === 'bill' || ro.kind === 'sword') ? Math.min(b.bV, 0.16) : b.bV;
      v = Dv * this.front(t, bVeff);
      // concave throat/chin transition beneath forceps/pipette snouts (butterflyfishes, tangs)
      const throatConc = b.snout && !b.bend ? (b.nape ?? 0.24) * 0.88 : 0;
      if (throatConc > 0) v -= Dv * throatConc * Math.sin(PI * Math.pow(t, 0.8)) * (1 - smooth(0.42, 0.92, t));
    } else {
      v = Pb + (Dv - Pb) * this.back((s - b.pV) / Math.max(1e-4, 1 - b.pV), b.tV);
    }
    v = Math.max(0, v + this.bumps(s, -1) * smooth(0, 0.04, s));
    const sf = this.snoutFlatEnv(s);
    if (sf > 0) v *= 1 - 0.3 * sf;
    if (ro) {
      const fade = 1 - smooth(0.02, Math.max(0.14, this.sp.HL * 0.7), s);
      v = smax(v, this.rostH(s) * fade, ro.r * 1.25 * smooth(0.0, 0.08, s));
    }
    return b.snout ? this.withSnout(v, s) : this.noseCap(v, s, this.tipHB);
  }
  private rostralOutline(s: number, dorsal: boolean): number {
    const ro = this.sp.rostrum;
    if (!ro || ro.kind === 'tube') return this.olEdge(s, dorsal);
    const start = dorsal ? -Math.min(0.045, ro.len * 0.16) : 0;
    const end = clamp(Math.max(this.sp.eye.s * 1.08, this.sp.HL * 0.32), 0.07, 0.17);
    if (s <= start) return this.rostH(s);
    if (s >= end) return this.olEdge(s, dorsal);
    const eps = 0.0001;
    return anatomicalFillet(s, start, end, this.rostH(start), this.olEdge(end, dorsal),
      (this.rostH(start) - this.rostH(start - eps)) / eps,
      (this.olEdge(end + eps, dorsal) - this.olEdge(end, dorsal)) / eps);
  }
  /** half width (SL units): the trunk / skull width, closed in plan view by the same rounded nose */
  hw(s: number): number {
    if (!this.lutReady) return this.hwExact(s);
    if (s !== this._cS) this.fillStation(s);
    return this._cW;
  }
  private hwExact(s: number): number {
    const w = this.hwRaw(s);
    if (this.rakeW <= 0 || s <= 0) return w;
    const k = this.rakeW, rho = (1.25 * this.tipW) / (k * k) * 0.5;
    const lim = k * Math.sqrt(s * (s + 2 * rho));
    if (lim >= w * 1.6 + 0.02) return w;
    const kk = 0.3 * Math.min(w, lim) + 1e-5;
    const h = Math.max(kk - Math.abs(w - lim), 0) / kk;
    return Math.min(w, lim) - h * h * kk * 0.25;
  }
  private hwRaw(s: number): number {
    const b = this.sp.body;
    if (b.disc) return this.discW(s);
    const ro = this.sp.rostrum && this.sp.rostrum.kind !== 'tube' ? this.sp.rostrum : undefined;
    if (ro && this.ol) {
      const start = -Math.min(0.035, ro.len * 0.12);
      const end = clamp(Math.max(this.sp.eye.s * 1.08, this.sp.HL * 0.32), 0.07, 0.17);
      if (s <= start) return this.rostW(s);
      if (s < end) {
        const eps = 0.0001;
        return anatomicalFillet(s, start, end, this.rostW(start), this.hw(end),
          (this.rostW(start) - this.rostW(start - eps)) / eps, (this.hw(end + eps) - this.hw(end)) / eps);
      }
    }
    const hd = (this.top(Math.max(0, s)) + this.bot(Math.max(0, s))) / 2;
    let ratio = b.W * lerp(b.Wh, 1, smooth(0.02, 0.34, Math.max(0, s))) * lerp(1, b.Wt, smooth(0.35, 0.95, Math.max(0, s)));
    let w = s <= 0 && ro ? 0 : hd * ratio * (ro ? smooth(-0.01, 0.085, s) : 1);
    // ── Head fullness law. Seen from above a fish is widest across the gill covers and shoulders, not where it
    // is deepest: deep compressed species (butterflyfishes, sunfishes, cichlids, tangs) carry a head nearly as
    // thick as the trunk, and a slender snout stays round instead of collapsing into a blade.
    if (!b.bend && !ro && s > 0) {
      const hl = clamp(this.sp.HL, 0.06, 0.5) * 0.9, wMax = b.W * b.D * 0.5;
      const pM = Math.max(hl, (b.pD + b.pV) / 2);
      const r = 1 - Math.min(1, s / hl);
      const tgt = 0.84 * wMax * (1 - r * r) * (1 - smooth(pM, pM + 0.2, s));
      const lim = 0.85 * hd;
      const full = -smax(-tgt, -lim, 0.3 * Math.min(tgt, lim));
      w = smax(w, full, 0.3 * Math.min(w, Math.max(0, full)));
    }
    if (this.orbW > 0 && s > 0) {
      const e = this.sp.eye;
      const env = smooth(0, Math.max(0.02, e.s * 0.7), s) * (1 - smooth(e.s + 0.6 * e.d, e.s + 2.2 * e.d + 0.03, s));
      const wo = Math.min(this.orbW * env, 0.9 * hd);
      w = smax(w, wo, 0.3 * Math.min(w, wo));
    }
    const sf = this.snoutFlatEnv(s);
    if (sf > 0) w *= 1 + 0.46 * sf;
    if (this.sp.skin.kind === 'placoid' && s > 0.16 && s < 0.26) {
      const env = Math.sin(PI * clamp((s - 0.165) / 0.08));
      w *= 1 - 0.022 * env * (0.5 + 0.5 * Math.sin(((s - 0.17) / 0.015) * PI2));
    }
    if (!b.bend && this.sp.fins.caudal.span > 0.06) w *= 1 - 0.46 * Math.pow(smooth(0.92, 1.0, s), 1.5);
    for (const [bs, e, ww] of b.wbumps ?? []) {
      const d = (s - bs) / ww;
      w += e * Math.exp(-d * d * d * d) * smooth(0.0005, 0.009, Math.max(0, s));
    }
    if (ro) {
      const fade = 1 - smooth(0.03, Math.max(0.15, this.sp.HL * 0.72), s);
      w = smax(w, this.rostW(s) * fade, ro.r * 1.45 * smooth(-0.03, 0.1, s));
    }
    if (this.tipW > 0 && s > 0) {
      // the muzzle: at the lips the head is about as wide as it is deep (wider on depressed heads), then holds the
      // width of the mouth until the skull takes over – a rounded nose from above instead of a blade
      const cap = Math.min(this.tipK * hd, this.tipW) * (1 - smooth(this.tipS * 0.55, this.tipS * 1.5, s));
      if (cap > 0) w = smax(w, cap, 0.5 * Math.min(w, cap));
    }
    if (b.snout && this.ol) {
      // outline-defined pipette snouts (seahorses, pipefishes): the tube stays round where the trunk ratio would flatten it
      const ws = hd * (b.snout.comp ?? 0.78) * (1 - smooth(b.snout.len * 1.05, b.snout.len * 1.85 + 0.06, s));
      w = smax(w, ws, 0.3 * Math.min(w, ws));
    } else if (b.snout) {
      const comp = b.snout.comp ?? 0.78;
      const env = 1 - smooth(b.snout.len * 1.05, b.snout.len * 1.85 + 0.06, s);
      w = smax(w, this.snoutR(s) * comp * env, b.snout.r * 0.75 * smooth(b.snout.len * 0.4, b.snout.len * 1.0, s));
    }
    return w;
  }
  private discW(s: number) {
    const d = this.sp.body.disc!;
    if (s <= 0) return 0;
    const tail = d.tailW * (1 - 0.72 * smooth(d.end, 1, s));
    let w: number;
    if (s <= d.pW) {
      const t = clamp(s / Math.max(1e-4, d.pW));
      w = d.span * Math.pow(this.front(t, 0.14), d.fr);
      if (d.head) {
        const headW = d.head * this.front(s / 0.032, 0.8) * (1 - smooth(d.pW * 0.45, d.pW * 0.92, s));
        w = smax(w, headW, 0.026 * d.span);
      }
    } else if (s <= d.end) {
      const t = clamp((s - d.pW) / Math.max(1e-4, d.end - d.pW));
      // Smooth zero-slope apex at s = d.pW (rounded-falcate wingtip) + subtle rounded posterior axillary lobe
      const trail = Math.pow(Math.max(0, 1 - Math.pow(t, 1.34)), d.bk);
      const axil = 0.055 * Math.sin(PI * Math.pow(t, 0.85)) * (1 - smooth(0.78, 1, t));
      w = d.span * clamp(trail + axil, 0, 1);
    } else w = 0;
    const tailEnv = s > d.pW * 0.42 ? tail * smooth(d.pW * 0.42, d.pW * 0.75, s) : 0;
    return smax(w, tailEnv, d.tailW * 1.35);
  }
  /** half perimeter of a section (SL units) – used for isotropic texturing */
  halfPerim(s: number) {
    const h = (this.top(s) + this.bot(s)) / 2;
    const w = this.hw(s);
    return PI * Math.sqrt((h * h + w * w) / 2) + 1e-4;
  }
  normY(s: number, yn: number) {
    return yn >= 0 ? yn * this.top(s) : yn * this.bot(s);
  }
  // ── centreline (supports seahorse-like bending) ───────────────────────────
  private buildCenterline() {
    const K = this.K;
    const bend = this.sp.body.bend;
    const f = bend && bend.length > 1 ? curve(bend) : () => 0;
    this.cx = new Float64Array(K + 1);
    this.cy = new Float64Array(K + 1);
    this.th = new Float64Array(K + 1);
    let x = 0, y = 0;
    for (let i = 0; i <= K; i++) {
      const s = i / K;
      const t = f(s) * DEG;
      this.th[i] = t;
      this.cx[i] = x;
      this.cy[i] = y;
      x += -Math.cos(t) / K;
      y += -Math.sin(t) / K;
    }
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    for (let i = 0; i <= K; i++) {
      mnx = Math.min(mnx, this.cx[i]); mxx = Math.max(mxx, this.cx[i]);
      mny = Math.min(mny, this.cy[i]); mxy = Math.max(mxy, this.cy[i]);
    }
    const ox = (mnx + mxx) / 2, oy = bend ? (mny + mxy) / 2 : 0;
    for (let i = 0; i <= K; i++) { this.cx[i] -= ox; this.cy[i] -= oy; }
  }
  private sample(arr: Float64Array, s: number) {
    const f = clamp(s) * this.K;
    const i = Math.min(this.K - 1, Math.floor(f));
    const t = f - i;
    if (s > 1) return arr[this.K] + (arr[this.K] - arr[this.K - 1]) * (s - 1) * this.K;
    if (s < 0) return arr[0] + (arr[1] - arr[0]) * s * this.K;
    return lerp(arr[i], arr[i + 1], t);
  }
  heading(s: number) {
    return this.sample(this.th, clamp(s));
  }
  /** local (s, y, z) in SL units → object space */
  local(s: number, y: number, z: number, out = new THREE.Vector3()) {
    const L = this.L;
    if (!this.bent) return out.set((0.5 - s) * L, y * L, z * L);
    const t = this.heading(s);
    const nx = -Math.sin(t), ny = Math.cos(t);
    const cx = this.sample(this.cx, s), cy = this.sample(this.cy, s);
    return out.set((cx + nx * y) * L, (cy + ny * y) * L, z * L);
  }
  /** backward tangent and dorsal normal (object space, unit) */
  frame(s: number) {
    if (!this.bent) return BodyModel.STRAIGHT_FRAME;
    const t = this.heading(s);
    return {
      T: new THREE.Vector3(-Math.cos(t), -Math.sin(t), 0),
      N: new THREE.Vector3(-Math.sin(t), Math.cos(t), 0),
    };
  }
  // ── operculum (gill cover) ────────────────────────────────────────────────
  hasOpercle() {
    return this.opercle;
  }
  /**
   * Station where the gill cover meets the shoulder at texture height hN (0 dorsal … 1 ventral).
   * Head length is measured to the hind-most point of the cover, so the margin (plus its soft membrane)
   * reaches HL at mid flank and sweeps forward toward the nape above and the isthmus below.
   */
  opercleS(hN: number): number {
    const o = this.lutOpS;
    if (o) {
      if (hN <= 0) return o[0];
      if (hN >= 1) return o[48];
      const f = hN * 48, i = f | 0;
      return o[i] + (o[i + 1] - o[i]) * (f - i);
    }
    return this.opercleSExact(hN);
  }
  private opercleSExact(hN: number) {
    const hl = this.sp.HL;
    const bow = 1 - Math.pow(Math.sin(PI * clamp((hN - 0.16) / 0.72)), 0.8);
    // below the cheek the branchiostegal membrane runs forward under the head toward the isthmus
    const isth = smooth(0.6, 0.9, hN);
    return hl * (1 - 0.064 * bow - 0.28 * (hN - 0.52) * (hN - 0.52) - 0.27 * isth * isth) - clamp(0.022 * hl, 0.003, 0.007);
  }
  private gillKind(): 'opercle' | 'restricted' | 'pore' | 'slits' | 'none' {
    const sp = this.sp, id = sp.id;
    // jawless fishes have no gill cover at all: seven separate branchial pores (built by oral.ts), whatever the genome says
    if (sp.mouth.kind === 'disc' || /hagfish|lamprey/.test(id)) return 'none';
    if (sp.gill?.kind) return sp.gill.kind;
    if (sp.plan === 'ray' || sp.body.disc || sp.group.startsWith('Rays')) return 'none'; // batoid slits are ventral
    if (sp.skin.kind === 'placoid') return 'slits';
    if (sp.HL <= 0.1) return 'none';
    if (/moray|seahorse|seadragon|pipefish|frogfish|anglerfish/.test(id)) return 'pore';
    if (sp.group.startsWith('Eels') || /eel|goby|mudskipper|puffer|porcupine|trigger|cowfish|boxfish|ocean-sunfish|ratfish/.test(id)) return 'restricted';
    return 'opercle';
  }
  private pecSpanH() {
    const f = this.sp.fins.pec;
    if (!f) return { h: 0.6, dh: 0 };
    const s1 = clamp(f.s, 0.01, 0.98);
    return { h: this.phiAtY(s1, this.normY(s1, f.y)) / PI, dh: (0.7 * f.base * Math.cos(f.splay * DEG)) / this.halfPerim(s1) };
  }
  private makeGills(): GillOpening[] {
    const sp = this.sp, hl = sp.HL, e = sp.eye, pec = sp.fins.pec;
    const kind = this.gillKind();
    if (kind === 'none') return [];
    const sH = clamp(hl, 0.03, 0.9);
    const hwH = this.hw(sH), hp = this.halfPerim(sH);
    const pk = this.pecSpanH();
    if (kind === 'slits') {
      const lay = sp.color.layers?.find((l) => l.k === 'gills') as Extract<Layer, { k: 'gills' }> | undefined;
      const at = lay?.at?.length ? lay.at : [0, 1, 2, 3, 4].map((i) => hl * (0.8 + 0.07 * i));
      const h0 = clamp(lay?.h0 ?? 0.30, 0.22, 0.38);
      // Move the pectoral base behind the branchial basket instead of clipping the slits to fit it.
      const h1 = clamp(Math.max(h0 + 0.38, lay?.h1 ?? 0.79), 0.70, 0.87);
      const gap = at.length > 1 ? (at[at.length - 1] - at[0]) / (at.length - 1) : 0.015;
      const depth = clamp(0.165 * hwH, 0.0048, 0.014), len = Math.min(gap * 0.84, 0.024);
      return at.map((a0, i) => ({
        kind: 'slit' as const, h0: h0 + i * 0.007, h1: h1 - i * 0.008,
        depth, over: 0.0021, thick: 0.0010, arches: 1, amp: 0.44,
        edge: (h: number) => { const v = ((h - h0) / (h1 - h0)) * 2 - 1; return a0 + 0.0032 - 0.0052 * v * v; },
        len: () => len,
      }));
    }
    // the pocket never reaches the orbit or the jaw joint
    const front = Math.max(e.d > 0 ? e.s + 0.8 * e.d : 0, this.jaw ? this.hinge.s + 0.006 : 0) + 0.01;
    if (kind === 'opercle') {
      const edge = (h: number) => this.opercleS(h);
      // the opening starts at the level of the upper orbit margin (posttemporal) and runs down to the isthmus
      const yTop = e.d > 0 ? this.normY(e.s, this.eyeYn) + 0.6 * e.d : 0.6 * this.top(sH);
      const hTop = clamp(this.phiAtY(sH, Math.min(yTop, 0.92 * this.top(sH))) / PI, 0.21, 0.34);
      return [{
        kind: 'opercle', h0: hTop, h1: 0.90, depth: clamp(0.28 * hwH, 0.006, 0.028), over: clamp(0.032 * hl, 0.0048, 0.0095),
        thick: clamp(0.012 * hl, 0.0015, 0.0032), arches: 4, amp: 1.05, edge,
        len: (h: number) => clamp(Math.min(0.38 * hl, edge(h) - front), 0.018, 0.21),
      }];
    }
    const pore = kind === 'pore';
    const axil = pore && !!pec && /frogfish|anglerfish/.test(sp.id); // lophiiform pore: in the pectoral axil
    const organHeight = Math.max(0.85 * (pec?.base ?? 0.03), (this.top(sH) + this.bot(sH)) * 0.23);
    const half = pore ? clamp(0.012 / hp, 0.03, 0.065) : clamp(organHeight / hp, 0.11, 0.20);
    const over = pore ? 0.0015 : clamp(0.016 * hl, 0.002, 0.005);
    let hc = pec ? pk.h - (pore ? 0 : 0.3 * half) : 0.5;
    let sE = hl - over;
    if (/seahorse|seadragon|pipefish/.test(sp.id)) hc = 0.3;
    if (axil && pec) { hc = pk.h + pk.dh + half + 0.02; sE = pec.s + pec.base * 0.6 + 0.02; }
    hc = clamp(hc, 0.2 + half, 0.9 - half);
    const h0 = hc - half, h1 = hc + half, bow = pore ? 0.005 : 0.02 * hl;
    const edge = (h: number) => { const v = ((h - h0) / (h1 - h0)) * 2 - 1; return sE - bow * v * v; };
    return [{
      kind: pore ? 'pore' : 'slit', h0, h1, axil, over, edge,
      depth: pore ? 0.0035 : clamp(0.18 * hwH, 0.004, 0.016), thick: pore ? 0.001 : clamp(0.01 * hl, 0.0014, 0.0026),
      arches: pore ? 0 : 2, amp: pore ? 0.4 : 0.8,
      len: (h: number) => (pore ? 0.014 : clamp(Math.min(0.22 * hl, edge(h) - front), 0.016, 0.2)),
    }];
  }
  /** depth (SL) of the gill chamber under the cover at (s, hN): deepest just in front of the shoulder wall */
  gillDepth(g: GillOpening, s: number, h: number) {
    const v = (h - g.h0) / (g.h1 - g.h0);
    if (v <= 0 || v >= 1) return 0;
    const E = g.edge(h), len = g.len(h);
    if (s >= E || s <= E - len) return 0;
    const wall = Math.min(0.005, 0.3 * len);
    return g.depth * Math.pow(smooth(0, 0.6, (s - (E - len)) / len), 1.3) * (1 - smooth(E - wall, E, s)) * Math.pow(Math.sin(PI * v), 0.6);
  }
  /** 0…1 swing of the gill COVER at (s, hN): hinged in front, free behind, tied down at both ends of the opening */
  gillSwing(g: GillOpening, s: number, h: number) {
    const v = (h - g.h0) / (g.h1 - g.h0);
    if (v <= 0 || v >= 1) return 0;
    const E = g.edge(h), len = g.len(h);
    return g.amp * smooth(0, 0.25, v) * (1 - smooth(0.75, 1, v)) * Math.pow(smooth(E - 1.5 * len, E, Math.min(s, E)), 1.5);
  }
  /** swing of the body skin / chamber floor: follows the cover in front of the pocket, fixed inside it and on the shoulder */
  gillFloor(g: GillOpening, s: number, h: number) {
    const E = g.edge(h);
    if (s >= E) return 0;
    const wall = Math.min(0.005, 0.3 * g.len(h));
    return this.gillSwing(g, s, h) * (1 - smooth(0, 0.25, this.gillDepth(g, s, h) / g.depth)) * (1 - smooth(E - 2 * wall, E - wall, s));
  }
  /** skinning weight of the body loft for the opercular pump */
  gillWeight(s: number, phi: number) {
    if (!this.gills.length || s > this.gS1) return 0;
    const hN = (phi <= PI ? phi : PI2 - phi) / PI;
    let w = 0;
    for (const g of this.gills) w = Math.max(w, this.gillFloor(g, s, hN));
    return w;
  }
  private placePec() {
    const f = this.sp.fins.pec;
    if (!f) return 0;
    let s = f.s;
    const { h, dh } = this.pecSpanH();
    const reach = dh + 0.012;
    // cleithrum + the part of the fin base that leans forward of its origin
    const fwd = 0.35 * f.base * Math.sin(f.splay * DEG) + 0.1 * f.base + 0.007;
    for (const g of this.gills) {
      if (g.axil) continue;
      for (let k = 0; k <= 12; k++) {
        const hh = h - reach + (2 * reach * k) / 12;
        if (hh <= g.h0 || hh >= g.h1) continue;
        const v = (hh - g.h0) / (g.h1 - g.h0);
        s = Math.max(s, g.edge(hh) + g.over * Math.sqrt(Math.sin(PI * v)) + fwd);
      }
    }
    return Math.min(s, 0.9);
  }
  private foilEnv(s: number) {
    if (this.lutReady && !this.hasFoil) return 0;
    const wb = this.sp.body.wbumps;
    if (!wb || wb.length === 0) return 0;
    let foil = 0;
    for (let i = 0; i < wb.length; i++) {
      const item = wb[i], e = item[1];
      if (e > 0.04) {
        const d = (s - item[0]) / (item[2] * 1.15);
        const d2 = d * d;
        const v = Math.exp(-d2 * d2) * smooth(0.002, 0.012, s > 0 ? s : 0);
        if (v > foil) foil = v;
      }
    }
    return foil;
  }
  private bladeAt(s: number) {
    if (s >= 0.07) return 0;
    if (this.lutReady) return this.hasBlade ? 1 - smooth(-0.02, 0.07, s) : 0;
    const ro = this.sp.rostrum;
    return ro && (ro.kind === 'sword' || ro.kind === 'paddle' || ro.kind === 'saw') ? 1 - smooth(-0.02, 0.07, s) : 0;
  }
  // ── cross-section ─────────────────────────────────────────────────────────
  sectionYZ(s: number, phi: number, out?: [number, number]): [number, number] {
    const b = this.sp.body;
    const { flat } = this;
    const kR = this.tipRound(s);
    const ed = kR > 0 && this.ed > 1 ? lerp(this.ed, 1, kR) : this.ed;
    const ev = kR > 0 && this.ev > 1 ? lerp(this.ev, 1, kR) : this.ev;
    const c = Math.cos(phi), sn = Math.sin(phi);
    // lenticular blade edge on flat swords, paddles and saws ahead of the skull
    const blade = this.bladeAt(s);
    const foil = this.foilEnv(s);
    const edLoc = blade === 0 && foil === 0 ? ed : lerp(lerp(ed, 0.56, foil * 0.72), 1.18, blade);
    const evLoc = blade === 0 && foil === 0 ? ev : lerp(lerp(ev, 0.58, foil * 0.72), 1.18, blade);
    const topS = this.top(s), botS = this.bot(s), hwS = this.hw(s);
    const y = c >= 0
      ? topS * (Math.abs(edLoc - 1) < 1e-4 ? c : Math.pow(c, edLoc))
      : -botS * (Math.abs(evLoc - 1) < 1e-4 ? -c : Math.pow(-c, evLoc));
    // lateral width profile: epaxial muscular shoulder fullness + pterygiophore fin-crest taper + ventral keel
    const ez = blade === 0 ? (c >= 0 ? ed : ed + (ev - ed) * 0.7) : lerp(c >= 0 ? ed : lerp(ed, ev, 0.7), 0.86, blade);
    const uSn = sn < 0 ? -sn : sn;
    let wShape = Math.abs(ez - 1) < 1e-4 ? uSn : Math.pow(uSn, ez);
    if (b.disc) {
      // Batoid 3D hydrofoil cross-section: raised central cranial-visceral fuselage sloping via a smooth,
      // strictly monotonic concave fillet into sleek, thin cartilaginous pectoral wings.
      const d = b.disc;
      if (hwS > d.tailW * 1.45) {
        const bodyH = topS + botS;
        const coreFrac = clamp((bodyH * 1.18) / Math.max(0.03, hwS), 0.14, 0.88);
        const wingBlend = smooth(d.tailW * 1.45, d.tailW * 3.2, hwS);
        const hydrofoil = coreFrac * Math.pow(uSn, 0.94) + (1 - coreFrac) * Math.pow(uSn, 5.8);
        wShape = lerp(wShape, hydrofoil, wingBlend);
      }
    } else if (b.sq < 3.2 && blade < 0.95) {
      const bodyK = 1 - blade;
      wShape *= 1 + 0.065 * c * (1 - flat * 0.6) * bodyK;
      const kv = b.keelVentral ?? 0;
      if (kv > 0 && c < 0) wShape *= 1 - kv * 0.38 * Math.pow(-c, 1.4) * bodyK;
      // hydrodynamic pterygiophore ridge compression into dorsal & anal fin bases (eliminates tubby flat backs)
      const crest = b.crest ?? clamp((0.6 - b.W) * 0.58, 0.05, 0.28);
      const ac = c < 0 ? -c : c;
      if (ac > 0.64 && s > 0.14) {
        const ridge = Math.pow((ac - 0.64) / 0.36, 1.55) * (c > 0 ? 1 : 1 - flat * 0.85);
        wShape *= 1 - crest * ridge * smooth(0.14, 0.28, s) * bodyK;
      }
    }
    let w = hwS * wShape;
    if (this.opercle) {
      const hl = this.sp.HL;
      // smooth lateral opercular fullness (mid-flank gill cover, never creasing the midlines)
      const op = smooth(hl * 0.3, hl * 0.82, s) * (1 - smooth(hl * 0.84, hl * 1.22, s));
      w *= 1 + 0.028 * op * sn * sn;
    }
    // cranial relief: inline quick bounds check to skip headForm on the entire trunk & midlines
    if (this.canHeadForm && s <= this.headMaxS && s > 0.003 && uSn >= 0.28) {
      const hf = this.headFormTrig(s, phi, topS, c, uSn);
      if (hf !== 1) w *= hf;
    }
    // gill chamber: the skin under each gill cover is recessed (the cover itself is built by gills.ts)
    if (!this.rawMode && s > this.gS0 && s < this.gS1) {
