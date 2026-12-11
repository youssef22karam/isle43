// Autonomous living-world habitat streamer and demand-driven off-thread Web Worker bake scheduler.
// Populates every freshwater and marine zone (lakes, rivers, wetlands, estuaries, lagoons, sand flats,
// rocky floors, coral reefs, kelp forests, caves/arches/sinkholes, open ocean, twilight canyons, and
// abyssal trenches) from game load — underwater AND from the boat/shore — with zero main-thread freezes
// and zero visible pop-in.
import { Vector3, Sphere } from '../engine/index.js';
import { CHUNK_W } from '../marine/SeakelpMath.js';
import { SPECIES } from './data/species';
import { fishBakeStore } from './FishBakeStore.js';
import { decodeFishRecord } from './FishBakeFormat.js';
import {
	ALL_ZONES,
	censusCatalogue,
	genSpecForZone,
	hash32,
	isZoneCompatible,
	profileForSpecies,
	sampleWaterZone,
	scanIslandHydroSites,
	scanMarineFeatureSites,
	seededRng,
} from './FishEcology.js';

const TAU = Math.PI * 2;
const HAB_CELL = 44; // metres per deterministic virtual habitat cell
const clamp = ( x, a, b ) => ( x < a ? a : x > b ? b : x );
const lerp = ( a, b, t ) => a + ( b - a ) * t;
const _pos = new Vector3();
const _sphere = new Sphere();
const _S = {};

function canUseWorkers() {
	return typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';
}

export class FishStreamer {
	constructor( life ) {
		this.life = life;
		// Live dynamic census from src/isle/fish/data/species.ts (zero hardcoded species count!)
		this.census = censusCatalogue( SPECIES );
		this.atlasByKey = new Map( this.census.entries.map( ( e ) => [ e.key, e ] ) );
		// Fresh per-visit salt so procedural generated species vary on every launch (no two visits identical)
		this.visitSalt = ( ( Date.now() ^ Math.floor( Math.random() * 0xffffffff ) ) >>> 0 ) || 0x2c1b3c6d;

		// Deterministic per-zone coverage tracking so every catalogue species naturally appears in its biome
		this.seenKeys = new Set();
		this.zoneDecks = new Map();

		// Active & cached world sites keyed by stable virtual id
		this.activeSites = new Map(); // id -> { id, site, key, meta, sp, prof, isSchool, count, state: 'imposter'|'loading'|'live', imposter, school, fishes }
		this.islandHydroCache = new Map(); // desc.key -> site[]
		this.marineFeatCache = new Map();  // "cx,cz" -> site[]
		this.boatShowcaseSites = [];

		// Pre-baked random pool indexed by compatible zone + per-visit transient generated metadata
		this.bakedRandByZone = new Map();
		this.genMeta = new Map();      // key -> summary/spec
		this.rawBuffers = new Map();   // key -> ArrayBuffer (tiny LRU for multi-instance seahorses)
		this._indexedBakeVer = - 1;

		// Async decode + demand-driven background worker pipeline
		this.decoding = new Set();
		this.decodeQueue = []; // { key, priority, meta, isHorse, buf? }
		this.readyQueue = [];  // { key, decoded, isHorse, meta } -> finalized within budgetMs/frame!
		this.bakeQueued = new Map(); // key -> job
		this.bakeInFlight = new Set();
		this.bakeFailed = new Set();
		this._workers = [];
		this._workerCtor = null;
		this._workerLoading = false;
		this._workerBroken = false;
		this._workerJobSeq = 1;
		this._bgCatalogCursor = 0;
		this._bgSeeded = false;
		this._fallbackBusy = false;

		this._scanTimer = 0;
		this._lastCamX = Infinity;
		this._lastCamY = Infinity;
		this._lastCamZ = Infinity;
		this._prevX = 0;
		this._prevZ = 0;
		this._velX = 0;
		this._velZ = 0;
		this.warmed = false;

		this._rebuildBakedRandomIndex();
		this._initShuffledDecks();
	}

	_initShuffledDecks() {
		const rng = seededRng( this.visitSalt ^ 0x9e3779b9 );
		for ( const z of ALL_ZONES ) {
			const list = ( this.census.byZone[ z ] || [] ).slice();
			// Fisher-Yates shuffle per visit so local starting cast refreshes while keeping full zone diversity
			for ( let i = list.length - 1; i > 0; i -- ) {
				const j = Math.floor( rng() * ( i + 1 ) );
				const t = list[ i ]; list[ i ] = list[ j ]; list[ j ] = t;
			}
			this.zoneDecks.set( z, { list, cursor: 0 } );
		}
	}

	_rebuildBakedRandomIndex() {
		const size = fishBakeStore.entries ? fishBakeStore.entries.size : 0;
		if ( size === this._indexedBakeVer ) return;
		this._indexedBakeVer = size;
		this.bakedRandByZone.clear();
		for ( const z of ALL_ZONES ) this.bakedRandByZone.set( z, [] );
		const rands = fishBakeStore.getRandomEntries ? fishBakeStore.getRandomEntries() : [];
		for ( let i = 0; i < rands.length; i ++ ) {
			const meta = rands[ i ];
			const prof = profileForSpecies( null, meta );
			const freshZones = [ 'lake', 'river', 'swamp' ];
			for ( const z of prof.zones ) {
				if ( isZoneCompatible( prof, z, freshZones.includes( z ) ) ) {
					this.bakedRandByZone.get( z ).push( { key: meta.key, meta, prof } );
				}
			}
		}
	}

	onStoreReady() {
		this._indexedBakeVer = - 1;
		this._rebuildBakedRandomIndex();
		this._scanTimer = 0;
	}

	getMeta( key ) {
		const atlas = this.atlasByKey.get( key );
		if ( atlas ) return { key, source: 'atlas', kind: atlas.kind, id: atlas.sp.id, name: atlas.sp.name, sci: atlas.sp.sci || '', lenM: atlas.sp.lenM };
		return this.genMeta.get( key ) || fishBakeStore.getMeta( key ) || null;
	}

	_rememberRawBuffer( key, buf ) {
		if ( ! buf ) return;
		if ( this.rawBuffers.size >= 18 ) {
			const oldest = this.rawBuffers.keys().next().value;
			this.rawBuffers.delete( oldest );
		}
		this.rawBuffers.set( key, buf );
	}

	// Instant non-blocking coastal seed run during world start beside the beach & moored boat
	warm( anchorPos ) {
		const data = this.life.data;
		if ( ! data || ! anchorPos ) return;
		const ox = data.offsetX || 0, oz = data.offsetZ || 0;
		const bvx = anchorPos.x + ox, bvz = anchorPos.z + oz;
		this.boatShowcaseSites.length = 0;
		// A welcoming ring AROUND the boat, never through it: surface schools and shoals stay well clear of
		// the player's eye (a fish enclosing an above-water camera would hide the whole island behind its ink).
		const offsets = [
			[ 16, - 10, 'surface' ], [ - 22, - 15, 'school' ], [ 25, - 19, 'solo' ],
			[ 13, - 31, 'school' ], [ - 31, 7, 'solo' ], [ 3, - 40, 'school' ],
		];
		for ( let i = 0; i < offsets.length; i ++ ) {
			const vx = bvx + offsets[ i ][ 0 ], vz = bvz + offsets[ i ][ 1 ];
			const zInfo = sampleWaterZone( data, vx, vz, 0, this.life.marine );
			if ( ! zInfo || zInfo.depth < 0.75 ) continue;
			this.boatShowcaseSites.push( {
				id: `shore:welcome:${ i }`,
				vx,
				vz,
				zone: zInfo.zone,
				depth: zInfo.depth,
				floor: zInfo.floor,
				fresh: zInfo.fresh,
				feature: offsets[ i ][ 2 ],
				forceSurface: offsets[ i ][ 2 ] === 'surface',
				seed: hash32( Math.round( vx ), Math.round( vz ), 0x7711 + i ),
			} );
		}
		this._scanAndPopulate( anchorPos, new Vector3( 0, 0, - 1 ), null, true );
		this.warmed = true;
		this._ensureWorkers();
	}

	update( dt, camera, lookFwd, frustum ) {
		this._rebuildBakedRandomIndex();
		const cam = camera.position;
		if ( this._lastCamX < 1e12 && dt > 1e-4 ) {
			const ivx = clamp( ( cam.x - this._prevX ) / dt, - 40, 40 );
			const ivz = clamp( ( cam.z - this._prevZ ) / dt, - 40, 40 );
			const k = 1 - Math.exp( - 3 * dt );
			this._velX = lerp( this._velX, ivx, k );
			this._velZ = lerp( this._velZ, ivz, k );
		}
		this._prevX = cam.x;
		this._prevZ = cam.z;

		// Hard time-sliced main-thread materialization (never freezes mid-game!)
		this._pumpReadyQueue( this.life.budget.budgetMs || 2.5 );
		this._pumpDecodeQueue();

		this._scanTimer -= dt;
		const moved = Math.hypot( cam.x - this._lastCamX, cam.y - this._lastCamY, cam.z - this._lastCamZ );
		if ( this._scanTimer <= 0 || moved > 9.5 ) {
			this._scanTimer = 0.28;
			this._lastCamX = cam.x;
			this._lastCamY = cam.y;
			this._lastCamZ = cam.z;
			this._scanAndPopulate( cam, lookFwd, frustum, ! this.warmed || moved > 45 );
			if ( ! this.warmed ) this.warmed = true;
			this._ensureWorkers();
		}
	}

	shift( dx, dz ) {
		this._prevX -= dx;
		this._prevZ -= dz;
		if ( this._lastCamX < 1e12 ) {
			this._lastCamX -= dx;
			this._lastCamZ -= dz;
		}
	}

	_gatherCandidateSites( cam, lookFwd ) {
		const data = this.life.data;
		if ( ! data ) return [];
		const ox = data.offsetX || 0, oz = data.offsetZ || 0;
		const budget = this.life.budget;
		const under = this.life._under === true;
		const streamR = under ? budget.streamR : Math.min( budget.streamR, budget.aboveCap + 10 );
		const streamR2 = streamR * streamR;

		// Bias streaming window ahead of camera movement / look direction so habitats populate before entering sight
		const spd = Math.hypot( this._velX, this._velZ );
		const leadX = spd > 1.5 ? ( this._velX / spd ) * Math.min( 22, spd * 1.35 ) : lookFwd.x * ( under ? 12 : 16 );
		const leadZ = spd > 1.5 ? ( this._velZ / spd ) * Math.min( 22, spd * 1.35 ) : lookFwd.z * ( under ? 12 : 16 );
		const fvx = cam.x + ox + leadX;
		const fvz = cam.z + oz + leadZ;
		const cvx = cam.x + ox;
		const cvz = cam.z + oz;

		const out = [];
		const seenId = new Set();
		const pushIfNear = ( site ) => {
			if ( seenId.has( site.id ) ) return;
			const dx = site.vx - fvx, dz = site.vz - fvz;
			const dxC = site.vx - cvx, dzC = site.vz - cvz;
			const d2 = Math.min( dx * dx + dz * dz, dxC * dxC + dzC * dzC );
			if ( d2 > streamR2 ) return;
			const estY = site.targetY !== undefined
				? site.targetY
				: site.forceSurface
					? - Math.min( 1.2, site.depth * 0.35 )
					: clamp( - site.depth * ( site.layerFrac ?? 0.45 ), site.floor + 0.25, - 0.35 );
			// Above water, ignore abyssal floor sites 120 m beneath the surface hull where they can never be seen
			if ( ! under && - estY > Math.max( 26, ( this.life.budget.aboveCap || 64 ) * 0.42 ) ) return;
			const d3 = Math.hypot( dxC, estY - cam.y, dzC );
			seenId.add( site.id );
			out.push( { site, estY, d3 } );
		};

		// 1. Coastal greeting sites near initial beach/boat mooring
		for ( let i = 0; i < this.boatShowcaseSites.length; i ++ ) pushIfNear( this.boatShowcaseSites[ i ] );

		// 2. Explicit island hydrology sites (every lake, river segment & wetland/marsh)
		if ( data.islands && data.islands.values ) {
			for ( const rec of data.islands.values() ) {
				if ( ! rec || ! rec.desc || ! rec.grid ) continue;
				const d = rec.desc;
				if ( Math.abs( fvx - d.cx ) > d.half + streamR || Math.abs( fvz - d.cz ) > d.half + streamR ) continue;
				let list = this.islandHydroCache.get( d.key );
				if ( ! list ) {
					list = scanIslandHydroSites( data, d, 0 );
					this.islandHydroCache.set( d.key, list );
				}
				for ( let i = 0; i < list.length; i ++ ) pushIfNear( list[ i ] );
			}
		}

		// 3. Real deterministic marine caves, tunnels, rock arches & blue-hole sinkholes
		const mcx0 = Math.floor( ( fvx - streamR ) / CHUNK_W );
		const mcx1 = Math.floor( ( fvx + streamR ) / CHUNK_W );
		const mcz0 = Math.floor( ( fvz - streamR ) / CHUNK_W );
		const mcz1 = Math.floor( ( fvz + streamR ) / CHUNK_W );
		for ( let cz = mcz0; cz <= mcz1; cz ++ ) {
			for ( let cx = mcx0; cx <= mcx1; cx ++ ) {
				const ck = `${ cx },${ cz }`;
				let list = this.marineFeatCache.get( ck );
				if ( ! list ) {
					if ( this.marineFeatCache.size > 240 ) {
						const oldest = this.marineFeatCache.keys().next().value;
						this.marineFeatCache.delete( oldest );
					}
					list = scanMarineFeatureSites( data, cx, cz, 0 );
					this.marineFeatCache.set( ck, list );
				}
				for ( let i = 0; i < list.length; i ++ ) pushIfNear( list[ i ] );
			}
		}

		// 4. Deterministic virtual habitat grid covering every metre of sea, shelf, lagoon, sandflat, rock, reef, kelp & deep ocean
		const gx0 = Math.floor( ( fvx - streamR ) / HAB_CELL );
		const gx1 = Math.floor( ( fvx + streamR ) / HAB_CELL );
		const gz0 = Math.floor( ( fvz - streamR ) / HAB_CELL );
		const gz1 = Math.floor( ( fvz + streamR ) / HAB_CELL );
		for ( let gz = gz0; gz <= gz1; gz ++ ) {
			for ( let gx = gx0; gx <= gx1; gx ++ ) {
				const slots = 3;
				for ( let s = 0; s < slots; s ++ ) {
					const h = hash32( gx, gz, 0x1357 + s * 97 );
					const jx = ( ( h & 0xffff ) / 65536 );
					const jz = ( ( ( h >>> 16 ) & 0xffff ) / 65536 );
					const vx = ( gx + 0.14 + jx * 0.72 ) * HAB_CELL;
					const vz = ( gz + 0.14 + jz * 0.72 ) * HAB_CELL;
					const zInfo = sampleWaterZone( data, vx, vz, 0, this.life.marine );
					if ( ! zInfo ) continue;
					const baseSlot = {
						id: `cell:${ gx },${ gz }:${ s }`,
						vx,
						vz,
						zone: zInfo.zone,
						depth: zInfo.depth,
						floor: zInfo.floor,
						fresh: zInfo.fresh,
						feature: s === 0 ? 'school' : s === 1 ? 'solo' : 'mix',
						layerFrac: s === 0 ? 0.28 : s === 1 ? 0.78 : 0.52,
						forceSurface: s === 0 && ! zInfo.fresh && ( ( h >>> 4 ) & 3 ) === 0 && zInfo.depth < 42,
						seed: h,
					};
					pushIfNear( baseSlot );

					// Stratify deep pelagic columns vertically so no depth slice is ever empty
					if ( ! zInfo.fresh && zInfo.depth >= 52 && s < 2 ) {
						const upperZone = 'ocean';
						pushIfNear( {
							id: `pel:${ gx },${ gz }:${ s }`,
							vx: vx + ( s === 0 ? 6 : - 6 ),
							vz: vz + ( s === 0 ? - 5 : 5 ),
							zone: upperZone,
							depth: zInfo.depth,
							floor: zInfo.floor,
							fresh: false,
							feature: s === 0 ? 'school' : 'giant',
							targetY: s === 0 ? - ( 1.4 + ( h % 12 ) ) : - ( 9 + ( h % 24 ) ),
							seed: hash32( h, 0x33a1, s ),
						} );
						if ( zInfo.depth >= 108 && s === 1 ) {
							pushIfNear( {
								id: `twi:${ gx },${ gz }`,
								vx: vx - 4,
								vz: vz + 7,
								zone: 'twilight',
								depth: zInfo.depth,
								floor: zInfo.floor,
								fresh: false,
								feature: 'school',
								targetY: - ( 54 + ( h % 34 ) ),
								seed: hash32( h, 0x61c8, 2 ),
							} );
						}
					}
				}
			}
		}

		out.sort( ( a, b ) => a.d3 - b.d3 );
		return out;
	}

	_liveCounts() {
		let schools = 0, individuals = 0, totalFish = 0;
		for ( const rec of this.activeSites.values() ) {
			if ( rec.isSchool ) {
				schools ++;
				totalFish += rec.count;
			} else {
				individuals += rec.count;
				totalFish += rec.count;
			}
		}
		return { schools, individuals, totalFish };
	}

	_pickAssignment( site, counts, budget ) {
		const zone = site.zone;
		const rng = seededRng( site.seed ^ ( this.visitSalt & 0xffff ) );
		const wantSchool = site.feature === 'school'
			? true
			: ( site.feature === 'solo' || site.feature === 'giant' || site.feature === 'hole' )
				? false
				: rng() < 0.44;
		const canSchool = counts.schools < budget.maxSchools && counts.totalFish + 12 <= budget.maxLiveFish;
		const canSolo = counts.individuals < budget.maxIndividuals && counts.totalFish + 1 <= budget.maxLiveFish;
		if ( ! canSchool && ! canSolo ) return null;
		const pickSchool = wantSchool ? canSchool : ! canSolo;

		// ~28% of habitats host procedurally generated species mixed naturally alongside real catalogue species
		const useGenerated = ! site.forceSurface && site.feature !== 'giant' && rng() < 0.28;
		if ( useGenerated ) {
			const bakedPool = this.bakedRandByZone.get( zone ) || [];
			const fitBaked = bakedPool.filter( ( e ) => {
				if ( site.depth < e.prof.minDepth * 0.78 || site.depth > e.prof.maxDepth ) return false;
				return pickSchool ? e.prof.isSchooling : ! e.prof.isSchooling;
			} );
			if ( fitBaked.length && rng() < 0.65 ) {
				const chosen = fitBaked[ Math.floor( rng() * fitBaked.length ) ];
				return this._finalizePick( chosen.key, null, chosen.meta, chosen.prof, site, pickSchool, rng, budget );
			}
			// Fresh per-visit species discovered in background worker for this exact biome
			const spec = genSpecForZone( zone, rng );
			const bucket = Math.abs( hash32( site.seed, this.visitSalt, 0x55 ) ) % 36; // reuse across a few distant bands without exploding VRAM
			const genSeed = ( hash32( bucket, this.visitSalt, zone.charCodeAt( 0 ) ) % 980000 ) + 100;
			const key = `visit:${ zone }:${ spec.want || 'w' }:${ bucket }`;
			let meta = this.genMeta.get( key );
			if ( ! meta ) {
				meta = {
					key,
					source: 'random',
					kind: spec.want === 'horse' ? 'horse' : 'fish',
					name: spec.want === 'horse' ? 'Wild Seadragon' : 'Native ' + zone[ 0 ].toUpperCase() + zone.slice( 1 ) + ' Fish',
					sci: '',
					habitat: spec.want ? 'ornamental' : spec.habitat,
					want: spec.want || '',
					seed: genSeed,
					novelty: 0.56 + ( ( genSeed & 0xff ) / 255 ) * 0.34,
					lenM: pickSchool ? lerp( 0.08, 0.28, rng() ) : lerp( 0.24, 1.15, rng() ),
					swim: pickSchool ? ( zone === 'ocean' ? 'carangiform' : 'subcarangiform' ) : ( spec.want === 'horse' ? 'syngnathiform' : 'subcarangiform' ),
				};
				this.genMeta.set( key, meta );
			}
			const isHorse = meta.kind === 'horse' || meta.want === 'horse';
			const prof = profileForSpecies( null, meta );
			return this._finalizePick( key, null, meta, prof, site, ! isHorse && pickSchool && prof.isSchooling, rng, budget );
		}

		// Atlas catalogue pick: deterministic deck scan honoring depth band, water kind & rarityWeight,
		// with gentle preference for species not yet seen nearby so the entire catalogue gets represented!
		const deck = this.zoneDecks.get( zone );
		const rawList = deck ? deck.list : ( this.census.byZone[ zone ] || [] );
		let candidates = rawList.filter( ( e ) => {
			const p = e.prof;
			if ( ! isZoneCompatible( p, zone, site.fresh ) ) return false;
			if ( site.depth < p.minDepth * 0.76 || site.depth > p.maxDepth ) return false;
			if ( site.forceSurface && p.depthFrac[ 0 ] > 0.22 ) return false;
			if ( site.feature === 'giant' && e.sp.lenM < 1.2 ) return false;
			return pickSchool ? p.isSchooling : ! p.isSchooling;
		} );
		if ( ! candidates.length ) {
			candidates = rawList.filter( ( e ) => isZoneCompatible( e.prof, zone, site.fresh ) && site.depth >= e.prof.minDepth * 0.65 && site.depth <= e.prof.maxDepth && ( pickSchool ? e.prof.isSchooling : ! e.prof.isSchooling ) );
		}
		if ( ! candidates.length ) {
			// Broaden to allow the opposite grouping if zone is solely solitary or schooling at this tiny depth
			candidates = rawList.filter( ( e ) => isZoneCompatible( e.prof, zone, site.fresh ) && site.depth >= e.prof.minDepth * 0.62 );
		}
		if ( ! candidates.length ) return null;

		let totalW = 0;
		const weights = new Float32Array( candidates.length );
		for ( let i = 0; i < candidates.length; i ++ ) {
			const e = candidates[ i ];
			let w = e.prof.rarityWeight || 1.0;
			if ( ! this.seenKeys.has( e.key ) ) w *= 2.15; // promote full catalogue variety!
			if ( site.feature === 'hole' && e.prof.behavior === 'cave_lurk' ) w *= 2.8;
			if ( site.feature === 'arch' && ( e.prof.behavior === 'cave_lurk' || e.prof.behavior === 'hover_reef' ) ) w *= 2.0;
			if ( e.kind === 'horse' && ( zone === 'reef' || zone === 'kelp' || zone === 'lagoon' ) ) w *= 1.35;
			weights[ i ] = w;
			totalW += w;
		}
		let roll = rng() * totalW;
		let chosen = candidates[ candidates.length - 1 ];
		for ( let i = 0; i < candidates.length; i ++ ) {
			roll -= weights[ i ];
			if ( roll <= 0 ) { chosen = candidates[ i ]; break; }
		}
		const finalSchool = chosen.kind !== 'horse' && chosen.prof.isSchooling && canSchool;
		return this._finalizePick( chosen.key, chosen.sp, null, chosen.prof, site, finalSchool, rng, budget );
	}

	_finalizePick( key, sp, meta, prof, site, isSchool, rng, budget ) {
		let count = 1;
		if ( isSchool ) {
			const rawMin = Math.max( 10, prof.school[ 0 ] || 12 );
			const rawMax = clamp( Math.round( ( prof.school[ 1 ] || 36 ) * ( budget.schoolScale || 1 ) ), rawMin, 200 );
			const headroom = Math.max( 0, budget.maxLiveFish - this._liveCounts().totalFish );
			if ( headroom < 10 ) return null;
			const raw = Math.round( lerp( rawMin, rawMax, Math.pow( rng(), 0.9 ) ) );
			count = clamp( raw, 10, Math.min( 200, headroom ) );
		} else {
			const lo = Math.max( 1, prof.school[ 0 ] || 1 );
			const hi = Math.min( 3, prof.school[ 1 ] || 1 );
			count = lo + Math.floor( rng() * ( hi - lo + 1 ) );
		}
		return { key, sp, meta, prof, isSchool, count };
	}

	// Refine local (x, y, z) using real loaded terrain/coral/kelp geometry so reef fish hover right over coral heads
	_resolveLocalSpawn( site, prof, rng ) {
		const life = this.life;
		const ox = life.data.offsetX || 0, oz = life.data.offsetZ || 0;
		let lx = site.vx - ox;
		let lz = site.vz - oz;

		const ch = life._chunkAt( lx, lz );
		if ( ch && prof.behavior === 'hover_reef' && ch.fishObst && ch.fishObst.length >= 4 && ! site.forceSurface ) {
			const o = ch.fishObst;
			const start = ( Math.abs( site.seed ) % ( o.length >> 2 ) ) * 4;
			let bestI = - 1, bestD2 = 16 * 16;
			for ( let k = 0; k < Math.min( 24, o.length >> 2 ); k ++ ) {
				const i = ( start + k * 4 ) % o.length;
				const cx = o[ i ] - ox, cz = o[ i + 2 ] - oz, r = o[ i + 3 ];
				if ( r < 0.35 || r > 2.6 ) continue;
				const d2 = ( cx - lx ) ** 2 + ( cz - lz ) ** 2;
				if ( d2 < bestD2 ) { bestD2 = d2; bestI = i; }
			}
			if ( bestI >= 0 ) {
				lx = o[ bestI ] - ox;
				lz = o[ bestI + 2 ] - oz;
				const topY = o[ bestI + 1 ] + o[ bestI + 3 ] * 1.45 + 0.45 + rng() * 1.1;
				const s = life.water.surfaceAt( lx, lz, _S );
				if ( s.level - topY > 0.35 && life.solid( lx, topY, lz ) > 0.25 ) {
					return _pos.set( lx, Math.min( topY, s.level - 0.32 ), lz ).clone();
				}
			}
		} else if ( ch && prof.behavior === 'canopy_drift' && ch.fishKelp && ch.fishKelp.length >= 4 ) {
			const k = ch.fishKelp;
			const i = ( Math.abs( site.seed ) % ( k.length >> 2 ) ) * 4;
			const kx = k[ i ] - ox + ( rng() - 0.5 ) * 2.2;
			const kz = k[ i + 2 ] - oz + ( rng() - 0.5 ) * 2.2;
			const ky = k[ i + 1 ] + k[ i + 3 ] * lerp( 0.28, 0.72, rng() );
			const s = life.water.surfaceAt( kx, kz, _S );
			if ( s.level - ky > 0.4 && life.solid( kx, ky, kz ) > 0.25 ) {
				return _pos.set( kx, ky, kz ).clone();
			}
		}

		const s = life.water.surfaceAt( lx, lz, _S );
		const floor = life.floorAt( lx, lz, site.targetY !== undefined ? site.targetY + 1 : s.level - 0.5 );
		const col = s.level - floor;
		if ( col < 0.44 ) return null;
		const lo = floor + 0.14;
		const hi = s.level - 0.22;
		let ly;
		if ( site.targetY !== undefined ) {
			ly = clamp( site.targetY, lo + 0.2, hi - 0.15 );
		} else if ( site.forceSurface || prof.behavior === 'surface_skim' ) {
			ly = clamp( hi - lerp( 0.16, Math.min( col * 0.38, 1.9 ), rng() ), lo, hi );
		} else if ( prof.behavior === 'bottom_walk' || prof.behavior === 'bottom_rest' ) {
			ly = clamp( lo + lerp( 0.04, 0.26, rng() ), lo, hi );
		} else if ( prof.behavior === 'undulate_bed' ) {
			ly = clamp( lo + lerp( 0.28, Math.min( col * 0.26, 1.4 ), rng() ), lo, hi );
		} else {
			const df = lerp( prof.depthFrac[ 0 ], prof.depthFrac[ 1 ], rng() );
			ly = clamp( s.level - col * df, lo + ( prof.midwaterStill ? 0.8 : 0.1 ), hi );
		}
		// Nudge upward if inside a marine rock ledge
		for ( let tries = 0; tries < 5 && life.solid( lx, ly, lz ) < 0.35; tries ++ ) {
			ly = Math.min( hi, ly + 0.85 );
		}
		if ( life.solid( lx, ly, lz ) < 0.16 ) return null;
		return _pos.set( lx, ly, lz ).clone();
	}

	_scanAndPopulate( cam, lookFwd, frustum, allowVisibleSpawn ) {
		const life = this.life;
		const budget = life.budget;
		const ox = life.data.offsetX || 0, oz = life.data.offsetZ || 0;
		const under = life._under === true;
		const despawnR = budget.despawnR;
		const maxDraw = under ? budget.murkCap : budget.aboveCap;

		// 1. Release / smoothly dither-fade out sites beyond the streaming hysteresis envelope
		for ( const [ id, rec ] of this.activeSites ) {
			const lx = rec.site.vx - ox, lz = rec.site.vz - oz;
			const refPos = rec.school ? rec.school.center : rec.imposter ? rec.imposter.center : ( rec.fishes && rec.fishes[ 0 ] ? rec.fishes[ 0 ].pos : _pos.set( lx, - rec.site.depth * 0.5, lz ) );
			const dHoriz = Math.hypot( refPos.x - cam.x, refPos.z - cam.z );
			const d3 = Math.hypot( refPos.x - cam.x, refPos.y - cam.y, refPos.z - cam.z );
			const keepInspecting = rec.fishes && rec.fishes.some( ( f ) => f === life.focus ) || ( rec.school && life._inspectSchool && life._inspectSchool.school === rec.school );
			if ( keepInspecting ) continue;
			const farAbove = ! under && - refPos.y > Math.max( 36, budget.aboveCap * 0.58 ) && d3 > 36;
			if ( dHoriz > despawnR || d3 > despawnR + 26 || farAbove ) {
				_sphere.center.copy( refPos );
				_sphere.radius = rec.school ? rec.school.boundRadius + 2 : 3;
				const invisible = ! frustum || d3 > maxDraw + _sphere.radius || ! frustum.intersectsSphere( _sphere );
				this._releaseSite( id, invisible );
			}
		}

		// 2. Discover candidate habitat sites sorted closest-3D first
		const candidates = this._gatherCandidateSites( cam, lookFwd );
		const counts = this._liveCounts();
		const minPopSpawnDist = under ? budget.murkCap * 0.64 : budget.aboveCap * 0.52;
		let spawnedThisScan = 0;
		const maxPerScan = allowVisibleSpawn ? 22 : 4;

		for ( let i = 0; i < candidates.length && spawnedThisScan < maxPerScan; i ++ ) {
			const { site, d3 } = candidates[ i ];
			if ( this.activeSites.has( site.id ) ) continue;
			if ( counts.schools >= budget.maxSchools && counts.individuals >= budget.maxIndividuals ) break;
			if ( counts.totalFish >= budget.maxLiveFish ) break;

			const pick = this._pickAssignment( site, counts, budget );
			if ( ! pick ) continue;
			const rng = seededRng( site.seed ^ 0x62b82175 );
			const spawnPos = this._resolveLocalSpawn( site, pick.prof, rng );
			if ( ! spawnPos ) continue;

			// Hard camera clearance: a fish must never be created around the eye. Above water the clearance is
			// generous (the greeting is still visible 9 m out); under water fish may stream within a few metres.
			const lenHere = ( pick.sp && pick.sp.lenM ) || ( pick.meta && pick.meta.lenM ) || 0.25;
			const bodyReach = Math.max( 0.9, lenHere * ( pick.prof.lenBias || 1 ) ) * ( pick.isSchool ? 0.9 : 0.8 );
			const minClear = under ? Math.max( 2.6, bodyReach + 1.2 ) : Math.max( 9.0, bodyReach * 1.4 + 4.0 );
			if ( Math.hypot( spawnPos.x - cam.x, spawnPos.y - cam.y, spawnPos.z - cam.z ) < minClear ) continue;

			// Anti-pop-in rule during active exploration: spawn outside frustum or near/beyond murk edge.
			// Still allows gentle dither-fade entrance after a quick teleport or rapid vertical dive so empty pockets refill smoothly.
			if ( ! allowVisibleSpawn && frustum && d3 < minPopSpawnDist ) {
				_sphere.center.copy( spawnPos );
				_sphere.radius = pick.isSchool ? 4.5 : 1.6;
				if ( frustum.intersectsSphere( _sphere ) && d3 < Math.min( 20, minPopSpawnDist * 0.5 ) ) continue;
			}

			const rec = {
				id: site.id,
				site,
				key: pick.key,
				sp: pick.sp,
				meta: pick.meta,
				prof: pick.prof,
				isSchool: pick.isSchool,
				count: pick.count,
				seed: site.seed,
				spawnPos,
				yaw: rng() * TAU,
				state: 'loading',
				imposter: null,
				school: null,
				fishes: null,
			};
			this.activeSites.set( site.id, rec );
			this.seenKeys.add( pick.key );
			if ( rec.isSchool ) counts.schools ++;
			else counts.individuals += rec.count;
			counts.totalFish += rec.count;
			spawnedThisScan ++;

			const isHorse = !! ( ( rec.sp && rec.sp.horse ) || ( rec.meta && ( rec.meta.kind === 'horse' || rec.meta.want === 'horse' ) ) );
			const warmFam = ! isHorse ? life.families.get( rec.key ) : null;
			if ( warmFam ) {
				// Already live in GPU VRAM -> schedule clean zero-imposter materialization inside per-frame time slice!
				warmFam.lastUsed = life._clock;
				this._materializeSite( rec, warmFam, false, allowVisibleSpawn );
			} else {
				// Spawn sleek countershaded silhouette imposter IMMEDIATELY (no empty water, zero main-thread hitch)
				life._spawnImposterForSite( rec, allowVisibleSpawn );
				this._requestKey( rec.key, d3, isHorse, rec.meta );
			}
		}

		// Reprioritize queued decode/bake entries by distance to camera
		this._refreshPriorities( cam );
	}

	_releaseSite( id, immediate = false ) {
		const rec = this.activeSites.get( id );
		if ( ! rec ) return;
		this.activeSites.delete( id );
		if ( rec.imposter ) {
			if ( immediate ) this.life._removeImposter( rec.imposter );
			else rec.imposter.beginSwapOut();
			rec.imposter = null;
		}
		if ( rec.school ) {
			if ( immediate ) this.life._removeSchoolImmediate( rec.school );
			else rec.school.beginFadeOut( 0.62 );
			rec.school = null;
		}
		if ( rec.fishes ) {
			for ( const f of rec.fishes ) {
				if ( immediate ) this.life.remove( f.uid );
				else f.beginFadeOut( 0.62 );
			}
			rec.fishes = null;
		}
	}

	_requestKey( key, priority, isHorse, meta ) {
		if ( this.bakeFailed.has( key ) || this.decoding.has( key ) ) return;
		const cachedBuf = this.rawBuffers.get( key );
