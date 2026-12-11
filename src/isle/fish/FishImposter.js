// Lightweight single-pipeline GPU-instanced silhouette placeholders (fusiform, ray, and seahorse).
// Swims immediately in its habitat using the exact same live motion state as FishSchool/Fish while a
// species' full procedural mesh bakes or decodes off-thread, then cross-fades cleanly out when swapped.
import { BufferGeometry, BufferAttribute, Vector3, Quaternion, Sphere } from '../engine/index.js';
import { Mesh } from './three.js';
import { createImposterMaterial, createSchoolInstanceTexture, interleave } from './FishMaterial.js';
import {
	seededRng, sampleIndividualSize, sampleSchoolCohortSize, sampleSchoolMemberSize,
} from './FishEcology.js';

const TAU = Math.PI * 2;
const clamp = ( x, a, b ) => ( x < a ? a : x > b ? b : x );
const lerp = ( a, b, t ) => a + ( b - a ) * t;
const damp = ( k, dt ) => 1 - Math.exp( - k * dt );
const wrapPi = ( a ) => a - TAU * Math.round( a / TAU );

const Y = new Vector3( 0, 1, 0 );
const Z = new Vector3( 0, 0, 1 );
const X = new Vector3( 1, 0, 0 );
const _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion();
const _sphere = new Sphere();
const _S = {};

const _geoCache = { fish: null, ray: null, horse: null };

function loftSilhouette( stations, tailFan = true ) {
	// stations: [ x, yCenter, halfH, halfW ] from snout (+1) to peduncle/tail (-0.68)
	const pos = [], nrm = [], col = [], idx = [];
	const pushV = ( x, y, z, nx, ny, nz, r, g, b ) => {
		const l = Math.hypot( nx, ny, nz ) || 1;
		pos.push( x, y, z );
		nrm.push( nx / l, ny / l, nz / l );
		col.push( r, g, b );
		return ( pos.length / 3 ) - 1;
	};
	// 4-point diamond ring per station (top, right, bottom, left) -> ultra-lean crisp faceted silhouette
	const rings = [];
	for ( let i = 0; i < stations.length; i ++ ) {
		const [ x, yc, hh, hw ] = stations[ i ];
		rings.push( [
			pushV( x, yc + hh, 0, 0.08, 1, 0, 1, 0, 0 ),
			pushV( x, yc, hw, 0.08, 0, 1, 0, 1, 0 ),
			pushV( x, yc - hh, 0, 0.08, - 1, 0, 0, 0, 1 ),
			pushV( x, yc, - hw, 0.08, 0, - 1, 0, 1, 0 ),
		] );
	}
	for ( let i = 0; i < rings.length - 1; i ++ ) {
		const a = rings[ i ], b = rings[ i + 1 ];
		for ( let k = 0; k < 4; k ++ ) {
			const k2 = ( k + 1 ) & 3;
			idx.push( a[ k ], b[ k ], a[ k2 ], a[ k2 ], b[ k ], b[ k2 ] );
		}
	}
	// Caudal fan fin (two thin mirrored double triangles)
	if ( tailFan ) {
		const root = pushV( - 0.62, 0, 0, 0, 0, 1, 0.35, 0.65, 0 );
		const top = pushV( - 1.06, 0.56, 0, 0, 0.25, 1, 0.65, 0.35, 0 );
		const notch = pushV( - 0.86, 0, 0, 0, 0, 1, 0.25, 0.65, 0.1 );
		const bot = pushV( - 1.06, - 0.52, 0, 0, - 0.25, 1, 0.2, 0.55, 0.25 );
		idx.push( root, top, notch, root, notch, bot );
		const rootB = pushV( - 0.62, 0, 0, 0, 0, - 1, 0.35, 0.65, 0 );
		const topB = pushV( - 1.06, 0.56, 0, 0, 0.25, - 1, 0.65, 0.35, 0 );
		const notchB = pushV( - 0.86, 0, 0, 0, 0, - 1, 0.25, 0.65, 0.1 );
		const botB = pushV( - 1.06, - 0.52, 0, 0, - 0.25, - 1, 0.2, 0.55, 0.25 );
		idx.push( rootB, notchB, topB, rootB, botB, notchB );
	}
	const g = new BufferGeometry();
	g.setAttribute( 'position', new BufferAttribute( new Float32Array( pos ), 3 ) );
	g.setAttribute( 'normal', new BufferAttribute( new Float32Array( nrm ), 3 ) );
	g.setAttribute( 'color', new BufferAttribute( new Float32Array( col ), 3 ) );
	g.setIndex( new BufferAttribute( new Uint16Array( idx ), 1 ) );
	interleave( g );
	return g;
}

function getImposterGeo( shape ) {
	if ( _geoCache[ shape ] ) return _geoCache[ shape ];
	if ( shape === 'ray' ) {
		_geoCache.ray = loftSilhouette( [
			[ 0.92, 0, 0.03, 0.08 ],
			[ 0.35, 0, 0.12, 0.95 ],
			[ - 0.05, 0, 0.14, 1.32 ],
			[ - 0.48, 0, 0.07, 0.42 ],
			[ - 1.08, 0, 0.02, 0.04 ],
		], false );
	} else if ( shape === 'horse' ) {
		_geoCache.horse = loftSilhouette( [
			[ 0.32, 0.85, 0.10, 0.09 ],
			[ 0.08, 0.72, 0.19, 0.15 ],
			[ 0.04, 0.42, 0.16, 0.14 ],
			[ 0.14, 0.06, 0.28, 0.22 ],
			[ 0.00, - 0.36, 0.15, 0.12 ],
			[ - 0.16, - 0.78, 0.08, 0.07 ],
			[ 0.05, - 0.96, 0.05, 0.05 ],
		], false );
	} else {
		_geoCache.fish = loftSilhouette( [
			[ 1.00, 0.00, 0.03, 0.02 ],
			[ 0.62, 0.04, 0.34, 0.24 ],
			[ 0.16, 0.06, 0.48, 0.30 ],
			[ - 0.30, 0.02, 0.34, 0.20 ],
			[ - 0.66, 0.00, 0.11, 0.07 ],
		], true );
	}
	return _geoCache[ shape ];
}

function paletteFor( sp, meta ) {
	if ( sp && sp.color ) {
		const c = sp.color;
		return {
			top: c.top || c.back || '#285672',
			side: c.side || '#7ab4cc',
			belly: c.belly || '#e2edf2',
			silver: clamp( ( c.metal ?? 0.08 ) * 1.55 + ( c.iri ?? 0 ) * 0.62, 0, 1 ),
			irid: clamp( c.iri ?? 0, 0, 1 ),
		};
	}
	const hex = ( meta && meta.color ) || '#5fb6ea';
	return { top: hex, side: hex, belly: '#d8ebf2', silver: 0.28, irid: 0.22 };
}

function dimsFor( sp, shape ) {
	if ( shape === 'ray' ) return [ 1.0, 0.45, 0.95 ];
	if ( shape === 'horse' ) return [ 0.55, 1.0, 0.55 ];
	const mode = ( sp && sp.swim && sp.swim.mode ) || 'subcarangiform';
	if ( mode === 'anguilliform' ) return [ 1.15, 0.20, 0.14 ];
	if ( sp && ( sp.plan === 'flatR' || sp.plan === 'flatL' ) ) return [ 0.95, 0.14, 0.72 ];
	if ( mode === 'labriform' || mode === 'ornate' ) return [ 0.90, 0.72, 0.32 ];
	if ( mode === 'thunniform' ) return [ 1.04, 0.48, 0.42 ];
	if ( mode === 'selachian' ) return [ 1.08, 0.34, 0.36 ];
	return [ 1.0, 0.46, 0.34 ];
}

export class FishImposter {
	constructor( life, opts ) {
		this.life = life;
		this.siteId = opts.siteId;
		this.key = opts.key;
		this.sp = opts.sp || null;
		this.meta = opts.meta || null;
		this.prof = opts.prof;
		this.zone = opts.zone || 'reef';
		this.seed = opts.seed || 1;
		this.isSchool = !! opts.isSchool;
		this.count = clamp( Math.round( opts.count || 1 ), 1, 200 );
		this.baseLenM = Math.max( 0.018, ( this.sp && this.sp.lenM ) || ( this.meta && this.meta.lenM ) || 0.28 ) * ( this.prof.lenBias || 1 );
		this.baseScale = this.baseLenM * 0.5;
		this.bodyLen = this.baseLenM;

		const isHorse = !! ( ( this.sp && this.sp.horse ) || ( this.meta && this.meta.kind === 'horse' ) );
		const isRay = !! ( this.sp && this.sp.plan === 'ray' );
		this.shape = isHorse ? 'horse' : isRay ? 'ray' : 'fish';

		const mode = ( this.sp && this.sp.swim && this.sp.swim.mode ) || ( this.meta && this.meta.swim ) || 'subcarangiform';
		const sizeK = clamp( Math.pow( this.bodyLen / 0.3, - 0.35 ), 0.24, 1.75 );
		const baseC = mode === 'thunniform' ? 1.35 : mode === 'carangiform' ? 0.92 : mode === 'syngnathiform' ? 0.16 : mode === 'still' ? 0.14 : 0.62;
		this.cruiseSpeed = Math.max( 0.08, baseC * sizeK * this.bodyLen );
		this.roamRadius = opts.roamRadius || clamp( 6 + this.bodyLen * 12 + Math.sqrt( this.count ) * 1.2, 3, 40 );

		const rng = this.rng = seededRng( this.seed ^ 0x4f1bbcdc );
		const pal = paletteFor( this.sp, this.meta );
		const dim = dimsFor( this.sp, this.shape );
		const isDeep = this.zone === 'twilight' || this.zone === 'abyss';

		this.tex = createSchoolInstanceTexture( this.count );
		this.texData = new Float32Array( this.count * 4 * 4 );
		this.mat = createImposterMaterial( {
			schoolTex: this.tex,
			dim,
			wave: [ isRay ? 3.2 : 6.4, mode === 'anguilliform' ? 9.5 : 5.2, isRay ? 1 : 0, isHorse ? 0.03 : 0.11 ],
			top: pal.top,
			side: pal.side,
			belly: pal.belly,
			silver: pal.silver,
			irid: pal.irid,
			emissive: isDeep ? 0x1a4866 : 0x000000,
		} );
		this.mesh = new Mesh( getImposterGeo( this.shape ), this.mat );
		this.mesh.name = 'fishlife:imposter';
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = false;
		this.mesh.instanceCount = this.count;

		this.home = opts.pos.clone();
		this.center = opts.pos.clone();
		this.goal = opts.pos.clone();
		this.schoolYaw = opts.yaw ?? ( rng() * TAU );
		this.goalTimer = 2 + rng() * 5;
		this.boundRadius = 2;
		this.fade = opts.instant ? 1 : 0;
		this.fadingOut = false;
		this.removed = false;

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

		const spacing = Math.max( this.bodyLen * 1.9, 0.14 );
		const cbrtN = Math.cbrt( n );
		const cohort = this.isSchool ? sampleSchoolCohortSize( rng, this.sp ) : null;
		this.rawCohort = cohort ? cohort.rawCohort : 1.0;

		const ca = Math.cos( this.schoolYaw ), sa = - Math.sin( this.schoolYaw );
		const rx = - sa, rz = ca;
		for ( let i = 0; i < n; i ++ ) {
			const sz = this.isSchool
				? sampleSchoolMemberSize( rng, this.rawCohort, this.sp )
				: sampleIndividualSize( rng, this.sp, this.prof );
			this.sizeMul[ i ] = sz.sizeScale / ( this.prof.lenBias || 1 );
			this.rawScale[ i ] = sz.rawScale;
			if ( n > 1 ) {
				const r = Math.cbrt( ( i + 0.5 ) / n );
				const th = i * 2.39996323;
				const zCos = 1 - 2 * ( ( i * 0.6180339887 ) % 1 );
				const xy = Math.sqrt( Math.max( 0, 1 - zCos * zCos ) );
				this.slotX[ i ] = r * xy * Math.cos( th ) * spacing * cbrtN * 1.45;
				this.slotZ[ i ] = r * xy * Math.sin( th ) * spacing * cbrtN * 0.95;
				this.slotY[ i ] = r * zCos * spacing * Math.max( 0.8, cbrtN * 0.52 );
			}
			const x = this.center.x + ca * this.slotX[ i ] + rx * this.slotZ[ i ];
			const z = this.center.z + sa * this.slotX[ i ] + rz * this.slotZ[ i ];
			const s = life.water.surfaceAt( x, z, _S );
			const floor = life.floorAt( x, z, this.center.y );
			const lo = floor + this.bodyLen * 0.25 + 0.08;
			const hi = s.height - this.bodyLen * 0.25 - 0.14;
			const y = hi > lo ? clamp( this.center.y + this.slotY[ i ], lo, hi ) : hi;
			this.px[ i ] = x; this.py[ i ] = y; this.pz[ i ] = z;
			this.yaw[ i ] = this.schoolYaw + ( rng() - 0.5 ) * 0.25;
			this.speed[ i ] = this.prof.midwaterStill ? this.cruiseSpeed * 0.25 : this.cruiseSpeed;
			this.vx[ i ] = Math.cos( this.yaw[ i ] ) * this.speed[ i ];
			this.vz[ i ] = - Math.sin( this.yaw[ i ] ) * this.speed[ i ];
			this.tSwim[ i ] = rng() * 30;
			this.tFin[ i ] = rng() * 30;
			this.tBreath[ i ] = rng() * TAU;
		}
		this.boundRadius = n > 1 ? spacing * cbrtN * 1.6 + this.bodyLen : this.bodyLen;
		this._upload();
	}

	beginSwapOut() {
		this.fadingOut = true;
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

	captureState() {
		return {
			home: this.home.clone(),
			center: this.center.clone(),
			goal: this.goal.clone(),
			schoolYaw: this.schoolYaw,
			rawCohort: this.rawCohort,
			px: this.px.slice(),
			py: this.py.slice(),
			pz: this.pz.slice(),
			vx: this.vx.slice(),
			vy: this.vy.slice(),
			vz: this.vz.slice(),
			yaw: this.yaw.slice(),
			pitch: this.pitch.slice(),
			roll: this.roll.slice(),
			speed: this.speed.slice(),
			bend: this.bend.slice(),
			arch: this.arch.slice(),
			effort: this.effort.slice(),
			tSwim: this.tSwim.slice(),
			tFin: this.tFin.slice(),
			tBreath: this.tBreath.slice(),
			sizeMul: this.sizeMul.slice(),
			rawScale: this.rawScale.slice(),
			fade: this.fade,
		};
	}

	update( dt, camera, frustum, maxDist, frozen ) {
		if ( this.fadingOut ) {
			this.fade = Math.max( 0, this.fade - dt / 0.42 );
			if ( this.fade <= 0.002 ) { this.removed = true; return; }
		} else if ( this.fade < 1 ) {
			this.fade = Math.min( 1, this.fade + dt / 0.65 );
		}

		if ( ! frozen ) {
			this.goalTimer -= dt;
			const gdx = this.goal.x - this.center.x, gdz = this.goal.z - this.center.z;
			if ( this.goalTimer <= 0 || Math.hypot( gdx, gdz ) < Math.max( 1.2, this.bodyLen * 2 ) ) {
				const a = this.rng() * TAU;
				const r = ( 0.25 + 0.75 * this.rng() ) * this.roamRadius;
				const tx = this.home.x + Math.cos( a ) * r;
				const tz = this.home.z - Math.sin( a ) * r;
				const s = this.life.water.surfaceAt( tx, tz, _S );
				const floor = this.life.floorAt( tx, tz, this.center.y );
				const span = s.level - floor;
				if ( span > this.bodyLen * 0.6 + 0.45 && this.life.waterAllows( tx, tz, this.prof.waterKind ) ) {
					const df = lerp( this.prof.depthFrac[ 0 ], this.prof.depthFrac[ 1 ], this.rng() );
					this.goal.set( tx, clamp( s.level - span * df, floor + 0.14, s.level - 0.18 ), tz );
				}
				this.goalTimer = 4 + this.rng() * 7;
			}
			const wantYaw = Math.atan2( - ( this.goal.z - this.center.z ), this.goal.x - this.center.x );
			const dYaw = clamp( wrapPi( wantYaw - this.schoolYaw ), - 1.15 * dt, 1.15 * dt );
			this.schoolYaw = wrapPi( this.schoolYaw + dYaw );
			const spd = this.prof.benthic || this.prof.midwaterStill ? this.cruiseSpeed * 0.28 : this.cruiseSpeed;
			const lvx = Math.cos( this.schoolYaw ) * spd;
			const lvz = - Math.sin( this.schoolYaw ) * spd;
			const lvy = clamp( ( this.goal.y - this.center.y ) * 0.45, - spd * 0.35, spd * 0.35 );
			const nxC = this.center.x + lvx * dt, nzC = this.center.z + lvz * dt;
			if ( this.life.solid( nxC, this.center.y, nzC ) > this.bodyLen * 0.35 + 0.25 ) {
				this.center.x = nxC;
				this.center.z = nzC;
				this.center.y += lvy * dt;
			} else {
				this.schoolYaw = wrapPi( this.schoolYaw + 1.4 * dt );
			}
			const ca = Math.cos( this.schoolYaw ), sa = - Math.sin( this.schoolYaw );
			const rx = - sa, rz = ca;
			const kPos = damp( 2.4, dt );
			const yawRate = dYaw / Math.max( dt, 1e-4 );
			for ( let i = 0; i < this.count; i ++ ) {
				const tx = this.center.x + ca * this.slotX[ i ] + rx * this.slotZ[ i ];
				const ty = this.center.y + this.slotY[ i ];
				const tz = this.center.z + sa * this.slotX[ i ] + rz * this.slotZ[ i ];
				const px = lerp( this.px[ i ], tx, kPos );
				const pz = lerp( this.pz[ i ], tz, kPos );
				const s = this.life.water.surfaceAt( px, pz, _S );
				const floor = this.life.floorAt( px, pz, ty );
				const pad = this.bodyLen * 0.2 * this.sizeMul[ i ] + 0.08;
				const py = s.height - pad > floor + pad ? clamp( lerp( this.py[ i ], ty, kPos ), floor + pad, s.height - pad ) : s.height - pad;
				this.vx[ i ] = ( px - this.px[ i ] ) / Math.max( dt, 1e-4 );
				this.vy[ i ] = ( py - this.py[ i ] ) / Math.max( dt, 1e-4 );
				this.vz[ i ] = ( pz - this.pz[ i ] ) / Math.max( dt, 1e-4 );
				this.px[ i ] = px; this.py[ i ] = py; this.pz[ i ] = pz;
				this.yaw[ i ] = this.schoolYaw;
				this.roll[ i ] = lerp( this.roll[ i ], clamp( - yawRate * 0.25, - 0.5, 0.5 ), damp( 5, dt ) );
				this.bend[ i ] = lerp( this.bend[ i ], clamp( yawRate * 0.22, - 0.35, 0.35 ), damp( 6, dt ) );
				this.tSwim[ i ] += dt * 1.15;
				this.tFin[ i ] += dt * 1.1;
				this.tBreath[ i ] += dt * 2.8;
			}
		}

		const cam = camera.position;
		const dist = Math.hypot( this.center.x - cam.x, this.center.y - cam.y, this.center.z - cam.z );
		// If the eye is inside a silhouette, never let its shell fill the screen (this includes the boat camera)
		if ( dist < this.bodyLen * 0.55 + 0.55 ) { this.mesh.visible = false; return; }
		_sphere.center.copy( this.center );
		_sphere.radius = this.boundRadius + 1.5;
		const seen = dist < maxDist + _sphere.radius && frustum.intersectsSphere( _sphere );
		this.mesh.visible = seen;
		if ( ! seen ) return;
		this.mat.uniforms.uImpDim.value.w = this.fade;
		this._upload();
	}

	_upload() {
		const n = this.count, d = this.texData;
		const r1 = n * 4, r2 = n * 8, r3 = n * 12;
		for ( let i = 0; i < n; i ++ ) {
			const o0 = i * 4, o1 = r1 + o0, o2 = r2 + o0, o3 = r3 + o0;
			d[ o0 ] = this.px[ i ];
			d[ o0 + 1 ] = this.py[ i ];
			d[ o0 + 2 ] = this.pz[ i ];
			d[ o0 + 3 ] = this.baseScale * this.sizeMul[ i ];
			_q.setFromAxisAngle( Y, this.yaw[ i ] )
				.multiply( _qa.setFromAxisAngle( Z, this.pitch[ i ] ) )
				.multiply( _qb.setFromAxisAngle( X, this.roll[ i ] ) );
			d[ o1 ] = _q.x; d[ o1 + 1 ] = _q.y; d[ o1 + 2 ] = _q.z; d[ o1 + 3 ] = _q.w;
			d[ o2 ] = this.tSwim[ i ];
			d[ o2 + 1 ] = this.tFin[ i ];
			d[ o2 + 2 ] = 1.0;
			d[ o2 + 3 ] = this.tBreath[ i ];
			d[ o3 ] = this.bend[ i ];
			d[ o3 + 1 ] = this.arch[ i ];
			d[ o3 + 2 ] = this.effort[ i ];
			d[ o3 + 3 ] = 0;
		}
		this.tex.upload( d );
	}

	dispose( life ) {
		life.scene.remove( this.mesh );
		if ( this.mat ) {
			life._forget( this.mat );
			if ( this.mat.uniformBlock && this.mat.uniformBlock.buffer ) {
				this.mat.uniformBlock.buffer.destroy();
				this.mat.uniformBlock.buffer = null;
			}
			this.mat.dispose();
			this.mat = null;
		}
		if ( this.tex ) { this.tex.destroy(); this.tex = null; }
	}
}
