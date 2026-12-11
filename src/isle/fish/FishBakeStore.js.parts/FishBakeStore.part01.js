// Persistent baked fish store (IndexedDB + zero-copy File slicing fallback) and multi-core Web Worker
// baker utilizing all phone CPU cores, plus streaming .islefish export & import.
import { SPECIES } from './data/species';
import { HABITATS } from './gen/habitats';
import {
	decodeFishRecord, makePackHeader, makePackFooter, readPackToc, PACK_VERSION,
} from './FishBakeFormat.js';

const DB_NAME = 'isle-fish-bake-v1';
const DB_VERSION = 1;
const STORE_RECORDS = 'records';
const STORE_META = 'meta';
const MANIFEST_KEY = 'manifest';
const encUtf8 = new TextEncoder();

export const DEFAULT_RANDOM_COUNT = 400;
export const ATLAS_COUNT = SPECIES.length;

export function getRecommendedThreads() {
	if ( typeof navigator === 'undefined' ) return 4;
	const hc = Math.max( 1, Math.floor( navigator.hardwareConcurrency || 4 ) );
	const mem = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 8;
	// Use every CPU core up to 12; only gently cap if the device reports <= 2 GB total RAM to avoid OOM.
	if ( mem <= 2 ) return Math.min( hc, 3 );
	if ( mem <= 3 ) return Math.min( hc, 4 );
	return Math.min( hc, 12 );
}

export function getMaxThreads() {
	if ( typeof navigator === 'undefined' ) return 8;
	return Math.min( 16, Math.max( 2, Math.floor( navigator.hardwareConcurrency || 4 ) ) );
}

function canUseWorkers() {
	return typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';
}

function openDB() {
	return new Promise( ( resolve, reject ) => {
		if ( typeof indexedDB === 'undefined' ) return reject( new Error( 'IndexedDB unavailable' ) );
		const req = indexedDB.open( DB_NAME, DB_VERSION );
		req.onupgradeneeded = () => {
			const db = req.result;
			if ( ! db.objectStoreNames.contains( STORE_RECORDS ) ) db.createObjectStore( STORE_RECORDS );
			if ( ! db.objectStoreNames.contains( STORE_META ) ) db.createObjectStore( STORE_META );
		};
		req.onsuccess = () => resolve( req.result );
		req.onerror = () => reject( req.error || new Error( 'Failed to open IndexedDB' ) );
	} );
}

function idbGet( db, store, key ) {
	return new Promise( ( resolve, reject ) => {
		const tx = db.transaction( store, 'readonly' );
		const req = tx.objectStore( store ).get( key );
		req.onsuccess = () => resolve( req.result );
		req.onerror = () => reject( req.error );
	} );
}

function idbPut( db, store, key, val ) {
	return new Promise( ( resolve, reject ) => {
		const tx = db.transaction( store, 'readwrite' );
		tx.objectStore( store ).put( val, key );
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject( tx.error );
		tx.onabort = () => reject( tx.error || new Error( 'IDB transaction aborted' ) );
	} );
}

function idbPutBatch( db, store, pairs ) {
	return new Promise( ( resolve, reject ) => {
		const tx = db.transaction( store, 'readwrite' );
		const os = tx.objectStore( store );
		for ( const [ k, v ] of pairs ) os.put( v, k );
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject( tx.error );
		tx.onabort = () => reject( tx.error || new Error( 'IDB batch aborted' ) );
	} );
}

function idbClearAll( db ) {
	return new Promise( ( resolve, reject ) => {
		const tx = db.transaction( [ STORE_RECORDS, STORE_META ], 'readwrite' );
		tx.objectStore( STORE_RECORDS ).clear();
		tx.objectStore( STORE_META ).clear();
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject( tx.error );
	} );
}

export function makeRandomJobSpec( slot, salt = 0x39a5 ) {
	// Rich balanced mix across 400 random fishes:
	// ~330 diverse habitat fishes + ~45 ornamental display fishes + ~25 seahorses & seadragons
	let want = '';
	let habitat = '';
	if ( slot % 16 === 15 ) {
		want = 'horse';
		habitat = 'ornamental';
	} else if ( slot % 9 === 4 ) {
		want = 'show';
		habitat = 'ornamental';
	} else {
		const natural = HABITATS.filter( ( h ) => h.id !== 'ornamental' );
		const pool = natural.length ? natural : HABITATS;
		habitat = pool[ slot % pool.length ].id;
	}
	// Deterministic-per-run spread of novelty & seed
	const h = Math.imul( ( slot + 1 ) ^ salt, 2654435761 ) >>> 0;
	const seed = ( h % 990000 ) + 100;
	const novelty = 0.48 + ( ( ( h >>> 8 ) & 0xff ) / 255 ) * 0.44;
	return {
		type: 'bake-random',
		key: 'rand:' + String( slot ).padStart( 3, '0' ),
		slot,
		habitat,
		want,
		seed,
		novelty: Math.round( novelty * 100 ) / 100,
		label: want === 'horse' ? `Seahorse #${ slot + 1 }` : want === 'show' ? `Ornamental #${ slot + 1 }` : `Random #${ slot + 1 }`,
	};
}

class FishBakeStore {
	constructor() {
		this._db = null;
		this._initPromise = null;
		this.entries = new Map(); // key -> summary
		this.preset = 'full';
		this.createdAt = 0;
		this.salt = 0;
		this._mountedFile = null; // optional direct File handle for instant zero-copy slicing
		this._mountedOffsets = new Map(); // key -> { offset, length }
		this._memRecords = new Map(); // key -> ArrayBuffer | Blob fallback
		this.mountedOnly = false;
		this._listeners = new Set();
		this._recentRandom = [];
		this._bgDirty = [];
		this._bgSinceMeta = 0;
		this._bgChain = Promise.resolve();
		this._bgFlushTimer = 0;
	}

	// Store a single background-baked species record (atlas entries persist to IndexedDB; transient per-visit
	// randoms can pass persist=false to stay inside a bounded in-memory LRU without filling mobile disk quota).
	saveRecord( key, summary, buffer, persist = true ) {
		if ( ! key || ! summary || ! buffer ) return;
		if ( ! persist || ! this._db ) {
			if ( this._memRecords.size >= 84 ) {
				const oldest = this._memRecords.keys().next().value;
				this._memRecords.delete( oldest );
			}
			this._memRecords.set( key, buffer );
			if ( persist ) this.entries.set( key, summary );
			return;
		}
		this.entries.set( key, summary );
		this._bgDirty.push( [ key, new Blob( [ buffer ], { type: 'application/octet-stream' } ) ] );
		this._bgSinceMeta ++;
		const flush = ( forceMeta ) => {
			const batch = this._bgDirty;
			if ( ! batch.length && ! forceMeta ) return;
			this._bgDirty = [];
			const writeMeta = forceMeta || this._bgSinceMeta >= 8;
			if ( writeMeta ) this._bgSinceMeta = 0;
			this._bgChain = this._bgChain.then( async () => {
				if ( batch.length ) await idbPutBatch( this._db, STORE_RECORDS, batch ).catch( () => {} );
				if ( writeMeta ) await this._saveManifest().catch( () => {} );
			} );
		};
		if ( this._bgDirty.length >= 4 ) {
			if ( this._bgFlushTimer ) { clearTimeout( this._bgFlushTimer ); this._bgFlushTimer = 0; }
			flush( false );
		} else if ( ! this._bgFlushTimer && typeof setTimeout !== 'undefined' ) {
			this._bgFlushTimer = setTimeout( () => { this._bgFlushTimer = 0; flush( true ); }, 3500 );
		}
	}

	async init() {
		if ( this._initPromise ) return this._initPromise;
		this._initPromise = ( async () => {
			try {
				this._db = await openDB();
				const manifest = await idbGet( this._db, STORE_META, MANIFEST_KEY );
				if ( manifest && Array.isArray( manifest.entries ) ) {
					this.entries.clear();
					for ( const e of manifest.entries ) this.entries.set( e.key, e );
					this.preset = manifest.preset || 'full';
					this.createdAt = manifest.createdAt || 0;
					this.salt = manifest.salt || 0;
				}
			} catch ( e ) {
				console.warn( 'FishBakeStore: IndexedDB unavailable, will use session file mounting:', e );
				this._db = null;
			}
			this._emit();
			return this.getSummary();
		} )();
		return this._initPromise;
	}

	subscribe( fn ) {
		this._listeners.add( fn );
		return () => this._listeners.delete( fn );
	}

	_emit() {
		const s = this.getSummary();
		for ( const fn of this._listeners ) {
			try { fn( s ); } catch ( _e ) {}
		}
		if ( typeof window !== 'undefined' && window.dispatchEvent ) {
			window.dispatchEvent( new CustomEvent( 'isle:bake', { detail: s } ) );
		}
	}

	async _saveManifest() {
		if ( ! this._db ) return;
		const manifest = {
			version: PACK_VERSION,
			preset: this.preset,
			createdAt: this.createdAt || Date.now(),
			salt: this.salt,
			entries: Array.from( this.entries.values() ),
		};
		await idbPut( this._db, STORE_META, MANIFEST_KEY, manifest );
	}

	getSummary() {
		let atlasBaked = 0, randomBaked = 0, totalBytes = 0;
		for ( const e of this.entries.values() ) {
			if ( e.source === 'random' ) randomBaked ++;
			else atlasBaked ++;
			totalBytes += e.bytes || 0;
		}
		return {
			atlasBaked,
			atlasTotal: SPECIES.length,
			randomBaked,
			randomTarget: DEFAULT_RANDOM_COUNT,
			totalBaked: this.entries.size,
			totalBytes,
			preset: this.preset,
			createdAt: this.createdAt,
			mountedOnly: this.mountedOnly,
			ready: this.entries.size > 0,
			complete: atlasBaked >= SPECIES.length && randomBaked >= DEFAULT_RANDOM_COUNT,
		};
	}

	has( key ) {
		return this.entries.has( key );
	}

	getMeta( key ) {
		return this.entries.get( key ) || null;
	}

	getRandomEntries() {
		const out = [];
		for ( const e of this.entries.values() ) {
			if ( e.source === 'random' ) out.push( e );
		}
		out.sort( ( a, b ) => a.key.localeCompare( b.key ) );
		return out;
	}

	pickRandom( { habitat = '', want = '' } = {} ) {
		const all = this.getRandomEntries();
		if ( ! all.length ) return null;
		let pool = all;
		if ( want ) {
			const f = all.filter( ( e ) => e.want === want || ( want === 'horse' && e.kind === 'horse' ) );
			if ( f.length ) pool = f;
		} else if ( habitat ) {
			const f = all.filter( ( e ) => e.habitat === habitat );
			if ( f.length ) pool = f;
		}
		// Avoid repeating the most recently spawned random fishes
		const fresh = pool.filter( ( e ) => ! this._recentRandom.includes( e.key ) );
		const pickFrom = fresh.length ? fresh : pool;
		const chosen = pickFrom[ Math.floor( Math.random() * pickFrom.length ) ];
		this._recentRandom.push( chosen.key );
		if ( this._recentRandom.length > Math.min( 24, Math.floor( all.length * 0.5 ) ) ) {
			this._recentRandom.shift();
		}
		return chosen;
	}

	async getRecordBlob( key ) {
		if ( this._memRecords.has( key ) ) {
			const m = this._memRecords.get( key );
			return m instanceof Blob ? m : new Blob( [ m ] );
		}
		// Fast path: direct slice of an imported session File (zero IDB overhead)
		if ( this._mountedFile && this._mountedOffsets.has( key ) ) {
			const loc = this._mountedOffsets.get( key );
			return this._mountedFile.slice( loc.offset, loc.offset + loc.length );
		}
		await this.init();
		if ( ! this._db ) return null;
		const val = await idbGet( this._db, STORE_RECORDS, key );
		if ( ! val ) return null;
		return val instanceof Blob ? val : new Blob( [ val ] );
	}

	async getRecordBuffer( key ) {
		const blob = await this.getRecordBlob( key );
		if ( ! blob ) throw new Error( 'Baked fish not found: ' + key );
		return blob.arrayBuffer();
	}

	async loadFamily( key ) {
		const buf = await this.getRecordBuffer( key );
		return decodeFishRecord( buf );
	}

	async clear() {
		await this.init();
		this.entries.clear();
		this._mountedFile = null;
		this._mountedOffsets.clear();
		this.mountedOnly = false;
		this.createdAt = 0;
		this._recentRandom.length = 0;
		if ( this._db ) await idbClearAll( this._db );
		this._emit();
	}

	/**
	 * Bake all catalogued atlas fishes + `randomCount` procedural random fishes across all phone CPU cores.
	 */
	async bakeAll( {
		randomCount = DEFAULT_RANDOM_COUNT,
		threads = getRecommendedThreads(),
		preset = 'full',
		resume = true,
		onProgress = null,
		signal = null,
	} = {} ) {
		await this.init();
		if ( ! this._db ) throw new Error( 'IndexedDB storage is not available in this browser.' );

		if ( ! resume ) {
			await this.clear();
		}
		this.preset = preset;
		if ( ! this.salt || ! resume ) {
			this.salt = ( ( Date.now() ^ Math.floor( Math.random() * 0xffffffff ) ) >>> 0 ) || 0x39a5;
		}
		this.createdAt = Date.now();
		this.mountedOnly = false;
		this._mountedFile = null;
		this._mountedOffsets.clear();

		// Request persistent storage & screen wake lock so phones don't throttle or sleep mid-bake.
		try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch( () => {} ); } catch ( _e ) {}
		let wakeLock = null;
		let wakeActive = false;
		try {
			if ( navigator.wakeLock && navigator.wakeLock.request ) {
				wakeLock = await navigator.wakeLock.request( 'screen' );
				wakeActive = true;
			}
		} catch ( _e ) {}

		const allJobs = [];
		for ( let i = 0; i < SPECIES.length; i ++ ) {
			const sp = SPECIES[ i ];
			allJobs.push( { type: 'bake-atlas', key: 'atlas:' + sp.id, index: i, label: sp.name, preset } );
		}
		for ( let s = 0; s < randomCount; s ++ ) {
			allJobs.push( { ...makeRandomJobSpec( s, this.salt ), preset } );
		}

		const totalTarget = allJobs.length;
		const pending = resume ? allJobs.filter( ( j ) => ! this.entries.has( j.key ) ) : allJobs;
		const alreadyDone = totalTarget - pending.length;

		let doneNow = 0;
		let failed = 0;
		let atlasDone = 0;
		let randomDone = 0;
		let totalBytes = 0;
		for ( const e of this.entries.values() ) {
			if ( e.source === 'random' ) randomDone ++;
			else atlasDone ++;
			totalBytes += e.bytes || 0;
		}

		const useWorkers = canUseWorkers() && threads >= 1;
		const workerCount = useWorkers ? Math.max( 1, Math.min( threads, pending.length || 1 ) ) : 1;
		const workerLabels = new Array( workerCount ).fill( 'Idle' );
		const recent = [];
		const startTime = performance.now();
		let lastEmit = 0;
		let writeChain = Promise.resolve();
		let dirtyWrites = [];
		let sinceManifest = 0;
		let cancelled = false;
		let quotaError = null;

		const emit = ( force = false, phase = 'baking' ) => {
			if ( ! onProgress ) return;
			const now = performance.now();
			if ( ! force && now - lastEmit < 90 ) return;
			lastEmit = now;
			const elapsed = Math.max( 0.001, ( now - startTime ) / 1000 );
			const done = alreadyDone + doneNow;
			const rate = doneNow > 0 ? doneNow / elapsed : 0;
			const remaining = Math.max( 0, totalTarget - done - failed );
			const eta = rate > 0.05 ? remaining / rate : null;
			onProgress( {
				phase,
				done,
				total: totalTarget,
				atlasDone,
				atlasTotal: SPECIES.length,
				randomDone,
				randomTotal: randomCount,
				failed,
				totalBytes,
				elapsed,
				rate,
				eta,
				threads: workerCount,
				workerLabels: workerLabels.slice(),
				recent: recent.slice( 0, 5 ),
				wakeActive,
				usingWorkers: useWorkers,
			} );
		};

		const flushWrites = async ( saveMeta = false ) => {
			if ( ! dirtyWrites.length && ! saveMeta ) return;
			const batch = dirtyWrites;
			dirtyWrites = [];
			if ( batch.length ) {
				try {
					await idbPutBatch( this._db, STORE_RECORDS, batch );
				} catch ( e ) {
					quotaError = e;
					throw e;
				}
			}
			if ( saveMeta ) {
				await this._saveManifest();
				sinceManifest = 0;
			}
		};

		const queueSave = ( key, summary, buffer ) => {
			const blob = new Blob( [ buffer ], { type: 'application/octet-stream' } );
			this.entries.set( key, summary );
			dirtyWrites.push( [ key, blob ] );
			sinceManifest ++;
			totalBytes += summary.bytes || buffer.byteLength;
			if ( summary.source === 'random' ) randomDone ++;
			else atlasDone ++;
			doneNow ++;
			recent.unshift( summary.name );
			if ( recent.length > 6 ) recent.pop();

			// Flush frequently so JS heap never holds more than a few megabytes of baked buffers!
			if ( dirtyWrites.length >= 6 ) {
				const doMeta = sinceManifest >= 18;
				writeChain = writeChain.then( () => flushWrites( doMeta ) ).catch( () => {} );
			}
		};

		emit( true, 'starting' );

		if ( ! pending.length ) {
			if ( wakeLock ) try { await wakeLock.release(); } catch ( _e ) {}
			emit( true, 'done' );
			this._emit();
			return { cancelled: false, done: totalTarget, total: totalTarget, failed: 0 };
		}

		try {
			if ( useWorkers ) {
				// Load inline worker bundle (bundled cleanly by Vite + vite-plugin-singlefile)
				const mod = await import( './fishBake.worker.js?worker&inline' );
				const WorkerCtor = mod.default;

				await new Promise( ( resolve, reject ) => {
					let nextIdx = 0;
					let active = 0;
					let finished = false;
					const workers = [];
					const jobMeta = new Map();

					const cleanup = () => {
						for ( const w of workers ) {
							try { w.terminate(); } catch ( _e ) {}
						}
						workers.length = 0;
						if ( signal ) signal.removeEventListener( 'abort', onAbort );
					};

					const finish = ( err ) => {
						if ( finished ) return;
						finished = true;
						cleanup();
						if ( err ) reject( err );
						else resolve();
					};

					const onAbort = () => {
						cancelled = true;
						finish( null );
					};
					if ( signal ) {
						if ( signal.aborted ) { cancelled = true; return resolve(); }
						signal.addEventListener( 'abort', onAbort, { once: true } );
					}

					const dispatch = ( w, slotIdx ) => {
						if ( finished || cancelled ) return;
						if ( quotaError ) { finish( quotaError ); return; }
						if ( nextIdx >= pending.length ) {
							workerLabels[ slotIdx ] = 'Done';
							if ( active === 0 ) finish( null );
							return;
						}
						const jobId = nextIdx;
						const job = pending[ nextIdx ++ ];
						active ++;
						jobMeta.set( jobId, { slotIdx, job } );
						workerLabels[ slotIdx ] = job.label;
						w.postMessage( { ...job, jobId } );
					};

					for ( let s = 0; s < workerCount; s ++ ) {
						const w = new WorkerCtor();
						workers.push( w );
						w.onmessage = ( ev ) => {
							const msg = ev.data;
							if ( ! msg || finished ) return;
							const info = jobMeta.get( msg.jobId );
							const slotIdx = info ? info.slotIdx : s;
							if ( msg.type === 'started' ) {
								workerLabels[ slotIdx ] = msg.label;
								emit( false, 'baking' );
								return;
							}
							jobMeta.delete( msg.jobId );
							active --;
							if ( msg.type === 'done' ) {
								queueSave( msg.key, msg.summary, msg.buffer );
							} else {
								failed ++;
								console.warn( 'FishBake worker error on', msg.key, msg.error );
							}
							emit( false, 'baking' );
							dispatch( w, slotIdx );
						};
						w.onerror = ( ev ) => {
							console.error( 'FishBake worker crashed:', ev );
							// If first worker fails before completing anything, fall back cleanly
							if ( doneNow === 0 && failed === 0 ) {
								finish( new Error( 'WORKER_INIT_FAILED' ) );
							} else {
								failed ++;
								active = Math.max( 0, active - 1 );
								workerLabels[ s ] = 'Restarting…';
								if ( active === 0 && nextIdx >= pending.length ) finish( null );
							}
						};
						dispatch( w, s );
					}
					emit( true, 'baking' );
				} );
			} else {
				await this._bakeOnMainThread( pending, preset, workerLabels, queueSave, () => { failed ++; }, () => ( cancelled || ( signal && signal.aborted ) ), () => emit( false, 'baking' ) );
				if ( signal && signal.aborted ) cancelled = true;
			}
		} catch ( e ) {
			if ( e && e.message === 'WORKER_INIT_FAILED' ) {
				// Graceful fallback to main-thread baking
				await this._bakeOnMainThread( pending, preset, workerLabels, queueSave, () => { failed ++; }, () => ( cancelled || ( signal && signal.aborted ) ), () => emit( false, 'baking' ) );
			} else {
				await writeChain.catch( () => {} );
				await flushWrites( true ).catch( () => {} );
				if ( wakeLock ) try { await wakeLock.release(); } catch ( _e ) {}
				this._emit();
				throw e;
			}
		}

		// Flush remaining records + save final manifest (even when paused/cancelled, so progress is preserved!)
		emit( true, 'saving' );
		await writeChain.catch( () => {} );
		await flushWrites( true );
		if ( wakeLock ) try { await wakeLock.release(); } catch ( _e ) {}
		emit( true, cancelled ? 'cancelled' : 'done' );
		this._emit();
		return { cancelled, done: alreadyDone + doneNow, total: totalTarget, failed, totalBytes };
	}

	/**
	 * Bake a targeted list of jobs off-thread in Web Workers (zero main-thread freeze),
	 * persisting to IndexedDB (with _memRecords fallback) and invoking onBaked as each finishes.
	 */
	async bakeJobs( jobs, { threads = 1, preset = 'turbo', onProgress = null, onBaked = null, signal = null, gapMs = 0 } = {} ) {
		await this.init();
		if ( ! this.salt ) this.salt = 0x39a5;
		const pending = jobs.filter( ( j ) => j && ! this.entries.has( j.key ) );
		if ( ! pending.length ) return { done: 0, total: 0 };
		if ( ! canUseWorkers() ) return { done: 0, total: pending.length };

		const mod = await import( './fishBake.worker.js?worker&inline' );
		const WorkerCtor = mod.default;
		const workerCount = Math.max( 1, Math.min( threads, pending.length ) );
		let nextIdx = 0, active = 0, done = 0, sinceMeta = 0;
		let dirty = [];
		let writeChain = Promise.resolve();

		const flushIdb = async ( forceMeta = false ) => {
			if ( ! this._db ) return;
			const batch = dirty;
			dirty = [];
			if ( batch.length ) {
				try {
					await idbPutBatch( this._db, STORE_RECORDS, batch );
				} catch ( _e ) {}
			}
			if ( forceMeta || sinceMeta >= 14 ) {
				sinceMeta = 0;
				await this._saveManifest().catch( () => {} );
			}
		};

		await new Promise( ( resolve ) => {
			let finished = false;
			const workers = [];
			const finish = () => {
				if ( finished ) return;
				finished = true;
				for ( const w of workers ) { try { w.terminate(); } catch ( _e ) {} }
				workers.length = 0;
				resolve();
			};
			if ( signal ) {
				if ( signal.aborted ) return resolve();
				signal.addEventListener( 'abort', finish, { once: true } );
			}
			const dispatchNext = ( w ) => {
				if ( finished || ( signal && signal.aborted ) ) return;
				if ( nextIdx >= pending.length ) {
					if ( active === 0 ) finish();
					return;
				}
				const job = pending[ nextIdx ++ ];
				active ++;
				const send = () => {
					if ( finished ) return;
					w.postMessage( { ...job, preset: job.preset || preset, jobId: nextIdx } );
				};
				if ( gapMs > 0 && done > 0 ) setTimeout( send, gapMs );
				else send();
			};
			for ( let i = 0; i < workerCount; i ++ ) {
				const w = new WorkerCtor();
				workers.push( w );
				w.onmessage = ( ev ) => {
					const m = ev.data;
					if ( ! m || m.type === 'started' ) return;
					active --;
					if ( m.type === 'done' && m.summary && m.buffer ) {
						done ++;
						this.entries.set( m.key, m.summary );
						if ( ! this._db ) {
							if ( this._memRecords.size > 180 ) {
								const oldest = this._memRecords.keys().next().value;
								this._memRecords.delete( oldest );
							}
							this._memRecords.set( m.key, m.buffer );
						} else {
							dirty.push( [ m.key, new Blob( [ m.buffer ], { type: 'application/octet-stream' } ) ] );
							sinceMeta ++;
							if ( dirty.length >= 5 ) {
								writeChain = writeChain.then( () => flushIdb( false ) );
							}
						}
						if ( onProgress ) { try { onProgress( done, pending.length, m.summary.name ); } catch ( _e ) {} }
						if ( onBaked ) { try { onBaked( m.key, m.summary, m.buffer ); } catch ( _e ) {} }
					}
					dispatchNext( w );
				};
				w.onerror = () => {
					active = Math.max( 0, active - 1 );
					dispatchNext( w );
				};
				dispatchNext( w );
			}
		} );

		await writeChain;
		await flushIdb( true );
		this._emit();
		return { done, total: pending.length };
	}

	async _bakeOnMainThread( pending, preset, workerLabels, queueSave, onFail, isAborted, onStep ) {
		const [ { buildFish }, { discover }, { encodeFishBuild } ] = await Promise.all( [
			import( './engine/build' ),
			import( './gen/discover' ),
			import( './FishBakeFormat.js' ),
		] );
		globalThis.__isleBakeTexCap = preset === 'turbo' ? 1024 : 0;
		try {
			for ( const job of pending ) {
				if ( isAborted() ) break;
				workerLabels[ 0 ] = job.label;
				onStep();
				await new Promise( ( r ) => setTimeout( r, 0 ) );
				let build = null;
				try {
					if ( job.type === 'bake-atlas' ) {
						const sp = SPECIES[ job.index ];
						build = buildFish( sp, 1 );
						const { buffer, summary } = await encodeFishBuild( build, { key: job.key, source: 'atlas', sp: build.model.sp, seed: 1, name: sp.name, sci: sp.sci || '' }, { preset } );
						queueSave( summary.key, summary, buffer );
					} else {
						const found = discover( job.habitat, job.seed, job.novelty, job.want ? { want: job.want } : {} );
						const f = found.fish;
						build = buildFish( f.species, f.seed );
						const { buffer, summary } = await encodeFishBuild( build, {
							key: job.key, source: 'random', sp: build.model.sp, seed: f.seed, genSeed: job.genSeed || job.seed,
							name: f.common || f.species.name, sci: f.latin || f.species.sci || '', habitat: job.habitat, tier: found.label || '', want: job.want || '',
						}, { preset } );
						queueSave( summary.key, summary, buffer );
					}
				} catch ( e ) {
					console.warn( 'Main-thread bake error:', job.key, e );
					onFail();
				} finally {
					if ( build ) try { build.dispose(); } catch ( _e ) {}
				}
				onStep();
			}
		} finally {
			globalThis.__isleBakeTexCap = 0;
		}
	}

	/**
	 * Export all baked fishes as a single .islefish binary pack file.
	 * Uses streaming File System Access API when supported, else zero-copy composite Blob download.
	 */
	async exportPack( { onProgress = null } = {} ) {
		await this.init();
		const list = Array.from( this.entries.values() );
		if ( ! list.length ) throw new Error( 'Nothing baked yet to export.' );

		const summary = this.getSummary();
		const filename = `isle39-fishes-${ summary.atlasBaked }a-${ summary.randomBaked }r.islefish`;
		const header = makePackHeader();

		// Try streaming directly to disk first (zero memory spike for huge packs)
		if ( typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function' ) {
			let handle = null;
			try {
				handle = await window.showSaveFilePicker( {
					suggestedName: filename,
					types: [ { description: 'Isle Fish Pack', accept: { 'application/octet-stream': [ '.islefish' ] } } ],
				} );
			} catch ( e ) {
				if ( e && e.name === 'AbortError' ) return { cancelled: true };
				handle = null; // fallback to Blob download on restricted browsers/iframes
			}
			if ( handle ) {
				const writable = await handle.createWritable();
				try {
					await writable.write( header );
					let offset = header.byteLength;
					const tocEntries = [];
					for ( let i = 0; i < list.length; i ++ ) {
						const item = list[ i ];
						const blob = await this.getRecordBlob( item.key );
						if ( ! blob ) continue;
						await writable.write( blob );
						tocEntries.push( { ...item, offset, length: blob.size, bytes: blob.size } );
						offset += blob.size;
						if ( onProgress && ( i % 8 === 0 || i === list.length - 1 ) ) {
							onProgress( { done: i + 1, total: list.length, bytes: offset, label: item.name } );
						}
					}
					const tocBytes = encUtf8.encode( JSON.stringify( {
						version: PACK_VERSION,
						createdAt: this.createdAt || Date.now(),
						preset: this.preset,
						entries: tocEntries,
					} ) );
					await writable.write( tocBytes );
					const footer = makePackFooter( offset, tocBytes.byteLength, tocEntries.length );
					await writable.write( footer );
					await writable.close();
					return { cancelled: false, filename: handle.name || filename, bytes: offset + tocBytes.byteLength + footer.byteLength, count: tocEntries.length };
				} catch ( e ) {
					try { await writable.abort(); } catch ( _e ) {}
					throw e;
				}
			}
		}

		// Fallback: build a composite Blob referencing disk-backed IndexedDB Blobs (zero JS array copy)
		const parts = [ header ];
		let offset = header.byteLength;
		const tocEntries = [];
		for ( let i = 0; i < list.length; i ++ ) {
			const item = list[ i ];
			const blob = await this.getRecordBlob( item.key );
			if ( ! blob ) continue;
			parts.push( blob );
			tocEntries.push( { ...item, offset, length: blob.size, bytes: blob.size } );
			offset += blob.size;
			if ( onProgress && ( i % 10 === 0 || i === list.length - 1 ) ) {
				onProgress( { done: i + 1, total: list.length, bytes: offset, label: item.name } );
				await new Promise( ( r ) => setTimeout( r, 0 ) );
			}
		}
		const tocBytes = encUtf8.encode( JSON.stringify( {
			version: PACK_VERSION,
			createdAt: this.createdAt || Date.now(),
			preset: this.preset,
			entries: tocEntries,
		} ) );
		const footer = makePackFooter( offset, tocBytes.byteLength, tocEntries.length );
		parts.push( tocBytes, footer );

		const packBlob = new Blob( parts, { type: 'application/octet-stream' } );
		const url = URL.createObjectURL( packBlob );
		const a = document.createElement( 'a' );
		a.href = url;
		a.download = filename;
		document.body.appendChild( a );
		a.click();
		a.remove();
