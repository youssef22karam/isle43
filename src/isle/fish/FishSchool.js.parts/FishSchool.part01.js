// GPU-instanced living fish schools (10 to 200 fishes per school) using zero-attribute uSchoolTex instancing.
// Features:
//   - Coordinated turning-wave propagation (delayed heading/bank ripple travels through the school as one body)
//   - Organic breathing spacing + periodic synchronized expansion/contraction shimmer pulses (no predator chains)
//   - Gentle, calm parting around the diver and weaving around corals, rock SDF, kelp stalks & boat hull
//   - Strict species depth band, water kind (fresh/brackish/marine), and micro-habitat anchoring
//   - Smooth complementary screen-door dither cross-fade between LOD 1 <-> LOD 2 + zero-pop spawn/despawn fades
//   - Per-fish undetectable LOD 0 promotion: the nearest fishes right beside the camera seamlessly cross-fade
//     into a small secondary instanced draw over the original unmodified LOD 0 meshes (exact pixel complements!)
//     while the rest of a 200-fish school remains a single batched instanced draw per sub-part.
import { Group, Vector3, Quaternion, Sphere } from '../engine/index.js';
import { Mesh } from './three.js';
import {
	cloneFishUniforms, cloneSchoolMaterial, createSchoolInstanceTexture, materialsOf,
} from './FishMaterial.js';
import {
	seededRng, sampleSchoolCohortSize, sampleSchoolMemberSize,
} from './FishEcology.js';

const TAU = Math.PI * 2;
const clamp = ( x, a, b ) => ( x < a ? a : x > b ? b : x );
const lerp = ( a, b, t ) => a + ( b - a ) * t;
const sm = ( x ) => x * x * ( 3 - 2 * x );
const damp = ( k, dt ) => 1 - Math.exp( - k * dt );
const wrapPi = ( a ) => a - TAU * Math.round( a / TAU );

const Y = new Vector3( 0, 1, 0 );
const Z = new Vector3( 0, 0, 1 );
const X = new Vector3( 1, 0, 0 );
const _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion();
const _grad = new Vector3();
const _sphere = new Sphere();
const _pt = new Vector3();
const _S = {};

const SURGE_DECAY = 6.0;
const WAVE_LEN = 32;
const MAX_HERO_CAP = 12;
const LOD2_IN = 0.056;
const LOD2_OUT = 0.078;
const LOD_FADE_SEC = 0.45;
const HERO_IN = 0.105;   // generous screen-height ratio so promotion finishes before mid-LOD is ever noticeable
const HERO_OUT = 0.074;
const HERO_FADE_SEC = 0.36;

// Reusable scratch buffers for top-K nearest hero selection (zero per-frame GC allocation)
const _candIdx = new Int32Array( MAX_HERO_CAP );
const _candScore = new Float32Array( MAX_HERO_CAP );
const _wantHero = new Uint8Array( 208 );

let SCHOOL_UID = 100000;

export class FishSchool {
	constructor( life, family, opts = {} ) {
		this.id = ++ SCHOOL_UID;
		this.life = life;
		this.family = family;
		family.refs ++;

		const src = family.build;
		const sp = this.sp = src.model.sp;
		this.name = opts.name || sp.name;
		this.sci = opts.sci || sp.sci || '';
		this.zone = opts.zone || 'reef';
		this.siteId = opts.siteId || '';
		this.prof = opts.prof || {};
		this.waterKind = this.prof.waterKind || 'marine';
		this.behavior = this.prof.behavior || 'cruise';
		this.formation = opts.formation || this.prof.formation || 'ribbon';
		this.depthFrac = opts.depthFrac || this.prof.depthFrac || [ 0.20, 0.72 ];
		this.gait = opts.gait;
		this.isHorse = !! sp.horse;

		const rng = this.rng = seededRng( opts.seed || this.id );
		this.count = clamp( Math.round( opts.count || 32 ), 2, 200 );
		this.baseSizeMul = ( opts.size || 1.0 ) * ( this.prof.lenBias || 1.0 );
		this.baseLenM = Math.max( 0.018, ( sp.lenM || 0.25 ) * this.baseSizeMul );
		this.baseScale = this.baseLenM * 0.5;

		const box = family.box;
		this.half = {
			x: ( box.max.x - box.min.x ) * 0.5 * this.baseScale,
			y: ( box.max.y - box.min.y ) * 0.5 * this.baseScale,
			z: ( box.max.z - box.min.z ) * 0.5 * this.baseScale,
		};
		this.bellyOff = Math.max( 0, - box.min.y * this.baseScale );
		this.bodyLen = Math.max( this.half.x * 2, this.baseLenM * 0.55 );
		this.radius = src.radius * this.baseScale;
		const sizeK = clamp( Math.pow( this.bodyLen / 0.3, - 0.35 ), 0.24, 1.75 );
		const spdMul = this.prof.speedMul || 1.0;
		this.cruiseSpeed = Math.max( 0.11, this.gait.cruise * sizeK * this.bodyLen * spdMul );
		this.burstSpeed = Math.max( 0.26, this.gait.burst * sizeK * this.bodyLen * spdMul );
		this.turnMax = clamp( this.gait.turn * clamp( sizeK * 1.35, 0.35, 1.25 ), 0.55, 3.4 );
		this.beat0 = Math.max( 0.08, ( sp.plan === 'ray' ? src.uniforms.uWingF.value : src.swim.freq ) / TAU );
		this.stride = Math.max( 0.22, this.gait.stride || 0.58 );

		// Main instanced GPU state texture (LOD 1 / LOD 2) + compact hero instanced texture (LOD 0 full original mesh)
		this.hasLods = !! ( family.lodGeo && ! this.isHorse );
		this.tex = createSchoolInstanceTexture( this.count );
		this.texData = new Float32Array( this.count * 4 * 4 );
		this.nearTex = this.hasLods ? createSchoolInstanceTexture( MAX_HERO_CAP ) : null;
		this.nearData = this.hasLods ? new Float32Array( MAX_HERO_CAP * 4 * 4 ) : null;

		const initSchoolUniforms = ( lodVec ) => {
			const u = cloneFishUniforms( src.uniforms );
			if ( u.uReveal ) u.uReveal.value = 1.0;
			if ( u.uCaustic ) u.uCaustic.value = 0.72;
			if ( u.uFinAct ) u.uFinAct.value = 1.0;
			if ( u.uAmp ) u.uAmp.value = src.model.bent ? 0 : ( src.swim ? src.swim.amp : 0.05 );
			if ( u.uWing ) u.uWing.value = src.wing || 0;
			if ( u.uTurn && u.uTurn.value ) u.uTurn.value.set( 0, 0, 0, this.gait.harm || 0.08 );
			if ( u.uLod && u.uLod.value ) u.uLod.value.set( lodVec[ 0 ], lodVec[ 1 ], lodVec[ 2 ], lodVec[ 3 ] );
			return u;
		};
		this.uniforms = initSchoolUniforms( this.hasLods ? [ 0, 1, 0, 1 ] : [ 1, 0, 0, 0 ] );
		this.nearUniforms = this.hasLods ? initSchoolUniforms( [ 1, 0, 0, 0 ] ) : null;

		this.holder = new Group();
		this.holder.name = `school:${ this.name }(${ this.count })`;
		this.holder.quaternion.copy( src.group.quaternion );
		this.lodSets = [ [], [], [] ];
		this.allMats = [];
		this.late = [];

		// Smooth school LOD 1 <-> LOD 2 cross-fade state + entrance/exit dither fade
		this.lodLevel = this.hasLods ? 1 : 0;
		this.lodFrom = this.lodLevel;
		this.lodT = 1;
		this.lodFirst = true;
		this.fade = opts.instant ? 1 : 0;
		this.fadeDur = opts.swapFade ? 0.42 : 0.85;
		this.fadingOut = false;
		this.removed = false;
		this._simClock = rng() * 100;
		this._buildMeshes();

		// Roam radius tailored closely to the species' real ecology
		const defaultRoam = this.behavior === 'hover_reef'
			? clamp( 2.0 + this.bodyLen * 7.5 + Math.cbrt( this.count ) * 0.55, 1.8, 6.2 )
			: this.behavior === 'cave_lurk'
				? clamp( 2.4 + this.bodyLen * 6.0, 2.0, 7.5 )
				: this.behavior === 'canopy_drift'
					? clamp( 3.2 + this.bodyLen * 8.0, 2.8, 10.5 )
					: this.behavior === 'bottom_walk' || this.behavior === 'undulate_bed'
						? clamp( 3.5 + this.bodyLen * 9.0, 3.0, 14.0 )
						: this.behavior === 'pelagic_roam'
							? clamp( 14 + this.bodyLen * 18 + Math.sqrt( this.count ) * 1.6, 12, 46 )
							: clamp( 7 + this.bodyLen * 14 + Math.sqrt( this.count ) * 1.15, 5, 28 );
		this.roamRadius = opts.roamRadius || defaultRoam;

		this.home = new Vector3();
		this.center = new Vector3();
		this.goal = new Vector3();
		this.schoolYaw = rng() * TAU;
		this.schoolPitch = 0;
		this.schoolSpeed = this.cruiseSpeed;
		this.goalTimer = 0;
		this.millMode = ( this.formation === 'baitball' && rng() < 0.44 ) ? 1 : 0;
		this.millTimer = 8 + rng() * 16;
		this.millDir = rng() < 0.5 ? 1 : - 1;
		// Organic breathing & spontaneous cohesive expansion/contraction pulse (zero predation)
		this.breathPhase = rng() * TAU;
		this.breathRate = 0.52 + rng() * 0.36;
		this.pulseTimer = 7 + rng() * 16;
		this.pulseAge = 99;
		this.pulseDirX = 1;
		this.pulseDirZ = 0;
		this.pulseRollSign = 1;
		// Ring buffer for turning-wave propagation across the school
		this.waveHead = 0;
		this.waveYaw = new Float32Array( WAVE_LEN );
		this.wavePitch = new Float32Array( WAVE_LEN );
		this.waveBank = new Float32Array( WAVE_LEN );
		this.waveYaw.fill( this.schoolYaw );

		this.frozen = false;
		this.hiddenIndex = - 1;
		this.boundRadius = 4;

		const n = this.count;
		this.px = new Float32Array( n );
		this.py = new Float32Array( n );
		this.pz = new Float32Array( n );
		this.vx = new Float32Array( n );
		this.vy = new Float32Array( n );
		this.vz = new Float32Array( n );
		this.yaw = new Float32Array( n );
		this.pitch = new Float32Array( n );
		this.roll = new Float32Array( n );
		this.speed = new Float32Array( n );
		this.bend = new Float32Array( n );
		this.arch = new Float32Array( n );
		this.effort = new Float32Array( n );
		this.tSwim = new Float32Array( n );
		this.tFin = new Float32Array( n );
		this.tBreath = new Float32Array( n );
		this.sizeMul = new Float32Array( n );
		this.rawScale = new Float32Array( n );
		this.slotX = new Float32Array( n );
		this.slotY = new Float32Array( n );
		this.slotZ = new Float32Array( n );
		this.waveDelay = new Float32Array( n );
		this.phaseSeed = new Float32Array( n );
		this.heroBlend = new Float32Array( n );
		this.activeHeroSet = new Set();

		const isFlatCol = this.behavior === 'bottom_walk' || this.behavior === 'undulate_bed' || this.behavior === 'surface_skim';
		const spacing = Math.max( this.bodyLen * ( this.formation === 'cloud' ? 2.25 : this.formation === 'baitball' ? 1.55 : 1.75 ), 0.13 );
		const cbrtN = Math.cbrt( n );
		const spanAlong = spacing * cbrtN * ( this.formation === 'ribbon' ? 2.05 : this.formation === 'baitball' ? 1.18 : 1.30 );
		const spanSide = spacing * cbrtN * ( this.formation === 'ribbon' ? 0.82 : 1.18 );
		const spanVert = spacing * Math.max( 0.75, cbrtN * ( isFlatCol ? 0.28 : this.formation === 'cloud' ? 0.88 : 0.56 ) );

		const cohort = sampleSchoolCohortSize( rng, sp );
		this.rawCohort = cohort.rawCohort;

		for ( let i = 0; i < n; i ++ ) {
			const u = ( i + 0.5 ) / n;
			const r = Math.cbrt( u );
			const th = i * 2.39996323;
			const zCos = 1 - 2 * ( ( i * 0.6180339887 ) % 1 );
			const xySin = Math.sqrt( Math.max( 0, 1 - zCos * zCos ) );
			const sx = r * xySin * Math.cos( th ) * spanAlong;
			const sz = r * xySin * Math.sin( th ) * spanSide;
			const sy = r * zCos * spanVert;
			this.slotX[ i ] = sx;
			this.slotY[ i ] = sy;
			this.slotZ[ i ] = sz;
			// Front-most fish initiate turns; rear & opposite-flank fish follow 0..~24 samples later for a liquid wave
			const frontNorm = clamp( 0.5 - sx / Math.max( spanAlong * 2, 0.2 ), 0, 1 );
			const sideNorm = Math.abs( sz ) / Math.max( spanSide, 0.2 ) * 0.22;
			this.waveDelay[ i ] = clamp( ( frontNorm * 0.78 + sideNorm ) * ( WAVE_LEN - 4 ), 0, WAVE_LEN - 3 );

			const szSample = sampleSchoolMemberSize( rng, this.rawCohort, sp );
			this.sizeMul[ i ] = szSample.sizeScale;
			this.rawScale[ i ] = szSample.rawScale;
			this.tSwim[ i ] = rng() * 40;
			this.tFin[ i ] = rng() * 40;
			this.tBreath[ i ] = rng() * TAU;
			this.phaseSeed[ i ] = rng() * TAU;
		}
	}

	_buildMeshes() {
		const fam = this.family, g0 = fam.build.group;
		const levels = this.hasLods ? [ 0, 1, 2 ] : [ 0 ];
		for ( const lv of levels ) {
			const isHero = this.hasLods && lv === 0;
			const targetU = isHero ? this.nearUniforms : this.uniforms;
			const targetTex = isHero ? this.nearTex : this.tex;
			const made = new Map();
			for ( const ch of g0.children ) {
				if ( ! ch.isMesh ) continue;
				const geo = lv === 0 ? ch.geometry : fam.lodGeo[ lv ].get( ch.geometry );
				if ( ! geo ) continue;
				const effLv = lv === 2 && materialsOf( ch ).some( ( m ) => m.fishFu && m.fishFu.fIsEye && m.fishFu.fIsEye.value > 0.5 ) ? 1 : lv;
				const wrapMat = ( m ) => {
					let c = made.get( m );
					if ( ! c ) {
						c = cloneSchoolMaterial( m, targetU, targetTex, effLv );
						this.allMats.push( c );
						made.set( m, c );
					}
					return c;
				};
				const mesh = new Mesh( geo, Array.isArray( ch.material ) ? ch.material.map( wrapMat ) : wrapMat( ch.material ) );
				mesh.name = this.isHorse ? 'fishlife:horse' : `fishlife:school:lod${ lv }`;
				mesh.renderOrder = ch.renderOrder;
				mesh.frustumCulled = false;
				mesh.castShadow = false;
				mesh.instanceCount = isHero ? 0 : this.count;
				mesh.position.copy( ch.position );
				mesh.quaternion.copy( ch.quaternion );
				mesh.scale.copy( ch.scale );
				mesh.layers.mask = ch.layers.mask;
				mesh.visible = lv === this.lodLevel;
				this.holder.add( mesh );
				this.lodSets[ lv ].push( mesh );
				if ( materialsOf( mesh ).some( ( x ) => x.transparent ) ) {
					this.late.push( [ mesh, ch.renderOrder || 0 ] );
				}
			}
		}
	}

	setUnder( under ) {
		for ( const [ m, order ] of this.late ) m.renderOrder = order + ( under ? 2000 : - 2000 );
	}

	beginFadeOut( dur = 0.60 ) {
		if ( this.fadingOut ) return;
		this.fadingOut = true;
		this.fadeDur = Math.max( 0.08, dur );
	}

	adoptState( st ) {
		this.home.copy( st.home );
		this.center.copy( st.center );
		this.goal.copy( st.goal );
		this.schoolYaw = st.schoolYaw;
		this.rawCohort = st.rawCohort || this.rawCohort;
		this.waveYaw.fill( this.schoolYaw );
		const m = Math.min( this.count, st.px.length );
		for ( let i = 0; i < m; i ++ ) {
			this.px[ i ] = st.px[ i ];
			this.py[ i ] = st.py[ i ];
			this.pz[ i ] = st.pz[ i ];
			this.vx[ i ] = st.vx[ i ];
			this.vy[ i ] = st.vy[ i ];
			this.vz[ i ] = st.vz[ i ];
			this.yaw[ i ] = st.yaw[ i ];
			this.pitch[ i ] = st.pitch[ i ];
			this.roll[ i ] = st.roll[ i ];
			this.speed[ i ] = st.speed[ i ];
			this.bend[ i ] = st.bend[ i ];
			this.arch[ i ] = st.arch[ i ];
			this.effort[ i ] = st.effort[ i ];
			this.tSwim[ i ] = st.tSwim[ i ];
			this.tFin[ i ] = st.tFin[ i ];
			this.tBreath[ i ] = st.tBreath[ i ];
			this.sizeMul[ i ] = st.sizeMul[ i ];
			this.rawScale[ i ] = st.rawScale[ i ];
		}
		this.goalTimer = 3 + this.rng() * 5;
		this._uploadInstances( null, 0, null );
	}

	place( pos, yaw = this.schoolYaw ) {
		const life = this.life;
		this.home.copy( pos );
		this.center.copy( pos );
		this.goal.copy( pos );
		this.schoolYaw = yaw;
		this.waveYaw.fill( yaw );
		const ca = Math.cos( yaw ), sa = - Math.sin( yaw );
		const rx = - sa, rz = ca;
		for ( let i = 0; i < this.count; i ++ ) {
			const sx = this.slotX[ i ], sy = this.slotY[ i ], sz = this.slotZ[ i ];
			const x = pos.x + ca * sx + rx * sz;
			const z = pos.z + sa * sx + rz * sz;
			let y = pos.y + sy;
			const s = life.water.surfaceAt( x, z, _S );
			const floor = life.floorAt( x, z, y );
			const reach = Math.max( this.half.y, this.bellyOff, 0.03 ) * this.sizeMul[ i ];
			const lo = floor + reach + 0.06;
			const hi = s.height - reach - 0.14;
			y = hi > lo ? clamp( y, lo, hi ) : Math.min( y, hi );
			this.px[ i ] = x; this.py[ i ] = y; this.pz[ i ] = z;
			this.yaw[ i ] = yaw + ( this.rng() - 0.5 ) * 0.22;
			this.pitch[ i ] = 0; this.roll[ i ] = 0;
			this.speed[ i ] = this.cruiseSpeed;
			this.vx[ i ] = Math.cos( this.yaw[ i ] ) * this.cruiseSpeed;
			this.vy[ i ] = 0;
			this.vz[ i ] = - Math.sin( this.yaw[ i ] ) * this.cruiseSpeed;
		}
		this._pickGoal();
		this._uploadInstances( null, 0, null );
	}

	shift( dx, dz ) {
		this.home.x -= dx; this.home.z -= dz;
		this.center.x -= dx; this.center.z -= dz;
		this.goal.x -= dx; this.goal.z -= dz;
		for ( let i = 0; i < this.count; i ++ ) {
			this.px[ i ] -= dx;
			this.pz[ i ] -= dz;
		}
	}

	_bandBounds( sLevel, floor ) {
		const pad = Math.max( this.half.y, this.bellyOff, 0.04 );
		const sill = floor + pad * 1.15 + 0.08;
		const lid = sLevel - pad * 1.25 - 0.18;
		if ( lid <= sill ) return [ lid, lid ];
		const col = lid - sill;
		if ( this.behavior === 'surface_skim' ) {
			const top = lid;
			const bot = Math.max( sill, lid - Math.min( col * 0.45, Math.max( 2.2, this.bodyLen * 7 ) ) );
			return [ bot, top ];
		}
		if ( this.behavior === 'bottom_walk' ) {
			const top = Math.min( lid, sill + Math.max( 0.35, this.bodyLen * 1.8 ) );
			return [ sill, top ];
		}
		if ( this.behavior === 'undulate_bed' ) {
			const top = Math.min( lid, sill + Math.min( col * 0.32, Math.max( 1.2, this.bodyLen * 3.8 ) ) );
			return [ sill, top ];
		}
		const bHi = clamp( sLevel - ( sLevel - floor ) * this.depthFrac[ 0 ], sill, lid );
		const bLo = clamp( sLevel - ( sLevel - floor ) * this.depthFrac[ 1 ], sill, bHi );
		return [ bLo, bHi ];
	}

	_pickGoal() {
		const life = this.life, rng = this.rng;
		const minDepth = Math.max( 0.48, this.prof.minDepth ? Math.min( this.prof.minDepth * 0.72, 2.6 ) : 0.55, this.half.y * 2.8 + 0.30 );
		for ( let it = 0; it < 16; it ++ ) {
			const ang = it < 9 ? this.schoolYaw + ( rng() - 0.5 ) * 2.0 : rng() * TAU;
			const dist = ( 0.32 + 0.68 * rng() ) * this.roamRadius;
			const tx = this.home.x + Math.cos( ang ) * dist;
			const tz = this.home.z - Math.sin( ang ) * dist;
			if ( ! life.waterAllows( tx, tz, this.waterKind ) ) continue;
			const s = life.water.surfaceAt( tx, tz, _S );
			if ( s.depth < minDepth ) continue;
			const floor = life.floorAt( tx, tz, this.center.y );
			if ( s.level - floor < minDepth ) continue;
			const [ bLo, bHi ] = this._bandBounds( s.level, floor );
			const ty = lerp( bLo, bHi, rng() );
			if ( life.solid( tx, ty, tz ) < this.radius * 0.75 + 0.35 ) continue;
			this.goal.set( tx, ty, tz );
			this.goalTimer = ( this.behavior === 'hover_reef' ? 3.5 : this.formation === 'cloud' ? 4.5 : 6.5 ) + rng() * 9;
			return;
		}
		this.goal.copy( this.home );
		this.goalTimer = 3.5;
	}

	_stepBodyLod( dt, vh ) {
		if ( ! this.hasLods ) {
			if ( this.uniforms.uLod ) this.uniforms.uLod.value.set( this.fade, 0, 0, 0 );
			if ( this.isHorse ) {
				const hFade = 1 - this.fade;
				for ( const m of this.allMats ) if ( m.uniforms && m.uniforms.hGlow ) m.uniforms.hGlow.value.w = hFade;
			}
			return;
		}
		const want = this.lodLevel === 2 ? ( vh > LOD2_OUT ? 1 : 2 ) : ( vh < LOD2_IN ? 2 : 1 );
		if ( this.lodFirst ) {
			this.lodLevel = this.lodFrom = want;
			this.lodT = 1;
			this.lodFirst = false;
		} else if ( want !== this.lodLevel && this.lodT >= 1 ) {
			this.lodFrom = this.lodLevel;
			this.lodLevel = want;
			this.lodT = 0;
		}
		if ( this.lodT < 1 ) this.lodT = Math.min( 1, this.lodT + dt / LOD_FADE_SEC );
		const k = this.lodT < 1 ? sm( this.lodT ) : 1;
		const f = this.fade;
		const cov = this.uniforms.uLod.value;
		cov.set( 0, 0, 0, this.lodLevel );
		cov.setComponent( this.lodLevel, k * f );
		if ( this.lodT < 1 ) cov.setComponent( this.lodFrom, ( 1 - k ) * f );
		this.nearUniforms.uLod.value.set( f, 0, 0, 0 );
	}

	// Select up to `maxHero` closest frustum-visible individuals for undetectable full-LOD0 instanced rendering
	_updateHeroes( dt, camera, viewH, frustum, distCam ) {
		if ( ! this.hasLods ) return;
		const n = this.count;
		const maxHero = Math.min( MAX_HERO_CAP, this.life.budget.maxHeroPerSchool || 6 );
		const cam = camera.position;
		const maxReach = ( this.baseLenM * 1.75 ) / Math.max( HERO_OUT * viewH, 1e-3 );
		const nearEnough = maxHero > 0 && distCam < this.boundRadius + maxReach + 1.5;

		_wantHero.fill( 0, 0, n );
		let found = 0;

		if ( nearEnough ) {
			const invVH = 1 / Math.max( viewH, 1e-3 );
			for ( let i = 0; i < n; i ++ ) {
				if ( i === this.hiddenIndex ) continue;
				const x = this.px[ i ], y = this.py[ i ], z = this.pz[ i ];
				const d = Math.hypot( x - cam.x, y - cam.y, z - cam.z );
				const lenI = this.baseLenM * this.sizeMul[ i ];
				const vhI = lenI * invVH / Math.max( d, 0.08 );
				const thresh = this.heroBlend[ i ] > 0.01 ? HERO_OUT : HERO_IN;
				if ( vhI < thresh ) continue;
				_pt.set( x, y, z );
				_sphere.center.copy( _pt );
				_sphere.radius = lenI * 0.75 + 0.15;
				if ( frustum && ! frustum.intersectsSphere( _sphere ) ) continue;
				// Rank by largest on-screen fish first (closest to viewer's eyes!)
				if ( found < maxHero ) {
					_candIdx[ found ] = i;
					_candScore[ found ] = vhI;
					found ++;
				} else {
					let worst = 0;
					for ( let k = 1; k < maxHero; k ++ ) if ( _candScore[ k ] < _candScore[ worst ] ) worst = k;
					if ( vhI > _candScore[ worst ] ) {
						_candIdx[ worst ] = i;
						_candScore[ worst ] = vhI;
					}
				}
			}
			for ( let k = 0; k < found; k ++ ) {
				const idx = _candIdx[ k ];
				_wantHero[ idx ] = 1;
				this.activeHeroSet.add( idx );
			}
		}

		const step = dt / HERO_FADE_SEC;
		for ( const idx of this.activeHeroSet ) {
			if ( _wantHero[ idx ] ) {
				this.heroBlend[ idx ] = Math.min( 1, this.heroBlend[ idx ] + step );
			} else {
				const next = this.heroBlend[ idx ] - step;
				if ( next <= 0 ) {
					this.heroBlend[ idx ] = 0;
					this.activeHeroSet.delete( idx );
				} else {
					this.heroBlend[ idx ] = next;
				}
			}
		}
	}

	findNearestMember( camPos, lookFwd, maxDist = 28 ) {
		const n = this.count;
		const distC = Math.hypot( this.center.x - camPos.x, this.center.y - camPos.y, this.center.z - camPos.z );
		if ( distC - this.boundRadius > maxDist ) return null;
		let bestIdx = - 1, bestScore = Infinity;
		for ( let i = 0; i < n; i ++ ) {
			if ( i === this.hiddenIndex ) continue;
			const dx = this.px[ i ] - camPos.x, dy = this.py[ i ] - camPos.y, dz = this.pz[ i ] - camPos.z;
			const d = Math.hypot( dx, dy, dz );
			if ( d > maxDist || d < 0.05 ) continue;
			const dot = clamp( ( dx * lookFwd.x + dy * lookFwd.y + dz * lookFwd.z ) / d, - 1, 1 );
			const off = Math.acos( dot );
			if ( off > 0.72 ) continue;
			const rad = Math.max( this.radius * this.sizeMul[ i ], 0.05 );
			const sc = off * 12 + ( d / rad ) * 0.14;
			if ( sc < bestScore ) { bestScore = sc; bestIdx = i; }
		}
		return bestIdx >= 0 ? { index: bestIdx, score: bestScore } : null;
	}

	update( dt, camera, frustum, viewH, maxDrawDist ) {
		if ( this.fadingOut ) {
			this.fade = Math.max( 0, this.fade - dt / this.fadeDur );
			if ( this.fade <= 0.002 ) { this.removed = true; this.holder.visible = false; return; }
		} else if ( this.fade < 1 ) {
			this.fade = Math.min( 1, this.fade + dt / this.fadeDur );
		}

		const cam = camera.position;
		const distCam = Math.hypot( this.center.x - cam.x, this.center.y - cam.y, this.center.z - cam.z );
		_sphere.center.copy( this.center );
		_sphere.radius = this.boundRadius + this.radius * 2 + 2.0;
		const seen = distCam < maxDrawDist + _sphere.radius && frustum.intersectsSphere( _sphere );
		this.holder.visible = seen;

		if ( ! this.frozen ) {
			this._simClock += dt;
			this._stepSimulation( dt, ! seen && distCam > 48 );
		} else {
			for ( let i = 0; i < this.count; i ++ ) {
				this.tFin[ i ] += dt * 0.85;
				this.tBreath[ i ] += dt * 3.1;
				this.bend[ i ] *= 1 - damp( 5, dt );
			}
		}

		if ( ! seen ) return;

		const vh = this.baseLenM / Math.max( Math.max( 0.5, distCam - this.boundRadius * 0.35 ) * viewH, 1e-3 );
		this._stepBodyLod( dt, vh );
		this._updateHeroes( dt, camera, viewH, frustum, distCam );
		this._uploadInstances( camera, distCam, frustum );
	}

	_stepSimulation( dt, cheapFar = false ) {
		const life = this.life, n = this.count, tNow = this._simClock;

		this.goalTimer -= dt;
		this.millTimer -= dt;
		if ( this.millTimer <= 0 ) {
			this.millTimer = 8 + this.rng() * 16;
			if ( this.formation === 'baitball' ) {
				this.millMode = this.millMode ? ( this.rng() < 0.48 ? 1 : 0 ) : ( this.rng() < 0.44 ? 1 : 0 );
				if ( this.rng() < 0.5 ) this.millDir = - this.millDir;
			}
		}

		// Spontaneous cohesive shimmer expansion/contraction wave (no predation — pure living synchrony!)
		this.pulseAge += dt;
		this.pulseTimer -= dt;
		if ( this.pulseTimer <= 0 && ! cheapFar ) {
			this.pulseTimer = ( this.formation === 'baitball' ? 6.5 : 10 ) + this.rng() * 14;
			this.pulseAge = 0;
			const pa = this.rng() * TAU;
			this.pulseDirX = Math.cos( pa );
			this.pulseDirZ = Math.sin( pa );
			this.pulseRollSign = this.rng() < 0.5 ? 1 : - 1;
			// Small organic heading pivot triggers a dazzling coordinated silver wheel!
			if ( ! this.millMode && this.behavior !== 'hover_reef' ) {
				this.schoolYaw = wrapPi( this.schoolYaw + ( this.rng() < 0.5 ? 1 : - 1 ) * ( 0.32 + this.rng() * 0.48 ) );
			}
		}
		// Breathing spacing scale: calm rhythmic expansion & tightening + occasional brief shimmer flare
		const flareEnv = this.pulseAge < 2.4
			? Math.sin( ( this.pulseAge / 2.4 ) * Math.PI ) * Math.exp( - this.pulseAge * 0.72 )
			: 0;
		const breathScale = 1.0 + 0.14 * Math.sin( tNow * this.breathRate + this.breathPhase )
			+ 0.05 * Math.sin( tNow * this.breathRate * 1.9 + this.breathPhase * 2.1 )
			+ flareEnv * 0.42;

		const gdx = this.goal.x - this.center.x;
		const gdy = this.goal.y - this.center.y;
		const gdz = this.goal.z - this.center.z;
		if ( this.goalTimer <= 0 || Math.hypot( gdx, gdy, gdz ) < Math.max( 1.5, this.bodyLen * 3.2 ) ) {
			this._pickGoal();
		}

		const wantYaw = Math.atan2( - gdz, gdx );
		const wantPitch = clamp( Math.atan2( gdy, Math.max( Math.hypot( gdx, gdz ), 0.3 ) ), - 0.36, 0.36 );
		const probeD = clamp( this.bodyLen * 4.5 + 3.0, 2.2, 13.5 );
		const minD = Math.max( 0.45, this.half.y * 2.6 + 0.28 );
		let steerYaw = wantYaw;
		const fx0 = Math.cos( this.schoolYaw ), fz0 = - Math.sin( this.schoolYaw );
		const aheadX = this.center.x + fx0 * probeD * 0.75, aheadZ = this.center.z + fz0 * probeD * 0.75;
		const wrongWater = ! life.waterAllows( aheadX, aheadZ, this.waterKind );
		const pr = wrongWater
			? { clear: 0 }
			: life.probeRay( this.center.x, this.center.y, this.center.z, fx0, 0, fz0, probeD, Math.min( this.radius + 0.35, 1.2 ), minD );
		if ( pr.clear < 0.78 ) {
			const prL = life.waterAllows( this.center.x + Math.cos( this.schoolYaw + 0.78 ) * probeD * 0.75, this.center.z - Math.sin( this.schoolYaw + 0.78 ) * probeD * 0.75, this.waterKind )
				? life.probeRay( this.center.x, this.center.y, this.center.z, Math.cos( this.schoolYaw + 0.78 ), 0, - Math.sin( this.schoolYaw + 0.78 ), probeD, 0.55, minD ).clear : - 1;
			const prR = life.waterAllows( this.center.x + Math.cos( this.schoolYaw - 0.78 ) * probeD * 0.75, this.center.z - Math.sin( this.schoolYaw - 0.78 ) * probeD * 0.75, this.waterKind )
				? life.probeRay( this.center.x, this.center.y, this.center.z, Math.cos( this.schoolYaw - 0.78 ), 0, - Math.sin( this.schoolYaw - 0.78 ), probeD, 0.55, minD ).clear : - 1;
			steerYaw = this.schoolYaw + ( prL >= prR ? 1.18 : - 1.18 );
		}

		const prevSchoolYaw = this.schoolYaw;
		const dSchoolYaw = clamp( wrapPi( steerYaw - prevSchoolYaw ), - this.turnMax * 0.78 * dt, this.turnMax * 0.78 * dt );
		this.schoolYaw = wrapPi( prevSchoolYaw + dSchoolYaw );
		this.schoolPitch += ( wantPitch - this.schoolPitch ) * damp( 2.2, dt );
		const schoolYawRate = dSchoolYaw / Math.max( dt, 1e-4 );

		// Record centroid orientation into the turning-wave propagation ring buffer
		this.waveHead = ( this.waveHead + 1 ) & ( WAVE_LEN - 1 );
		this.waveYaw[ this.waveHead ] = this.schoolYaw;
		this.wavePitch[ this.waveHead ] = this.schoolPitch;
		this.waveBank[ this.waveHead ] = clamp( - schoolYawRate * ( this.gait.bank || 0.42 ) * 0.58 + flareEnv * 0.52 * this.pulseRollSign, - 0.74, 0.74 );

		const targetLeadSpeed = this.behavior === 'hover_reef' || this.formation === 'cloud'
			? this.cruiseSpeed * ( 0.36 + 0.24 * Math.sin( tNow * 0.72 + this.id ) )
			: this.millMode
				? this.cruiseSpeed * 0.24
				: this.cruiseSpeed * ( 0.92 + 0.16 * Math.sin( tNow * 0.45 + this.id * 0.7 ) + flareEnv * 0.32 );
		this.schoolSpeed += ( targetLeadSpeed - this.schoolSpeed ) * damp( 2.4, dt );

		const lvx = Math.cos( this.schoolYaw ) * Math.cos( this.schoolPitch ) * this.schoolSpeed;
		const lvy = Math.sin( this.schoolPitch ) * this.schoolSpeed;
		const lvz = - Math.sin( this.schoolYaw ) * Math.cos( this.schoolPitch ) * this.schoolSpeed;

		this.center.x += lvx * dt;
		this.center.y += lvy * dt;
		this.center.z += lvz * dt;
		const cs = life.water.surfaceAt( this.center.x, this.center.z, _S );
		const cFloor = life.floorAt( this.center.x, this.center.z, this.center.y );
		const [ cbLo, cbHi ] = this._bandBounds( cs.level, cFloor );
		this.center.y = clamp( this.center.y, cbLo, cbHi );

		if ( cheapFar ) {
			for ( let i = 0; i < n; i ++ ) {
				this.px[ i ] += lvx * dt;
				this.py[ i ] += lvy * dt;
				this.pz[ i ] += lvz * dt;
				this.tSwim[ i ] += dt * 1.4;
				this.tFin[ i ] += dt * 1.1;
				this.tBreath[ i ] += dt * 3.0;
			}
			return;
		}

		// Gentle diver awareness (calm parting curtain — never panics far away, zero predator logic!)
		const eye = life.eye;
		const avoidR = clamp( this.bodyLen * 4.5 + 1.85, 1.8, 5.8 );
		const avoidR2 = avoidR * avoidR;

		const repR = Math.max( this.bodyLen * 1.42, 0.11 );
		const repR2 = repR * repR;
		const aliR = Math.max( this.bodyLen * 4.8, 0.48 );
		const aliR2 = aliR * aliR;
		const strideStep = n <= 24 ? 1 : Math.max( 1, Math.floor( n / 13 ) );
