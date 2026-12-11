		m[ 2 ] = - L[ 0 ] / ( d1 - d0 ); m[ 6 ] = - L[ 1 ] / ( d1 - d0 ); m[ 10 ] = - L[ 2 ] / ( d1 - d0 ); m[ 14 ] = tz;
		m[ 3 ] = 0; m[ 7 ] = 0; m[ 11 ] = 0; m[ 15 ] = 1;
		for ( let i = 0; i < 16; i ++ ) { this.UBS[ 16 + i ] = m[ i ]; this.UB[ 16 + i ] = m[ i ]; }
		for ( let i = 0; i < 3; i ++ ) { this.UB[ 48 + i ] = this.UBS[ 48 + i ] = L[ i ]; }
		this.UBS[ 32 ] = cx; this.UBS[ 33 ] = cy; this.UBS[ 34 ] = cz; this.UBS[ 35 ] = G.time.value;
		this.UBS[ 52 ] = 0; // res.x == 0 marks shadow pass
		this.UBS[ 58 ] = 1;
		this.UBS[ 59 ] = G.seaLevel.value || 0;
		this.queue.writeBuffer( this.uboS, 0, this.UBS );

	}

	// water: the WaterSheets whose open sea stands over the kelp. Its kelpSea() fills the shaders' wave fields each
	// frame, so the plants ride the waves that are drawn and stay under them (SeakelpShaders.js seaOrbit).
	setSea( water ) {

		this.sea = water || null;

	}

	update( _dt, camera, shifting = false, inlandDive = false ) {

		const ox = this.data.offsetX, oz = this.data.offsetZ;
		if ( ox !== this._lastOffsetX || oz !== this._lastOffsetZ ) {
			this._lastOffsetX = ox;
			this._lastOffsetZ = oz;
			if ( this.SHADOW > 0 ) this.shadowDirty = true;
		}

		camera.updateMatrixWorld();
		const e = camera.matrixWorld.elements;
		const cx = e[ 12 ], cy = e[ 13 ], cz = e[ 14 ];
		const rx = e[ 0 ], ry = e[ 1 ], rz = e[ 2 ];
		const ux = e[ 4 ], uy = e[ 5 ], uz = e[ 6 ];
		const fx = - e[ 8 ], fy = - e[ 9 ], fz = - e[ 10 ];
		const p11 = camera.projectionMatrix.elements[ 5 ] || 1.732;
		const p00 = camera.projectionMatrix.elements[ 0 ] || 1.0;
		const tanY = 1 / abs( p11 );
		const tanX = 1 / abs( p00 );

		const cs = this._camState;
		cs.cx = cx; cs.cy = cy; cs.cz = cz;
		cs.rx = rx; cs.ry = ry; cs.rz = rz;
		cs.ux = ux; cs.uy = uy; cs.uz = uz;
		cs.fx = fx; cs.fy = fy; cs.fz = fz;
		cs.tanX = tanX; cs.tanY = tanY;

		// Extract exact 6 inward-facing frustum planes from the camera's reversed-Z viewProj
		camera.matrixWorldInverse.copy( camera.matrixWorld ).invert();
		_vpMat.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse );
		_frust.setFromProjectionMatrix( _vpMat );
		const P = this._planes, A = this._planesAbs;
		for ( let i = 0; i < 6; i ++ ) {
			const pl = _frust.planes[ i ], n = pl.normal, o = i * 4, a = i * 3;
			P[ o ] = n.x; P[ o + 1 ] = n.y; P[ o + 2 ] = n.z; P[ o + 3 ] = pl.constant;
			A[ a ] = abs( n.x ); A[ a + 1 ] = abs( n.y ); A[ a + 2 ] = abs( n.z );
		}

		const sea = G.seaLevel.value || 0;
		const under = G.cameraUnderwater.value > 0.5;
		// Analytic horizon check: if eye is above sea level and the lowest screen ray points upward (minRayY >= 0),
		// or if WaterSheets determined no sea surface is visible in the camera view, no marine geometry can be seen.
		const minRayY = fy - abs( ry ) * tanX - abs( uy ) * tanY;
		const seaHidden = ! under && this.sea && this.sea.sea && ! this.sea.sea.visible;
		const aboveHorizon = ( ! under && cy > sea + 0.15 && minRayY >= 0 ) || seaHidden;
		this._under = under;
		this._inlandDive = !! inlandDive;
		this._aboveHorizon = aboveHorizon;
		this._sea = sea;

		const vx = cx + ox, vz = cz + oz;
		const camCX = floor( vx / CHUNK_W ), camCZ = floor( vz / CHUNK_W );
		if ( ! shifting && ( this._tick ++ % 3 ) === 0 ) {
			this._streamStep( camCX, camCZ, vx, vz, under, sea, cx, cy, cz );
		}

		// Visible horizon reach: full murk horizon underwater, optical shallow-water horizon above water
		const reach = under ? this.baseReach : min( this.baseReach, this.aboveReach );
		this.reach = reach;

		const act = this.activeChunks;
		act.length = 0;
		if ( ! this._inlandDive && ! aboveHorizon && ( under || cy - sea < 55 ) ) {
			const r2 = reach * reach;
			for ( const ch of this.chunksMap.values() ) {
				if ( ch.empty ) continue;
				const x1 = ch.x0 - ox, z1 = ch.z0 - oz;
				const dx = max( x1 - cx, cx - ( x1 + CHUNK_W ), 0 ), dz = max( z1 - cz, cz - ( z1 + CHUNK_W ), 0 );
				const d2 = dx * dx + dz * dz;
				if ( d2 >= r2 ) continue;
				// From above water, skip chunks whose entire floor & crowns sit below optically visible depth
				if ( ! under && sea - ch.yMax > this.aboveMaxDepth ) continue;
				// Also skip deep bare-seabed chunks above water when floor is deep and crowns don't reach shallow top layer
				const fMax = ch.floorMax !== undefined ? ch.floorMax : ch.yMax;
				if ( ! under && sea - fMax > this.aboveMaxDepth && sea - ch.yMax > this.aboveMaxDepth * 0.55 ) continue;
				const mx = x1 + CHUNK_W * 0.5 - cx, mz = z1 + CHUNK_W * 0.5 - cz;
				ch._dmin2 = d2;
				ch._dist2 = mx * mx + mz * mz;
				act.push( ch );
			}
			act.sort( ( a, b ) => a._dist2 - b._dist2 );
			if ( act.length > this.maxActive ) act.length = this.maxActive;
		}

		// Write per-chunk origins and filter to strictly in-view chunks (visChunks)
		const cData = this.chunkUBData;
		const vis = this.visChunks;
		vis.length = 0;
		for ( let k = 0; k < act.length; k ++ ) {
			const ch = act[ k ];
			ch._slot = k;
			const o = ( k * CHUNK_UBO_STRIDE ) >> 2;
			cData[ o ] = ch.x0 - ox;
			cData[ o + 1 ] = ch.z0 - oz;
			cData[ o + 2 ] = ch.x0;
			cData[ o + 3 ] = ch.z0;
			if ( this._chunkVisible( ch, sea ) ) vis.push( ch );
		}
		if ( act.length > 0 ) {
			this.queue.writeBuffer( this.uboChunks, 0, cData.buffer, 0, act.length * CHUNK_UBO_STRIDE );
		}

		// Sync 11x11 Terrain seabed discard mask strictly to chunks actually drawn this frame:
		// anywhere seakelp isn't drawn (beyond horizon, deep ocean from air, or unloaded), Terrain keeps its seabed seamlessly.
		if ( this.terrain && this.terrain.setSeakelpMask ) {
			const orgCX = camCX - 5, orgCZ = camCZ - 5;
			const bits = this._maskBits;
			bits[ 0 ] = bits[ 1 ] = bits[ 2 ] = bits[ 3 ] = 0;
			for ( let k = 0; k < vis.length; k ++ ) {
				const ch = vis[ k ];
				const fMax = ch.floorMax !== undefined ? ch.floorMax : ch.yMax;
				// Underwater, a chunk entirely past the seabed fog cap draws no seabed,
				// so it must not mask the main Terrain's seabed either.
				if ( ch.T.ni === 0 || ( ! under && sea - fMax > this.aboveMaxDepth ) || ( under && ch._dmin2 >= this.sbCapDist * this.sbCapDist ) ) continue;
				const dx = ch.cx - orgCX, dz = ch.cz - orgCZ;
				if ( dx >= 0 && dx < 11 && dz >= 0 && dz < 11 ) {
					const idx = dz * 11 + dx;
					bits[ idx >> 5 ] = ( bits[ idx >> 5 ] | ( 1 << ( idx & 31 ) ) ) >>> 0;
				}
			}
			this.terrain.setSeakelpMask( orgCX, orgCZ, bits, ox, oz );
		}

		this._computeRefractedSun();
		if ( this.SHADOW > 0 ) {
			const L = this._sun;
			if ( hypot( cx - this.shCX, cz - this.shCZ ) > this.shadowStep || hypot( L[ 0 ] - this._lastSunX, L[ 1 ] - this._lastSunY, L[ 2 ] - this._lastSunZ ) > 0.015 ) {
				this._lastSunX = L[ 0 ]; this._lastSunY = L[ 1 ]; this._lastSunZ = L[ 2 ];
				this.shadowDirty = true;
			}
		}

	}

	// Exact 6-plane frustum-AABB test (capped at sea level so looking above the sea horizon culls 100% of underwater chunks)
	_boxInFrustum( bx, by, bz, ex, ey, ez ) {

		const P = this._planes, A = this._planesAbs;
		for ( let i = 0; i < 6; i ++ ) {
			const o = i * 4, a = i * 3;
			if ( P[ o ] * bx + P[ o + 1 ] * by + P[ o + 2 ] * bz + P[ o + 3 ] + A[ a ] * ex + A[ a + 1 ] * ey + A[ a + 2 ] * ez < 0 ) return false;
		}
		return true;

	}

	_chunkVisible( ch, sea ) {

		const wavePad = this.sea && ! this._inlandDive ? min( 12, ( this.sea.seaHs || 0 ) * 0.85 ) : 0;
		const hw = CHUNK_W * 0.5 + 3 + wavePad;
		const y0 = ch.yMin - 2;
		const y1 = min( max( ch.yMax + 1, y0 + 2 ), sea + 0.1 );
		const bx = ch.x0 - this.data.offsetX + CHUNK_W * 0.5;
		const bz = ch.z0 - this.data.offsetZ + CHUNK_W * 0.5;
		if ( ! this._boxInFrustum( bx, ( y0 + y1 ) * 0.5, bz, hw, ( y1 - y0 ) * 0.5, hw ) ) return false;
		// When above water on land, reject underwater chunks hidden behind foreground island terrain
		if ( ! this._under && this.data && this.data.heights && ch._dmin2 > 22 * 22 ) {
			const cs = this._camState;
			if ( cs.cy > sea + 0.6 ) {
				const dx = bx - cs.cx, dz = bz - cs.cz;
				const dist = hypot( dx, dz );
				if ( dist > 32 ) {
					const rx = dx / dist, rz = dz / dist;
					const dNear = max( sqrt( ch._dmin2 ), 12 );
					const seaSlope = ( sea + 0.5 - cs.cy ) / dNear;
					let blocked = false;
					for ( let s = 8; s < dNear - 6; s += 10 ) {
						const gh = this.data.heightAt( cs.cx + rx * s, cs.cz + rz * s ) - 0.6;
						if ( ( gh - cs.cy ) / s > seaSlope + 0.03 ) { blocked = true; break; }
					}
					if ( blocked ) return false;
				}
			}
		}
		return true;

	}

	prepareRender( encoder, camera ) {

		this.frameTris = 0;
		this.drawCalls = 0;
		this.frameBreakdown = {};
		if ( this.visChunks.length === 0 ) return;

		const cs = this._camState;
		const F = FrameUniforms.fields;
		const vpEl = F.viewProj.value.elements;
		const m = this.UB;
		for ( let i = 0; i < 16; i ++ ) m[ i ] = vpEl[ i ];

		if ( this.SHADOW > 0 && this.shadowDirty ) {
			const floorY = this.data.heightAt( cs.cx, cs.cz );
			this.updateShadowMatrix( cs.cx, min( - 4, floorY + 14 ), cs.cz );
			this.shadowDirty = false;
			this._bakeShadowPass( encoder );
		} else {
			for ( let i = 0; i < 3; i ++ ) m[ 48 + i ] = this._sun[ i ];
		}

		const night = G.night.value || 0;
		const dayFactor = max( 0.14, 1.0 - night * 0.84 );
		const vx = cs.cx + this.data.offsetX, vz = cs.cz + this.data.offsetZ;
		const res = F.resolution.value;
		const W = res.x || 1280, H = res.y || 720;

		m[ 32 ] = cs.cx; m[ 33 ] = cs.cy; m[ 34 ] = cs.cz; m[ 35 ] = G.time.value;
		m[ 36 ] = cs.rx; m[ 37 ] = cs.ry; m[ 38 ] = cs.rz; m[ 39 ] = cs.tanX;
		m[ 40 ] = cs.ux; m[ 41 ] = cs.uy; m[ 42 ] = cs.uz; m[ 43 ] = cs.tanY;
		m[ 44 ] = cs.fx; m[ 45 ] = cs.fy; m[ 46 ] = cs.fz; m[ 47 ] = camera.near || 0.1;
		m[ 51 ] = zoneP( vx, vz, cs.cy );
		m[ 52 ] = W; m[ 53 ] = this._under ? 1 : 0; m[ 54 ] = 1 / W; m[ 55 ] = 1 / H;
		m[ 56 ] = G.exposure.value || 0.68;
		m[ 57 ] = dayFactor;
		m[ 58 ] = this.det;
		m[ 59 ] = G.seaLevel.value || 0;
		const mc = F.murkColor.value;
		m[ 60 ] = mc.r; m[ 61 ] = mc.g; m[ 62 ] = mc.b; m[ 63 ] = F.murkGlow.value;
		m[ 64 ] = F.murkStart.value; m[ 65 ] = F.murkEnd.value; m[ 66 ] = F.murkLevel.value; m[ 67 ] = 0;
		// the frame's real sun colour, scaled to the kelp shaders' lighting units (SeakelpShaders.js sunE):
		// warm at sunset, white at noon, moonlit at night — the plants follow the light they are lit by
		const sc = G.sunColor.value;
		const sunK = 1 / 6;
		m[ 68 ] = Math.min( sc.r * sunK, 3.2 );
		m[ 69 ] = Math.min( sc.g * sunK, 3.2 );
		m[ 70 ] = Math.min( sc.b * sunK, 3.2 );
		m[ 71 ] = 1;

		// the open sea over the kelp (none in the shadow bake's block, and none on a dive inland: wd.w = 0)
		if ( this.sea && ! this._inlandDive ) this.sea.kelpSea( m, KELP_SEA_BASE, KELP_SEA_K );
		else m[ KELP_UB_FLOATS - 1 ] = 0;
		this.queue.writeBuffer( this.ubo, 0, m );

	}

	_bakeShadowPass( encoder ) {

		const r = encoder.beginRenderPass( {
			colorAttachments: [],
			depthStencilAttachment: { view: this.tShadowView, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
		} );
		r.setBindGroup( 0, this.bg0s );
		const shLim2 = 95 * 95;
		const leafShLim2 = 62 * 62;
		for ( let k = 0; k < this.activeChunks.length; k ++ ) {
			const ch = this.activeChunks[ k ];
			if ( ch._dmin2 >= shLim2 ) continue;
			r.setBindGroup( 1, this.bgChunks, [ ch._slot * CHUNK_UBO_STRIDE ] );
			if ( ch.T.ni > 0 ) {
				r.setPipeline( this.pTerrSh );
				r.setVertexBuffer( 0, ch.vbTerrain );
				r.setVertexBuffer( 1, ch.ibSolids );
				r.setIndexBuffer( ch.ibTerrain, 'uint32' );
				r.drawIndexed( ch.T.ni, 1, 0, 0, ch.Wd.solids.nSolid );
			}
			r.setPipeline( this.pSolidSh );
			r.setVertexBuffer( 0, this.vbMesh );
			r.setVertexBuffer( 1, ch.ibSolids );
			r.setIndexBuffer( this.ibMesh, 'uint32' );
			for ( let i = 0; i < 12; i ++ ) {
				const g = ch.Wd.solids.ranges[ i ];
				if ( g[ 1 ] ) r.drawIndexed( this.meshes[ i ].ib.length, g[ 1 ], this.meshes[ i ].i0, this.meshes[ i ].v0, g[ 0 ] );
			}
			if ( ch.Wd.big.n > 0 && ch._dmin2 < leafShLim2 ) {
				r.setPipeline( this.pLeafSh );
				r.setVertexBuffer( 0, ch.ibBig );
				r.draw( 6, ch.Wd.big.n );
			}
		}
		r.end();

	}

	// Draws merged runs of visible 24 m subcells within [minD, maxD] (x det, or raw metres for terrain).
	// mode: 1 = terrain indexed quads, object = indexed mesh, 0 = non-indexed triangle strip, 2 = non-indexed triangle list.
	_drawChunkCells( r, ch, start, lo, hi, mar, mode, verts, minD, maxD, nSolidInst = 0 ) {

		const cs = this._camState;
		const cx = cs.cx, cz = cs.cz;
		const ds = mode === 1 ? 1 : this.det * this.det;
		const hw = CELLW * 0.5, ex = hw + mar, min2 = minD * minD * ds, max2 = maxD * maxD * ds;
		const ox = ch.x0 - this.data.offsetX, oz = ch.z0 - this.data.offsetZ;
		const under = this._under, sea = this._sea, abvDepth = this.aboveMaxDepth;
		const N = SUBCELLS * SUBCELLS;

		let run = - 1, nd = 0, tris = 0;
		for ( let c = 0; c <= N; c ++ ) {
			let v = false;
			if ( c < N ) {
				const l = lo[ c ], h = hi[ c ];
				if ( l <= h && ( under || sea - h <= abvDepth ) ) {
					const rw = ( c / SUBCELLS ) | 0, x = c - rw * SUBCELLS;
					const bz = oz + ( rw + 0.5 ) * CELLW, hz = max( abs( bz - cz ) - hw, 0 );
					if ( hz * hz < max2 ) {
						const bx = ox + ( x + 0.5 ) * CELLW, hx = max( abs( bx - cx ) - hw, 0 ), h2 = hx * hx + hz * hz;
						if ( h2 < max2 && h2 >= min2 ) {
							const y1 = min( h + mar, sea + 0.1 ), y0 = l - mar;
							v = this._boxInFrustum( bx, ( y0 + y1 ) * 0.5, bz, ex, max( ( y1 - y0 ) * 0.5, 0.5 ), ex );
						}
					}
				}
			}
			if ( v ) {
				if ( run < 0 ) run = c;
			} else if ( run >= 0 ) {
				const a = start[ run ], n = start[ c ] - a;
				if ( n > 0 ) {
					if ( mode === 1 ) {
						r.drawIndexed( n * 6, 1, a * 6, 0, nSolidInst );
						tris += n * 2;
					} else if ( mode && typeof mode === 'object' ) {
						r.drawIndexed( mode.ib.length, n, mode.i0, mode.v0, a );
						tris += ( mode.ib.length / 3 ) * n;
					} else if ( mode === 2 ) {
						r.draw( verts, n, 0, a );
						tris += ( verts / 3 ) * n;
					} else {
						r.draw( verts, n, 0, a );
						tris += max( 0, verts - 2 ) * n;
					}
					nd ++;
				}
				run = - 1;
			}
		}
		this.drawCalls += nd;
		this.frameTris += tris;
		if ( this._cat && tris > 0 ) this.frameBreakdown[ this._cat ] = ( this.frameBreakdown[ this._cat ] || 0 ) + tris;

	}

	// breakdown-only add for the draws counted directly in drawOpaque (frameTris is added there too)
	_bd( cat, tris ) {

		if ( tris > 0 ) this.frameBreakdown[ cat ] = ( this.frameBreakdown[ cat ] || 0 ) + tris;

	}

	// Draws the visible seakelp world FIRST inside SceneRenderer's opaque HDR pass (early-Z rejects hidden seabed).
	drawOpaque( r ) {

		const vis = this.visChunks, n = vis.length;
		if ( n === 0 ) return;
		const det = this.det, det2 = det * det;
		const reach = this.reach;
		const reachInDet = reach / det;
		const lim = ( d ) => { const e = min( d * det, reach ); return e * e; };
		const CS = CHUNK_UBO_STRIDE;
		const under = this._under;

		r.setBindGroup( 0, this.bg0 );

		// 1. 3D Surface Nets terrain across visible chunks within horizon reach.
		// Underwater the seabed — and only the seabed — is distance-LOD'd and fog-capped:
		// full detail out to 70% of the murk horizon, the half-res mesh to 112%, the
		// quarter-res mesh out to the fog cap (140% of murkEnd, clamped to the marine
		// reach), and nothing at all beyond the cap. The cap lies past murkEnd, where the
		// murk ramp is saturated: the last band reaches the cap already flattened to the
		// murk tint — the same tint the main Terrain's seabed converges to — so the
		// hand-over shows no edge. Above water the draw is exactly as before.
		r.setPipeline( this.pTerrain );
		this._cat = 'Seabed terrain';
		const tLim = reach * reach;
		const sea = this._sea;
		const sbCap = under ? this.sbCapDist : reach;
		const sbB1 = this.sbB1, sbB2 = this.sbB2;
		const sbLim = sbCap * sbCap;
		for ( let k = 0; k < n; k ++ ) {
			const ch = vis[ k ];
			const fMax = ch.floorMax !== undefined ? ch.floorMax : ch.yMax;
			if ( ch.T.ni === 0 || ch._dmin2 >= ( under ? sbLim : tLim ) || ( ! under && sea - fMax > this.aboveMaxDepth ) ) continue;
			r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
			r.setVertexBuffer( 1, ch.ibSolids );
			const nS = ch.Wd.solids.nSolid;
			r.setVertexBuffer( 0, ch.vbTerrain );
			r.setIndexBuffer( ch.ibTerrain, 'uint32' );
			if ( ! under || ! ch.T2 ) {
				this._drawChunkCells( r, ch, ch.T.start, ch.T.lo, ch.T.hi, 1.5, 1, 0, 0, reach, nS );
			} else {
				this._drawChunkCells( r, ch, ch.T.start, ch.T.lo, ch.T.hi, 1.5, 1, 0, 0, sbB1, nS );
				if ( ch.T2.ni > 0 ) {
					r.setVertexBuffer( 0, ch.vbTerrain2 );
					r.setIndexBuffer( ch.ibTerrain2, 'uint32' );
					this._drawChunkCells( r, ch, ch.T2.start, ch.T2.lo, ch.T2.hi, 1.5, 1, sbB1, sbB2, nS );
				}
				if ( ch.T4 && ch.T4.ni > 0 ) {
					r.setVertexBuffer( 0, ch.vbTerrain4 );
					r.setIndexBuffer( ch.ibTerrain4, 'uint32' );
					this._drawChunkCells( r, ch, ch.T4.start, ch.T4.lo, ch.T4.hi, 1.5, 1, sbB2, sbCap, nS );
				}
			}
		}

		// 2. Solid meshes: boulders, monuments, rocks, pebbles, sponges & multi-band LOD corals
		r.setPipeline( this.pSolid );
		r.setVertexBuffer( 0, this.vbMesh );
		r.setIndexBuffer( this.ibMesh, 'uint32' );
		const rockLgMax = min( 115, reachInDet );
		const propMax = min( under ? ( this.LV > 1 ? 60 : 68 ) : 56, reachInDet );
		const tubeMax = min( under ? 64 : 56, reachInDet );
		const bouldLim = lim( 78 );
		for ( let k = 0; k < n; k ++ ) {
			const ch = vis[ k ];
			const fMax = ch.floorMax !== undefined ? ch.floorMax : ch.yMax;
			if ( ch._dmin2 >= tLim || ( ! under && sea - fMax > this.aboveMaxDepth ) ) continue;
			r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
			r.setVertexBuffer( 1, ch.ibSolids );
			const drawBoulders = ch._dmin2 < bouldLim;
			for ( let i = 0; i < 12; i ++ ) {
				if ( i < 4 && ! drawBoulders ) continue;
				const g = ch.Wd.solids.ranges[ i ];
				if ( g[ 1 ] ) {
					const mesh = this.meshes[ i ];
					r.drawIndexed( mesh.ib.length, g[ 1 ], mesh.i0, mesh.v0, g[ 0 ] );
					this.frameTris += ( mesh.ib.length / 3 ) * g[ 1 ];
					this._bd( i < 4 ? 'Boulders' : i < 7 ? 'Sponges' : i < 10 ? 'Corals' : i === 10 ? 'Monuments' : 'Shipwreck', ( mesh.ib.length / 3 ) * g[ 1 ] );
					this.drawCalls ++;
				}
			}
			for ( let i = 0; i < NCHUNK; i ++ ) {
				const c = ch.Wd.chunks[ i ];
				if ( ! c.n ) continue;
				if ( i === 6 ) {
					// Pebbles: underwater close-up only
					if ( under && ch._dmin2 < lim( 22 ) ) {
						r.setVertexBuffer( 1, ch.ibChunk[ i ] );
						this._cat = 'Pebbles';
						this._drawChunkCells( r, ch, c.start, c.lo, c.hi, 2, this.meshes[ 20 ], 0, 0, 22 );
					}
				} else if ( i < 3 ) {
					this._cat = 'Rocks · small';
					// Small rocks: 80-tri near, 20-tri far
					if ( ch._dmin2 < lim( 64 ) ) {
						r.setVertexBuffer( 1, ch.ibChunk[ i ] );
						if ( under ) {
							this._drawChunkCells( r, ch, c.start, c.lo, c.hi, 3, this.meshes[ 14 + i ], 0, 0, 26 );
							this._drawChunkCells( r, ch, c.start, c.lo, c.hi, 3, this.meshes[ 32 + i ], 0, 26, 64 );
						} else {
							this._drawChunkCells( r, ch, c.start, c.lo, c.hi, 3, this.meshes[ 32 + i ], 0, 0, 56 );
						}
					}
				} else {
					this._cat = 'Rocks · large';
					// Large rocks: near -> far LOD
					r.setVertexBuffer( 1, ch.ibChunk[ i ] );
					if ( under ) {
						this._drawChunkCells( r, ch, c.start, c.lo, c.hi, 3, this.meshes[ 14 + i ], 0, 0, 24 );
						this._drawChunkCells( r, ch, c.start, c.lo, c.hi, 3, this.meshes[ 20 + i ], 0, 24, rockLgMax );
					} else {
						this._drawChunkCells( r, ch, c.start, c.lo, c.hi, 3, this.meshes[ 20 + i ], 0, 0, rockLgMax );
					}
				}
			}
			// Sponges [0..2], branching/fan corals [3..4], organ-pipe tubes [5]
			if ( ch._dmin2 < lim( propMax ) ) {
				for ( let i = 0; i < 6; i ++ ) {
					const prp = ch.Wd.props[ i ];
					if ( ! prp.n ) continue;
					this._cat = i < 3 ? 'Sponges' : i === 5 ? 'Coral tubes' : 'Corals';
					r.setVertexBuffer( 1, ch.ibProp[ i ] );
					if ( ! under ) {
						// Above water: vibrant far silhouettes seen through rippling shallow water
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 26 + i ], 0, 0, propMax );
					} else if ( i < 3 ) {
						// Sponges: 12/9-seg near -> 6-seg far
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 4 + i ], 0, 0, 22 );
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 26 + i ], 0, 22, propMax );
					} else if ( i === 5 ) {
						// Organ-pipe coral tubes: 7/6-tube near -> 5x4-side far
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 9 ], 0, 0, 16 );
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 31 ], 0, 16, tubeMax );
					} else if ( this.LV > 1 ) {
						// Light corals: mid (depth 2) -> far silhouette (depth 1)
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 18 + i ], 0, 0, 26 );
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 26 + i ], 0, 26, propMax );
					} else {
						// Balanced/High corals: full close-up -> mid -> far silhouette
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 4 + i ], 0, 0, 8 );
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 18 + i ], 0, 8, 28 );
						this._drawChunkCells( r, ch, prp.start, prp.lo, prp.hi, 3, this.meshes[ 26 + i ], 0, 28, propMax );
					}
				}
			}
		}

		// 3. Legacy kelp3 ambient mantas & low-poly stub schools (suppressed when FishLife populates the real fauna)
		if ( this.drawAmbientFauna ) {
			r.setPipeline( this.pManta );
			r.setVertexBuffer( 0, this.vbMesh );
			r.setIndexBuffer( this.ibMesh, 'uint32' );
			for ( let k = 0; k < n; k ++ ) {
				const ch = vis[ k ];
				if ( ch.Wd.nManta > 0 && ch._dmin2 < tLim ) {
					r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
					r.setVertexBuffer( 1, ch.ibManta );
					r.drawIndexed( this.MANTA.ib.length, ch.Wd.nManta, this.MANTA.i0, this.MANTA.v0, 0 );
					this.frameTris += ( this.MANTA.ib.length / 3 ) * ch.Wd.nManta;
					this._bd( 'Manta rays', ( this.MANTA.ib.length / 3 ) * ch.Wd.nManta );
					this.drawCalls ++;
				}
			}
			if ( under ) {
				r.setPipeline( this.pFish );
				const fLim = lim( 95 );
				for ( let k = 0; k < n; k ++ ) {
					const ch = vis[ k ];
					if ( ch.Wd.nFish > 0 && ch._dmin2 < fLim ) {
						r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
						r.setVertexBuffer( 1, ch.ibFish );
						r.drawIndexed( this.FISH.ib.length, ch.Wd.nFish, this.FISH.i0, this.FISH.v0, 0 );
						this.frameTris += ( this.FISH.ib.length / 3 ) * ch.Wd.nFish;
						this._bd( 'Fish schools', ( this.FISH.ib.length / 3 ) * ch.Wd.nFish );
						this.drawCalls ++;
					}
				}
			}
		}

		// 4. Kelp columns, ribbon weeds & glowing carpets:
		//    near: 6-row waving leaves -> mid: 4-row dissolving leaves -> far: 24-tri (6-seg) curved cross-plane imposters
		//    Expand frustum padding smoothly when tall storm waves lay kelp crowns over horizontally along troughs.
		const waveMar = this.sea && ! this._inlandDive ? min( 12, ( this.sea.seaHs || 0 ) * 0.85 ) : 0;
		const kelpMar = 5 + waveMar;
		const kMid = KELP_FLAT + KELP_XB;
		const kFar = min( 150, reachInDet );
		if ( under ) {
			r.setPipeline( this.pLeaf );
			this._cat = 'Kelp · near leaves';
			const l0 = lim( KELP_NEAR );
			for ( let k = 0; k < n; k ++ ) {
				const ch = vis[ k ];
				if ( ch.Wd.big.n > 0 && ch._dmin2 < l0 ) {
					r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
					r.setVertexBuffer( 0, ch.ibBig );
					this._drawChunkCells( r, ch, ch.Wd.big.start, ch.Wd.big.lo, ch.Wd.big.hi, kelpMar, 0, 12, 0, KELP_NEAR );
				}
			}
		}
		r.setPipeline( this.pLeaf5 );
		this._cat = 'Kelp · mid leaves';
		const l1 = lim( kMid );
		const midStart = under ? KELP_NEAR : 0;
		for ( let k = 0; k < n; k ++ ) {
			const ch = vis[ k ];
			if ( ch.Wd.big.n > 0 && ch._dmin2 < l1 ) {
				r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
				r.setVertexBuffer( 0, ch.ibBig );
				this._drawChunkCells( r, ch, ch.Wd.big.start, ch.Wd.big.lo, ch.Wd.big.hi, kelpMar, 0, 8, midStart, kMid );
			}
		}
		r.setPipeline( this.pLeafF );
		this._cat = 'Kelp · far leaves';
		const l2 = lim( kFar );
		for ( let k = 0; k < n; k ++ ) {
			const ch = vis[ k ];
			if ( ch.Wd.bigF.n > 0 && ch._dmin2 < l2 ) {
				r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
				r.setVertexBuffer( 0, ch.ibBigF );
				this._drawChunkCells( r, ch, ch.Wd.bigF.start, ch.Wd.bigF.lo, ch.Wd.bigF.hi, 5 + min( waveMar, 3 ), 0, 6, kMid, kFar );
			}
		}
		// 24-triangle (6 curved vertical segments x 2 crossed planes) imposters for every kelp column beyond KELP_FLAT
		r.setPipeline( this.pKelpImp );
		this._cat = 'Kelp · imposters';
		const impMin = max( 0, KELP_FLAT - KELP_XB - CELLW * 1.5 );
		for ( let k = 0; k < n; k ++ ) {
			const ch = vis[ k ];
			if ( ch.Wd.cols.n > 0 && ch._dmin2 < l2 ) {
				r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
				r.setVertexBuffer( 0, ch.ibCols );
				this._drawChunkCells( r, ch, ch.Wd.cols.start, ch.Wd.cols.lo, ch.Wd.cols.hi, 3 + waveMar, 2, 72, impMin, kFar );
			}
		}
		if ( under ) {
			r.setPipeline( this.pLeafS );
			this._cat = 'Small weeds';
			const l3 = lim( 50 );
			for ( let k = 0; k < n; k ++ ) {
				const ch = vis[ k ];
				if ( ch.Wd.small.n > 0 && ch._dmin2 < l3 ) {
					r.setBindGroup( 1, this.bgChunks, [ ch._slot * CS ] );
					r.setVertexBuffer( 0, ch.ibSmall );
					this._drawChunkCells( r, ch, ch.Wd.small.start, ch.Wd.small.lo, ch.Wd.small.hi, 1.5, 0, 6, 0, 50 );
				}
			}
		}

	}

	// 5. Twinkling bioluminescent glints: additive, subcell frustum- and distance-culled, underwater only
	drawGlints( r ) {

		this._cat = 'Glints';
		if ( ! this._under ) return;
		const vis = this.visChunks, n = vis.length;
		if ( n === 0 ) return;
		const gMax = min( 76, this.reach / this.det );
		const gLim = gMax * gMax * this.det * this.det;
		let first = true;
		for ( let k = 0; k < n; k ++ ) {
			const ch = vis[ k ];
			const g = ch.Wd.glints;
			if ( g.n > 0 && ch._dmin2 < gLim ) {
				if ( first ) { first = false; r.setBindGroup( 0, this.bg0 ); r.setPipeline( this.pGl ); }
				r.setBindGroup( 1, this.bgChunks, [ ch._slot * CHUNK_UBO_STRIDE ] );
				r.setVertexBuffer( 0, ch.ibGl );
				const glintMar = 2 + ( this.sea && ! this._inlandDive ? min( 12, ( this.sea.seaHs || 0 ) * 0.85 ) : 0 );
				this._drawChunkCells( r, ch, g.start, g.lo, g.hi, glintMar, 0, 4, 0, gMax );
			}
		}

	}

	// ---------------------------------------------------------------- 3D SDF Collision for Underwater Swimmer
	sampleWorldSD( lx, ly, lz ) {

		const wx = lx + this.data.offsetX, wz = lz + this.data.offsetZ;
		const cx = floor( wx / CHUNK_W ), cz = floor( wz / CHUNK_W );
		const ch = this.chunksMap.get( `${ cx },${ cz }` );
		if ( ! ch || ch.empty || ! ch.colD ) return - 1;
		const bY = sampleBaseY( ch.baseGrid, ch.ox, ch.oz, wx, wz );
		const cnx = NX_C >> 1, cny = NY_C >> 1, cnz = NZ_C >> 1, vs2 = VS * 2;
		const x = ( wx - ch.ox ) / vs2, y = ( ly - bY - OY_REL ) / vs2, z = ( wz - ch.oz ) / vs2;
		if ( y < 1 || y >= cny - 2 || x < 1 || x >= cnx - 2 || z < 1 || z >= cnz - 2 ) return y < 1 ? 1 : - 1;
		const ix = x | 0, iy = y | 0, iz = z | 0, u = x - ix, v = y - iy, w = z - iz;
		const col = ch.colD, sl = cnx * cny;
		const i0 = ix + cnx * ( iy + cny * iz );
		const a00 = col[ i0 ] + ( col[ i0 + 1 ] - col[ i0 ] ) * u;
		const a10 = col[ i0 + cnx ] + ( col[ i0 + cnx + 1 ] - col[ i0 + cnx ] ) * u;
		const a01 = col[ i0 + sl ] + ( col[ i0 + sl + 1 ] - col[ i0 + sl ] ) * u;
		const a11 = col[ i0 + sl + cnx ] + ( col[ i0 + sl + cnx + 1 ] - col[ i0 + sl + cnx ] ) * u;
		const b0 = a00 + ( a10 - a00 ) * v, b1 = a01 + ( a11 - a01 ) * v;
		return ( b0 + ( b1 - b0 ) * w ) / 127;

	}

	ownsFloorAt( lx, lz ) {

		const wx = lx + this.data.offsetX, wz = lz + this.data.offsetZ;
		const cx = floor( wx / CHUNK_W ), cz = floor( wz / CHUNK_W );
		const ch = this.chunksMap.get( `${ cx },${ cz }` );
		if ( ! ch || ch.empty || ! ch.baseGrid ) return false;
		const bY = sampleBaseY( ch.baseGrid, ch.ox, ch.oz, wx, wz );
		const gx = clamp( ( wx - ch.ox ) / VS, 0, NX_C - 1.001 ) | 0;
		const gz = clamp( ( wz - ch.oz ) / VS, 0, NZ_C - 1.001 ) | 0;
		const sm = ch.baseGrid[ ( gx + NX_C * gz ) * 2 + 1 ];
		return bY < - 2.35 && sm > 0.35;

	}

	surfaceBelow( lx, ly, lz ) {

