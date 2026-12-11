        const tg = tmp.getContext('2d')!;
        const win = (a0: number, a1: number, px: number, horizontal: boolean, cc: string, sf: number) => {
          const span = a1 - a0 + 2 * sf;
          const gr = horizontal ? tg.createLinearGradient((a0 - sf) * px, 0, (a1 + sf) * px, 0) : tg.createLinearGradient(0, (a0 - sf) * px, 0, (a1 + sf) * px);
          const st = Math.min(0.49, sf / span);
          for (let k = 0; k <= 6; k++) {
            const t = k / 6, e = t * t * (3 - 2 * t);
            gr.addColorStop(st * t, `rgba(${cc},${e.toFixed(3)})`);
            gr.addColorStop(1 - st * t, `rgba(${cc},${e.toFixed(3)})`);
          }
          tg.fillStyle = gr;
          tg.fillRect(0, 0, TW, TH / 2);
        };
        win(L.h0, L.h1, TH / 2, false, rgb, soft);
        tg.globalCompositeOperation = 'destination-in';
        win(model.uOf(L.s0), model.uOf(L.s1), TW, true, '0,0,0', softU);
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = (L.a ?? 1) * rgbOf(L.c)[3];
        g.drawImage(tmp, 0, 0);
        g.translate(0, TH); g.scale(1, -1);
        g.drawImage(tmp, 0, 0);
        g.restore();
        break;
      }
      case 'bars': drawBars(L, li); break;
      case 'band': drawBand(L, li); break;
      case 'eyeband': {
        const e = sp.eye;
        drawBars({ k: 'bars', at: [e.s + (L.ds ?? 0)], w: L.w, c: L.c, h0: L.h0 ?? 0, h1: L.h1 ?? 0.78, edge: L.edge, ew: L.ew, slant: L.slant ?? 0.04, rough: 0.0016, a: L.a, soft: L.soft }, li);
        break;
      }
      case 'stripe': {
        const s0 = L.s0 ?? 0, s1 = L.s1 ?? 1, rough = L.rough ?? 0.0008;
        const sd = seed * 7 + li * 101 + 13;
        const thr = L.brk ? (L.brk - 0.5) * 0.9 : -9;
        const col = rgbOf(L.c);
        const N = 150, up: Pt[] = [], dn: Pt[] = [], keep: boolean[] = [];
        const roundEnds = s0 > model.sMin + 0.01 && s1 < 0.99;
        for (let i = 0; i <= N; i++) {
          const t = i / N, s = lerp(s0, s1, t), hs = hp(s);
          const endF = roundEnds ? 0.3 + 0.7 * Math.sqrt(smooth(0, 0.04, t) * smooth(0, 0.04, 1 - t)) : 1;
          const w = (((L.w * (1 - (L.taper ?? 0) * t)) / hs) * 0.5) * endF;
          const ctr = L.h + (L.wob ?? 0) * Math.sin(s * 30) + (rough / hs) * n1(s * 9, sd);
          up.push([s, ctr - w / 2 + (rough / hs) * 0.6 * n1(s * 37, sd + 1)]);
          dn.push([s, ctr + w / 2 + (rough / hs) * 0.6 * n1(s * 37, sd + 2)]);
          keep.push(n1(s * 6, sd + 3) > thr);
        }
        d.fillStyle = css(col);
        if (L.glow) { d.shadowColor = css(col); d.shadowBlur = (6 * TW) / 4096; }
        both(d, () => runs(keep, (i0, i1) => {
          d.beginPath();
          for (let i = i0; i <= i1; i++) d.lineTo(up[i][0], up[i][1]);
          for (let i = i1; i >= i0; i--) d.lineTo(dn[i][0], dn[i][1]);
          d.closePath(); d.fill();
        }));
        flush(L.soft ?? 0.001, (L.a ?? 1) * col[3]);
        break;
      }
      case 'spots': {
        const rv = L.rv ?? 0.4, irr = L.irr ?? 0.35, el = L.el ?? 1, ang = L.ang ?? 0;
        const core = rgbOf(L.c);
        for (const flip of [false, true]) {
          const R = rng(seed + (L.seed ?? 0) + L.n + li * 7 + (flip ? 11731 : 0));
          const pts = place(L.n, L.s0 ?? 0.02, L.s1 ?? 0.99, L.h0 ?? 0, L.h1 ?? 1, L.bias ?? 1, L.even ?? 0.5, R);
          const sz = pts.map(() => L.r * (1 - rv / 2 + R() * rv));
          const shp = pts.map(() => [R(), R(), R(), R(), R(), R()]);
          // a field of spots is a population of pigment islands: each has its own outline, stretch, tilt and density,
          // and a good third of them are two neighbouring islands that have grown together
          const many = L.n > 3 && !L.hole;
          const rwE = (L.rw ?? 1.45) < 1 ? 1 + (L.rw ?? 0) : (L.rw ?? 1.45);
          flank(d, flip, () => pts.forEach(([s, h], i) => {
            const q = shp[i];
            const radius = sz[i] * clamp(hp(s) / hp(0.4), 0.48, 1.12) * (many ? 0.8 + 0.45 * q[1] * q[1] : 1);
            const elI = many ? el * (0.8 + 0.5 * q[3]) : el, angI = many ? ang + (q[4] - 0.5) * 1.4 : ang, irrI = many ? Math.max(irr, 0.5) : irr;
            if (L.ring) { d.fillStyle = L.ring; blob(d, s, h, radius * rwE, irrI * 0.7, elI, angI, q); d.fill(); }
            if (L.hole) { d.globalCompositeOperation = 'destination-out'; d.fillStyle = '#000'; } else d.fillStyle = css(core);
            if (many) d.globalAlpha = 0.6 + 0.4 * q[5];
            blob(d, s, h, radius, irrI, elI, angI, q); d.fill();
            if (many && !L.ring && q[0] < 0.34) {
              const a = q[2] * 6.283, hs = hp(s);
              blob(d, s + Math.cos(a) * radius * 0.95, h + (Math.sin(a) * radius * 0.95) / hs, radius * (0.45 + 0.3 * q[4]), irrI, elI, angI + 1, [q[5], q[4], q[3], q[2], q[1], q[0]]);
              d.fill();
            }
            d.globalAlpha = 1;
            d.globalCompositeOperation = 'source-over';
          }));
        }
        flush(Math.max(L.soft ?? 0, Math.min(0.003, L.r * (L.n > 3 ? 0.24 : 0.16))), (L.a ?? 1) * (L.hole ? 1 : core[3]), 'source-over', L.hole ? 0.08 : 0.24);
        break;
      }
      case 'lattice': {
        const col = rgbOf(L.c);
        for (const flip of [false, true]) {
          const R = rng(seed * 67 + (L.seed ?? 0) * 1117 + li * 47 + (flip ? 20117 : 0));
          flank(d, flip, () => {
            d.fillStyle = css(col);
            for (let row = 0; row < L.rows; row++) for (let column = 0; column < L.cols; column++) {
              if (R() < (L.skip ?? 0.1)) continue;
              const gapS = (L.s1 - L.s0) / L.cols, gapH = (L.h1 - L.h0) / L.rows;
              const j = L.jitter ?? 0.2;
              const s = L.s0 + (column + 0.5 + (row % 2) * 0.17 + (R() - 0.5) * j) * gapS;
              const h = L.h0 + (row + 0.5 + (R() - 0.5) * j) * gapH;
              if (s > L.s1 || h > L.h1) continue;
              const sz = L.r * (0.7 + 0.55 * R()) * Math.sqrt(clamp(hp(s) / hp(0.45), 0.35, 1.25));
              blob(d, s, h, sz, 0.18 + R() * 0.27, 0.85 + R() * 0.35, 0, [R(), R(), R(), R(), R(), R()]);
              d.fill();
            }
          });
        }
        flush(L.soft ?? 0.0007, (L.a ?? 1) * col[3]);
        break;
      }
      case 'blotch': {
        const R = rng(seed + (L.seed ?? 0) + L.n + li * 7);
        const pts = place(L.n, L.s0 ?? 0.02, L.s1 ?? 0.99, L.h0 ?? 0, L.h1 ?? 1, 1, 0.3, R);
        const sub = pts.map(() => Array.from({ length: 7 }, () => [R() - 0.5, R() - 0.5, 0.45 + R() * 0.5, R(), R(), R(), R(), R(), R()]));
        const col = rgbOf(L.c);
        d.fillStyle = css(col);
        both(d, () => pts.forEach(([s, h], i) => {
          for (const q of sub[i]) { blob(d, s + q[0] * L.r * 1.4, h + (q[1] * L.r * 1.4) / hp(s), L.r * q[2], 0.7, 1, 0, q.slice(3)); d.fill(); }
        }));
        flush(L.soft ?? Math.max(0.0016, L.r * 0.12), (L.a ?? 1) * col[3]);
        break;
      }
      case 'reticulate': {
        // snakeskin / mosaic net: irregular cell outlines, drawn in pixel space for even stroke width
        const r2 = rng(seed + (L.seed ?? 0) + 913);
        const s0 = L.s0 ?? 0.2, s1 = L.s1 ?? 0.98, h0 = L.h0 ?? 0.08, h1 = L.h1 ?? 0.8;
        const ds = (s1 - s0) / L.n;
        const cells: [number, number][] = [];
        for (let sc0 = s0 + ds / 2; sc0 < s1; sc0 += ds) {
          const dh = ds / hp(sc0);
          for (let hc = h0 + dh / 2; hc < h1; hc += dh) cells.push([sc0 + (r2() - 0.5) * ds * 0.45, hc + (r2() - 0.5) * dh * 0.45]);
        }
        const col = rgbOf(L.c);
        d.save();
        d.setTransform(1, 0, 0, 1, 0, 0);
        d.strokeStyle = css(col);
        d.lineJoin = 'round';
        d.lineWidth = Math.max(1, (L.w ?? 0.003) * TW * 0.72);
        d.beginPath();
        for (const [sc0, hc] of cells) {
          const al = smooth(s0, s0 + 0.05, sc0) * (1 - smooth(s1 - 0.05, s1, sc0)) * smooth(h0, h0 + 0.06, hc) * (1 - smooth(h1 - 0.12, h1, hc));
          if (al < 0.25) continue;
          const hs = hp(sc0), cx = model.uOf(sc0) * TW, cy = hc * (TH * 0.5);
          const rx = (ds * 0.47 / spanS) * TW, ry = (ds * 0.47 / hs) * (TH * 0.5);
          d.moveTo(cx + rx, cy);
          d.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          d.moveTo(cx + rx, TH - cy);
          d.ellipse(cx, TH - cy, rx, ry, 0, 0, Math.PI * 2);
        }
        d.stroke();
        d.restore();
        flush(L.soft ?? 0.0007, (L.a ?? 1) * col[3]);
        break;
      }
      case 'scaleFill': {
        // a pigment spot in the centre of every scale (parrotfishes, some wrasses) – on the shader's lattice
        const { n, rows } = lattice;
        const dx = 1 / n, dh = 1 / rows, rr = L.r ?? 0.34;
        const col = rgbOf(L.c);
        const R = rng(seed + 4411);
        d.save();
        d.setTransform(1, 0, 0, 1, 0, 0);
        d.fillStyle = css(col);
        for (const flip of [false, true]) {
          for (let i = Math.floor(n * Math.max(L.s0 ?? 0, sp.HL * 0.9)); i < n; i++) {
            for (let j = 0; j < rows; j++) {
              const sc0 = (i + 0.5 + (j % 2) * 0.5) * dx, hc = (j + 0.5) * dh;
              if (hc < (L.h0 ?? 0.04) || hc > (L.h1 ?? 0.9) || sc0 > 0.995) continue;
              const yy = hc * (TH / 2), k = 0.75 + 0.5 * R();
              d.globalAlpha = 0.6 + 0.4 * R();
              d.beginPath();
              d.ellipse(model.uOf(sc0 - dx * 0.06) * TW, flip ? TH - yy : yy, ((dx * rr * k) / spanS) * TW, dh * rr * 1.1 * k * (TH / 2), 0, 0, Math.PI * 2);
              d.fill();
            }
          }
        }
        d.restore();
        flush(0.0005, (L.a ?? 0.85) * col[3], 'source-over', 0.1);
        break;
      }
      case 'flow': {
        const col = rgbOf(L.c), R = rng(seed * 53 + li * 97 + (L.seed ?? 0) * 1009);
        const hEye = sp.eye.d ? model.phiAtY(sp.eye.s, model.normY(sp.eye.s, model.eyeYn)) / Math.PI : 0.4;
        d.fillStyle = css(col);
        for (let i = 0; i < L.n; i++) {
          const hb = lerp(L.h0, L.h1, (i + 0.5) / L.n);
          // Neighbouring pigment streamlines share an underlying flow. Independent phases would cross into a web.
          const phase = i * 0.24 + R() * 0.25, freq = L.freq * (0.96 + R() * 0.06);
          const offset = (R() - 0.5) * (L.h1 - L.h0) / L.n * 0.2;
          const start = L.s0 + R() * 0.035, end = L.s1 - R() * 0.035;
          const pts: Pt[] = [];
          for (let k = 0; k <= 145; k++) {
            const t = k / 145, s = lerp(start, end, t);
            const wave = Math.sin(s * freq + phase) * 0.67 + Math.sin(s * freq * 1.95 + phase * 1.3) * 0.16;
            const meander = n1(s * 6.5 + i * 0.23, seed * 29 + li) * 0.12;
            let h = hb + offset + (L.slant ?? 0) * (s - 0.5) + L.amp * (wave + meander);
            if (sp.eye.d && s < sp.HL + 0.1) {
              const eyeX = (s - sp.eye.s) / Math.max(0.035, sp.eye.d * 2.2);
              const eyeY = (hb - hEye) / 0.2;
              h += Math.sign(eyeY || 1) * 0.033 * Math.exp(-2.8 * eyeX * eyeX - eyeY * eyeY);
            }
            pts.push([s, clamp(h, 0.005, 0.995)]);
          }
          both(d, () => { ribbon(d, pts, L.w * (0.72 + R() * 0.42), hp, 0, true); d.fill(); });
        }
        flush(L.soft ?? 0.0006, (L.a ?? 1) * col[3]);
        break;
      }
      case 'waves': {
        const col = rgbOf(L.c), rough = L.rough ?? 0.0012, sd = seed * 7 + li * 53;
        d.strokeStyle = css(col);
        d.lineCap = 'round';
        if (L.vertical) {
          both(d, () => {
            d.lineWidth = L.w * 0.25;
            const h0 = L.h0 ?? 0.04, h1 = L.h1 ?? 0.96, s0 = L.s0 ?? 0, s1 = L.s1 ?? 1;
            for (let i = 0; i < L.n; i++) {
              const sb = s0 + (s1 - s0) * ((i + 0.5) / L.n);
              d.beginPath();
              for (let k = 0; k <= 80; k++) {
                const h = h0 + (h1 - h0) * (k / 80);
                const sx = sb + L.amp * 0.02 * Math.sin(h * L.freq + i * 1.7) + (L.slant ?? 0) * (h - 0.5) + rough * n1(h * 8 + i * 3.1, sd);
                if (k === 0) d.moveTo(sx, h); else d.lineTo(sx, h);
              }
              d.stroke();
            }
          });
        } else {
          both(d, () => {
            const h0 = L.h0 ?? 0.02, h1 = L.h1 ?? 0.98, s0 = L.s0 ?? 0, s1 = L.s1 ?? 1;
            for (let i = 0; i < L.n; i++) {
              const hb = h0 + (h1 - h0) * ((i + 0.5) / L.n);
              for (let k = 0; k < 120; k++) {
                const sA = s0 + (s1 - s0) * (k / 120), sB = s0 + (s1 - s0) * ((k + 1) / 120);
                const hA = hb + (L.amp * Math.sin(sA * L.freq + i * 1.7)) / hp(sA) * 0.1 + (L.slant ?? 0) * (sA - 0.5) + (rough / hp(sA)) * n1(sA * 11 + i * 2.3, sd);
                const hB = hb + (L.amp * Math.sin(sB * L.freq + i * 1.7)) / hp(sB) * 0.1 + (L.slant ?? 0) * (sB - 0.5) + (rough / hp(sB)) * n1(sB * 11 + i * 2.3, sd);
                d.lineWidth = (L.w / hp(sA)) * 0.5;
                d.beginPath(); d.moveTo(sA, hA); d.lineTo(sB, hB); d.stroke();
              }
            }
          });
        }
        flush(L.soft ?? 0.0008, (L.a ?? 1) * col[3]);
        break;
      }
      case 'mottle':
      case 'vermic': {
        const col = rgbOf(L.c), sd = seed * 13 + (L.seed ?? 0) * 7 + li * 211;
        const [kx, ky] = L.st ?? [1, 1];
        const W0 = Math.round(clamp((spanS / L.sc) * (L.k === 'vermic' ? 24 : 16), 108, 192));
        const invSc = 1 / L.sc, sxK = invSc * kx, syK = invSc * ky;
        if (L.k === 'mottle') {
          const th = L.th ?? 0.55, sf = L.soft ?? 0.06;
          fieldOnto(W0, (s, y) => {
            const x = s * sxK, yy = y * syK;
            const wx = vnoise(x + 3.1, yy + 7.7, sd) - 0.5, wy = vnoise(x + 11.3, yy + 2.9, sd + 1) - 0.5;
            return smooth(th - sf, th + sf, fbm(x + wx * 1.7, yy + wy * 1.7, sd + 2, 2));
          }, L.s0 ?? model.sMin, L.s1 ?? 1, L.h0 ?? 0, L.h1 ?? 1);
        } else {
          const w = L.w ?? 0.05;
          fieldOnto(W0, (s, y) => {
            const x = s * sxK, yy = y * syK;
            const wx = vnoise(x + 5.3, yy + 1.1, sd) - 0.5, wy = vnoise(x + 2.2, yy + 8.4, sd + 1) - 0.5;
            return 1 - smooth(w * 0.5, w, Math.abs(fbm(x + wx * 1.3, yy + wy * 1.3, sd + 2, 2) - 0.5));
          }, L.s0 ?? model.sMin, L.s1 ?? 1, L.h0 ?? 0, L.h1 ?? 1);
        }
        tint(col);
        flush(0.0004, (L.a ?? 1) * col[3]);
        break;
      }
      case 'line': {
        const col = rgbOf(L.c);
        const pts = crm(pairs(L.p), false, 12);
        d.fillStyle = css(col);
        both(d, () => { ribbon(d, pts, L.w, hp, L.taper ?? 0); d.fill(); });
        flush(L.soft ?? 0.0008, (L.a ?? 1) * col[3]);
        break;
      }
      case 'patch': {
        const col = rgbOf(L.c), rough = L.rough ?? 0.002, sd = seed * 7 + li * 71;
        const pts = crm(pairs(L.p), true, 14).map(([s, h], i, arr) => {
          const t = i / arr.length;
          return [s + rough * n1(t * 23, sd), h + (rough / hp(s)) * n1(t * 23, sd + 5)] as Pt;
        });
        d.fillStyle = css(col);
        both(d, () => { d.beginPath(); pts.forEach(([s, h], k) => (k ? d.lineTo(s, h) : d.moveTo(s, h))); d.closePath(); d.fill(); });
        flush(L.soft ?? 0.0015, (L.a ?? 1) * col[3]);
        break;
      }
      case 'row': {
        const col = rgbOf(L.c), R = rng(seed + li * 17);
        const s0 = L.s0 ?? 0.15, s1 = L.s1 ?? 0.9;
        const shp = Array.from({ length: L.n }, () => [R(), R(), R(), R(), R(), R()]);
        if (L.glow) { d.shadowColor = css(col); d.shadowBlur = (8 * TW) / 4096; }
        both(d, () => {
          for (let i = 0; i < L.n; i++) {
            const s = s0 + (s1 - s0) * (i / Math.max(1, L.n - 1));
            if (L.ring) { d.fillStyle = L.ring; blob(d, s, L.h, L.r * 1.5, 0.2, 1, 0, shp[i]); d.fill(); }
            d.fillStyle = css(col);
            blob(d, s, L.h, L.r, 0.25, 1, 0, shp[i]); d.fill();
          }
        });
        flush(L.soft ?? 0.0005, (L.a ?? 1) * col[3]);
        break;
      }
      case 'gills': {
        if (model.gills.length) break; // real slits with moving septal flaps are built by gills.ts
        d.strokeStyle = L.c;
        both(d, () => {
          for (const at of L.at) {
            d.lineWidth = 0.0025;
            d.beginPath();
            d.moveTo(at, L.h0 ?? 0.38);
            d.quadraticCurveTo(at - 0.006, ((L.h0 ?? 0.38) + (L.h1 ?? 0.72)) / 2, at + 0.002, L.h1 ?? 0.72);
            d.stroke();
          }
        });
        flush(0.0006, 1, 'source-over', 0);
        break;
      }
      case 'lateral': {
        const col = rgbOf(L.c);
        const pts: Pt[] = [];
        for (let k = 0; k <= 60; k++) pts.push([sp.HL * 0.9 + (1 - sp.HL * 0.9) * (k / 60), (L.h ?? 0.32) + 0.12 * Math.pow(k / 60, 1.3)]);
        d.fillStyle = css(col);
        both(d, () => { ribbon(d, pts, (L.w ?? 0.006) * 0.6, hp, 0.45); d.fill(); });
        flush(0.0008, (L.a ?? 1) * col[3]);
        break;
      }
      case 'photo': {
        const col = rgbOf(L.c);
        d.fillStyle = css(col);
        d.shadowColor = css(col); d.shadowBlur = (8 * TW) / 4096;
        const shp = [0.1, 0.4, 0.7, 0.2, 0.5, 0.3];
        both(d, () => {
          for (let i = 0; i < L.n; i++) {
            const s = (L.s0 ?? 0.15) + ((L.s1 ?? 0.9) - (L.s0 ?? 0.15)) * (i / Math.max(1, L.n - 1));
            blob(d, s, L.h, L.r ?? 0.006, 0.1, 1, 0, shp); d.fill();
          }
        });
        flush(0, 1, 'source-over', 0);
        break;
      }
      case 'scaleEdge':
        break; // pigmented scale margins are drawn per pixel by the shader, exactly on the scale relief
    }
  }
  // ── flatfishes: the blind side is a pale, unpigmented skin ───────────────
  if (sp.plan === 'flatR' || sp.plan === 'flatL') {
    // eyes.ts seats flatR eyes on the φ < π flank and flatL eyes on φ > π; the φ < π flank is the lower canvas half (flipY)
    const eyedRight = sp.plan === 'flatR';
    const y0 = eyedRight ? 0 : TH / 2;
    const B = rgbOf(c.blind ?? '#f1eee7');
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = css(B);
    g.fillRect(0, y0, TW, TH / 2);
    const cx = model.uOf(0.3) * TW, cy = y0 + TH / 4;
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, TW * 0.2);
    rg.addColorStop(0, 'rgba(222,186,176,0.32)'); rg.addColorStop(1, 'rgba(222,186,176,0)');
    g.fillStyle = rg;
    g.fillRect(0, y0, TW, TH / 2);
    g.restore();
  }
  // ── subtle asymmetric watercolor pigment specks (broad blooms, hue glazing & cold-press granulation run in 0ms on the GPU) ──
  {
    const placoid = sp.skin.kind === 'placoid';
    const dens = (c.trans ? 0.3 : 1) * (placoid ? 0.45 : 1) * (sp.plan === 'ray' ? 0.6 : 1);
    const nM = Math.round(64 * dens);
    const nI = Math.round(36 * dens);
    for (const flip of [false, true]) {
      const R = rng((seed * 9173 + (flip ? 77003 : 0) + 31) >>> 0 || 1);
      flank(g, flip, () => {
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = 'rgba(54,48,58,0.16)';
        g.beginPath();
        for (let i = 0; i < nM; i++) {
          const s = lerp(model.sMin + 0.02, 0.98, R()), h = Math.pow(R(), 1.9) * 0.72 + 0.01;
          const rx = (0.0014 + 0.0028 * R()) * (placoid ? 0.75 : 1);
          const ry = Math.min(rx / hp(s), 0.08);
          g.moveTo(s + rx, h);
          g.ellipse(s, h, rx, ry, 0, 0, Math.PI * 2);
        }
        g.fill();
        g.globalCompositeOperation = 'screen';
        g.fillStyle = 'rgba(248,242,230,0.14)';
        g.beginPath();
        for (let i = 0; i < nI; i++) {
          const s = lerp(model.sMin + 0.03, 0.97, R()), h = 0.36 + 0.56 * Math.sqrt(R());
          const rx = 0.0015 + 0.0026 * R();
          const ry = Math.min(rx / hp(s), 0.06);
          g.moveTo(s + rx, h);
          g.ellipse(s, h, rx, ry, 0, 0, Math.PI * 2);
        }
        g.fill();
        g.globalCompositeOperation = 'source-over';
      });
    }
  }
  // ── batoids: nostrils, nasal curtain, mouth and gill slits on the underside ──
  const face = rayFace(model);
  if (face.mouth.length || face.slits.length || face.nares.length) {
    both(g, () => {
      if (face.curtain.length) {
        g.fillStyle = 'rgba(255,255,255,0.1)';
        g.beginPath(); face.curtain.forEach(([s, h], k) => (k ? g.lineTo(s, h) : g.moveTo(s, h))); g.closePath(); g.fill();
        g.fillStyle = 'rgba(70,52,52,0.4)';
        ribbon(g, face.curtain.slice(2), 0.0016, hp); g.fill();
      }
      for (const o of face.nares) {
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.beginPath(); o.forEach(([s, h], k) => (k ? g.lineTo(s + 0.001, h) : g.moveTo(s + 0.001, h))); g.closePath(); g.fill();
        g.fillStyle = 'rgba(38,24,26,0.78)';
        g.beginPath(); o.forEach(([s, h], k) => (k ? g.lineTo(s, h) : g.moveTo(s, h))); g.closePath(); g.fill();
      }
      if (face.mouth.length) {
        g.fillStyle = 'rgba(205,160,160,0.35)';
        ribbon(g, face.mouth.map(([s, h]) => [s + 0.0028, h] as Pt), 0.0042, hp, 0.4); g.fill();
        g.fillStyle = 'rgba(34,18,20,0.88)';
        ribbon(g, face.mouth, 0.0024, hp, 0.55); g.fill();
      }
      for (const sl of face.slits) {
        g.fillStyle = 'rgba(255,255,255,0.12)';
        ribbon(g, sl.map(([s, h]) => [s - 0.0016, h] as Pt), 0.0022, hp, 0.3); g.fill();
        g.fillStyle = 'rgba(52,34,36,0.6)';
        ribbon(g, sl, 0.0016, hp, 0.3); g.fill();
      }
    });
  }
  // ── anatomy of the head, painted where the geometry puts it ───────────────
  const lm = landmarks(model);
  const dot = (s: number, h: number, r: number) => {
    const rh = r / hp(s);
    g.beginPath();
    g.ellipse(s, h, r, Math.min(rh, 0.5), 0, 0, Math.PI * 2);
  };
  const path = (pts: Pt[], ds = 0, dh = 0) => {
    g.beginPath();
    pts.forEach(([s, h], k) => (k ? g.lineTo(s + ds, h + dh) : g.moveTo(s + ds, h + dh)));
  };
  const scaledTrunk = sp.skin.scales > 0 && ['cycloid', 'ctenoid', 'ganoid'].includes(sp.skin.kind);
  // Delicate botanical-illustration dip-pen & wash lines for cranial landmarks (opercle, preopercle, nares, lateral line)
  both(g, () => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const line of lm.gsh) {
      g.strokeStyle = 'rgba(32,20,26,0.14)'; g.lineWidth = 0.009;
      path(line, 0.0022); g.stroke();
      g.strokeStyle = 'rgba(28,22,34,0.34)'; g.lineWidth = 0.0028;
      path(line, 0.0018); g.stroke();
    }
    if (lm.preop.length > 2) {
      g.strokeStyle = 'rgba(30,26,38,0.22)'; g.lineWidth = 0.0022;
      path(lm.preop, -0.001); g.stroke();
      g.strokeStyle = 'rgba(255,250,240,0.14)'; g.lineWidth = 0.0028;
      path(lm.preop, -0.0034); g.stroke();
    }
    if (lm.oper.length > 2) {
      g.strokeStyle = 'rgba(26,22,36,0.30)'; g.lineWidth = 0.0024;
      path(lm.oper, 0.0005); g.stroke();
    }
    if (lm.maxUp.length > 2) {
      g.strokeStyle = 'rgba(32,26,36,0.20)'; g.lineWidth = 0.0018;
      path(lm.maxUp); g.stroke();
    }
    for (const [sn, hn, rr] of lm.nares) {
      g.fillStyle = 'rgba(24,20,28,0.48)';
      dot(sn, hn, rr * 0.9); g.fill();
      g.strokeStyle = 'rgba(255,248,236,0.22)'; g.lineWidth = 0.0012;
      dot(sn - rr * 0.18, hn, rr * 1.15); g.stroke();
    }
    // Delicate dotted lateral-line watercolor-ink trace on unscaled fishes
    if (!scaledTrunk && !c.layers?.some((l) => l.k === 'lateral')) {
      g.fillStyle = 'rgba(28,26,38,0.14)';
      g.beginPath();
      for (let i = 0; i < lm.lat.length; i += 2) {
        const [s, h] = lm.lat[i];
        const rh = Math.min(0.0011 / hp(s), 0.05);
        g.moveTo(s + 0.0011, h);
        g.ellipse(s, h, 0.0011, rh, 0, 0, Math.PI * 2);
      }
      g.fill();
    }
  });
  // living watercolor wash over the head (skull roof glaze, orbital shadow, pearlescent opercle, rose gill blush, lips)
  paintHeadTone(g, model, seed, TW, TH);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  return { tex, canvas: cv };
}
let _neutralBump: THREE.DataTexture | null = null;
/** Lightweight neutral placeholder — watercolor texture, paper tooth & scale brushwork run procedurally on the GPU. */
export function paintBump(_model: BodyModel, _seed: number) {
  if (!_neutralBump) {
    _neutralBump = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    _neutralBump.colorSpace = THREE.NoColorSpace;
    _neutralBump.needsUpdate = true;
    (_neutralBump as unknown as { shared?: boolean; sharedId?: string }).shared = true;
    (_neutralBump as unknown as { shared?: boolean; sharedId?: string }).sharedId = 'neutralBump';
  }
  return _neutralBump;
}
