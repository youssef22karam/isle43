		const frameOff = ( Math.floor( tNow * 60 ) % strideStep );
		const isTightSchool = this.formation === 'baitball' || this.formation === 'ribbon';
		const torusR = clamp( Math.cbrt( n ) * this.bodyLen * 0.92 * breathScale, 0.85, 10.5 );

		let maxDist2 = 1;
		let sumCX = 0, sumCY = 0, sumCZ = 0;

		for ( let i = 0; i < n; i ++ ) {
			const xi = this.px[ i ], yi = this.py[ i ], zi = this.pz[ i ];
			let sx = 0, sy = 0, sz = 0;
			let ax = 0, ay = 0, az = 0, aCnt = 0;

			for ( let j = frameOff; j < n; j += strideStep ) {
				if ( j === i ) continue;
				const dx = xi - this.px[ j ], dy = yi - this.py[ j ], dz = zi - this.pz[ j ];
				const d2 = dx * dx + dy * dy + dz * dz;
				if ( d2 < repR2 && d2 > 1e-6 ) {
					const d = Math.sqrt( d2 );
					const push = ( repR - d ) / ( repR * d );
					sx += dx * push;
					sy += dy * push * 1.28;
					sz += dz * push;
				} else if ( d2 < aliR2 ) {
					ax += this.vx[ j ];
					ay += this.vy[ j ];
					az += this.vz[ j ];
					aCnt ++;
				}
			}

			// Sample delayed turning wave for cohesive coordinated wheeling across the school body
			const dSlot = ( this.waveHead - ( this.waveDelay[ i ] | 0 ) + WAVE_LEN ) & ( WAVE_LEN - 1 );
			const wYaw = this.waveYaw[ dSlot ];
			const wPitch = this.wavePitch[ dSlot ];
			const wBank = this.waveBank[ dSlot ];
			const ca = Math.cos( wYaw ), sa = - Math.sin( wYaw );
			const rx = - sa, rz = ca;

			let desVX, desVY, desVZ;
			if ( this.millMode ) {
				const rxC = xi - this.center.x, rzC = zi - this.center.z;
				const rHoriz = Math.hypot( rxC, rzC ) || 0.1;
				const tx = ( - rzC / rHoriz ) * this.millDir;
				const tz = ( rxC / rHoriz ) * this.millDir;
				const ringR = torusR * ( 0.72 + 0.42 * ( ( i * 0.6180339887 ) % 1 ) );
				const radialPull = clamp( ( ringR - rHoriz ) * 0.78, - 1.35, 1.35 );
				const orbitSpd = this.cruiseSpeed * ( 1.06 + flareEnv * 0.34 );
				desVX = ( tx + ( rxC / rHoriz ) * radialPull ) * orbitSpd;
				desVZ = ( tz + ( rzC / rHoriz ) * radialPull ) * orbitSpd;
				const helY = this.slotY[ i ] * 0.70 * breathScale + Math.sin( tNow * 1.2 + Math.atan2( rzC, rxC ) * 2 + this.phaseSeed[ i ] * 0.3 ) * this.bodyLen * 0.65;
				desVY = ( this.center.y + helY - yi ) * 1.2;
			} else {
				const slotWX = this.center.x + ( ca * this.slotX[ i ] + rx * this.slotZ[ i ] ) * breathScale;
				const slotWY = this.center.y + this.slotY[ i ] * breathScale;
				const slotWZ = this.center.z + ( sa * this.slotX[ i ] + rz * this.slotZ[ i ] ) * breathScale;
				const pullK = this.behavior === 'hover_reef' ? 0.96 : this.formation === 'cloud' ? 0.84 : 0.74;
				const wander = this.behavior === 'hover_reef' ? 0.40 : this.formation === 'cloud' ? 0.32 : 0.11;
				const ph = this.phaseSeed[ i ] + this.tFin[ i ] * 0.52;
				const cpW = Math.cos( wPitch );
				const wvx = ca * cpW * this.schoolSpeed;
				const wvy = Math.sin( wPitch ) * this.schoolSpeed;
				const wvz = sa * cpW * this.schoolSpeed;
				desVX = wvx + ( slotWX - xi ) * pullK + Math.cos( ph ) * this.cruiseSpeed * wander;
				desVY = wvy + ( slotWY - yi ) * ( pullK * 1.22 ) + Math.sin( ph * 1.3 ) * this.cruiseSpeed * wander * 0.35;
				desVZ = wvz + ( slotWZ - zi ) * pullK + Math.sin( ph ) * this.cruiseSpeed * wander;
			}

			// Propagating outward flash-expansion breath impulse (travels cleanly across the school plane)
			if ( flareEnv > 0.02 ) {
				const proj = ( ( xi - this.center.x ) * this.pulseDirX + ( zi - this.center.z ) * this.pulseDirZ ) / Math.max( this.boundRadius, 0.8 );
				const waveLocal = Math.max( 0, Math.sin( ( this.pulseAge * 2.8 - proj * 0.95 ) * Math.PI * 0.5 ) ) * flareEnv;
				const ox = xi - this.center.x, oz = zi - this.center.z;
				const ol = Math.hypot( ox, oz ) || 1;
				desVX += ( ox / ol ) * this.cruiseSpeed * waveLocal * 0.72;
				desVZ += ( oz / ol ) * this.cruiseSpeed * waveLocal * 0.72;
			}

			if ( aCnt > 0 ) {
				const invA = 1 / aCnt;
				const aliW = isTightSchool ? 0.58 : 0.30;
				desVX = lerp( desVX, ax * invA, aliW );
				desVY = lerp( desVY, ay * invA, aliW * 0.62 );
				desVZ = lerp( desVZ, az * invA, aliW );
			}

			const repGain = this.cruiseSpeed * 2.15;
			desVX += sx * repGain;
			desVY += sy * repGain;
			desVZ += sz * repGain;

			// Gentle parting around the swimmer (tangential sidestep + mild speed lift, zero panic burst)
			let partK = 0;
			const ex = xi - eye.x, ey = yi - eye.y, ez = zi - eye.z;
			const ed2 = ex * ex + ey * ey + ez * ez;
			if ( ed2 < avoidR2 && ed2 > 1e-4 ) {
				const ed = Math.sqrt( ed2 );
				const f = sm( 1 - ed / avoidR );
				const invE = 1 / ed;
				const sideSign = ( ca * ez - sa * ex ) >= 0 ? 1 : - 1;
				const pushSpd = this.cruiseSpeed * ( 0.85 + 0.55 * f );
				desVX += ( ex * invE * 0.72 + ( - sa * sideSign ) * 0.68 ) * pushSpd * f;
				desVY += ey * invE * pushSpd * f * 0.32;
				desVZ += ( ez * invE * 0.72 + ( ca * sideSign ) * 0.68 ) * pushSpd * f;
				partK = f;
			}

			// Weave smoothly between tall kelp stalks
			if ( ( ( i + frameOff ) & 3 ) === 1 && ( this.zone === 'kelp' || this.zone === 'reef' ) ) {
				const kn = life.kelpNear( xi, yi, zi, ca, sa, this.bodyLen * 2.5 + 0.9, this.bodyLen * 0.9 + 0.35 );
				if ( kn ) {
					const kw = clamp( 1 - kn.d / ( this.bodyLen * 2.5 + 0.9 ), 0, 1 ) * this.cruiseSpeed * 1.45;
					desVX += kn.nx * kw;
					desVZ += kn.nz * kw;
				}
			}

			const wantSpd = clamp(
				Math.hypot( desVX, desVY, desVZ ),
				this.cruiseSpeed * ( this.behavior === 'hover_reef' ? 0.18 : this.formation === 'cloud' ? 0.24 : 0.52 ),
				lerp( this.cruiseSpeed * 1.32, Math.min( this.burstSpeed, this.cruiseSpeed * 2.05 ), Math.max( partK * 0.7, flareEnv * 0.45 ) ),
			);
			const prevYaw = this.yaw[ i ];
			const targetYaw = Math.hypot( desVX, desVZ ) > 1e-4 ? Math.atan2( - desVZ, desVX ) : prevYaw;
			const turnLim = this.turnMax * ( 1 + partK * 0.75 + flareEnv * 0.45 ) * dt;
			const dYaw = clamp( wrapPi( targetYaw - prevYaw ), - turnLim, turnLim );
			const newYaw = wrapPi( prevYaw + dYaw );
			const yawRate = dYaw / Math.max( dt, 1e-4 );

			const horizMag = Math.max( Math.hypot( desVX, desVZ ), 0.05 );
			const targetPitch = clamp( Math.atan2( desVY, horizMag ), - 0.50, 0.50 );
			const prevPitch = this.pitch[ i ];
			const newPitch = prevPitch + ( targetPitch - prevPitch ) * damp( 5.5, dt );
			const pitchRate = ( newPitch - prevPitch ) / Math.max( dt, 1e-4 );

			// Synchronized banking roll + turning-wave sheen tilt -> unified silvery flash as the school wheels!
			const bankGain = ( this.gait.bank || 0.38 ) * ( 1 + flareEnv * 0.65 );
			const millTilt = this.millMode ? this.millDir * 0.22 : 0;
			const targetRoll = clamp( lerp( - yawRate * bankGain * 0.56, wBank, isTightSchool ? 0.36 : 0.16 ) + millTilt, - 0.76, 0.76 );
			this.roll[ i ] += ( targetRoll - this.roll[ i ] ) * damp( 6.8, dt );

			const spd = this.speed[ i ] + ( wantSpd - this.speed[ i ] ) * damp( 4.5 + partK * 4.0, dt );
			this.speed[ i ] = spd;
			this.yaw[ i ] = newYaw;
			this.pitch[ i ] = newPitch;

			const cp = Math.cos( newPitch );
			const vx = Math.cos( newYaw ) * cp * spd;
			const vy = Math.sin( newPitch ) * spd;
			const vz = - Math.sin( newYaw ) * cp * spd;
			this.vx[ i ] = vx; this.vy[ i ] = vy; this.vz[ i ] = vz;

			let nx = xi + vx * dt;
			let ny = yi + vy * dt;
			let nz = zi + vz * dt;

			const szSc = this.sizeMul[ i ];
			const reach = ( Math.max( this.half.y, this.bellyOff ) * Math.abs( Math.cos( newPitch ) ) + this.half.x * Math.abs( Math.sin( newPitch ) ) ) * szSc;
			const s = life.water.surfaceAt( nx, nz, _S );
			const floor = life.floorAt( nx, nz, ny );
			const lid = s.height - reach * 1.12 - 0.09;
			const sill = floor + reach * 1.06 + 0.05;
			if ( sill < lid ) {
				const maxY = this.behavior === 'bottom_walk' ? Math.min( lid, sill + Math.max( 0.45, this.bodyLen * 2.1 ) ) : lid;
				if ( ny < sill ) { ny = sill; this.pitch[ i ] = Math.max( this.pitch[ i ], 0.06 ); }
				if ( ny > maxY ) { ny = maxY; this.pitch[ i ] = Math.min( this.pitch[ i ], - 0.06 ); }
			} else if ( ny > lid ) {
				ny = lid;
			}

			// Multi-frame rotating solid collision resolution so school streams split cleanly around corals, rocks & hull
			if ( ( ( i + frameOff ) & 1 ) === 0 ) {
				const sd = life.solid( nx, ny, nz );
				const pad = Math.min( this.radius * szSc * 0.58 + 0.14, 0.70 );
				if ( sd < pad ) {
					const g = life.solidGrad( nx, ny, nz, 0.32, _grad );
					const push = pad - sd;
					nx += g.x * push;
					ny = Math.min( lid, Math.max( sill < lid ? sill : ny, ny + g.y * push ) );
					nz += g.z * push;
					// Soft tangent alignment so the member glides cleanly around the coral face
					const into = - ( vx * g.x + vz * g.z );
					if ( into > 0 ) {
						const tx = vx + g.x * into * 1.15;
						const tz = vz + g.z * into * 1.15;
						if ( Math.hypot( tx, tz ) > 0.04 ) this.yaw[ i ] = wrapPi( this.yaw[ i ] + wrapPi( Math.atan2( - tz, tx ) - this.yaw[ i ] ) * damp( 8, dt ) );
					}
				}
			}

			this.px[ i ] = nx; this.py[ i ] = ny; this.pz[ i ] = nz;

			const wantBend = clamp( ( yawRate / Math.max( this.turnMax, 0.5 ) ) * ( this.gait.flex || 0.25 ) * 1.45, - 0.42, 0.42 );
			const wantArch = clamp( pitchRate * ( this.gait.arch || 0.14 ) * 0.6, - 0.25, 0.25 );
			this.bend[ i ] += ( wantBend - this.bend[ i ] ) * damp( 7, dt );
			this.arch[ i ] += ( wantArch - this.arch[ i ] ) * damp( 6, dt );
			this.effort[ i ] += ( clamp( ( spd / this.cruiseSpeed - 0.85 ) * 0.9 + partK * 0.4 + flareEnv * 0.45, 0, 1 ) - this.effort[ i ] ) * damp( 5, dt );

			const bodyLenI = this.bodyLen * szSc;
			const beatsPerSec = Math.max( 0.30, spd / Math.max( bodyLenI * this.stride, 0.015 ) );
			const rate = clamp( beatsPerSec / this.beat0, 0.36, 3.4 );
			this.tSwim[ i ] += dt * rate;
			this.tFin[ i ] += dt * lerp( 1, rate, 0.55 );
			this.tBreath[ i ] += dt * ( 2.8 + this.effort[ i ] * 2.2 );

			sumCX += nx; sumCY += ny; sumCZ += nz;
			const cdx = nx - this.center.x, cdy = ny - this.center.y, cdz = nz - this.center.z;
			const cd2 = cdx * cdx + cdy * cdy + cdz * cdz;
			if ( cd2 > maxDist2 ) maxDist2 = cd2;
		}

		const invN = 1 / n;
		this.center.set(
			lerp( this.center.x, sumCX * invN, 0.22 ),
			lerp( this.center.y, sumCY * invN, 0.22 ),
			lerp( this.center.z, sumCZ * invN, 0.22 ),
		);
		this.boundRadius = Math.sqrt( maxDist2 );
	}

	_uploadInstances() {
		const life = this.life;
		const n = this.count;
		const d = this.texData;
		const r1 = n * 4, r2 = n * 8, r3 = n * 12;
		const nd = this.nearData;
		const nr1 = MAX_HERO_CAP * 4, nr2 = MAX_HERO_CAP * 8, nr3 = MAX_HERO_CAP * 12;
		let heroCount = 0;
		let bodyVisibleCount = 0;

		for ( let i = 0; i < n; i ++ ) {
			const o0 = i * 4, o1 = r1 + o0, o2 = r2 + o0, o3 = r3 + o0;
			if ( i === this.hiddenIndex ) {
				d[ o0 ] = 0; d[ o0 + 1 ] = - 1e4; d[ o0 + 2 ] = 0; d[ o0 + 3 ] = 0;
				d[ o1 ] = 0; d[ o1 + 1 ] = 0; d[ o1 + 2 ] = 0; d[ o1 + 3 ] = 1;
				continue;
			}
			const x = this.px[ i ], z = this.pz[ i ];
			const s = life.water.surfaceAt( x, z, _S );
			const heave = ( s.height - s.level ) * Math.exp( - Math.max( 0, s.level - this.py[ i ] ) / SURGE_DECAY );
			const sc = this.baseScale * this.sizeMul[ i ];
			const reach = this.half.y * this.sizeMul[ i ];
			const y = Math.min( this.py[ i ] + heave, s.height - reach * 1.08 - 0.06 );

			_q.setFromAxisAngle( Y, this.yaw[ i ] )
				.multiply( _qa.setFromAxisAngle( Z, this.pitch[ i ] ) )
				.multiply( _qb.setFromAxisAngle( X, this.roll[ i ] ) );
			const ampMul = clamp( 0.80 + 0.38 * ( this.speed[ i ] / this.cruiseSpeed ) + 0.25 * this.effort[ i ], 0.52, 1.55 );
			const tS = this.tSwim[ i ], tF = this.tFin[ i ], tB = this.tBreath[ i ];
			const bnd = this.bend[ i ], arc = this.arch[ i ], eff = this.effort[ i ];
			const gape = 0.04 * ( 0.5 + 0.5 * Math.sin( tB ) );

			// Hide any member whose body contains the camera (prevents an ink shell filling the frame).
			const camP = life.camera.position;
			const memberLen = this.baseLenM * this.sizeMul[ i ];
			const memberHidden = i !== this.hiddenIndex && Math.hypot( x - camP.x, y - camP.y, z - camP.z ) < memberLen * 0.72 + 0.35;
			const hb = memberHidden ? 0 : this.hasLods ? sm( this.heroBlend[ i ] ) : 0;
			const useHero = ! memberHidden && hb > 0.008 && heroCount < MAX_HERO_CAP && heroCount < MAX_HERO_CAP;
			const fullHero = useHero && hb >= 0.992;
			if ( memberHidden ) {
				d[ o0 ] = x; d[ o0 + 1 ] = - 1e4; d[ o0 + 2 ] = z; d[ o0 + 3 ] = sc;
				d[ o1 ] = 0; d[ o1 + 1 ] = 0; d[ o1 + 2 ] = 0; d[ o1 + 3 ] = 1;
				d[ o2 ] = tS; d[ o2 + 1 ] = tF; d[ o2 + 2 ] = ampMul; d[ o2 + 3 ] = tB;
				d[ o3 ] = bnd; d[ o3 + 1 ] = arc; d[ o3 + 2 ] = eff; d[ o3 + 3 ] = gape;
				continue;
			}

			if ( useHero ) {
				const ho0 = heroCount * 4, ho1 = nr1 + ho0, ho2 = nr2 + ho0, ho3 = nr3 + ho0;
				const qMul = fullHero ? 1.0 : ( 1.0 + clamp( hb, 0.012, 0.988 ) );
				nd[ ho0 ] = x; nd[ ho0 + 1 ] = y; nd[ ho0 + 2 ] = z; nd[ ho0 + 3 ] = sc;
				nd[ ho1 ] = _q.x * qMul; nd[ ho1 + 1 ] = _q.y * qMul; nd[ ho1 + 2 ] = _q.z * qMul; nd[ ho1 + 3 ] = _q.w * qMul;
				nd[ ho2 ] = tS; nd[ ho2 + 1 ] = tF; nd[ ho2 + 2 ] = ampMul; nd[ ho2 + 3 ] = tB;
				nd[ ho3 ] = bnd; nd[ ho3 + 1 ] = arc; nd[ ho3 + 2 ] = eff; nd[ ho3 + 3 ] = gape;
				heroCount ++;
			}

			if ( fullHero ) {
				d[ o0 ] = 0; d[ o0 + 1 ] = - 1e4; d[ o0 + 2 ] = 0; d[ o0 + 3 ] = 0;
				d[ o1 ] = 0; d[ o1 + 1 ] = 0; d[ o1 + 2 ] = 0; d[ o1 + 3 ] = 1;
			} else {
				const qMul = useHero ? ( 1.0 - clamp( hb, 0.012, 0.988 ) ) : 1.0;
				d[ o0 ] = x; d[ o0 + 1 ] = y; d[ o0 + 2 ] = z; d[ o0 + 3 ] = sc;
				d[ o1 ] = _q.x * qMul; d[ o1 + 1 ] = _q.y * qMul; d[ o1 + 2 ] = _q.z * qMul; d[ o1 + 3 ] = _q.w * qMul;
				d[ o2 ] = tS; d[ o2 + 1 ] = tF; d[ o2 + 2 ] = ampMul; d[ o2 + 3 ] = tB;
				d[ o3 ] = bnd; d[ o3 + 1 ] = arc; d[ o3 + 2 ] = eff; d[ o3 + 3 ] = gape;
				bodyVisibleCount ++;
			}
		}

		if ( this.hasLods ) {
			const showBody = bodyVisibleCount > 0;
			for ( let lv = 1; lv <= 2; lv ++ ) {
				const on = showBody && ( lv === this.lodLevel || ( this.lodT < 1 && lv === this.lodFrom ) );
				for ( const m of this.lodSets[ lv ] ) m.visible = on;
			}
			for ( const m of this.lodSets[ 0 ] ) {
				m.instanceCount = heroCount;
				m.visible = heroCount > 0;
			}
			if ( heroCount > 0 ) this.nearTex.upload( nd );
			if ( showBody ) this.tex.upload( d );
		} else {
			this.tex.upload( d );
		}
	}

	dispose( life ) {
		life.scene.remove( this.holder );
		for ( const m of this.allMats ) life._drop( m );
		this.allMats.length = 0;
		if ( this.tex ) { this.tex.destroy(); this.tex = null; }
		if ( this.nearTex ) { this.nearTex.destroy(); this.nearTex = null; }
		this.activeHeroSet.clear();
		life._releaseFamily( this.family );
	}
}
