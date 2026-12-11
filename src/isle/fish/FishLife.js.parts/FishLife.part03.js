		try { prewarmFishPipelines( this.engine, getPaperTexture() ); } catch ( _e ) {}
	}
	// Emergency stop: whatever has been added stays in the scene graph, so hide it all before the island
	// continues without the fish system (a partial fish can never become a full-screen dark shell).
	hideAll() {
		for ( const f of this.fishes ) f.holder.visible = false;
		for ( const s of this.schools ) s.holder.visible = false;
		for ( const im of this.imposters ) im.mesh.visible = false;
	}
	warm( anchorPos ) {
		this.streamer.warm( anchorPos );
		this._syncPresenceEvent();
	}
	setQuality( name ) {
		this.quality = name;
		this.budget = getFishBudget( name );
		this.streamer.setQuality( name );
		this._evictColdFamilies();
	}
	catalogue() { return SPECIES; }
	bakedSummary() { return fishBakeStore.getSummary(); }
	stats() {
		let schoolFish = 0, impFish = 0;
		for ( let i = 0; i < this.schools.length; i ++ ) schoolFish += this.schools[ i ].count;
		for ( let i = 0; i < this.imposters.length; i ++ ) impFish += this.imposters[ i ].count;
		return {
			quality: this.quality,
			catalogueCount: this.streamer.census.count,
			cachedFamilies: this.families.size,
			activeSites: this.streamer.activeSites.size,
			schools: this.schools.length,
			schoolFish,
			individuals: this.fishes.length,
			imposters: this.imposters.length,
			imposterFish: impFish,
			totalLiveFish: this.fishes.length + schoolFish,
		};
	}
	_changed() {
		this.version ++;
		if ( typeof window !== 'undefined' && window.dispatchEvent ) window.dispatchEvent( new CustomEvent( 'isle:fish' ) );
	}
	_syncPresenceEvent() {
		const has = this.fishes.length > 0 || this.schools.length > 0;
		if ( has !== this._hasFishFlag ) {
			this._hasFishFlag = has;
			this._changed();
		}
	}
	waterAllows( x, z, waterKind ) {
		if ( ! this.data || waterKind === 'euryhaline' ) return true;
		return waterKindAllowsAt( this.data, x + ( this.data.offsetX || 0 ), z + ( this.data.offsetZ || 0 ), waterKind );
	}
	_registerDecodedFamily( key, decoded, isHorse ) {
		const sp = decoded.build.model.sp;
		applySpeciesShine( decoded.build.group, sp );
		finalizeFish( decoded.build.group );
		const fam = {
			key: isHorse ? ( key + '#' + ( UID + 1 ) ) : key,
			build: decoded.build,
			box: decoded.box,
			lodGeo: decoded.lodGeo,
			refs: 0,
			owned: false,
			sole: !! isHorse,
			lastUsed: this._clock,
		};
		if ( ! fam.sole ) {
			this.families.set( key, fam );
			this._evictColdFamilies();
		}
		return fam;
	}
	_releaseFamily( fam, force = false ) {
		if ( ! fam ) return;
		fam.refs = Math.max( 0, fam.refs - 1 );
		fam.lastUsed = this._clock;
		if ( fam.refs > 0 ) return;
		if ( fam.sole || force ) {
			this._destroyFamily( fam );
		} else {
			this._evictColdFamilies();
		}
	}
	_evictColdFamilies() {
		const cap = this.budget.maxCachedFamilies || 40;
		if ( this.families.size <= cap ) return;
		const cold = [];
		for ( const fam of this.families.values() ) if ( fam.refs <= 0 ) cold.push( fam );
		cold.sort( ( a, b ) => a.lastUsed - b.lastUsed );
		let over = this.families.size - cap;
		for ( let i = 0; i < cold.length && over > 0; i ++, over -- ) {
			this._destroyFamily( cold[ i ] );
		}
	}
	_destroyFamily( fam ) {
		if ( ! fam.sole ) this.families.delete( fam.key );
		fam.build.group.traverse( ( m ) => { if ( m.isMesh ) for ( const x of materialsOf( m ) ) this._forget( x ); } );
		const shared = sharedBuffersOf( fam.build.group );
		if ( fam.lodGeo ) for ( const level of [ 1, 2 ] ) for ( const g of fam.lodGeo[ level ].values() ) g.dispose();
		try { fam.build.dispose(); } catch ( e ) { console.warn( e ); }
		const mr = this.engine && this.engine.meshRenderer;
		if ( mr && mr.releaseShared ) for ( const b of shared ) mr.releaseShared( b );
	}
	// Always clone shared non-sole families so fam.build stays pristine as an immutable template for pools & schools
	_individual( fam ) {
		if ( fam.sole ) { fam.owned = true; return fam.build; }
		const src = fam.build, u = cloneFishUniforms( src.uniforms ), made = new Map(), group = new Group();
		const copy = ( m ) => { if ( ! m.fishFu ) return m; let c = made.get( m ); if ( ! c ) made.set( m, c = cloneFishMaterial( m, u ) ); return c; };
		group.quaternion.copy( src.group.quaternion );
		for ( const ch of src.group.children ) {
			if ( ! ch.isMesh ) continue;
			const mesh = new Mesh( ch.geometry, Array.isArray( ch.material ) ? ch.material.map( copy ) : copy( ch.material ) );
			mesh.name = ch.name; mesh.renderOrder = ch.renderOrder; mesh.frustumCulled = false; mesh.castShadow = false;
			mesh.position.copy( ch.position ); mesh.quaternion.copy( ch.quaternion ); mesh.scale.copy( ch.scale );
			mesh.layers.mask = ch.layers.mask;
			group.add( mesh );
		}
		return { ...src, group, uniforms: u, clone: true, dispose: () => { for ( const c of made.values() ) this._drop( c ); } };
	}
	_spawnImposterForSite( rec, instant ) {
		const imp = new FishImposter( this, {
			siteId: rec.id,
			key: rec.key,
			sp: rec.sp,
			meta: rec.meta,
			prof: rec.prof,
			zone: rec.site.zone,
			seed: rec.seed,
			isSchool: rec.isSchool,
			count: rec.count,
			pos: rec.spawnPos,
			yaw: rec.yaw,
			instant,
		} );
		rec.imposter = imp;
		this.scene.add( imp.mesh );
		this.imposters.push( imp );
	}
	_removeImposter( imp ) {
		const idx = this.imposters.indexOf( imp );
		if ( idx >= 0 ) this.imposters.splice( idx, 1 );
		imp.dispose( this );
	}
	_createSchoolForSite( rec, fam, handoff, fromImposter, instant ) {
		const sp = fam.build.model.sp;
		const meta = this.streamer.getMeta( rec.key );
		const gait = GAITS[ sp.swim && sp.swim.mode ] || GAITS.carangiform;
		const sc = new FishSchool( this, fam, {
			name: ( meta && meta.name ) || sp.name,
			sci: ( meta && meta.sci ) || sp.sci || '',
			zone: rec.site.zone,
			siteId: rec.id,
			prof: rec.prof,
			formation: rec.prof.formation,
			depthFrac: rec.prof.depthFrac,
			gait,
			seed: rec.seed,
			count: rec.count,
			instant: instant && ! fromImposter,
			swapFade: fromImposter,
		} );
		sc.frozen = this._allFrozen;
		if ( handoff ) sc.adoptState( handoff );
		else sc.place( rec.spawnPos, rec.yaw );
		sc.setUnder( this._under === true );
		this.scene.add( sc.holder );
		this.schools.push( sc );
		return sc;
	}
	_removeSchoolImmediate( sc ) {
		const idx = this.schools.indexOf( sc );
		if ( idx >= 0 ) this.schools.splice( idx, 1 );
		if ( this._inspectSchool && this._inspectSchool.school === sc ) this.inspect( null );
		sc.dispose( this );
	}
	_createSolosForSite( rec, fam, handoff, fromImposter, instant, horseBuf ) {
		const out = [];
		const rng = seededRng( rec.seed ^ 0x243f6a88 );
		const sp = fam.build.model.sp;
		const meta = this.streamer.getMeta( rec.key );
		const n = rec.count;

		const attachOne = ( useFam, i ) => {
			useFam.refs ++;
			const szSample = handoff && i < handoff.rawScale.length
				? { sizeScale: handoff.sizeMul[ i ] * ( rec.prof.lenBias || 1 ), rawScale: handoff.rawScale[ i ] }
				: sampleIndividualSize( rng, sp, rec.prof );
			const fish = new Fish( this, useFam, this._individual( useFam ), {
				name: ( meta && meta.name ) || sp.name,
				sci: ( meta && meta.sci ) || sp.sci || '',
				size: szSample.sizeScale,
				rawScale: szSample.rawScale,
				prof: rec.prof,
				zone: rec.site.zone,
				siteId: rec.id,
				instant: instant && ! fromImposter,
				swapFade: fromImposter,
			} );
			fish.frozen = this._allFrozen;
			if ( handoff ) {
				fish.adoptSingleState( handoff, i );
			} else {
				const spread = i === 0 ? 0 : clamp( fish.radius * 2.4 + 0.45, 0.35, 3.6 );
				const a = rec.yaw + i * 2.1;
				_v.set( rec.spawnPos.x + Math.cos( a ) * spread, rec.spawnPos.y + ( i ? ( rng() - 0.5 ) * 0.5 : 0 ), rec.spawnPos.z - Math.sin( a ) * spread );
				const c = this.column( _v.x, _v.z, _v.y, fish );
				if ( c.hi > c.lo ) _v.y = clamp( _v.y, c.lo + 0.04, c.hi - 0.06 );
				fish.place( _v, rec.yaw + ( rng() - 0.5 ) * 0.5 );
			}
			fish.setUnder( this._under === true );
			fish.settle( 0.016 );
			this.scene.add( fish.holder );
			this.fishes.push( fish );
			out.push( fish );
		};

		attachOne( fam, 0 );
		for ( let i = 1; i < n; i ++ ) {
			if ( fam.sole ) {
				if ( horseBuf ) {
					const idxCopy = i;
					decodeFishRecord( horseBuf ).then( ( dec ) => {
						if ( ! this.streamer.activeSites.has( rec.id ) ) { try { dec.build.dispose(); } catch ( _e ) {} return; }
						const hFam = this._registerDecodedFamily( rec.key, dec, true );
						attachOne( hFam, idxCopy );
					} ).catch( () => {} );
				}
			} else {
				attachOne( fam, i );
			}
		}
		return out;
	}
	// ---------------------------------------------------------------------------------- the water over and under a place
	surfaceAt( x, z ) { return this.water.surfaceAt( x, z, _S ).height; }
	// The water column a fish can use at ( x, z ): its middle may be between lo and hi (still water), under
	// `surface` (the wave there now). y: about where the fish is (the kelp world's rock can overhang).
	column( x, z, y, fish ) {
		const s = this.water.surfaceAt( x, z, _S ), out = this._col;
		let floor = s.level - s.depth;
		const m = this.marine;
		if ( m && m.floorHeightAt ) { const h = m.floorHeightAt( x, z, y + 0.5 ); if ( Number.isFinite( h ) && h > floor ) floor = h; }
		const reach = fish ? fish.reach : 0.1;
		out.surface = s.height;
		out.level = s.level;
		out.lo = floor + reach * 1.06 + 0.06;
		out.hi = s.level - reach * 1.08 - 0.18;
		return out;
	}
	homeRadius( fish ) { return fish.roamRadius || clamp( 3.2 * fish.bodyLen + 1.6, 2.2, 14 ); }
	// the bed under ( x, z ): the terrain, or the kelp world's rock below y
	floorAt( x, z, y ) {
		const s = this.water.surfaceAt( x, z, _S );
		let floor = s.level - s.depth;
		const m = this.marine;
		if ( m && m.floorHeightAt ) { const h = m.floorHeightAt( x, z, y + 0.5 ); if ( Number.isFinite( h ) && h > floor ) floor = h; }
		return floor;
	}
	// the kelp world's chunk under ( x, z ), if it has been built
	_chunkAt( x, z ) {
		const m = this.marine;
		if ( ! m || ! m.chunksMap || ! m.data ) return null;
		const wx = x + m.data.offsetX, wz = z + m.data.offsetZ;
		const ch = m.chunksMap.get( `${ Math.floor( wx / CHUNK_W ) },${ Math.floor( wz / CHUNK_W ) }` );
		return ch && ! ch.empty ? ch : null;
	}
	_solidMarineObst( ch, wx, y, wz, d ) {
		if ( ! ch || ch.empty || ! ch.fishObst || ! ch.fishObst.length ) return d;
		const o = ch.fishObst;
		for ( let i = 0; i < o.length; i += 4 ) {
			const r = o[ i + 3 ], dx = wx - o[ i ], dz = wz - o[ i + 2 ], hh = dx * dx + dz * dz;
			const lim = r + 3.2;
			if ( hh > lim * lim ) continue;
			const dy = ( y - ( o[ i + 1 ] + r * 0.88 ) ) / 1.28;
			const e = ( Math.sqrt( hh + dy * dy ) / r - 1 ) * r;
			if ( e < d ) d = e;
		}
		return d;
	}
	_solidFreshCell( cell, bx, bz, x, y, z, d ) {
		if ( ! cell || cell.empty ) return d;
		for ( let ki = 0; ki < FRESH_SOLID_KEYS.length; ki ++ ) {
			const k = FRESH_SOLID_KEYS[ ki ];
			const a = cell[ k ];
			if ( ! a ) continue;
			const isLog = k === 'log';
			for ( let i = 0; i < a.length; i += 16 ) {
				const sz = a[ i + 3 ];
				if ( sz < 0.22 ) continue;
				const rx = bx + a[ i ], ry = a[ i + 1 ], rz = bz + a[ i + 2 ];
				const r = sz * ( isLog ? 0.48 : 0.68 );
				const dx = x - rx, dz = z - rz, hh = dx * dx + dz * dz;
				const lim = r + 2.4;
				if ( hh > lim * lim ) continue;
				const tall = a[ i + 5 ] || 1;
				const cy = isLog ? ry : ry + sz * 0.42 * tall;
				const dy = ( y - cy ) / Math.max( 0.55, isLog ? 0.65 : 0.85 * tall );
				const e = Math.sqrt( hh + dy * dy ) - r;
				if ( e < d ) d = e;
			}
		}
		return d;
	}
	// How far ( x, y, z ) is from the nearest solid, in metres (negative inside one): terrain heightfield,
	// marine rock 3D SDF, marine boulders/corals/sponges (including neighbouring chunks across boundaries),
	// freshwater lake/river/wetland rocks & logs, and the submerged boat hull.
	solid( x, y, z ) {
		const s = this.water.surfaceAt( x, z, _S );
		let d = y - ( s.level - s.depth );
		const m = this.marine;
		if ( m ) {
			if ( m.ownsFloorAt && m.sampleWorldSD && m.ownsFloorAt( x, z ) ) {
				const sd = m.sampleWorldSD( x, y, z );
				if ( sd > - 0.96 && - sd < d ) d = - sd;
			}
			if ( m.chunksMap && m.data ) {
				const wx = x + m.data.offsetX, wz = z + m.data.offsetZ;
				const cx = Math.floor( wx / CHUNK_W ), cz = Math.floor( wz / CHUNK_W );
				const lx = wx - cx * CHUNK_W, lz = wz - cz * CHUNK_W;
				const pad = 4.8;
				const dx0 = lx < pad ? - 1 : 0, dx1 = lx > CHUNK_W - pad ? 1 : 0;
				const dz0 = lz < pad ? - 1 : 0, dz1 = lz > CHUNK_W - pad ? 1 : 0;
				for ( let oz = dz0; oz <= dz1; oz ++ ) {
					for ( let ox = dx0; ox <= dx1; ox ++ ) {
						d = this._solidMarineObst( m.chunksMap.get( `${ cx + ox },${ cz + oz }` ), wx, y, wz, d );
					}
				}
			}
		}
		// Freshwater bed rocks, stones & sunken logs
		const fw = this.freshwater && this.freshwater.growth;
		if ( fw && fw.cells && this.data && y < 3.5 && y > - 15 ) {
			const wx = x + this.data.offsetX, wz = z + this.data.offsetZ;
			const cx = Math.floor( wx / FRESH_CELL ), cz = Math.floor( wz / FRESH_CELL );
			const lx = wx - cx * FRESH_CELL, lz = wz - cz * FRESH_CELL;
			const pad = 3.0;
			const dx0 = lx < pad ? - 1 : 0, dx1 = lx > FRESH_CELL - pad ? 1 : 0;
			const dz0 = lz < pad ? - 1 : 0, dz1 = lz > FRESH_CELL - pad ? 1 : 0;
			for ( let oz = dz0; oz <= dz1; oz ++ ) {
				for ( let ox = dx0; ox <= dx1; ox ++ ) {
					const ccx = cx + ox, ccz = cz + oz;
					const cell = fw.cells.get( `${ ccx },${ ccz }` );
					if ( cell && ! cell.empty ) {
						d = this._solidFreshCell( cell, ccx * FRESH_CELL - this.data.offsetX, ccz * FRESH_CELL - this.data.offsetZ, x, y, z, d );
					}
				}
			}
		}
		// Submerged boat hull clearance
		const bg = this.boat && this.boat.model && this.boat.model.group;
		if ( bg && y > bg.position.y - 2.6 ) {
			const dx = x - bg.position.x, dz = z - bg.position.z;
			const hh = dx * dx + dz * dz;
			if ( hh < 81 ) {
				const dy = ( y - ( bg.position.y - 0.3 ) ) / 0.85;
				const bd = Math.sqrt( hh + dy * dy ) - 3.6;
				if ( bd < d ) d = bd;
			}
		}
		return d;
	}
	// Unbiased outward 3D gradient of solid() at (x, y, z). If deep inside a saturated SDF rock, searches an
	// expanding 14-direction shell so fish escape toward true open water instead of pushing up into an overhang.
	solidGrad( x, y, z, e, out ) {
		const gx = this.solid( x + e, y, z ) - this.solid( x - e, y, z );
		const gy = this.solid( x, y + e, z ) - this.solid( x, y - e, z );
		const gz = this.solid( x, y, z + e ) - this.solid( x, y, z - e );
		const l = Math.hypot( gx, gy, gz );
		if ( l > 0.015 ) return out.set( gx / l, gy / l, gz / l );
		let bestD = - 1e9, bx = 0, by = 1, bz = 0;
		for ( const r of [ 0.7, 1.6, 2.8 ] ) {
			for ( let i = 0; i < ESC_DIRS.length; i ++ ) {
				const dir = ESC_DIRS[ i ];
				const sd = this.solid( x + dir[ 0 ] * r, y + dir[ 1 ] * r, z + dir[ 2 ] * r );
				if ( sd > bestD ) { bestD = sd; bx = dir[ 0 ]; by = dir[ 1 ]; bz = dir[ 2 ]; }
			}
			if ( bestD > 0.15 ) break;
		}
		const bl = Math.hypot( bx, by, bz ) || 1;
		return out.set( bx / bl, by / bl, bz / bl );
	}
	// Multi-step swept ray probe: returns clearance ratio [0..1] along (dx, dy, dz) out to maxDist.
	probeRay( ox, oy, oz, dx, dy, dz, maxDist, rad, minDepth ) {
		let minD = 99;
		for ( let i = 0; i < RAY_FRACS.length; i ++ ) {
			const f = RAY_FRACS[ i ];
			const t = maxDist * f;
			const px = ox + dx * t, py = oy + dy * t, pz = oz + dz * t;
			const s = this.water.surfaceAt( px, pz, _S );
			// Stop before water surface or overly shallow water
			if ( s.depth < minDepth || py > s.height - rad - 0.12 ) {
				const prevF = i > 0 ? RAY_FRACS[ i - 1 ] : 0;
				_probe.clear = prevF * 0.65;
				_probe.hitDist = maxDist * prevF;
				_probe.minD = - 0.5;
				return _probe;
			}
			const sd = this.solid( px, py, pz );
			if ( sd < minD ) minD = sd;
			if ( sd < rad ) {
				const prevF = i > 0 ? RAY_FRACS[ i - 1 ] : 0;
				const frac = clamp( sd / Math.max( rad, 0.05 ), 0, 1 );
				const hitF = lerp( prevF, f, frac );
				_probe.clear = hitF;
				_probe.hitDist = maxDist * hitF;
				_probe.minD = sd;
				return _probe;
			}
		}
		_probe.clear = 1;
		_probe.hitDist = maxDist;
		_probe.minD = minD;
		return _probe;
	}
	// Line-of-sight check between two 3D points so goals are never placed behind walls or rocks.
	hasClearPath( a, b, rad, minDepth ) {
		const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
		const dist = Math.hypot( dx, dy, dz );
		if ( dist < 0.05 ) return true;
		const steps = Math.min( 7, Math.max( 3, Math.ceil( dist / 1.4 ) ) );
		for ( let i = 1; i < steps; i ++ ) {
			const t = i / steps;
			const px = a.x + dx * t, py = a.y + dy * t, pz = a.z + dz * t;
			const s = this.water.surfaceAt( px, pz, _S );
			if ( s.depth < minDepth || py > s.height - rad - 0.1 ) return false;
			if ( this.solid( px, py, pz ) < rad ) return false;
		}
		return true;
	}
	// The kelp stalk nearest ahead of a fish at ( x, y, z ) heading ( ax, az ): within `reach` of it and at its
	// height, or within `flank` of it anywhere round. Out: the way from the stalk to the fish ( nx, nz ), the
	// distance, and which side of the heading the stalk is ( side: +1 left, -1 right ). Null when there is none.
	kelpNear( x, y, z, ax, az, reach, flank ) {
		const ch = this._chunkAt( x, z );
		if ( ! ch || ! ch.fishKelp || ! ch.fishKelp.length ) return null;
		const k = ch.fishKelp, m = this.marine, wx = x + m.data.offsetX, wz = z + m.data.offsetZ;
		let best = - 1, bd = reach;
		for ( let i = 0; i < k.length; i += 4 ) {
			const dx = k[ i ] - wx, dz = k[ i + 2 ] - wz, h = Math.hypot( dx, dz );
			if ( h >= bd || y < k[ i + 1 ] - 0.3 || y > k[ i + 1 ] + k[ i + 3 ] + 0.3 ) continue;
			const along = ( dx * ax + dz * az ) / Math.max( h, 1e-4 );
			if ( along < 0.35 && h > flank ) continue; // behind or beside it, and clear of its flank
			bd = h; best = i;
		}
		if ( best < 0 ) return null;
		const dx = k[ best ] - wx, dz = k[ best + 2 ] - wz, h = Math.max( bd, 1e-4 );
		_K.nx = - dx / h; _K.nz = - dz / h; _K.d = bd;
		_K.side = ( ax * dz - az * dx ) < 0 ? 1 : - 1;
		return _K;
	}
	// ---------------------------------------------------------------------------------- each frame
	// Before the cameras: the fishes swim, then the eye (the diver's, or the inspection camera) sees them where they are.
	update( dt, camera ) {
		dt = Math.min( dt, 0.05 );
		this._clock += dt;
		flushFishTextures( this.budget.mipsPerFrame || 3 );
		const under = G.cameraUnderwater.value > 0.5;
		if ( under !== this._under ) {
			this._under = under;
			for ( const f of this.fishes ) f.setUnder( under );
			for ( const s of this.schools ) s.setUnder( under );
		}
		const cam = camera.position;
		lookDir( camera, _v );
		camera.updateMatrixWorld();
		_vp.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse.copy( camera.matrixWorld ).invert() );
		_frustum.setFromProjectionMatrix( _vp, camera.coordinateSystem, camera.reversedDepth !== false );
		const viewH = 2 * Math.tan( ( camera.fov || 60 ) * Math.PI / 360 );
		// Fish remain alive both under water AND from the boat/shore — only distance culling & 6-plane frustum apply.
		const maxDraw = under ? this.budget.murkCap : this.budget.aboveCap;

		// Pause habitat churn while inspecting a frozen specimen up close
		if ( ! this.focus ) this.streamer.update( dt, camera, _v, _frustum );

		// 1. Streaming silhouette imposters (swimming seamlessly while workers bake/decode full meshes)
		for ( let i = this.imposters.length - 1; i >= 0; i -- ) {
			const imp = this.imposters[ i ];
			imp.update( dt, camera, _frustum, maxDraw, this._allFrozen );
			if ( imp.removed ) {
				this.imposters.splice( i, 1 );
				imp.dispose( this );
			}
		}

		// 2. GPU-instanced schools (10 to 200 fish per school, with undetectable per-fish LOD 0 close-up heroes)
		for ( let i = this.schools.length - 1; i >= 0; i -- ) {
			const sc = this.schools[ i ];
			sc.update( dt, camera, _frustum, viewH, maxDraw );
			if ( sc.removed ) {
				this.schools.splice( i, 1 );
				if ( this._inspectSchool && this._inspectSchool.school === sc ) this.inspect( null );
				sc.dispose( this );
			}
		}

		// 3. Solitary & pair fishes inhabiting their native home anchor (never towed across biomes)
		for ( let i = this.fishes.length - 1; i >= 0; i -- ) {
			const f = this.fishes[ i ];
			if ( f.fadingOut ) {
				f.fade = Math.max( 0, f.fade - dt / f.fadeDur );
				if ( f.fade <= 0.002 ) {
					this.remove( f.uid );
					continue;
				}
			} else if ( f.fade < 1 ) {
				f.fade = Math.min( 1, f.fade + dt / f.fadeDur );
			}
			const far = Math.hypot( f.pos.x - cam.x, f.pos.y - cam.y, f.pos.z - cam.z );
			if ( this.focus !== f ) {
				f.swim( dt );
				f.settle( dt );
			}
			const r = f.radius * 1.25 + 0.08;
			// The inverted calligraphic ink shell must never enclose the eye: from inside a fish it would black
			// the entire frame. Hide that one fish for the instant the camera is inside its body.
			const cover = Math.max( f.half.x, f.half.z * 1.45, f.half.y * 2.25 ) + 0.45;
			if ( this.focus !== f && far < cover ) { f.holder.visible = false; continue; }
			_sphere.center.copy( f.holder.position );
			_sphere.radius = r;
			const seen = this.focus === f || ( far < maxDraw + r && _frustum.intersectsSphere( _sphere ) );
			f.holder.visible = seen;
			if ( ! seen ) {
				f.t += dt * f.rate;
				f.clock += dt;
				f.ft += dt;
				f.bt += dt;
				continue;
			}
			f.animate( dt );
			f.lodStep( dt, f.lenM / Math.max( far * viewH, 1e-3 ) );
		}

		this._syncPresenceEvent();
	}
	// the world's origin moved (islands-main maybeShift)
	shift( dx, dz ) {
		for ( const f of this.fishes ) for ( const v of [ f.pos, f.home, f.goal, f.safe, f.holder.position ] ) { v.x -= dx; v.z -= dz; }
		for ( const s of this.schools ) s.shift( dx, dz );
		for ( const imp of this.imposters ) imp.shift( dx, dz );
		this.streamer.shift( dx, dz );
		this.orbit.pos.x -= dx; this.orbit.pos.z -= dz;
		this.orbit.aim.x -= dx; this.orbit.aim.z -= dz;
	}
	// ---------------------------------------------------------------------------------- Freeze & Look state
	list() {
		const cam = this.camera.position;
		return this.fishes.map( ( f ) => ( {
			uid: f.uid, name: f.name, sci: f.sci, id: f.sp.id, lenM: f.lenM, frozen: f.frozen,
			doing: f.frozen ? MODE_LABEL.held : MODE_LABEL[ f.mode ],
			swim: f.sp.swim ? f.sp.swim.mode : '',
			zone: f.zone,
			sizeTier: classifyFishSize( f.rawScale ).id,
			away: Math.hypot( f.holder.position.x - cam.x, f.holder.position.y - cam.y, f.holder.position.z - cam.z ),
		} ) );
	}
	state() {
		const f = this.focus;
		const szTier = f ? classifyFishSize( f.rawScale ) : null;
		const liveCount = this.fishes.length + this.schools.reduce( ( n, s ) => n + s.count, 0 );
		return {
			version: this.version,
			hasFish: this.fishes.length > 0 || this.schools.length > 0,
			count: liveCount,
			frozen: this._allFrozen,
			inspect: f ? {
				uid: f.uid,
				name: f.name,
				sci: f.sci,
				lenM: f.lenM,
				weightKg: estimateFishWeightKg( f.sp, f.lenM ),
				sizeTier: szTier.id,
				sizeLabel: szTier.label,
				zone: f.zone,
				zoneLabel: habitatLabel( f.zone ),
				view: this.view,
				motion: f.anim.swim,
				lamp: f.lamp,
				swim: f.sp.swim ? f.sp.swim.mode : '',
			} : null,
		};
	}
	_get( uid ) { return this.fishes.find( ( f ) => f.uid === uid ) || null; }
	// hold every fish & school where it is (or release them)
	freeze( uid, on ) {
		const val = !! on;
		if ( uid === 'all' ) {
			this._allFrozen = val;
			for ( const f of this.fishes ) {
				if ( ! val && this.focus === f ) continue;
				f.frozen = val;
				if ( ! val ) { f.timer = 0; f.anim.swim = f.anim.fins = f.anim.eyes = f.anim.breathe = true; }
			}
			for ( const s of this.schools ) s.frozen = val;
		} else {
			const f = this._get( uid );
			if ( f && ( val || this.focus !== f ) ) {
				f.frozen = val;
				if ( ! val ) { f.timer = 0; f.anim.swim = f.anim.fins = f.anim.eyes = f.anim.breathe = true; }
			}
		}
		this._changed();
	}
	remove( uid ) {
		const f = this._get( uid );
		if ( ! f ) return;
		if ( this.focus === f ) this.inspect( null );
		const idx = this.fishes.indexOf( f );
		if ( idx >= 0 ) this.fishes.splice( idx, 1 );
		this.scene.remove( f.holder );
		const fam = f.family;
		for ( const m of f.lod.mats ) this._drop( m );
		if ( f.build.clone ) f.build.dispose();
		this._releaseFamily( fam );
	}
	_drop( material ) {
		this._forget( material );
		material.dispose();
	}
	_forget( material ) {
		const mr = this.engine && this.engine.meshRenderer;
		if ( ! mr || ! mr.pipelines ) return;
		const head = material.id + '.';
		for ( const k of mr.pipelines.keys() ) if ( k.startsWith( head ) ) mr.pipelines.delete( k );
	}
	// ---------------------------------------------------------------------------------- a closer look
	get inspecting() { return !! this.focus; }
	// the fish nearest the centre of the diver's view — across both solitary fishes and every living school!
	nearest() {
		const cam = this.camera;
		lookDir( cam, _v );
		const maxDist = Math.min( 36, this._under ? this.budget.murkCap : this.budget.aboveCap );
		let bestUid = null, score = Infinity;
		for ( let i = 0; i < this.fishes.length; i ++ ) {
			const f = this.fishes[ i ];
			if ( f.fadingOut || ! f.holder.visible ) continue;
			_d.subVectors( f.holder.position, cam.position );
			const d = _d.length() || 1e-3;
			if ( d > maxDist ) continue;
			const off = Math.acos( clamp( _d.dot( _v ) / d, - 1, 1 ) );
			if ( off > 0.78 ) continue;
			const s = off * 12 + ( d / Math.max( f.radius, 0.05 ) ) * 0.14;
			if ( s < score ) { score = s; bestUid = f.uid; }
		}
		for ( let i = 0; i < this.schools.length; i ++ ) {
			const sc = this.schools[ i ];
			if ( sc.fadingOut || ! sc.holder.visible ) continue;
			const hit = sc.findNearestMember( cam.position, _v, maxDist );
			if ( hit && hit.score < score ) {
				score = hit.score;
				bestUid = sc.id * 256 + hit.index;
			}
		}
		return bestUid;
	}
	_spawnSchoolInspectProxy( school, index ) {
		const fam = school.family;
		fam.refs ++;
		const scMul = school.baseSizeMul * school.sizeMul[ index ];
		const proxy = new Fish( this, fam, this._individual( fam ), {
			name: school.name,
			sci: school.sci,
			size: scMul,
			rawScale: school.rawScale[ index ],
			prof: school.prof,
			zone: school.zone,
			instant: true,
			isInspectProxy: true,
		} );
		const px = school.px[ index ], pz = school.pz[ index ];
		const ws = this.water.surfaceAt( px, pz, _S );
		const heave = ( ws.height - ws.level ) * Math.exp( - Math.max( 0, ws.level - school.py[ index ] ) / SURGE_DECAY );
		const py = Math.min( school.py[ index ] + heave, ws.height - school.half.y * school.sizeMul[ index ] * 1.08 - 0.06 );
		proxy.place( _v.set( px, py, pz ), school.yaw[ index ] );
		proxy.pitch = school.pitch[ index ];
		proxy.roll = school.roll[ index ];
		proxy.t = school.tSwim[ index ];
		proxy.ft = school.tFin[ index ];
		proxy.bt = school.tBreath[ index ];
		proxy.frozen = true;
		proxy.setUnder( this._under === true );
		proxy.holder.position.set( px, py, pz );
		proxy.holder.quaternion.setFromAxisAngle( Y, proxy.yaw ).multiply( _qa.setFromAxisAngle( Z, proxy.pitch ) ).multiply( _qb.setFromAxisAngle( X, proxy.roll ) );
		proxy.lodStep( 0.016, 1.0 );
		this.scene.add( proxy.holder );
		this.fishes.push( proxy );
		school.hiddenIndex = index;
		return proxy;
	}
	// Hold a solitary or schooling fish and look at it closely at original full LOD 0 quality (null: back to diver).
	inspect( uid ) {
		const cam = this.camera, was = this.focus;
		const wasSchool = this._inspectSchool;
		this.focus = null;
		this._inspectSchool = null;
		if ( was ) {
			was.setLamp( false );
			was.anim.swim = was.anim.fins = was.anim.eyes = was.anim.breathe = true;
			if ( wasSchool ) {
				wasSchool.school.hiddenIndex = - 1;
				this.remove( was.uid );
			} else {
				was.frozen = was.heldBefore || this._allFrozen;
			}
		}
		let f = null;
		if ( uid !== null && uid >= SCHOOL_UID_BASE ) {
			const sid = Math.floor( uid / 256 );
			const idx = uid - sid * 256;
			const school = this.schools.find( ( s ) => s.id === sid );
			if ( school && idx >= 0 && idx < school.count ) {
				f = this._spawnSchoolInspectProxy( school, idx );
				this._inspectSchool = { school, index: idx, proxy: f };
			}
		} else if ( uid !== null ) {
			f = this._get( uid );
		}
		this.focus = f;
		if ( f ) {
			if ( ! was ) this._saved = { fov: cam.fov, near: cam.near };
			f.heldBefore = f.frozen;
			f.frozen = true;
			f.fade = 1;
