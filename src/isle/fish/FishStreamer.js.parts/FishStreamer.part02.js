		if ( cachedBuf || fishBakeStore.has( key ) || ( fishBakeStore._memRecords && fishBakeStore._memRecords.has( key ) ) ) {
			const existing = this.decodeQueue.find( ( q ) => q.key === key );
			if ( existing ) { existing.priority = Math.min( existing.priority, priority ); return; }
			this.decodeQueue.push( { key, priority, isHorse, meta, buf: cachedBuf || null } );
			return;
		}
		if ( this.bakeInFlight.has( key ) ) return;
		const qj = this.bakeQueued.get( key );
		if ( qj ) { qj.priority = Math.min( qj.priority, priority ); return; }

		const atlas = this.atlasByKey.get( key );
		const preset = this.life.budget.bakePreset || 'full';
		if ( atlas ) {
			this.bakeQueued.set( key, { type: 'bake-atlas', key, index: atlas.index, label: atlas.sp.name, preset, priority, persist: true, isHorse: atlas.kind === 'horse' } );
		} else if ( meta ) {
			this.bakeQueued.set( key, {
				type: 'bake-random',
				key,
				slot: 0,
				habitat: meta.habitat || 'reef',
				want: meta.want || '',
				seed: meta.seed || 101,
				novelty: meta.novelty || 0.65,
				label: meta.name || key,
				preset,
				priority,
				persist: false,
				isHorse,
			} );
		}
	}

	_refreshPriorities( cam ) {
		const ox = this.life.data.offsetX || 0, oz = this.life.data.offsetZ || 0;
		const minDist = new Map();
		for ( const rec of this.activeSites.values() ) {
			if ( rec.state === 'live' ) continue;
			const d = Math.hypot( ( rec.site.vx - ox ) - cam.x, ( rec.site.vz - oz ) - cam.z );
			const prev = minDist.get( rec.key );
			if ( prev === undefined || d < prev ) minDist.set( rec.key, d );
		}
		for ( const q of this.decodeQueue ) {
			const d = minDist.get( q.key );
			q.priority = d !== undefined ? d : 9000;
		}
		for ( const j of this.bakeQueued.values() ) {
			const d = minDist.get( j.key );
			j.priority = d !== undefined ? d : ( j.bg ? 5000 + j.bgOrder : 8500 );
		}
	}

	_pumpDecodeQueue() {
		if ( ! this.decodeQueue.length || this.decoding.size >= 2 || this.readyQueue.length >= 4 ) return;
		this.decodeQueue.sort( ( a, b ) => a.priority - b.priority );
		while ( this.decodeQueue.length && this.decoding.size < 2 && this.readyQueue.length < 4 ) {
			const item = this.decodeQueue.shift();
			// Skip if no active site needs this key anymore
			let stillNeeded = false;
			for ( const rec of this.activeSites.values() ) {
				if ( rec.key === item.key && rec.state !== 'live' ) { stillNeeded = true; break; }
			}
			if ( ! stillNeeded ) continue;
			if ( ! item.isHorse && this.life.families.has( item.key ) ) {
				this._applyFamilyToWaitingSites( item.key, this.life.families.get( item.key ) );
				continue;
			}
			this.decoding.add( item.key );
			( async () => {
				try {
					const buf = item.buf || await fishBakeStore.getRecordBuffer( item.key );
					if ( item.isHorse ) this._rememberRawBuffer( item.key, buf );
					const decoded = await decodeFishRecord( buf );
					this.readyQueue.push( { key: item.key, decoded, isHorse: !! decoded.sole, meta: decoded.meta || item.meta, buf: item.isHorse ? buf : null } );
				} catch ( _e ) {
					this.bakeFailed.add( item.key );
				} finally {
					this.decoding.delete( item.key );
				}
			} )();
		}
	}

	// Strictly bounded per-frame GPU texture upload + scene insertion (2.2 - 3.0 ms/frame max)
	_pumpReadyQueue( budgetMs ) {
		if ( ! this.readyQueue.length ) return;
		const t0 = performance.now();
		let finalized = 0;
		while ( this.readyQueue.length ) {
			if ( finalized > 0 && performance.now() - t0 >= budgetMs ) break;
			const item = this.readyQueue.shift();
			const life = this.life;
			let fam = ! item.isHorse ? life.families.get( item.key ) : null;
			if ( ! fam ) {
				fam = life._registerDecodedFamily( item.key, item.decoded, item.isHorse );
			} else {
				// Already registered by another decode race; dispose duplicate cleanly
				if ( item.decoded.lodGeo ) for ( const lv of [ 1, 2 ] ) for ( const g of item.decoded.lodGeo[ lv ].values() ) g.dispose();
				try { item.decoded.build.dispose(); } catch ( _e ) {}
			}
			if ( item.meta ) this.genMeta.set( item.key, { ...( this.genMeta.get( item.key ) || {} ), ...item.meta } );
			this._applyFamilyToWaitingSites( item.key, fam, item.buf );
			finalized ++;
			// Never upload textures for > 1 full new species family in a single frame
			if ( performance.now() - t0 >= budgetMs * 0.65 ) break;
		}
	}

	_applyFamilyToWaitingSites( key, fam, horseBuf = null ) {
		let usedPrimaryHorse = false;
		for ( const rec of this.activeSites.values() ) {
			if ( rec.key !== key || rec.state === 'live' ) continue;
			if ( fam.sole ) {
				// Articulated seahorses/seadragons each own their own animated rig; decode extra copies off-thread
				if ( ! usedPrimaryHorse ) {
					usedPrimaryHorse = true;
					this._materializeSite( rec, fam, true, false, horseBuf );
				} else if ( horseBuf || this.rawBuffers.has( key ) ) {
					const buf = horseBuf || this.rawBuffers.get( key );
					this.decodeQueue.push( { key, priority: 10, isHorse: true, meta: rec.meta, buf } );
				}
			} else {
				this._materializeSite( rec, fam, true, false, null );
			}
		}
		if ( fam.sole && ! usedPrimaryHorse ) {
			this.life._releaseFamily( fam, true );
		}
	}

	_materializeSite( rec, fam, fromImposter, instant, horseBuf = null ) {
		const life = this.life;
		const sp = fam.build.model.sp;
		const meta = this.getMeta( rec.key );
		const realProf = profileForSpecies( sp, meta );
		rec.sp = sp;
		rec.prof = realProf;
		rec.state = 'live';

		const handoff = rec.imposter ? rec.imposter.captureState() : null;
		if ( rec.imposter ) {
			if ( instant ) life._removeImposter( rec.imposter );
			else rec.imposter.beginSwapOut();
			rec.imposter = null;
		}

		// For procedurally generated fish, honor the final realized genome's schooling tendency & depth
		const shouldSchool = ! fam.sole && rec.isSchool && ( realProf.isSchooling || rec.count >= 10 );
		if ( shouldSchool ) {
			const minC = Math.max( 10, realProf.school[ 0 ] || 10 );
			const maxC = clamp( Math.round( ( realProf.school[ 1 ] || 40 ) * ( life.budget.schoolScale || 1 ) ), minC, 200 );
			rec.count = clamp( rec.count, minC, maxC );
			rec.school = life._createSchoolForSite( rec, fam, handoff, fromImposter, instant );
		} else {
			rec.isSchool = false;
			const maxSolo = fam.sole ? Math.min( 2, rec.count ) : Math.min( 3, Math.max( 1, realProf.school[ 1 ] || 1 ) );
			rec.count = maxSolo;
			rec.fishes = life._createSolosForSite( rec, fam, handoff, fromImposter, instant, horseBuf );
		}
	}

	_seedBackgroundAtlasQueue() {
		if ( this._bgSeeded ) return;
		this._bgSeeded = true;
		// Gradually cache every unbaked catalogue species into IndexedDB during quiet moments
		const preset = this.life.budget.bakePreset || 'full';
		for ( let i = 0; i < this.census.entries.length; i ++ ) {
			const e = this.census.entries[ i ];
			if ( fishBakeStore.has( e.key ) || this.bakeQueued.has( e.key ) || this.bakeInFlight.has( e.key ) ) continue;
			this.bakeQueued.set( e.key, {
				type: 'bake-atlas',
				key: e.key,
				index: e.index,
				label: e.sp.name,
				preset,
				priority: 5000 + i,
				bg: true,
				bgOrder: i,
				persist: true,
				isHorse: e.kind === 'horse',
			} );
		}
	}

	_ensureWorkers() {
		if ( ! canUseWorkers() || this._workerBroken ) {
			this._pumpMainThreadFallback();
			return;
		}
		// Bake strictly on demand for nearby habitats. A whole-catalogue background bake on a phone is a
		// memory/CPU spike for no visible gain while the streaming imposters already swim instantly.
		const want = Math.max( 1, this.life.budget.bgWorkers || 1 );
		if ( this._workers.length >= want ) {
			for ( const slot of this._workers ) if ( ! slot.busy ) this._dispatchToWorker( slot );
			return;
		}
		if ( this._workerLoading ) return;
		this._workerLoading = true;
		( async () => {
			try {
				if ( ! this._workerCtor ) {
					const mod = await import( './fishBake.worker.js?worker&inline' );
					this._workerCtor = mod.default;
				}
				while ( this._workers.length < want ) {
					const w = new this._workerCtor();
					const slot = { worker: w, busy: false, job: null };
					w.onmessage = ( ev ) => this._onWorkerMessage( slot, ev.data );
					w.onerror = () => {
						if ( slot.job ) {
							this.bakeInFlight.delete( slot.job.key );
							this.bakeFailed.add( slot.job.key );
							slot.job = null;
						}
						slot.busy = false;
						if ( this.rawBuffers.size === 0 && fishBakeStore.entries.size === 0 ) {
							this._workerBroken = true;
							this.dispose();
						} else {
							this._dispatchToWorker( slot );
						}
					};
					this._workers.push( slot );
					this._dispatchToWorker( slot );
				}
			} catch ( _e ) {
				this._workerBroken = true;
			} finally {
				this._workerLoading = false;
			}
		} )();
	}

	_nextBakeJob() {
		let best = null;
		for ( const j of this.bakeQueued.values() ) {
			if ( ! best || j.priority < best.priority ) best = j;
		}
		if ( best ) this.bakeQueued.delete( best.key );
		return best;
	}

	_dispatchToWorker( slot ) {
		if ( slot.busy || ! this._workers.includes( slot ) ) return;
		const job = this._nextBakeJob();
		if ( ! job ) return;
		if ( fishBakeStore.has( job.key ) ) {
			this._dispatchToWorker( slot );
			return;
		}
		slot.busy = true;
		slot.job = job;
		this.bakeInFlight.add( job.key );
		const isUrgent = job.priority < 1000;
		const delay = isUrgent ? 8 : Math.max( 180, ( this.life.budget.bgGapMs || 80 ) * 4 );
		const send = () => {
			if ( ! slot.busy || slot.job !== job ) return;
			try {
				slot.worker.postMessage( { ...job, jobId: ++ this._workerJobSeq } );
			} catch ( _e ) {
				this.bakeInFlight.delete( job.key );
				slot.busy = false;
				slot.job = null;
			}
		};
		setTimeout( send, delay );
	}

	_onWorkerMessage( slot, msg ) {
		if ( ! msg || msg.type === 'started' ) return;
		const job = slot.job;
		slot.busy = false;
		slot.job = null;
		if ( job ) this.bakeInFlight.delete( job.key );

		if ( msg.type === 'done' && msg.summary && msg.buffer ) {
			const persist = job ? job.persist !== false : msg.summary.source === 'atlas';
			fishBakeStore.saveRecord( msg.key, msg.summary, msg.buffer, persist );
			if ( ! persist ) this.genMeta.set( msg.key, { ...( this.genMeta.get( msg.key ) || {} ), ...msg.summary } );
			// Only immediately decode into GPU if an active nearby site is currently waiting on this species
			for ( const rec of this.activeSites.values() ) {
				if ( rec.key === msg.key && rec.state !== 'live' ) {
					this.decodeQueue.push( { key: msg.key, priority: 0, isHorse: msg.summary.kind === 'horse', meta: msg.summary, buf: msg.buffer } );
					break;
				}
			}
		} else if ( job ) {
			this.bakeFailed.add( job.key );
		}
		this._dispatchToWorker( slot );
	}

	// Rare fallback for environments lacking Worker + OffscreenCanvas: yields smoothly between single urgent builds
	_pumpMainThreadFallback() {
		if ( this._fallbackBusy ) return;
		const job = this._nextBakeJob();
		if ( ! job || job.bg ) return;
		this._fallbackBusy = true;
		const schedule = typeof requestIdleCallback === 'function' ? ( fn ) => requestIdleCallback( fn, { timeout: 600 } ) : ( fn ) => setTimeout( fn, 160 );
		schedule( async () => {
			try {
				const { buildFish } = await import( './engine/build' );
				const { Box3 } = await import( '../engine/index.js' );
				const { buildFamilyLods } = await import( './FishBakeFormat.js' );
				let sp = null, seed = 1, meta = null;
				if ( job.type === 'bake-atlas' ) {
					sp = SPECIES[ job.index ];
				} else {
					const { discover } = await import( './gen/discover' );
					const found = discover( job.habitat, job.seed, job.novelty, job.want ? { want: job.want } : {} );
					sp = found.fish.species; seed = found.fish.seed;
					meta = { key: job.key, source: 'random', kind: sp.horse ? 'horse' : 'fish', name: found.fish.common || sp.name, sci: found.fish.latin || sp.sci || '', habitat: job.habitat, want: job.want || '', seed, lenM: sp.lenM };
				}
				if ( sp ) {
					const build = buildFish( sp, seed );
					const box = new Box3().setFromObject( build.group );
					const sole = !! build.tick;
					const lodGeo = sole ? null : buildFamilyLods( build );
					this.readyQueue.push( { key: job.key, decoded: { build, box, lodGeo, meta, sole }, isHorse: sole, meta } );
				}
			} catch ( _e ) {
				this.bakeFailed.add( job.key );
			} finally {
				this._fallbackBusy = false;
			}
		} );
	}

	setQuality( quality ) {
		const want = Math.max( 1, this.life.budget.bgWorkers || 1 );
		while ( this._workers.length > want ) {
			const slot = this._workers.pop();
			if ( slot.job ) {
				this.bakeInFlight.delete( slot.job.key );
				this.bakeQueued.set( slot.job.key, slot.job );
			}
			try { slot.worker.terminate(); } catch ( _e ) {}
		}
		// Gently fade out excess schools/individuals if stepping down to light quality
		const budget = this.life.budget;
		const cam = this.life.camera.position;
		const ox = this.life.data.offsetX || 0, oz = this.life.data.offsetZ || 0;
		const list = Array.from( this.activeSites.values() ).sort( ( a, b ) => {
			const da = Math.hypot( a.site.vx - ox - cam.x, a.site.vz - oz - cam.z );
			const db = Math.hypot( b.site.vx - ox - cam.x, b.site.vz - oz - cam.z );
			return db - da; // fade farthest first
		} );
		const counts = this._liveCounts();
		for ( const rec of list ) {
			if ( counts.schools <= budget.maxSchools && counts.individuals <= budget.maxIndividuals && counts.totalFish <= budget.maxLiveFish ) break;
			if ( rec.isSchool ) counts.schools --;
			else counts.individuals -= rec.count;
			counts.totalFish -= rec.count;
			this._releaseSite( rec.id, false );
		}
		this._scanTimer = 0;
		this._ensureWorkers();
		return quality;
	}

	dispose() {
		for ( const slot of this._workers ) {
			try { slot.worker.terminate(); } catch ( _e ) {}
		}
		this._workers.length = 0;
		this.bakeInFlight.clear();
	}
}
