		let sepX = 0, sepY = 0, sepZ = 0, aliX = 0, aliZ = 0, cohX = 0, cohY = 0, cohZ = 0, schoolN = 0;
		const fishes = life.fishes;
		const schoolRange = clamp( this.bodyLen * 4.2 + 2.2, 1.8, 9.5 );
		for ( let i = 0; i < fishes.length; i ++ ) {
			const o = fishes[ i ];
			if ( o === this ) continue;
			const dx = this.pos.x - o.pos.x, dy = this.pos.y - o.pos.y, dz = this.pos.z - o.pos.z;
			const d2 = dx * dx + dy * dy + dz * dz;
			const minGap = ( this.radius + o.radius ) * 0.95 + 0.22;
			if ( d2 < minGap * minGap && d2 > 1e-6 ) {
				const d = Math.sqrt( d2 );
				const w = ( minGap - d ) / minGap;
				sepX += ( dx / d ) * w;
				sepY += ( dy / d ) * w * 0.65;
				sepZ += ( dz / d ) * w;
			}
			if ( ! o.frozen && moving && g.school > 0.12 && this.escapeT <= 0 && o.sp.id === this.sp.id && d2 < schoolRange * schoolRange && d2 > minGap * minGap * 0.8 ) {
				aliX += Math.cos( o.yaw );
				aliZ -= Math.sin( o.yaw );
				cohX += o.pos.x; cohY += o.pos.y; cohZ += o.pos.z;
				schoolN ++;
			}
		}

		// ---- natural burst-and-coast cruising cadence
		this.cadencePh += dt * ( 0.85 + 0.35 * this.sizeK );
		const cadence = this.mode === 'cruise'
			? 1 + g.pulse * ( 0.65 * Math.sin( this.cadencePh ) + 0.35 * Math.sin( this.cadencePh * 2.13 + 0.9 ) )
			: 1;

		let want = cruise * g.keep, accel = 1.6, amp = - 1;
		if ( this.mode === 'cruise' ) { want = cruise * cadence; accel = 1.4; }
		else if ( this.mode === 'dart' ) { want = this.burst; accel = 3.4; }
		else if ( this.mode === 'glide' ) { want = cruise * Math.max( g.keep, 0.55 ); accel = 0.4; amp = 0.2; }
		if ( this.escapeT > 0 ) { want = Math.max( want, cruise * 1.15 ); accel = 2.6; moving = true; }

		// Desired direction combining goal + schooling + separation
		let desX = Math.cos( this.hoverYaw ), desY = 0, desZ = - Math.sin( this.hoverYaw );
		const dLen = _d.length();
		if ( dLen > 1e-4 && ( moving || g.keep > 0 ) ) {
			desX = _d.x / dLen; desY = _d.y / dLen; desZ = _d.z / dLen;
		}
		if ( schoolN > 0 ) {
			const sk = g.school * 0.34;
			const inv = 1 / schoolN;
			const cx = cohX * inv - this.pos.x, cy_ = cohY * inv - this.pos.y, cz = cohZ * inv - this.pos.z;
			const cl = Math.hypot( cx, cy_, cz ) || 1;
			const al = Math.hypot( aliX, aliZ ) || 1;
			desX += ( aliX / al ) * sk + ( cx / cl ) * ( sk * 0.55 );
			desY += ( cy_ / cl ) * ( sk * 0.35 );
			desZ += ( aliZ / al ) * sk + ( cz / cl ) * ( sk * 0.55 );
		}
		const sepL = Math.hypot( sepX, sepY, sepZ );
		if ( sepL > 1e-4 ) {
			const sw = Math.min( 1.35, sepL * 1.45 );
			desX += ( sepX / sepL ) * sw;
			desY += ( sepY / sepL ) * sw * 0.6;
			desZ += ( sepZ / sepL ) * sw;
			// Soft physical separation nudge when two fish get very close
			const push = Math.min( 0.55 * cruise + 0.15, sepL * 1.2 ) * dt;
			this.pos.x += ( sepX / sepL ) * push;
			this.pos.z += ( sepZ / sepL ) * push;
		}
		const desL = Math.hypot( desX, desY, desZ ) || 1;
		desX /= desL; desY /= desL; desZ /= desL;

		let yawTo = Math.atan2( - desZ, desX );
		let pitchTo = ( moving || g.keep > 0 )
			? clamp( Math.asin( clamp( desY, - 1, 1 ) ), - g.pitch, g.pitch ) * clamp( Math.abs( this.speed ) / Math.max( cruise * 0.85, 1e-4 ), 0.25, 1 )
			: 0;

		// ---- Smart 3D Context-Steering Sensor Fan (multi-step swept probes; never tunnels through boulders)
		const cy = Math.cos( this.yaw ), sy = Math.sin( this.yaw ), sp = Math.sin( this.pitch ), cpi = Math.cos( this.pitch );
		const ax0 = cy * cpi, ay0 = sp, az0 = - sy * cpi;
		const speedPos = Math.max( 0, this.speed );
		const look = clamp( this.half.x * 1.15 + this.bodyLen * 1.55 + speedPos * 1.15, 0.72, 11.5 );
		const probeRad = Math.min( Math.max( this.half.y, this.half.z * 0.65 ) + 0.14, 0.72 );
		const minDepth = this.reach * 2.05 + 0.28;

		// Check forward fan (5 directions)
		let fwdClear = 1;
		let bestScore = - 1e9, bestYaw = yawTo, bestPitch = pitchTo, bestClear = 1;
		let anyDanger = false;
		const evalDir = ( candYaw, candPitch, isCenter = false ) => {
			const cY = Math.cos( candYaw ), sY = Math.sin( candYaw );
			const cP = Math.cos( candPitch ), sP = Math.sin( candPitch );
			const dx = cY * cP, dy = sP, dz = - sY * cP;
			const pr = life.probeRay( this.pos.x, this.pos.y, this.pos.z, dx, dy, dz, look, probeRad, minDepth );
			if ( isCenter ) fwdClear = pr.clear;
			if ( pr.clear < 0.92 ) anyDanger = true;
			const dYaw = wrapPi( candYaw - this.yaw );
			const alignGoal = Math.cos( wrapPi( candYaw - yawTo ) );
			const alignFwd = Math.cos( dYaw );
			// Commitment bias keeps the fish carving cleanly around one side instead of oscillating left-right
			const sideBonus = ( this.avoidLock > 0 && Math.abs( dYaw ) > 0.12 && Math.sign( dYaw ) === this.avoidSign ) ? 0.38 : 0;
			const deadPenalty = pr.clear < 0.35 ? - 1.8 * ( 1 - pr.clear / 0.35 ) : 0;
			const pitchCost = Math.abs( candPitch - pitchTo ) * 0.28;
			const score = pr.clear * 2.8 + alignGoal * 0.95 + alignFwd * 0.22 + sideBonus + deadPenalty - pitchCost;
			if ( score > bestScore ) {
				bestScore = score;
				bestYaw = candYaw;
				bestPitch = candPitch;
				bestClear = pr.clear;
			}
			return pr.clear;
		};

		const basePitch = clamp( this.pitch * 0.5 + pitchTo * 0.5, - g.pitch, g.pitch );
		const c0 = evalDir( this.yaw, basePitch, true );
		const cL1 = evalDir( this.yaw + FAN_NEAR[ 1 ], basePitch * 0.6 );
		const cR1 = evalDir( this.yaw + FAN_NEAR[ 2 ], basePitch * 0.6 );
		const cL2 = evalDir( this.yaw + FAN_NEAR[ 3 ], 0 );
		const cR2 = evalDir( this.yaw + FAN_NEAR[ 4 ], 0 );

		// Only expand to wide 3D arcs (climb-over, dive-under, sharp U-turns) when something is ahead
		const danger = clamp( 1 - Math.min( c0, Math.min( cL1, cR1 ) + 0.18 ), 0, 1 );
		let brake = 1;
		let reverseBack = false;
		if ( anyDanger && ( moving || speedPos > 0.03 || g.keep > 0 ) ) {
			const climbP = Math.min( 0.68, g.pitch * 1.18 );
			const diveP = - Math.min( 0.56, g.pitch * 0.98 );
			// Try climbing over or diving under reefs/arches
			evalDir( this.yaw, climbP );
			evalDir( this.yaw + 0.42 * this.avoidSign, climbP * 0.85 );
			if ( ! this.benthic ) evalDir( this.yaw, diveP );
			// Evaluate wide lateral & rear corridors when forward cone is tight
			if ( fwdClear < 0.72 || Math.max( cL2, cR2 ) < 0.78 ) {
				for ( let i = 0; i < FAN_WIDE.length; i ++ ) {
					evalDir( this.yaw + FAN_WIDE[ i ], 0.08 );
				}
			}
			// Lock turn direction while actively evading so the fish commits gracefully around the obstacle
			const chosenDelta = wrapPi( bestYaw - this.yaw );
			if ( Math.abs( chosenDelta ) > 0.2 && this.avoidLock <= 0.1 ) {
				this.avoidSign = chosenDelta >= 0 ? 1 : - 1;
				this.avoidLock = 0.75 + 0.55 * danger;
			}
			// Blend smoothly into the safest context-steered direction
			const steerBlend = clamp( danger * 1.35 + ( fwdClear < 0.85 ? 0.25 : 0 ), 0, 1 );
			yawTo = wrapPi( yawTo + wrapPi( bestYaw - yawTo ) * steerBlend );
			pitchTo = lerp( pitchTo, bestPitch, clamp( steerBlend * 1.1, 0, 1 ) );

			// Smooth predictive braking proportional to closeness of forward obstacle
			if ( fwdClear < 0.85 ) {
				const k = clamp( ( 0.85 - fwdClear ) / 0.85, 0, 1 );
				if ( g.pivot >= 0.5 && fwdClear < 0.22 && bestClear < 0.65 ) {
					// Agile paired-fin fish can softly back-paddle while turning out of a dead end
					reverseBack = true;
					brake = - 0.18;
				} else {
					const minBrake = g.pivot >= 0.5 ? 0.08 : 0.26;
					brake = lerp( 1, minBrake, k * k );
				}
			}

			// If our current goal sits behind an obstacle for > 0.45 s, pick a new unobstructed goal
			if ( fwdClear < 0.55 && Math.abs( wrapPi( Math.atan2( - _d.z, _d.x ) - this.yaw ) ) < 0.8 ) {
				this.blockedT += dt;
				if ( this.blockedT > 0.45 ) {
					this.blockedT = 0;
					this.pickGoal();
				}
			} else {
				this.blockedT = Math.max( 0, this.blockedT - dt * 1.5 );
			}
		} else {
			this.blockedT = Math.max( 0, this.blockedT - dt * 2 );
		}

		// ---- the kelp: weave smoothly round stalks, banking naturally into the turn
		const kp = life.kelpNear( this.pos.x, this.pos.y, this.pos.z, ax0, az0, this.bodyLen * 1.0 + 0.55, this.half.z + 0.32 );
		if ( kp ) {
			const kk = 1 - kp.d / ( this.bodyLen * 1.0 + 0.55 );
			yawTo = this.yaw + wrapPi( yawTo - this.yaw ) * ( 1 - 0.55 * kk ) - kp.side * ( 0.38 + 0.52 * kk );
			const nudge = Math.max( 0, this.half.z + 0.32 - kp.d ) * 2.6 * dt;
			this.pos.x += kp.nx * nudge; this.pos.z += kp.nz * nudge;
		}

		// Speed update (faster deceleration when braking for an obstacle)
		const targetSpeed = reverseBack ? - cruise * 0.18 : want * brake;
		const speedRate = targetSpeed < this.speed && danger > 0.2 ? accel * ( 1.6 + danger * 2.4 ) : accel;
		this.prevSpeed = this.speed;
		this.speed += ( targetSpeed - this.speed ) * damp( speedRate, dt );
		const way = clamp( Math.abs( this.speed ) / Math.max( cruise, 1e-4 ), 0, 1.5 );

		// ---- terrain slope alignment near the seabed (so fish follow rises gracefully and benthic fish rest flat)
		const cB = life.solid( this.pos.x, this.pos.y, this.pos.z );
		const floorHere = life.floorAt( this.pos.x, this.pos.z, this.pos.y );
		const aboveBed = this.pos.y - floorHere - this.reach;
		const nearBed = 1 - clamp( aboveBed / Math.max( this.bodyLen * 0.65, 0.28 ) );
		const beatRecoil = ( ! this.horse && this.anim.swim && way > 0.15 )
			? Math.sin( this.t * this.build.swim.freq - 0.6 ) * g.recoil * clamp( way, 0, 1.2 ) * this.ampK
			: 0;
		let rollTo = clamp( - this.yawRate * g.bank * ( 0.45 + 0.35 * way ), - 0.68, 0.68 ) + beatRecoil;
		if ( nearBed > 0 ) {
			const hx = cy * this.half.x, hz = - sy * this.half.x;
			const fS = life.floorAt( this.pos.x + hx, this.pos.z + hz, this.pos.y );
			const fT = life.floorAt( this.pos.x - hx, this.pos.z - hz, this.pos.y );
			const slope = clamp( Math.atan2( fS - fT, Math.max( 2 * this.half.x, 0.08 ) ), - g.pitch * 1.25, g.pitch * 1.25 );
			const resting = this.mode === 'rest' && this.benthic;
			const kb = resting ? nearBed : nearBed * 0.72;
			pitchTo = lerp( pitchTo, resting ? slope : Math.max( slope, pitchTo ), kb );
			if ( resting ) {
				const sx = - sy * this.half.z, sz = - cy * this.half.z;
				const fL = life.floorAt( this.pos.x + sx, this.pos.z + sz, this.pos.y );
				const fR = life.floorAt( this.pos.x - sx, this.pos.z - sz, this.pos.y );
				rollTo = lerp( rollTo, clamp( Math.atan2( fL - fR, Math.max( 2 * this.half.z, 0.08 ) ), - 0.55, 0.55 ), nearBed );
			}
		}

		// Turn rate with emergency C-turn pivot boost so even sharks/tunas/rays never lock up when braking for a rock
		const urgency = Math.max( danger, this.escapeT > 0 ? 0.75 : 0, clamp( this.hitRecent, 0, 1 ) );
		const effPivot = Math.max( g.pivot, urgency * 0.78 );
		const turnBoost = 1 + urgency * 0.92;
		const maxTurn = g.turn * this.turnK * ( effPivot + ( 1 - effPivot ) * clamp( way, 0, 1.3 ) ) * turnBoost;
		let yawErr = wrapPi( yawTo - this.yaw );
		// Prevent ±PI floating-point flip-flop: commit to avoidSign near 180°
		if ( Math.abs( yawErr ) > 2.95 ) yawErr = Math.PI * this.avoidSign;
		this.lookYaw = clamp( yawErr * 0.45, - 0.55, 0.55 );
		this.lookPitch = clamp( ( pitchTo - this.pitch ) * 0.6, - 0.35, 0.35 );

		const turn = clamp( yawErr * ( 2.35 + urgency * 1.2 ), - maxTurn, maxTurn );
		this.yawRate += ( turn - this.yawRate ) * damp( 4.6 + urgency * 3.2, dt );
		this.yaw = wrapPi( this.yaw + this.yawRate * dt );

		const prevPitch = this.pitch;
		this.pitch += ( pitchTo - this.pitch ) * damp( 2.8 + urgency * 2.2, dt );
		this.pitchRate = dt > 1e-4 ? clamp( ( this.pitch - prevPitch ) / dt, - 3, 3 ) : 0;
		this.roll += ( rollTo - this.roll ) * damp( 3.6, dt );

		// ---- advance position in the updated heading frame
		const cy1 = Math.cos( this.yaw ), sy1 = Math.sin( this.yaw );
		const cp1 = Math.cos( this.pitch ), sp1 = Math.sin( this.pitch );
		const ax = cy1 * cp1, ay = sp1, az = - sy1 * cp1;
		const rx = sy1, rz = cy1; // right flank in XZ (+Z when yaw=0)
		const px = this.pos.x, py = this.pos.y, pz = this.pos.z;
		this.pos.x += ax * this.speed * dt;
		this.pos.z += az * this.speed * dt;
		this.pos.y += ay * this.speed * dt;

		// Gentle vertical climb when resting benthic fish settles cleanly to just above the bed
		if ( this.mode === 'rest' && this.benthic ) {
			const lo = life.column( this.pos.x, this.pos.z, this.pos.y, this ).lo;
			this.pos.y += ( lo - this.pos.y ) * damp( 0.9, dt );
		}

		// Shallow water guard: prevent entering water too thin for the fish's height
		const c = life.column( this.pos.x, this.pos.z, this.pos.y, this );
		if ( c.hi - c.lo < 0.18 ) {
			this.pos.x = px; this.pos.y = py; this.pos.z = pz;
			this.hitRecent = Math.min( 1.5, this.hitRecent + 0.5 );
			this.escapeT = Math.max( this.escapeT, 1.2 );
			const eyaw = this.pickEscapeGoal();
			this.hoverYaw = eyaw;
			if ( this.mode === 'hover' || this.mode === 'rest' ) { this.mode = 'cruise'; this.timer = 3; }
		} else if ( c.hi - c.lo > this.reach * 2.1 + 0.4 && cB > Math.min( probeRad, 0.65 ) + 0.15 && fwdClear > 0.75 ) {
			this.safe.copy( this.pos );
		}

		// ---- Multi-point hard collision resolution + tangent slide (snout, spine, tail & left/right flanks)
		const bodyPad = Math.min( this.half.y * 0.95 + 0.08, 0.62 );
		const flankPad = Math.min( Math.max( 0.08, this.half.y * 0.6 + 0.06 ), 0.48 );
		let collided = false;
		let noseNx = 0, noseNy = 0, noseNz = 0, noseHit = 0;

		const resolvePt = ( qx, qy, qz, pad, isNose ) => {
			const d0 = life.solid( qx, qy, qz );
			if ( d0 >= pad ) return;
			collided = true;
			const pen = pad - d0;
			life.solidGrad( qx, qy, qz, 0.24, _g );
			// Allow strong immediate push-out when deeply embedded so the fish never sinks into a rock
			const maxPush = pen > 0.35 ? Math.min( pen, 0.45 + speedPos * dt * 2 ) : Math.min( pen, ( 1.4 + speedPos * 1.4 ) * dt + 0.04 );
			this.pos.x += _g.x * maxPush;
			this.pos.y += _g.y * maxPush;
			this.pos.z += _g.z * maxPush;
			if ( isNose && pen > noseHit ) {
				noseHit = pen; noseNx = _g.x; noseNy = _g.y; noseNz = _g.z;
			}
		};

		// 5 stations along spine (snout -> tail)
		const hx = this.half.x;
		resolvePt( this.pos.x + ax * hx * 0.92, this.pos.y + ay * hx * 0.92, this.pos.z + az * hx * 0.92, bodyPad, true );
		resolvePt( this.pos.x + ax * hx * 0.46, this.pos.y + ay * hx * 0.46, this.pos.z + az * hx * 0.46, bodyPad, true );
		resolvePt( this.pos.x, this.pos.y, this.pos.z, bodyPad, false );
		resolvePt( this.pos.x - ax * hx * 0.48, this.pos.y - ay * hx * 0.48, this.pos.z - az * hx * 0.48, bodyPad * 0.9, false );
		resolvePt( this.pos.x - ax * hx * 0.92, this.pos.y - ay * hx * 0.92, this.pos.z - az * hx * 0.92, bodyPad * 0.85, false );
		// Left and right wingtips/flanks for wide-bodied fishes and rays
		if ( this.half.z > 0.09 ) {
			const fz = this.half.z * 0.85;
			resolvePt( this.pos.x + rx * fz, this.pos.y, this.pos.z + rz * fz, flankPad, false );
			resolvePt( this.pos.x - rx * fz, this.pos.y, this.pos.z - rz * fz, flankPad, false );
		}

		// Smooth tangent deflection when the nose brushes a rock or cliff so the fish glides past instead of bonking
		if ( noseHit > 0 ) {
			const into = - ( ax * noseNx + ay * noseNy + az * noseNz );
			if ( into > 0 ) {
				this.speed *= Math.max( 0.2, 1 - into * 0.55 );
				// Project forward vector onto the horizontal tangent of the rock face
				let tx = ax + noseNx * into * 1.15;
				let tz = az + noseNz * into * 1.15;
				const tl = Math.hypot( tx, tz );
				if ( tl > 0.08 ) {
					const tanYaw = Math.atan2( - tz, tx );
					const dy = wrapPi( tanYaw - this.yaw );
					this.yaw = wrapPi( this.yaw + clamp( dy, - 2.6 * dt, 2.6 * dt ) );
					this.yawRate += ( clamp( dy * 3.0, - maxTurn, maxTurn ) - this.yawRate ) * damp( 7, dt );
					if ( Math.abs( dy ) > 0.08 ) { this.avoidSign = dy >= 0 ? 1 : - 1; this.avoidLock = 0.9; }
				}
				if ( noseNy > 0.35 && this.pitch < 0.25 ) {
					this.pitch += Math.min( 0.35 - this.pitch, 1.8 * dt );
				}
			}
		}
		if ( collided ) this.hitRecent = Math.min( 1.5, this.hitRecent + dt * 3.5 + 0.12 );

		// ---- Stuck detector & active unstick recovery (handles corners, tight crevices & newly streamed chunks)
		if ( moving || g.keep > 0 ) {
			this.progressT += dt;
			if ( this.progressT >= 1.0 ) {
				const moved = this.pos.distanceTo( this.progressPos );
				const expected = Math.max( 0.14, Math.min( this.bodyLen * 0.38, cruise * 0.32 ) );
				if ( moved < expected && ( this.hitRecent > 0.15 || fwdClear < 0.45 ) ) {
					this.stuckT += this.progressT;
					if ( this.stuckT >= 1.0 ) {
						this.escapeT = 1.8;
						this.mode = 'cruise';
						this.timer = Math.max( this.timer, 3.5 );
						this.pickEscapeGoal();
					}
					if ( this.stuckT >= 2.8 && this.pos.distanceTo( this.safe ) > 0.25 ) {
						// Truly wedged (e.g. inside a newly loaded reef chunk): smoothly release to last known open water
						this.pos.lerp( this.safe, 0.65 );
						this.stuckT = 0;
						this.pickEscapeGoal();
					}
				} else {
					this.stuckT = Math.max( 0, this.stuckT - this.progressT * 1.5 );
				}
				this.progressPos.copy( this.pos );
				this.progressT = 0;
			}
		} else {
			this.progressT = 0;
			this.stuckT = Math.max( 0, this.stuckT - dt );
			this.progressPos.copy( this.pos );
		}

		// ---- Tail-beat stride coupling + acceleration/turn/climb effort + dynamic spine C-bend & arch
		const accelAmt = dt > 1e-4 ? clamp( ( this.speed - this.prevSpeed ) / ( dt * Math.max( cruise, 0.15 ) ), - 0.5, 1.5 ) : 0;
		const turnEffort = clamp( Math.abs( this.yawRate ) / Math.max( g.turn * this.turnK, 0.4 ), 0, 1.2 );
		const climbEffort = clamp( Math.sin( this.pitch ) * 0.65, - 0.18, 0.45 );
		const targetEffort = clamp( Math.max( 0, accelAmt * 0.45 ) + turnEffort * 0.42 + ( this.mode === 'dart' ? 0.55 : 0 ) + Math.max( 0, climbEffort * 0.5 ), 0, 1.0 );
		this.effort += ( targetEffort - this.effort ) * damp( 4.5, dt );

		// Spine curvature tracks turn rate (slightly damped so head leads and tail smoothly arcs around obstacles)
		const bendTarget = clamp( this.yawRate * g.flex * ( 0.62 + 0.34 * clamp( way, 0.25, 1.2 ) ), - 0.34, 0.34 );
		const archTarget = clamp( this.pitchRate * g.arch * 0.8, - 0.20, 0.20 );
		this.bend += ( bendTarget - this.bend ) * damp( 5.8, dt );
		this.arch += ( archTarget - this.arch ) * damp( 5.0, dt );

		const speedForBeat = Math.max( 0, this.speed ) * ( 1 + turnEffort * 0.26 + Math.max( 0, climbEffort * 0.25 ) );
		const beat = this.horse ? 1 : clamp( speedForBeat / ( g.stride * this.bodyLen * this.beat0 ), this.mode === 'rest' ? 0.32 : 0.48, 3.2 );
		this.rate += ( beat - this.rate ) * damp( 3.4, dt );
		const baseEff = amp >= 0 ? amp : clamp( 0.18 + 0.82 * Math.pow( way, 0.68 ) + turnEffort * 0.22 + Math.max( 0, accelAmt * 0.18 ) + climbEffort * 0.12, 0.16, 1.38 );
		this.ampK += ( baseEff - this.ampK ) * damp( 3.8, dt );
		this.wingK += ( ( this.mode === 'glide' ? 0.25 : clamp( 0.32 + 0.68 * way + turnEffort * 0.16, 0.3, 1.25 ) ) - this.wingK ) * damp( 2.8, dt );
	}
	// under the waves: depth limits, the swell's heave, never above a wave trough, and never sunk into the bed
	settle( dt ) {
		const life = this.life, reach = this.reach;
		const c = life.column( this.pos.x, this.pos.z, this.pos.y, this );
		this.pos.y = c.hi > c.lo ? clamp( this.pos.y, c.lo, c.hi ) : c.hi;
		// the swell heaves the whole water column, less with depth: the fish rides it
		const heave = ( c.surface - c.level ) * Math.exp( - Math.max( 0, c.level - this.pos.y ) / SURGE_DECAY );
		this.surge += ( heave - this.surge ) * damp( 14, dt );
		const bobAmp = this.mode === 'rest' && this.benthic ? 0.004 : 0.028;
		const bob = this.anim.swim ? Math.sin( this.t * 0.85 ) * bobAmp * this.scale : 0;
		let y = this.pos.y + this.surge + bob;
		// lowest water over snout/middle/tail AND highest seabed under snout/middle/tail
		const fx = Math.cos( this.yaw ) * this.half.x * 0.85, fz = - Math.sin( this.yaw ) * this.half.x * 0.85;
		let top = c.surface;
		top = Math.min( top, life.surfaceAt( this.pos.x + fx, this.pos.z + fz ), life.surfaceAt( this.pos.x - fx, this.pos.z - fz ) );
		const lid = top - reach * 1.08 - 0.06 - 0.03 * this.bodyLen;
		const bedCenter = life.floorAt( this.pos.x, this.pos.z, this.pos.y );
		const bedSnout = life.floorAt( this.pos.x + fx, this.pos.z + fz, this.pos.y );
		const bedTail = life.floorAt( this.pos.x - fx, this.pos.z - fz, this.pos.y );
		const bedHigh = Math.max( bedCenter, ( bedCenter + bedSnout ) * 0.5, ( bedCenter + bedTail ) * 0.5 );
		const sillPad = Math.max( reach, this.bellyOff ) * 1.04 + ( this.midwaterStill ? 0.55 : 0.04 );
		const sill = bedHigh + sillPad;
		if ( sill < lid ) {
			if ( y < sill ) y = sill;
			if ( y > lid ) y = lid;
		} else if ( y > lid ) {
			y = lid;
		}
		this.top = top;
		this.holder.position.set( this.pos.x, y, this.pos.z );
		this.holder.quaternion.setFromAxisAngle( Y, this.yaw ).multiply( _qa.setFromAxisAngle( Z, this.pitch ) ).multiply( _qb.setFromAxisAngle( X, this.roll ) );
	}
	// the fishes project's Viewer loop, for this fish (plus dynamic spine curvature & aware eye gaze)
	animate( dt ) {
		const P = this.anim, f = this.build, u = f.uniforms, sp = this.sp;
		const live = P.swim ? lerp( 1, this.rate, 0.55 ) : 1;
		if ( P.swim ) this.t += dt * this.rate;
		this.clock += dt;
		u.uTime.value = this.t;
		u.uClock.value = this.clock;
		// materialising (snappier for pre-baked instant spawns)
		if ( this.revealT < 2 ) {
			this.revealT += dt;
			const delay = this.fastReveal ? 0.02 : 0.12;
			const dur = this.fastReveal ? 0.42 : 1.3;
			const k = clamp( ( this.revealT - delay ) / dur );
			u.uReveal.value = k >= 1 ? 1 : 1 - Math.pow( 1 - k, 1.8 );
			u.uRevealC.value.copy( this.holder.position );
			if ( k >= 1 ) this.revealT = 2;
		}
		let g = 0;
		const strikeAt = ( cyc ) => {
			if ( sp.horse ) return sm( clamp( cyc < 0.11 ? cyc / 0.11 : ( 0.46 - cyc ) / 0.35 ) );
			return sm( clamp( cyc < 0.22 ? cyc / 0.22 : cyc < 0.39 ? 1 : cyc < 1.12 ? 1 - ( cyc - 0.39 ) / 0.73 : 0 ) );
		};
		// it feeds now and then
		if ( P.breathe ) { this.feedT -= dt; if ( this.feedT <= 0 ) { this.feedT = rnd( 18, 55 ); this.strikeT = 0; } }
		if ( this.strikeT < 1.12 ) { this.strikeT += dt; g = Math.max( g, strikeAt( this.strikeT ) ); }
		// two-phase respiration: the buccal pump draws water in through parting lips, ~115 degrees later the opercula expel it
		const strike = g;
		const isShark = sp.skin.kind === 'placoid', isDeep = /Deep sea/.test( sp.group );
		const respHz = isShark ? 0.62 : isDeep ? 0.68 : clamp( 1.18 - Math.log10( Math.max( 0.04, sp.lenM ) / 0.08 ) * 0.24, 0.68, 1.24 );
		this.bt += dt * ( live * ( 1 + this.effort * 0.22 ) );
		const ph = this.bt * TAU * respHz;
		const depthDrift = 0.84 + 0.14 * Math.sin( this.bt * 0.37 ) + 0.05 * Math.sin( this.bt * 0.89 );
		const cycIn = ( ( ( ph / TAU ) % 1 ) + 1 ) % 1;
		const inhale = P.breathe ? ( cycIn < 0.42 ? sm( cycIn / 0.42 ) : 1 - sm( ( cycIn - 0.42 ) / 0.58 ) ) * depthDrift : 0;
		const cycEx = ( ( ( ( ph - 2.02 ) / TAU ) % 1 ) + 1 ) % 1;
		const exhale = P.breathe ? ( cycEx < 0.32 ? sm( cycEx / 0.32 ) : 1 - sm( ( cycEx - 0.32 ) / 0.68 ) ) * depthDrift : 0;
		const breathGape = sp.horse ? 0.08 : sp.mouth.gape < 0.045 ? 0.074 : 0.056;
		g = Math.max( g, inhale * breathGape );
		const flareTarget = strike > 0.22 ? clamp( ( strike - 0.18 ) / 0.65, 0, 1 ) : 0;
		this.flare += ( flareTarget - this.flare ) * Math.min( 1, dt * ( flareTarget > this.flare ? 11 : 5.5 ) );
		u.uBreathIn.value = inhale;
		u.uBreathPhase.value = ph;
		u.uBreath.value = Math.max( exhale, this.flare * ( isShark ? 1.12 : 1.46 ) );
		this.jaw += ( g - this.jaw ) * ( 1 - Math.exp( - dt * 31 ) );
		u.uGape.value = this.jaw * u.uMaxGape.value;
		// the body wave and the wings, as hard as the gait works them
		const body = f.model.bent || ! P.swim ? 0 : f.swim.amp * this.ampK;
		const wing = P.swim && P.fins ? f.wing * this.wingK : 0;
		const ease = 1 - Math.exp( - dt * 12 );
		u.uAmp.value += ( body - u.uAmp.value ) * ease;
		u.uWing.value += ( wing - u.uWing.value ) * ease;
		// dynamic spine C-bend, vertical arch, asymmetric pectoral steering & 2nd-harmonic muscular wave
		if ( u.uTurn && u.uTurn.value ) {
			if ( ! P.swim || f.model.bent ) {
				u.uTurn.value.set( 0, 0, 0, 0 );
			} else if ( sp.plan === 'flatR' ) {
				u.uTurn.value.set( - this.arch, this.bend * 0.7, this.effort, this.gait.harm );
			} else if ( sp.plan === 'flatL' ) {
				u.uTurn.value.set( this.arch, - this.bend * 0.7, this.effort, this.gait.harm );
			} else {
				u.uTurn.value.set( this.bend, this.arch, this.effort, this.gait.harm * ( 0.75 + 0.55 * this.effort ) );
			}
		}
		// articulated fins run on their own clock so they keep sculling while hovering & maneuvering
		const finLive = live * ( 1 + this.effort * 0.35 + ( this.mode === 'hover' ? 0.18 : 0 ) );
		if ( P.fins ) this.ft += dt * finLive;
		u.uFinT.value = this.ft;
		u.uFinAct.value += ( ( P.fins ? 1 : 0 ) - u.uFinAct.value ) * Math.min( 1, dt * 4 );
		// eyes: saccades biased toward upcoming turn direction, glancing at diver when close, converging on strike
		if ( P.eyes ) {
			this.sac -= dt;
			if ( this.sac <= 0 ) {
				this.sac = 0.55 + Math.random() * 2.0;
				const biasY = clamp( this.lookYaw, - 0.35, 0.35 );
				const biasP = clamp( this.lookPitch, - 0.25, 0.25 );
				const yaw = biasY + ( - 0.24 + Math.random() * 0.68 );
				const pitch = biasP + ( Math.random() - 0.5 ) * 0.38;
				this.tg = [ yaw, pitch, yaw + ( Math.random() - 0.5 ) * 0.26, pitch + ( Math.random() - 0.5 ) * 0.12 ];
			}
		} else this.tg = [ 0.15, 0, 0.15, 0 ];
		if ( strike > 0.25 ) this.tg = [ 0.45, - 0.06, 0.45, - 0.06 ];
		const kk = 1 - Math.exp( - dt * 18 ), gz = this.gz;
		for ( let i = 0; i < 4; i ++ ) gz[ i ] += ( this.tg[ i ] - gz[ i ] ) * kk;
		// fixational drift + tremor: a living eye is never perfectly still
		const dr = P.eyes ? 1 : 0, c = this.clock;
		const e0 = gz[ 0 ] + dr * ( 0.018 * Math.sin( c * 0.9 ) + 0.004 * Math.sin( c * 31 ) );
		const e1 = gz[ 1 ] + dr * ( 0.018 * Math.sin( c * 1.13 + 1.7 ) + 0.004 * Math.sin( c * 31 + 2.3 ) );
		const e2 = gz[ 2 ] + dr * ( 0.018 * Math.sin( c * 1.36 + 3.4 ) + 0.004 * Math.sin( c * 31 + 4.6 ) );
		const e3 = gz[ 3 ] + dr * ( 0.018 * Math.sin( c * 1.59 + 5.1 ) + 0.004 * Math.sin( c * 31 + 6.9 ) );
		u.uGazeR.value.set( Math.sin( e0 ) * Math.cos( e1 ), Math.sin( e1 ), Math.cos( e0 ) * Math.cos( e1 ) );
		u.uGazeL.value.set( Math.sin( e2 ) * Math.cos( e3 ), Math.sin( e3 ), Math.cos( e2 ) * Math.cos( e3 ) );
		u.uPupil.value += ( ( strike > 0.25 ? 0.55 : 0.12 + this.effort * 0.14 ) - u.uPupil.value ) * Math.min( 1, dt * 3 );
		if ( f.tick ) f.tick( { ft: this.ft, clock: this.clock, dt, fins: P.fins, eyes: P.eyes, swim: P.swim, gape: this.jaw } );
	}
	// blended parts (fin membranes, corneas) against the water sheets, which are drawn in the same late pass:
	// after them when the eye is under water, before them when it looks down from the air
	setUnder( under ) {
		for ( const [ m, order ] of this.late ) m.renderOrder = order + ( under ? 2000 : - 2000 );
	}
	// the inspection lamp: white light, no water colour and no murk on this fish
	setLamp( on ) {
		if ( this.lamp === on ) return;
		this.lamp = on;
		this.holder.traverse( ( m ) => {
			if ( ! m.isMesh ) return;
			for ( const x of materialsOf( m ) ) { x.underwaterLighting = 'none'; x.setDefine( 'NO_MURK', on ? 1 : 0 ); }
		} );
	}
}
export class FishLife {
	constructor( { scene, camera, water, data, marine = null, freshwater = null, boat = null, engine = null, quality = 'balanced' } ) {
		this.scene = scene;
		this.camera = camera;
		this.water = water;
		this.data = data;
		this.marine = marine;
		this.freshwater = freshwater;
		this.boat = boat;
		this.engine = engine;
		this.quality = quality;
		this.budget = getFishBudget( quality );
		this.fishes = [];
		this.schools = [];
		this.imposters = [];
		this.families = new Map();
		this.focus = null;
		this._inspectSchool = null; // { school, index, proxy } when inspecting an individual from a live school
		this._allFrozen = false;
		this._hasFishFlag = false;
		this._clock = 0;
		this.view = 'three';
		this.orbit = { th: 0, pol: 1.2, dist: 3, thT: 0, polT: 1.2, distT: 3, pos: new Vector3(), aim: new Vector3(), along: 0 };
		this._under = null;
		this.eye = camera.position; // the fishes keep gently clear of it
		this._col = { lo: 0, hi: 0, surface: 0, level: 0 };
		this._saved = null;
		this.version = 0;
		this.streamer = new FishStreamer( this );
		fishBakeStore.init().then( () => { this.streamer.onStoreReady(); this._changed(); } ).catch( () => {} );
	}
	prewarm() {
