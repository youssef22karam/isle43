		this._shoreRef = { x: fx + ( data.offsetX || 0 ), z: fz + ( data.offsetZ || 0 ) };
	}
	// The open sea's trains at a place, over still water this deep: out.h height, out.gx / out.gz slope. A
	// Gerstner train moves water sideways, so the parcel standing at ( x, z ) rests somewhere else: found by a
	// few fixed-point steps. Term for term the shaders' seaDisplace / seaSurface.
	_seaAt( x, z, depth, out ) {
		const W = this.wave, att = this._att;
		let sumA = 0;
		for ( let i = 0; i < SEA_N; i ++ ) { att[ i ] = sstep( 0, SEA_WAVES[ i ].shoalDepth, depth ); sumA += W.a[ i ] * att[ i ]; }
		const lim = Math.min( 1, SEA_TROUGH_SHARE * Math.max( depth, 0 ) / ( sumA + 1e-3 ) );
		out.h = out.gx = out.gz = 0;
		if ( lim <= 0 || sumA <= 1e-6 ) return out;
		let px = x, pz = z;
		for ( let it = 0; it < 3; it ++ ) {
			let dx = 0, dz = 0;
			for ( let i = 0; i < SEA_N; i ++ ) {
				const s = Math.sin( W.kx[ i ] * px + W.kz[ i ] * pz + W.ph[ i ] ) * W.ck[ i ] * att[ i ];
				dx -= W.kx[ i ] * s;
				dz -= W.kz[ i ] * s;
			}
			px = x - dx * lim;
			pz = z - dz * lim;
		}
		let h = 0, hx = 0, hz = 0, sxx = 0, szz = 0, sxz = 0;
		for ( let i = 0; i < SEA_N; i ++ ) {
			const kx = W.kx[ i ], kz = W.kz[ i ], th = kx * px + kz * pz + W.ph[ i ], sn = Math.sin( th ), cs = Math.cos( th );
			const a = W.a[ i ] * att[ i ], q = W.ck[ i ] * cs * att[ i ];
			h += a * cs;
			hx -= kx * a * sn;
			hz -= kz * a * sn;
			sxx += kx * kx * q;
			szz += kz * kz * q;
			sxz += kx * kz * q;
		}
		hx *= lim; hz *= lim; sxx *= lim; szz *= lim; sxz *= lim;
		const jac = Math.max( ( 1 - sxx ) * ( 1 - szz ) - sxz * sxz, 0.2 );
		out.h = h * lim;
		out.gx = ( hx * ( 1 - szz ) + hz * sxz ) / jac;
		out.gz = ( hz * ( 1 - sxx ) + hx * sxz ) / jac;
		return out;
	}
	// Tidewater's shore wave at a place (the shaders' shoreWave): out.h height, out.g its slope along the wave's
	// heading ( out.dx, out.dz ). The water shown at a fixed point is the parcel resting a little up-wave of it.
	_shoreAt( x, z, depth, out ) {
		out.h = out.g = 0;
		const f = this.shoreField, SH = this.shoreState;
		if ( ! f || depth >= SHORE.deep || depth <= - 0.25 || SH.enabled.value <= 0 ) return out;
		const sh = sampleShoreField( f, x, z, this._sh );
		if ( ! sh.valid || sh.exposure <= 1e-4 ) return out;
		const env = ( 1 - sstep( 10, SHORE.deep, depth ) ) * sstep( - 0.25, 0.05, depth ) * clamp( sh.exposure * 1.4, 0, 1 ) * SH.enabled.value;
		if ( env <= 0 ) return out;
		const data = this.data, dx = sh.dx / sh.exposure, dz = sh.dz / sh.exposure, P = this._shoreP;
		const along = ( x + wrapS( data.offsetX || 0 ) ) * - Math.sin( this.swellAngle ) + ( z + wrapS( data.offsetZ || 0 ) ) * Math.cos( this.swellAngle );
		const lam = Math.sqrt( clamp( depth, 0.3, 25 ) * GRAV ) * P;
		const s = this._phi - sh.T / P + shoreWobble( along );
		const m = Math.floor( s + 0.5 ), u = s - m;
		const S = this._surf || ( this._surf = {} );
		S.amplitude = this.surfAmp || 0; S.variation = SH.variation.value; S.gamma = clamp( SH.gamma.value, 0.3, 1.5 ); S.breakSpan = SH.breakSpan.value;
		const A0 = shoreWaveAmp( m, along, S ), An = shoreWaveAmp( m + Math.sign( u ), along, S );
		const A = A0 + ( An - A0 ) * sstep( 0.32, 0.5, Math.abs( u ) ) * 0.5;
		// the depth under the wave's crest sets its breaking state
		const level = G.seaLevel.value || 0;
		const dc = level - data.heightAt( x + dx * u * lam, z + dz * u * lam );
		const dB = dc + ( depth - dc ) * sstep( 0.3, 0.5, Math.abs( u ) );
		const B = shoreBreak( A, dB, S, this._brk ), curl = SH.curl.value, p0 = this._p0, p1 = this._p1;
		const at = ( uu ) => { shoreProfile( uu, lam, B, curl, p0 ); return shoreProfile( uu + p0.x * env / lam, lam, B, curl, p1 ).y * env; };
		const e = 0.5, h0 = at( u );
		out.h = h0;
		out.g = clamp( ( at( u - e / lam ) - h0 ) / e, - 1.5, 1.5 );
		out.dx = dx;
		out.dz = dz;
		return out;
	}
	// The water's surface at a local place: its height, its unit normal's x and z, the still level and the depth
	// of water there. Term for term what the vertex shader draws (SheetMaterial.js / WaveWGSL.js): the open sea's
	// trains and the shore wave on the sea, fresh water's small swell on lakes, rivers and marshes, and the
	// hand-over between the two where a river runs into the sea.
	surfaceAt( x, z, out = {} ) {
		const data = this.data, w = sampleWeights( data, x, z, this._w );
		const level = w.w > 0.5 ? levelAt( data, x, z ) : ( G.seaLevel.value || 0 );
		const depth = level - data.heightAt( x, z );
		const fresh = sstep( 0, 0.5, w.w );
		let h = 0, gx = 0, gz = 0;
		if ( fresh > 0 ) {
			const D = STILL.disp, sum = Math.max( w.lake + w.river + w.swamp, 1e-3 );
			const still = 1 + ( ( w.lake * D.lake + w.river * D.river + w.swamp * D.swamp ) / sum - 1 ) * w.w;
			const amp = ( SHOAL_MIN + ( 1 - SHOAL_MIN ) * sstep( SHOAL_FROM, SHOAL_DEEP, depth ) ) * still * fresh;
			for ( const s of this.swell ) {
				const ph = x * s.kx + z * s.kz + s.phase, c = s.amp * Math.cos( ph ) * amp;
				h += s.amp * Math.sin( ph ) * amp;
				gx += c * s.kx;
				gz += c * s.kz;
			}
		}
		if ( fresh < 1 ) {
			const seaK = 1 - fresh, sea = this._seaAt( x, z, depth, this._sea ), shore = this._shoreAt( x, z, depth, this._shr );
			// no trough goes through the bed (the shaders' seaTroughFloor) ...
			let hs = Math.max( sea.h + shore.h, - Math.max( depth, 0 ) * ( 4 + ( 0.8 - 4 ) * sstep( 0.6, 1.6, depth ) ) );
			// ... and where the backwash draws the sea off the lower beach face, the swash film is the surface
			if ( depth > 0 ) {
				const front = 0.35 + depth / SHORE.beachSlope;
				hs = Math.max( hs, - depth + Math.min( front * 0.08, Math.max( front - 0.1, 0 ) * SHORE.beachSlope * 0.22 + 0.03 ) );
			}
			h += hs * seaK;
			gx += ( sea.gx + shore.g * shore.dx ) * seaK;
			gz += ( sea.gz + shore.g * shore.dz ) * seaK;
		}
		const inv = 1 / Math.hypot( gx, 1, gz );
		out.height = level + h;
		out.nx = - gx * inv;
		out.nz = - gz * inv;
		out.level = level;
		out.depth = depth;
		return out;
	}
	// Each frame, after the camera has moved: the waves run on, the sea sheet follows the eye, and the water over
	// the eye is worked out. Returns { wet, under, surface, level, depth, lake, river, swamp, w } and writes the
	// frame's murk fields.
	update( dt, camera ) {
		const data = this.data, cam = camera.position, eye = this.eye;
		this._refVX = cam.x + ( data.offsetX || 0 );
		this._refVZ = cam.z + ( data.offsetZ || 0 );
		this._trackShore( cam.x, cam.z );
		this._advance( dt );
		const seaLevel = G.seaLevel.value || 0;
		this.sea.position.set( cam.x, seaLevel, cam.z );
		// the beach stand-in stays under the eye: it is lifted less when the eye is close to the sand
		this.params.fields.mesh.value.w = clamp( 0.6 * ( cam.y - data.heightAt( cam.x, cam.z ) ), 0.06, BEACH_LIFT );
		// ---- whose water is over the eye, where is its surface, and is the eye under it?
		sampleWeights( data, cam.x, cam.z, eye );
		const s = this.surfaceAt( cam.x, cam.z, this._s );
		eye.level = s.level;
		eye.surface = s.height;
		eye.wet = s.depth > 0;
		// a few centimetres of give, so an eye right at the surface does not flicker between the two states
		eye.under = eye.wet && cam.y < eye.surface + ( eye.under ? 0.04 : - 0.04 );
		eye.depth = eye.under ? Math.max( 0, eye.surface - cam.y ) : 0;
		// ---- the murk of that water, by the same weights; its distances from the kelp radius
		const F = FrameUniforms.fields;
		const night = G.night.value || 0;
		const day = Math.max( 0.14, 1 - night * 0.84 ); // the kelp world's own day factor
		const k = eye.w / Math.max( eye.lake + eye.river + eye.swamp, 1e-3 );
		const of = ( T, i ) => T.sea[ i ] * ( 1 - eye.w ) + ( eye.lake * T.lake[ i ] + eye.river * T.river[ i ] + eye.swamp * T.swamp[ i ] ) * k;
		// daylight dies with depth: the water darkens as the eye goes down
		const dim = day * ( 0.34 + 0.66 * Math.exp( - eye.depth * 0.05 ) );
		F.murkColor.value.setRGB( of( MURK, 0 ) * dim, of( MURK, 1 ) * dim, of( MURK, 2 ) * dim );
		F.murkAbs.value.set( of( MURK_ABS, 0 ), of( MURK_ABS, 1 ), of( MURK_ABS, 2 ) );
		const sunUp = sstep( 0.02, 0.3, G.sunDir.value.y ) * ( 1 - night );
		F.murkGlow.value = ( MURK_GLOW.sea * ( 1 - eye.w ) + ( eye.lake * MURK_GLOW.lake + eye.river * MURK_GLOW.river + eye.swamp * MURK_GLOW.swamp ) * k ) * sunUp;
		F.murkStart.value = this.murkStart;
		F.murkEnd.value = this.murkEnd;
		F.murkLevel.value = eye.surface;
		this._cullWater( camera );
		return eye;
	}
	_setSeaGroups( groups, warming ) {
		const g = this.sea.geometry.groups;
		g.length = 0;
		if ( groups.length > 0 ) {
			for ( let i = 0; i < groups.length; i ++ ) g.push( groups[ i ] );
			this.sea.visible = true;
		} else if ( warming ) {
			// Ensure pipeline compiles behind loading screen
			g.push( { start: 0, count: 3, materialIndex: 0 } );
			this.sea.visible = true;
		} else {
			this.sea.visible = false;
		}
	}
	_setFreshGroups( groups, warming ) {
		const g = this.fresh.geometry.groups;
		g.length = 0;
		if ( groups.length > 0 ) {
			for ( let i = 0; i < groups.length; i ++ ) g.push( groups[ i ] );
			this.fresh.visible = true;
		} else if ( warming && this.freshQuads > 0 ) {
			g.push( { start: 0, count: 3, materialIndex: 0 } );
			this.fresh.visible = true;
		} else {
			this.fresh.visible = false;
		}
	}
	// Smart per-frame camera-frustum, land-distance, terrain-horizon, and underwater-murk culling
	_cullWater( camera ) {
		if ( ! camera || ! camera.projectionMatrix || ! camera.matrixWorld || ! camera.matrixWorldInverse ) return;
		const warming = this._warmFrames < 2;
		if ( warming ) this._warmFrames ++;

		const cam = camera.position, eye = this.eye, data = this.data;
		camera.updateMatrixWorld();
		_vp.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse );
		_frustum.setFromProjectionMatrix( _vp, camera.coordinateSystem, camera.reversedDepth !== false );
		const planes = _frustum.planes;

		const hasGrid = !! ( data && data.heights && data.res > 1 );
		const origin = hasGrid ? data.origin : - 1024;
		const res = hasGrid ? data.res : 1;
		const texel = hasGrid ? data.texel : 2;
		const heights = hasGrid ? data.heights : null;
		const fBody = hasGrid ? data.fBody : null;
		const fSeaDist = hasGrid ? data.fSeaDist : null;

		// ---- 1. FreshSheets spatial chunk culling
		if ( this.freshQuads <= 0 || ( eye.under && eye.w < 0.08 && eye.depth > 0.35 ) ) {
			this._setFreshGroups( [], warming );
		} else {
			const fGroups = this._freshGroups;
			fGroups.length = 0;
			const maxFreshD2 = eye.under ? ( this.murkEnd + 14 ) ** 2 : 1400 * 1400;
			const chunks = this.freshChunks || [];
			for ( let i = 0; i < chunks.length; i ++ ) {
				const c = chunks[ i ];
				const b = c.box;
				const dx = Math.max( b.min.x - cam.x, 0, cam.x - b.max.x );
				const dz = Math.max( b.min.z - cam.z, 0, cam.z - b.max.z );
				const d2 = dx * dx + dz * dz;
				if ( d2 > maxFreshD2 ) continue;
				if ( ! _frustum.intersectsBox( b ) ) continue;
				// Terrain ridge occlusion check for distant inland water chunks when camera is above water
				if ( hasGrid && ! eye.under && d2 > 42 * 42 && cam.y > c.maxY + 0.5 ) {
					const dist = Math.hypot( c.cx - cam.x, c.cz - cam.z );
					if ( dist > 48 ) {
						const rx = ( c.cx - cam.x ) / dist, rz = ( c.cz - cam.z ) / dist;
						const reqSlope = ( c.maxY - cam.y ) / Math.max( Math.sqrt( d2 ), 1 );
						let blocked = false;
						for ( let s = 12; s < dist - 28; s += 16 ) {
							const gi = Math.floor( ( cam.x + rx * s - origin ) / texel );
							const gj = Math.floor( ( cam.z + rz * s - origin ) / texel );
							if ( gi >= 0 && gj >= 0 && gi < res && gj < res ) {
								const gh = heights[ gj * res + gi ] - 0.8;
								if ( ( gh - cam.y ) / s > reqSlope + 0.025 ) { blocked = true; break; }
							}
						}
						if ( blocked ) continue;
					}
				}
				if ( fGroups.length > 0 && fGroups[ fGroups.length - 1 ].start + fGroups[ fGroups.length - 1 ].count === c.start ) {
					fGroups[ fGroups.length - 1 ].count += c.count;
				} else {
					fGroups.push( { start: c.start, count: c.count, materialIndex: 0 } );
				}
			}
			this._setFreshGroups( fGroups, warming );
		}

		// ---- 2. SeaSheet 32-sector x radial-ring culling
		// Fast early-outs when underwater in inland lake/marsh or deep below murk horizon
		if ( ( eye.under && eye.w > 0.65 && eye.depth > 0.25 ) || ( eye.under && eye.depth >= this.murkEnd + 2 ) ) {
			this._setSeaGroups( [], warming );
			return;
		}

		const seaLevel = G.seaLevel.value || 0;
		const swashTopH = ( this.params.fields.shoreC.value.w || 1.9 ) + BEACH_LIFT + 0.6;
		const maxWaveRise = Math.max( 2.2, this.seaHs * 1.15 + ( this.surfAmp || 0 ) * 2.2 + swashTopH );
		const maxWaveDrop = Math.max( 2.0, this.seaHs * 1.15 + ( this.surfAmp || 0 ) * 2.0 );
		const y0 = seaLevel - maxWaveDrop;
		const y1 = seaLevel + maxWaveRise;

		const me = camera.matrixWorld.elements;
		const pe = camera.projectionMatrix.elements;
		const ry = me[ 1 ], uy = me[ 5 ], fy = - me[ 9 ];
		const tanX = 1 / Math.abs( pe[ 0 ] || 1 ), tanY = 1 / Math.abs( pe[ 5 ] || 1.732 );
		const raySpreadY = Math.abs( ry ) * tanX + Math.abs( uy ) * tanY;
		if ( ! eye.under && cam.y > y1 + 0.1 && ( fy - raySpreadY ) >= 0.002 ) {
			this._setSeaGroups( [], warming );
			return;
		}
		if ( eye.under && cam.y < y0 - 0.1 && ( fy + raySpreadY ) <= - 0.002 ) {
			this._setSeaGroups( [], warming );
			return;
		}

		const swashCeil = seaLevel + swashTopH + 0.35;
		let camSeaDist = 0;
		if ( hasGrid && ! eye.under && fSeaDist ) {
			const ci = Math.floor( ( cam.x - origin ) / texel ), cj = Math.floor( ( cam.z - origin ) / texel );
			if ( ci >= 0 && cj >= 0 && ci < res && cj < res ) {
				const q = cj * res + ci;
				if ( heights[ q ] > swashCeil && ( ! fBody || fBody[ q ] !== 1 ) ) {
					camSeaDist = Math.max( 0, fSeaDist[ q ] - 12 );
				}
			}
		}

		const radii = this.radii, R = radii.length;
		const maxReach = eye.under
			? Math.sqrt( Math.max( 0, ( this.murkEnd + 6 ) ** 2 - Math.max( 0, y0 - cam.y ) ** 2 ) ) + 8
			: this.reach;
		const groups = this._seaGroups;
		groups.length = 0;

		for ( let sec = 0; sec < this.nSec; sec ++ ) {
			const S = this.sectors[ sec ];
			let rMin = camSeaDist, rMax = maxReach;
			if ( rMin > rMax ) continue;

			// 6-plane 3D frustum radial interval test
			let culled = false;
			for ( let p = 0; p < 6; p ++ ) {
				const pl = planes[ p ], n = pl.normal;
				const baseP = pl.constant + n.x * cam.x + n.z * cam.z + ( n.y > 0 ? n.y * y1 : n.y * y0 );
				const u0 = n.x * S.c0 + n.z * S.s0;
				const u1 = n.x * S.c1 + n.z * S.s1;
				const um = n.x * S.cm + n.z * S.sm;
				const uMax = Math.max( u0, u1, um ) * 1.006;
				if ( baseP < 0 ) {
					if ( uMax <= 1e-6 ) { culled = true; break; }
					rMin = Math.max( rMin, - baseP / uMax - 2.0 );
				} else if ( uMax < - 1e-6 ) {
					rMax = Math.min( rMax, - baseP / uMax + 2.0 );
				}
				if ( rMin > rMax ) { culled = true; break; }
			}
			if ( culled ) continue;

			// Terrain land distance & horizon ridge occlusion (when camera is in the air)
			if ( hasGrid && ! eye.under ) {
				let sea0 = false, sea1 = false, seaM = false;
				let slope0 = - 1e9, slope1 = - 1e9, slopeM = - 1e9;
				let rFirstSea = 0;
				const maxWalk = Math.min( rMax, 960 );
				for ( let d = 6; d <= maxWalk; d += d < 72 ? 8 : d < 240 ? 16 : 32 ) {
					if ( ! sea0 ) {
						const i0 = Math.floor( ( cam.x + d * S.c0 - origin ) / texel );
						const j0 = Math.floor( ( cam.z + d * S.s0 - origin ) / texel );
						if ( i0 < 0 || j0 < 0 || i0 >= res || j0 >= res ) sea0 = true;
						else {
							const q = j0 * res + i0, h = heights[ q ];
							const b = fBody ? fBody[ q ] : ( h <= 0 ? 1 : 0 );
							const sd = fSeaDist ? fSeaDist[ q ] : 0;
							if ( b === 1 || b === 6 || ( h <= swashCeil && b === 0 && sd <= 18 ) ) sea0 = true;
							else slope0 = Math.max( slope0, ( h - 0.5 - cam.y ) / d );
						}
					}
					if ( ! seaM ) {
						const im = Math.floor( ( cam.x + d * S.cm - origin ) / texel );
						const jm = Math.floor( ( cam.z + d * S.sm - origin ) / texel );
						if ( im < 0 || jm < 0 || im >= res || jm >= res ) seaM = true;
						else {
							const q = jm * res + im, h = heights[ q ];
							const b = fBody ? fBody[ q ] : ( h <= 0 ? 1 : 0 );
							const sd = fSeaDist ? fSeaDist[ q ] : 0;
							if ( b === 1 || b === 6 || ( h <= swashCeil && b === 0 && sd <= 18 ) ) seaM = true;
							else slopeM = Math.max( slopeM, ( h - 0.5 - cam.y ) / d );
						}
					}
					if ( ! sea1 ) {
						const i1 = Math.floor( ( cam.x + d * S.c1 - origin ) / texel );
						const j1 = Math.floor( ( cam.z + d * S.s1 - origin ) / texel );
						if ( i1 < 0 || j1 < 0 || i1 >= res || j1 >= res ) sea1 = true;
						else {
							const q = j1 * res + i1, h = heights[ q ];
							const b = fBody ? fBody[ q ] : ( h <= 0 ? 1 : 0 );
							const sd = fSeaDist ? fSeaDist[ q ] : 0;
							if ( b === 1 || b === 6 || ( h <= swashCeil && b === 0 && sd <= 18 ) ) sea1 = true;
							else slope1 = Math.max( slope1, ( h - 0.5 - cam.y ) / d );
						}
					}
					if ( ! sea0 && ! seaM && ! sea1 ) rFirstSea = d;
					if ( sea0 && seaM && sea1 ) break;
				}
				if ( ! sea0 && ! seaM && ! sea1 && maxWalk >= rMax ) continue;
				if ( rFirstSea > 0 ) rMin = Math.max( rMin, rFirstSea - 14 );
				if ( rFirstSea > 22 && cam.y > y1 + 0.35 ) {
					const minRidgeSlope = Math.min( slope0, slopeM, slope1 );
					if ( minRidgeSlope >= 0.004 ) continue;
					if ( minRidgeSlope < - 0.002 ) {
						const rOcc = ( cam.y - y1 ) / ( - minRidgeSlope );
						rMin = Math.max( rMin, rOcc - 18 );
					}
				}
				if ( rMin > rMax ) continue;
			}

			// Final 8-corner prism frustum verification on the narrowed [rMin, rMax] wedge
			for ( let p = 0; p < 6; p ++ ) {
				const pl = planes[ p ], n = pl.normal;
				const baseP = pl.constant + n.x * cam.x + n.z * cam.z + ( n.y > 0 ? n.y * y1 : n.y * y0 );
				const u0 = n.x * S.c0 + n.z * S.s0;
				const u1 = n.x * S.c1 + n.z * S.s1;
				const um = n.x * S.cm + n.z * S.sm;
				const rOut = rMax * 1.006;
				const maxCorner = Math.max( rMin * u0, rMin * u1, rMin * um, rOut * u0, rOut * u1, rOut * um );
				if ( baseP + maxCorner < 0 ) { culled = true; break; }
			}
			if ( culled ) continue;

			let kStart = 0;
			while ( kStart + 1 < R && radii[ kStart ] < rMin ) kStart ++;
			if ( kStart > 0 ) kStart --;
			let kEnd = kStart;
			while ( kEnd + 1 < R && radii[ kEnd ] < rMax ) kEnd ++;
			if ( kEnd + 1 < R ) kEnd ++;

			const secBase = sec * this.secStride;
			const start = secBase + ( kStart === 0 ? 0 : this.spokesPerSec * ( 3 + 6 * ( kStart - 1 ) ) );
			const end = secBase + this.spokesPerSec * ( 3 + 6 * kEnd );
			const count = end - start;
			if ( count <= 0 ) continue;
			if ( groups.length > 0 && groups[ groups.length - 1 ].start + groups[ groups.length - 1 ].count === start ) {
				groups[ groups.length - 1 ].count += count;
			} else {
				groups.push( { start, count, materialIndex: 0 } );
			}
		}
		this._setSeaGroups( groups, warming );
	}
	// The open sea as the kelp's shaders take it (marine/SeakelpShaders.js kelpSpine / seaOrbit), so every plant
	// bends smoothly beneath the exact waves drawn over it without stretching or shrinking. Written into out from
	// index o: the K trains sorted tallest first (all SEA_N = 22 when K = KELP_SEA_K) as ( kx, kz, phase, amplitude )
	// x K, then ( shoaling depth, sideways reach ck, wavenumber k, orbital velocity factor omega * amp / k ) x K; the
	// sum of ALL the trains' amplitudes over still water of nine depths, 36 m ( j / 8 )^2 — fast early-exit bound —
	// and the whole sum ( 12 numbers ); and ( tallest train's heading x, z, deepest surf trough m, 1 = waves on ).
	kelpSea( out, o, K ) {
		const W = this.wave;
		if ( this._kelpKey !== this._ampKey ) {
			// (amplitudes change only with the two bars: the choice of trains and the sums are kept until they do)
			this._kelpKey = this._ampKey;
			this._kelpOrder = Array.from( { length: SEA_N }, ( _, i ) => i ).sort( ( a, b ) => W.a[ b ] - W.a[ a ] );
			const sums = this._kelpSums || ( this._kelpSums = new Float32Array( 12 ) );
			for ( let j = 0; j <= 8; j ++ ) {
				const depth = 36 * ( j / 8 ) * ( j / 8 );
				let s = 0;
				for ( let i = 0; i < SEA_N; i ++ ) s += W.a[ i ] * sstep( 0, SEA_WAVES[ i ].shoalDepth, depth );
				sums[ j ] = s;
			}
			let all = 0;
			for ( let i = 0; i < SEA_N; i ++ ) all += W.a[ i ];
			sums[ 9 ] = all;
		}
		const order = this._kelpOrder;
		const count = Math.min( K, SEA_N );
		for ( let k = 0; k < count; k ++ ) {
			const i = order[ k ], T = SEA_WAVES[ i ], a = o + k * 4, b = o + ( K + k ) * 4;
			out[ a ] = W.kx[ i ]; out[ a + 1 ] = W.kz[ i ]; out[ a + 2 ] = W.ph[ i ]; out[ a + 3 ] = W.a[ i ];
			out[ b ] = T.shoalDepth; out[ b + 1 ] = W.ck[ i ]; out[ b + 2 ] = T.k; out[ b + 3 ] = T.omega * W.a[ i ] / T.k;
		}
		out.set( this._kelpSums, o + K * 8 );
		const t = order[ 0 ], kl = Math.hypot( W.kx[ t ], W.kz[ t ] ) || 1, e = o + K * 8 + 12;
		out[ e ] = W.kx[ t ] / kl; out[ e + 1 ] = W.kz[ t ] / kl; out[ e + 3 ] = 1;
		out[ e + 2 ] = this.shoreField && this.shoreState.enabled.value > 0 ? swashLow( this.surfAmp || 0 ) : 0;
	}
	// what is drawn: for the summary and the console (window.__islands.water.stats())
	stats() {
		const tris = ( m ) => {
			if ( ! m.visible || ! m.geometry.index ) return 0;
			const g = m.geometry.groups;
			if ( g && g.length ) return g.reduce( ( s, r ) => s + r.count, 0 ) / 3;
			return m.geometry.index.count / 3;
		};
		return {
			drawCalls: ( this.sea.visible ? 1 : 0 ) + ( this.fresh.visible ? 1 : 0 ), seaTriangles: tris( this.sea ), freshBodies: this.bodies.length, freshTriangles: tris( this.fresh ),
			bakeMs: this.shared.textures.ms, baked: this.shared.textures.stats, swellAmp: this.swellAmp, tier: this.shared.tier,
			seaHs: this.seaHs, seaChop: this.seaChop, surfAmp: this.surfAmp, breaker: breakerHeight( this.surfAmp || 0, this.shoreState.gamma.value ), surfPeriod: this._shoreP,
		};
	}
}
