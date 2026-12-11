// GrassCover.js — dense, velvety, wind-rippled painterly grass cover & meadow wildflower drifts.
//
// Inspired by lush continuous stylized island meadows (reference Images 3 & 4):
//   - Wide overlapping plush tufts (15 tris near / 5 tris far) seamlessly matched to the terrain's
//     own meadow / swamp wash so hills look blanketed in soft continuous grass with zero patchy seams.
//   - Natural clustered drifts of delicate cream-white & buttercup wildflowers blooming in sunlit
//     meadows — using the exact same opaque WatercolorOpaque pipeline (zero extra materials/textures!).
//   - Deep moody dark bog-green tussock grass across dread wetlands.
//   - Travelling sunlit wind-wave sheen sweeping across rolling hillsides in sync with trade winds.
import { Frustum, Matrix4 } from '../engine/math/index.js';
import { G } from '../core/Globals.js';
import { buildGrassTuft, buildWildflowerTuft } from './WatercolorGeometry.js';
import { getWatercolorKit, FLORA_RECORD } from './WatercolorMaterial.js';
import { ChunkedInstancedLayer } from './ChunkLayer.js';

const _vp = new Matrix4();
const _frustum = new Frustum();
// Draw-chunk sector (virtual metres): 4x4 grass cells. A whole grass cell always lands inside
// exactly one sector, so routing stays per-cell.
const GRASS_SECTOR = 36;

const GRASS_CELL = 12; // metres per streaming grass cell
const GRASS_REC = FLORA_RECORD; // root + scaleY, quaternion, tint + scaleXZ
const TAU = Math.PI * 2;

const sstep = ( a, b, x ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

function hashGrid( ix, iz, salt ) {

	let r = ( Math.imul( ix | 0, 668265261 ) ^ Math.imul( iz | 0, 374761393 ) ^ Math.imul( salt | 0, 625341585 ) ) >>> 0;
	r = Math.imul( r ^ ( r >>> 15 ), 2246822507 );
	r = Math.imul( r ^ ( r >>> 13 ), 3266489909 );
	return ( ( r ^ ( r >>> 16 ) ) >>> 0 ) / 4294967296;

}

function vnoise2( x, z, salt = 7 ) {

	const ix = Math.floor( x ), iz = Math.floor( z );
	let fx = x - ix, fz = z - iz;
	fx = fx * fx * ( 3 - 2 * fx );
	fz = fz * fz * ( 3 - 2 * fz );
	const a = hashGrid( ix, iz, salt );
	const b = hashGrid( ix + 1, iz, salt );
	const c = hashGrid( ix, iz + 1, salt );
	const d = hashGrid( ix + 1, iz + 1, salt );
	return ( a + ( b - a ) * fx ) * ( 1 - fz ) + ( c + ( d - c ) * fx ) * fz;

}

// Dense overlapping tuft spacing (m), reach of near / far carpets, and lean instance capacities.
// Near / far radii are doubled vs the original watercolor edition (caps doubled with them, so the
// wider carpets can actually fill); only the camera-facing sectors draw (ChunkLayer.js).
// Placement density raised x1.5 (user order): grid spacings divided by sqrt(1.5) so samples per
// unit area rise by half in both carpets (wildflowers ride the near grid, so they scale with it),
// and every instance cap raised x1.5 so the denser carpets are never clipped by the old budgets.
const TIERS = {
	high: { nearSpacing: 0.425, farSpacing: 0.980, nearRadius: 48, farRadius: 138, nearCap: 36000, farCap: 43500, flowerCap: 4200 },
	balanced: { nearSpacing: 0.490, farSpacing: 1.127, nearRadius: 39, farRadius: 112, nearCap: 22500, farCap: 30000, flowerCap: 2850 },
	light: { nearSpacing: 0.604, farSpacing: 1.355, nearRadius: 29, farRadius: 82, nearCap: 12750, farCap: 17250, flowerCap: 1500 },
};

// Sward palette (sRGB picked to match TerrainShading.js MEADOW & dread wetlands, stored linear).
const lin = ( r, g, b ) => [ r, g, b ].map( ( c ) => ( c <= 0.04045 ? c / 12.92 : Math.pow( ( c + 0.055 ) / 1.055, 2.4 ) ) );
const PAL = {
	// Seamless velvety sunlit island meadow (matches TerrainShading MEADOW_green / olive / lush!)
	meadowA: lin( 0.19, 0.32, 0.088 ), meadowB: lin( 0.34, 0.43, 0.135 ), warm: lin( 0.49, 0.47, 0.19 ),
	duneA: lin( 0.42, 0.42, 0.21 ), duneB: lin( 0.57, 0.52, 0.29 ),
	lushA: lin( 0.12, 0.27, 0.078 ), lushB: lin( 0.22, 0.39, 0.115 ),
	plume: lin( 0.56, 0.50, 0.23 ),
	// Brooding dread dark wetland bog grass (blends cleanly into dark swamp peat & mossy hummocks!)
	swampA: lin( 0.055, 0.125, 0.048 ), swampB: lin( 0.115, 0.205, 0.068 ),
};
// Height multiplier by kind: 0 meadow, 1 dune sea-oats, 2 forest-edge lush turf, 3 flowering plume, 4 dread bog tussock
const KIND_HEIGHT = [ 1.02, 1.42, 1.12, 1.48, 1.28 ];
const BLADE_H = 0.68;

export class GrassCover {

	constructor( { scene, data, terrainGPU, quality = 'balanced' } ) {

		this.scene = scene;
		this.data = data;
		this.tier = TIERS[ quality ] || TIERS.balanced;
		this.kit = getWatercolorKit( terrainGPU );

		const t = this.tier;
		// Each layer is sector-chunked (ChunkLayer.js): tufts stay resident in a full circle around
		// the player, but only the chunks inside the camera frustum draw.
		const layer = ( name, model, cap, band ) => new ChunkedInstancedLayer( {
			scene, kit: this.kit, model, name, band, castShadow: false,
			budget: cap, sector: GRASS_SECTOR, radiusPad: 1.2, heightPad: 2.0, leaf: false, initialCap: 256,
		} );

		// Overlapping smooth hand-over: dense velvety near carpet + far hilltop blanket + meadow wildflower drifts
		this.nearLayer = layer( 'grassCoverNear', buildGrassTuft( 0 ), t.nearCap, [ 0, t.nearRadius, t.nearRadius * 0.32, 0 ] );
		this.flowerLayer = layer( 'grassCoverFlowers', buildWildflowerTuft( 29 ), t.flowerCap, [ 0, t.nearRadius * 0.92, t.nearRadius * 0.28, 0 ] );
		this.farLayer = layer( 'grassCoverFar', buildGrassTuft( 1 ), t.farCap, [ t.nearRadius * 0.68, t.farRadius, t.farRadius * 0.32, t.nearRadius * 0.30 ] );

		this.cells = new Map();
		this.queue = [];
		this._ccx = NaN;
		this._ccz = NaN;
		this._ox = NaN;
		this._oz = NaN;
		this._dirty = true;
		this._tick = 0;

	}

	// Emit one tuft instance record. rec: [ x, y, z, scale, yaw 0..1, tint 0..1, kind, phase 0..1 ]
	_emit( out, rec, vx0, vz0 ) {

		const rx = rec[ 0 ], rz = rec[ 2 ], scale = rec[ 3 ], j3 = rec[ 5 ], kind = rec[ 6 ], j4 = rec[ 7 ];
		const vx = vx0 + rx, vz = vz0 + rz;
		const tone = sstep( 0.16, 0.80, 0.58 * vnoise2( vx * 0.015, vz * 0.015, 31 ) + 0.22 * vnoise2( vx * 0.052 + 11.7, vz * 0.052 - 6.3, 37 ) + 0.20 * j3 );
		let a, b, k;
		if ( kind === 1 ) { a = PAL.duneA; b = PAL.duneB; k = j3; }
		else if ( kind === 2 ) { a = PAL.lushA; b = PAL.lushB; k = j3; }
		else if ( kind === 4 ) { a = PAL.swampA; b = PAL.swampB; k = j3; }
		else if ( kind === 3 ) { a = PAL.meadowB; b = PAL.plume; k = 0.58 + 0.42 * j3; }
		else {

			a = PAL.meadowA; b = PAL.meadowB; k = tone;
			const warm = sstep( 0.56, 0.90, 0.72 * vnoise2( vx * 0.01 + 9.1, vz * 0.01 + 4.7, 41 ) + 0.28 * j3 );
			if ( warm > 0 ) {

				b = [
					b[ 0 ] + ( PAL.warm[ 0 ] - b[ 0 ] ) * warm * 0.55,
					b[ 1 ] + ( PAL.warm[ 1 ] - b[ 1 ] ) * warm * 0.55,
					b[ 2 ] + ( PAL.warm[ 2 ] - b[ 2 ] ) * warm * 0.55,
				];

			}

		}
		const pig = 0.90 + 0.22 * j4;
		const yaw = rec[ 4 ] * TAU;
		const spreadXZ = ( kind === 4 ? 1.05 : 0.98 ) + 0.48 * j4;
		out.push(
			rx, rec[ 1 ], rz, BLADE_H * scale * ( KIND_HEIGHT[ kind ] || 1 ),
			0, Math.sin( yaw * 0.5 ), 0, Math.cos( yaw * 0.5 ),
			( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k ) * pig,
			( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k ) * pig,
			( a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * k ) * pig,
			spreadXZ,
		);

	}

	_sampleWindow( lx, lz ) {

		const d = this.data;
		const fx = ( lx - d.origin ) / d.texel;
		const fz = ( lz - d.origin ) / d.texel;
		const i = Math.floor( fx ), j = Math.floor( fz );
		if ( i < 1 || j < 1 || i >= d.res - 1 || j >= d.res - 1 ) return null;
		const k = j * d.res + i;
		const h = d.heightAt( lx, lz );
		if ( h < 0.14 ) return null;

		const body = d.fBody[ k ];
		if ( body >= 2 && h < 0.18 ) return null;
		if ( d.fWet[ k ] > 0 && h < 0.16 ) return null;

		const rock = d.rock[ k ];
		if ( rock > 0.62 ) return null;

		const inv2t = 1 / ( 2 * d.texel );
		const gx = ( d.heights[ k + 1 ] - d.heights[ k - 1 ] ) * inv2t;
		const gz = ( d.heights[ k + d.res ] - d.heights[ k - d.res ] ) * inv2t;
		const slope = Math.hypot( gx, gz );
		if ( slope > 0.95 ) return null;

		return {
			h,
			slope,
			rock,
			sand: d.sand[ k ] / 255,
			gully: d.gully[ k ] / 255,
			fresh: d.fFresh[ k ],
			swamp: d.fSwamp[ k ],
			seaDist: d.fSeaDist ? d.fSeaDist[ k ] : 200,
		};

	}

	_sampleTuft( rx, rz, ox, oz, vx0, vz0, gxIdx, gzIdx ) {

		const s = this._sampleWindow( ox + rx, oz + rz );
		if ( ! s ) return null;

		const vx = vx0 + rx, vz = vz0 + rz;
		const j1 = hashGrid( gxIdx, gzIdx, 3 );
		const j2 = hashGrid( gxIdx, gzIdx, 4 );
		const j3 = hashGrid( gxIdx, gzIdx, 5 );
		const j4 = hashGrid( gxIdx, gzIdx, 6 );

		const rockFade = 1 - sstep( 0.30, 0.62, s.rock );
		const slopeFade = 1 - sstep( 0.56, 0.95, s.slope );
		const greenCover = ( 1 - sstep( 0.20, 0.58, s.sand + ( j1 - 0.5 ) * 0.14 ) ) * rockFade * slopeFade;
		const moisture = Math.max( s.fresh, s.swamp );

		let scale = 0;
		let kind = 0;
		let flower = false;

		if ( greenCover > 0.04 ) {

			// Lush continuous undulating meadow height waves (fuller minimum height so lawn stays dense!)
			const clumping = 0.78 + 0.48 * vnoise2( vx * 0.045, vz * 0.045, 17 ) + 0.18 * vnoise2( vx * 0.17, vz * 0.17, 23 );
			const bankRamp = moisture > 0.15 ? sstep( 0.14, 0.56, s.h ) * 0.88 + 0.30 : sstep( 0.42, 2.0, s.h );
			scale = sstep( 0.04, 0.36, greenCover ) * ( 0.72 + 0.56 * j1 ) * clumping * Math.min( 1.24, bankRamp );

			if ( s.swamp > 0.22 && s.h < 3.8 ) {

				kind = 4; // dark mossy dread-swamp bog tussock grass on hummocks & wetland rims
				scale *= 0.96;

			} else if ( ( s.fresh > 0.22 && s.h < 4.5 ) || ( s.seaDist < 110 && s.h > 1.8 && s.h < 18 ) ) {

				kind = 2; // velvety deep emerald riparian & beach-forest understory grass

			} else if ( j4 > 0.92 && greenCover > 0.52 ) {

				kind = 3; // tall sunlit golden panicum flowering meadow plumes

			}

			// Natural organic meadow wildflower drifts (Image 4 bottom-left!) — sunlit non-swamp meadows only
			if ( ( kind === 0 || kind === 2 ) && s.swamp < 0.10 && greenCover > 0.42 && s.h > 1.8 ) {

				const drift = vnoise2( vx * 0.072 + 3.4, vz * 0.072 - 8.1, 59 ) * 0.72 + vnoise2( vx * 0.22, vz * 0.22, 67 ) * 0.28;
				if ( drift > 0.58 && j4 > 0.54 ) flower = true;

			}

		} else if ( s.sand > 0.18 && s.sand < 0.80 && s.h > 1.15 && rockFade > 0.3 && s.swamp < 0.1 && j4 < 0.26 * ( 1 - Math.abs( s.sand - 0.46 ) * 1.95 ) ) {

			kind = 1; // wind-swept golden coastal dune sea-oats
			scale = ( 0.74 + 0.60 * j1 ) * slopeFade;

		} else {

			return null;

		}

		if ( scale < 0.12 ) return null;
		return [ rx, s.h - 0.04 - s.slope * 0.07, rz, scale, j2, j3, kind, j4, flower ];

	}

	_generateCell( cx, cz ) {

		const d = this.data, t = this.tier;
		const ox = cx * GRASS_CELL - d.offsetX;
		const oz = cz * GRASS_CELL - d.offsetZ;

		if ( ox + GRASS_CELL < d.origin + 4 || oz + GRASS_CELL < d.origin + 4 || ox > - d.origin - 4 || oz > - d.origin - 4 ) {

			return null;

		}
		let hasLand = false;
		for ( let j = 0; j <= 2 && ! hasLand; j ++ ) {

			for ( let i = 0; i <= 2; i ++ ) {

				if ( d.heightAt( ox + i * ( GRASS_CELL * 0.5 ), oz + j * ( GRASS_CELL * 0.5 ) ) > 0.14 ) {

					hasLand = true;
					break;

				}

			}

		}
		if ( ! hasLand ) return { empty: true };

		const vx0 = cx * GRASS_CELL, vz0 = cz * GRASS_CELL;
		const nearOut = [];
		const flowerOut = [];
		const farOut = [];

		// Near dense velvety meadow & wildflower grid
		const nNear = Math.max( 1, Math.round( GRASS_CELL / t.nearSpacing ) );
		const stepNear = GRASS_CELL / nNear;
		for ( let j = 0; j < nNear; j ++ ) {

			const gz = cz * nNear + j;
			for ( let i = 0; i < nNear; i ++ ) {

				const gx = cx * nNear + i;
				const rx = ( i + hashGrid( gx, gz, 1 ) ) * stepNear;
				const rz = ( j + hashGrid( gx, gz, 2 ) ) * stepNear;
				const rec = this._sampleTuft( rx, rz, ox, oz, vx0, vz0, gx, gz );
				if ( rec ) this._emit( rec[ 8 ] ? flowerOut : nearOut, rec, vx0, vz0 );

			}

		}

		// Far lightweight overlapping carpet grid
		const nFar = Math.max( 1, Math.round( GRASS_CELL / t.farSpacing ) );
		const stepFar = GRASS_CELL / nFar;
		for ( let j = 0; j < nFar; j ++ ) {

			const gz = cz * nFar + j + 90000;
			for ( let i = 0; i < nFar; i ++ ) {

				const gx = cx * nFar + i + 90000;
				const rx = ( i + hashGrid( gx, gz, 1 ) ) * stepFar;
				const rz = ( j + hashGrid( gx, gz, 2 ) ) * stepFar;
				const rec = this._sampleTuft( rx, rz, ox, oz, vx0, vz0, gx, gz );
				if ( rec ) this._emit( farOut, rec, vx0, vz0 );

			}

		}

		if ( ! nearOut.length && ! flowerOut.length && ! farOut.length ) return { empty: true };
		return {
			empty: false,
			near: nearOut.length ? new Float32Array( nearOut ) : null,
			flower: flowerOut.length ? new Float32Array( flowerOut ) : null,
			far: farOut.length ? new Float32Array( farOut ) : null,
		};

	}

	_rebuild( vx, vz ) {

		this._dirty = false;
		const d = this.data, t = this.tier;
		this.nearLayer.reset();
		this.flowerLayer.reset();
		this.farLayer.reset();

		const n = Math.ceil( ( t.farRadius + GRASS_CELL ) / GRASS_CELL );
		const active = [];
		for ( let dz = - n; dz <= n; dz ++ ) {

			for ( let dx = - n; dx <= n; dx ++ ) {

				const cx = this._ccx + dx, cz = this._ccz + dz;
				const cell = this.cells.get( cx + ',' + cz );
				if ( ! cell || cell.empty ) continue;
				const dist = Math.hypot( ( cx + 0.5 ) * GRASS_CELL - vx, ( cz + 0.5 ) * GRASS_CELL - vz );
				if ( dist > t.farRadius + GRASS_CELL * 0.75 ) continue;
				active.push( { cell, dist, bx: cx * GRASS_CELL - d.offsetX, bz: cz * GRASS_CELL - d.offsetZ } );

			}

		}
		active.sort( ( a, b ) => a.dist - b.dist );

		const nearCutoff = t.nearRadius + GRASS_CELL * 0.8;
		const farStart = t.nearRadius * 0.64 - GRASS_CELL * 0.75;

		for ( const c of active ) {

			// the cell lies inside exactly one draw sector per layer (bx/bz are world coords —
			// add the world offset back for the virtual sector lookup)
			const cvx = c.bx + d.offsetX, cvz = c.bz + d.offsetZ;
			if ( c.dist <= nearCutoff ) {

				if ( c.cell.near ) this.nearLayer.put( this.nearLayer.chunkFor( cvx, cvz ), c.cell.near, c.bx, c.bz );
				if ( c.cell.flower ) this.flowerLayer.put( this.flowerLayer.chunkFor( cvx, cvz ), c.cell.flower, c.bx, c.bz );

			}
			if ( c.dist >= farStart && c.cell.far ) {

				this.farLayer.put( this.farLayer.chunkFor( cvx, cvz ), c.cell.far, c.bx, c.bz );

			}

		}

		this.nearLayer.upload();
		this.flowerLayer.upload();
		this.farLayer.upload();

	}

	// Draw only what the camera can see: same frustum math the renderer uses, applied per chunk.
	_applyFrustum( camera ) {

		let frustum = null;
		if ( camera.projectionMatrix && camera.matrixWorld && camera.matrixWorldInverse ) {

			camera.updateMatrixWorld();
			_vp.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse.copy( camera.matrixWorld ).invert() );
			_frustum.setFromProjectionMatrix( _vp, camera.coordinateSystem, camera.reversedDepth !== false );
			frustum = _frustum;

		}
		this.nearLayer.applyVisibility( frustum, camera.position.x, camera.position.z );
		this.flowerLayer.applyVisibility( frustum, camera.position.x, camera.position.z );
		this.farLayer.applyVisibility( frustum, camera.position.x, camera.position.z );

	}

	warm( cameraPos, budgetMs = 110 ) {

		this.update( 0, { position: cameraPos }, false, budgetMs );

	}

	update( dt, camera, shifting = false, budgetMs = 1.6 ) {

		this.kit.update( dt, camera, this.data );

		if ( shifting ) return;

		const groundH = Math.max( 0, this.data.heightAt( camera.position.x, camera.position.z ) );
		if ( G.cameraUnderwater.value > 0.5 || camera.position.y - groundH > this.tier.farRadius + 30 ) {

			this.nearLayer.hideChunks();
			this.flowerLayer.hideChunks();
			this.farLayer.hideChunks();
			return;

		}

		const d = this.data, t = this.tier;
		const vx = camera.position.x + d.offsetX;
		const vz = camera.position.z + d.offsetZ;
		const ccx = Math.floor( vx / GRASS_CELL );
		const ccz = Math.floor( vz / GRASS_CELL );
		const offsetMoved = d.offsetX !== this._ox || d.offsetZ !== this._oz;

		if ( ccx !== this._ccx || ccz !== this._ccz || offsetMoved ) {

			this._ccx = ccx;
			this._ccz = ccz;
			this._ox = d.offsetX;
			this._oz = d.offsetZ;
			this._dirty = true;

			const n = Math.ceil( ( t.farRadius + GRASS_CELL ) / GRASS_CELL );
			this.queue.length = 0;
			for ( let dz = - n; dz <= n; dz ++ ) {

				for ( let dx = - n; dx <= n; dx ++ ) {

					if ( Math.hypot( dx, dz ) * GRASS_CELL > t.farRadius + GRASS_CELL ) continue;
					const key = ( ccx + dx ) + ',' + ( ccz + dz );
					if ( ! this.cells.has( key ) ) this.queue.push( [ ccx + dx, ccz + dz, dx * dx + dz * dz ] );

				}

			}
			this.queue.sort( ( a, b ) => a[ 2 ] - b[ 2 ] );

			if ( this.cells.size > 2800 ) {

				for ( const key of this.cells.keys() ) {

					const [ x, z ] = key.split( ',' ).map( Number );
					if ( Math.abs( x - ccx ) > n + 5 || Math.abs( z - ccz ) > n + 5 ) this.cells.delete( key );

				}

			}

		}

		const t0 = performance.now();
		while ( this.queue.length && performance.now() - t0 < budgetMs ) {

			const [ cx, cz ] = this.queue.shift();
			const cell = this._generateCell( cx, cz );
			if ( cell ) {

				this.cells.set( cx + ',' + cz, cell );
				if ( ! cell.empty ) this._dirty = true;

			}

		}

		this._tick = ( this._tick + 1 ) & 3;
		if ( this._dirty && ( ! this.queue.length || this._tick === 1 || offsetMoved ) ) this._rebuild( vx, vz );

		this._applyFrustum( camera );

	}

}
