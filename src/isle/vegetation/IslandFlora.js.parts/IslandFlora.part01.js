// IslandFlora.js — the island's trees, understory and props, as watercolour paper-cuts.
//
// What it replaced: alpha-tested leaf cards with canvas-painted leaf textures, 50 materials' worth of
// pipelines, a software-baked imposter atlas (colour + normal) for the far trees and a screen-door
// cross-fade between the bands. All of that is gone. Every plant is now a few dozen to a few hundred
// opaque, untextured triangles (vegetation/WatercolorGeometry.js) painted by ONE cel-shaded material
// (vegetation/WatercolorMaterial.js):
//
//                 near              mid               far
//   trees         90 - 564 tris     38 - 136 tris     9 - 46 tris        (cast sun shadows near + mid)
//   understory    15 - 150 tris     5 - 24 tris                          (cast sun shadows near)
//   props         20 - 60 tris
//
// The levels of detail hand over by distance per plant, in the vertex shader, staggered from plant to
// plant (mesh.drawParams gives each mesh its band): nothing is discarded per pixel, nothing is blended.
//
// WHERE things grow is unchanged: the habitat rules below (dread swamp, mangrove fringe, beach forest,
// creek woodland, upland rainforest, lily coves, reed beds, boulder fields; channels kept open for the
// boat) are the island's own and are kept as they were. They write 12-float instance records per
// streaming cell; this file only decides which mesh draws them.
import {
	Euler, Quaternion, Color,
} from '../engine/index.js';
import { SRGBColorSpace, Frustum, Matrix4 } from '../engine/math/index.js';
import { Noise2D } from '../util/Noise.js';
import { sampleIslandField, sampleIslandCode, seaDistance } from '../islands/IslandGen.js';
import { mulberry32, leanTree } from './FloraUtil.js';
import { SPECIES, buildModel } from './WatercolorGeometry.js';
import { getWatercolorKit, FLORA_RECORD } from './WatercolorMaterial.js';
import { ChunkedInstancedLayer } from './ChunkLayer.js';

const _vp = new Matrix4();
const _frustum = new Frustum();

const TAU = Math.PI * 2;
const MACRO_CELL = 64; // m, canopy & landmark trees
const MICRO_CELL = 24; // m, understory, swamp props, lily pads, boulders

const sstep = ( a, b, x ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

function hashCell( cx, cz, salt ) {

	let h = ( Math.imul( cx | 0, 73856093 ) ^ Math.imul( cz | 0, 19349663 ) ^ Math.imul( salt | 0, 83492791 ) ) >>> 0;
	h = Math.imul( h ^ ( h >>> 15 ), 2246822507 );
	h = Math.imul( h ^ ( h >>> 13 ), 3266489909 );
	return ( h ^ ( h >>> 16 ) ) >>> 0;

}

// Distances (m) and instance capacities per quality tier.
//   nearTree / midTree: where a tree hands over to its mid / far model; macroRadius: where the forest ends
//   nearUnder: where the understory hands over to its far model; microRadius: where it ends
//   cap: instances per mesh — near / mid per tree variant, far per tree species, underNear per understory
//   variant, underFar per understory species, prop per prop variant
// All land LOD distances are doubled vs the original watercolor edition (and the caps doubled with
// them, so the wider bands can actually fill); only the camera-facing sectors draw (ChunkLayer.js).
const TIERS = {
	high: { macroRadius: 520, nearTree: 46, midTree: 170, microRadius: 130, nearUnder: 32, density: 1.0, cap: { near: 360, mid: 1900, far: 7600, underNear: 800, underFar: 5800, prop: 1500 } },
	balanced: { macroRadius: 420, nearTree: 38, midTree: 140, microRadius: 105, nearUnder: 26, density: 0.88, cap: { near: 280, mid: 1300, far: 5400, underNear: 600, underFar: 4200, prop: 1100 } },
	light: { macroRadius: 280, nearTree: 28, midTree: 96, microRadius: 76, nearUnder: 20, density: 0.68, cap: { near: 190, mid: 700, far: 2400, underNear: 380, underFar: 2600, prop: 620 } },
};

// Draw-chunk sectors (virtual metres, aligned multiples of the streaming cells): macro layers chunk
// by 128 m sectors, micro layers by 48 m sectors. Only camera-frustum-intersecting chunks draw.
const MACRO_SECTOR = 128;
const MICRO_SECTOR = 48;

// species keys as the scatter rules write them (cell[ key + variant ])
const TREES = [ 'palm', 'tf', 'bl', 'ban', 'mg', 'cyp', 'moss', 'snag' ];
const UNDER = [ 'shrub', 'fern', 'sedge', 'reed', 'lily' ];
const PROPS = [ 'calamites', 'knees', 'log', 'boulder', 'coconut' ];
// which of them throw a sun shadow (lily pads lie on the water, sedge is grass)
const UNDER_SHADOW = { shrub: true, fern: true, reed: true };
const PROP_SHADOW = { log: true, boulder: true, calamites: true };

// How far outside its band a plant is still handed to a mesh. The vertex shader makes the exact cut (per
// plant, staggered by +-4.5 % of the distance); the lists are only rebuilt every REBUILD_STEP metres of
// travel, so they carry that much slack on either side.
const REBUILD_STEP = 8;
const lodMargin = ( d ) => 14 + 0.05 * d;

export class IslandFlora {

	constructor( { scene, data, terrainGPU, quality = 'balanced', spawnPos = null } ) {

		this.scene = scene;
		this.data = data;
		this.terrainGPU = terrainGPU;
		this.tier = TIERS[ quality ] || TIERS.balanced;
		this.spawnVirtual = spawnPos ? { x: spawnPos.x + data.offsetX, z: spawnPos.z + data.offsetZ } : null;

		this._noiseA = new Noise2D( ( data.seed ^ 0x1f35a9c1 ) >>> 0 );
		this._noiseB = new Noise2D( ( data.seed ^ 0x7a92c4e3 ) >>> 0 );
		this._noiseC = new Noise2D( ( data.seed ^ 0x4b81d2f7 ) >>> 0 );

		// the one material (and its wind / eye uniforms) shared with the grass
		this.kit = getWatercolorKit( terrainGPU );

		const t = this.tier, c = t.cap;
		this.layers = {};
		// Each layer is sector-chunked (ChunkLayer.js): instances stay resident in a full circle
		// around the player, but only the chunks inside the camera frustum draw.
		const addLayer = ( key, model, cap, band, castShadow, macro ) => {

			const layer = new ChunkedInstancedLayer( {
				scene, kit: this.kit, model, name: 'flora ' + key, band, castShadow,
				budget: cap, sector: macro ? MACRO_SECTOR : MICRO_SECTOR,
				radiusPad: macro ? 6 : 2.5,
				heightPad: macro ? 28 : 5,
			} );
			this.layers[ key ] = layer;
			return layer;

		};

		// routing tables: cell key -> the meshes that draw it, each with its distance band
		this.macroTable = [];
		this.microTable = [];
		this.macroKeys = [];
		this.microKeys = [];

		const R = t.macroRadius, T1 = t.nearTree, T2 = t.midTree;
		for ( const sp of TREES ) {

			const far = addLayer( sp + 'Far', buildModel( sp, 0, 2 ), c.far, [ T2, R, R * 0.18, 0 ], false, true );
			this.macroKeys.push( sp + 'Far' );
			for ( let i = 0; i < SPECIES[ sp ].seeds.length; i ++ ) {

				const near = addLayer( sp + 'Near' + i, buildModel( sp, i, 0 ), c.near, [ 0, T1, 0, 0 ], true, true );
				const mid = addLayer( sp + 'Mid' + i, buildModel( sp, i, 1 ), c.mid, [ T1, T2, 0, 0 ], sp !== 'moss', true );
				this.macroKeys.push( sp + 'Near' + i, sp + 'Mid' + i );
				this.macroTable.push( { key: sp + i, bands: [ { layer: near, from: 0, to: T1 }, { layer: mid, from: T1, to: T2 }, { layer: far, from: T2, to: Infinity } ] } );

			}

		}

		const UR = t.microRadius, U1 = t.nearUnder;
		for ( const sp of UNDER ) {

			const far = addLayer( sp + 'Far', buildModel( sp, 0, 1 ), c.underFar, [ U1, UR, UR * 0.2, 0 ], false, false );
			this.microKeys.push( sp + 'Far' );
			for ( let i = 0; i < SPECIES[ sp ].seeds.length; i ++ ) {

				const near = addLayer( sp + 'Near' + i, buildModel( sp, i, 0 ), c.underNear, [ 0, U1, 0, 0 ], !! UNDER_SHADOW[ sp ], false );
				this.microKeys.push( sp + 'Near' + i );
				this.microTable.push( { key: sp + i, bands: [ { layer: near, from: 0, to: U1 }, { layer: far, from: U1, to: Infinity } ] } );

			}

		}
		for ( const sp of PROPS ) {

			for ( let i = 0; i < SPECIES[ sp ].seeds.length; i ++ ) {

				const one = addLayer( sp + i, buildModel( sp, i, 0 ), c.prop, [ 0, UR, UR * 0.2, 0 ], !! PROP_SHADOW[ sp ], false );
				this.microKeys.push( sp + i );
				this.microTable.push( { key: sp + i, bands: [ { layer: one, from: 0, to: Infinity } ] } );

			}

		}

		// the palms are modelled leaning toward +X; the scatter turns that lean out to sea
		this.palmLeans = SPECIES.palm.seeds.map( () => ( { a: 0 } ) );

		this.macroCells = new Map();
		this.microCells = new Map();
		this.macroQueue = [];
		this.microQueue = [];
		this._macroCX = NaN;
		this._macroCZ = NaN;
		this._microCX = NaN;
		this._microCZ = NaN;
		this._ox = NaN;
		this._oz = NaN;
		this._macroDirty = true;
		this._microDirty = true;
		this._macroAtX = NaN;
		this._macroAtZ = NaN;
		this._microAtX = NaN;
		this._microAtZ = NaN;
		this._tick = 0;
		this._hidden = false;

		this._euler = new Euler();
		this._quat = new Quaternion();
		this._color = new Color();

	}

	// Sample island ecology at virtual coordinates (vx, vz) — NOW INCLUDES SHALLOW SWAMP & INLAND WATER!
	_sampleSite( vx, vz, allowWater = false ) {

		const data = this.data;
		const desc = data.descriptorAt( vx, vz );
		if ( ! desc ) return null;
		const grid = data.gridFor( desc );
		if ( ! grid ) return null;
		const lx = vx - desc.cx, lz = vz - desc.cz;
		const edge = desc.half - Math.max( Math.abs( lx ), Math.abs( lz ) );
		if ( edge < 25 ) return null;

		const h = data.worldHeightAt( vx, vz );
		if ( ! allowWater && h < 0.14 ) return null;
		if ( allowWater && h < - 2.6 ) return null;

		const wet = sampleIslandCode( grid, grid.wet, lx, lz );
		const body = sampleIslandCode( grid, grid.body, lx, lz );
		const nav = grid.navMask ? sampleIslandCode( grid, grid.navMask, lx, lz ) : 0;
		const fresh = sampleIslandField( grid, grid.fresh, lx, lz );
		const swamp = sampleIslandField( grid, grid.swamp, lx, lz );
		const sDist = sampleIslandField( grid, seaDistance( grid ), lx, lz );

		// Reject open deep sea (body === 1 below waterline), unless rocky coastal headland boulder zone
		const inInlandWater = ( body >= 2 || ( wet && body !== 1 ) ) && h < 0.08;
		if ( ! inInlandWater && h < - 0.35 ) return null;
		if ( ! allowWater && ( ( body >= 2 && h < 0.15 ) || ( wet && h < 0.14 ) ) ) return null;

		const hX1 = data.worldHeightAt( vx + 2.5, vz ), hX0 = data.worldHeightAt( vx - 2.5, vz );
		const hZ1 = data.worldHeightAt( vx, vz + 2.5 ), hZ0 = data.worldHeightAt( vx, vz - 2.5 );
		const gx = ( hX1 - hX0 ) / 5, gz = ( hZ1 - hZ0 ) / 5;
		const slope = Math.hypot( gx, gz );
		if ( ! inInlandWater && slope > 1.08 ) return null;

		const fx = grid.flowX ? sampleIslandField( grid, grid.flowX, lx, lz ) : 0;
		const fz = grid.flowZ ? sampleIslandField( grid, grid.flowZ, lx, lz ) : 0;
		const flow = Math.hypot( fx, fz );
		const dirX = grid.dirX ? sampleIslandField( grid, grid.dirX, lx, lz ) : gx;
		const dirZ = grid.dirZ ? sampleIslandField( grid, grid.dirZ, lx, lz ) : gz;

		return { grid, lx, lz, h, gx, gz, slope, wet, body, nav, flow, fresh, swamp, seaDist: sDist, inInlandWater, dirX, dirZ };

	}

	_pushRec( list, rx, y, rz, scaleY, scaleXZ, q, r, g, b, mood = 1.0 ) {

		// Preserve soft species hue drift AND optional habitat atmosphere darkening (`mood` < 1 in dread wetlands)
		const l = 0.2126 * r + 0.7152 * g + 0.0722 * b || 1;
		const hsh = Math.sin( rx * 12.9898 + rz * 78.233 ) * 43758.5453;
		const v = ( 0.86 + 0.28 * ( hsh - Math.floor( hsh ) ) ) * mood;
		const k = 0.34;
		// Subtle cool pine-emerald shift when `mood` darkens plants inside dread wetlands
		const coolR = 1.0 - ( 1.0 - mood ) * 0.28;
		const coolG = 1.0 + ( 1.0 - mood ) * 0.08;
		const coolB = 1.0 + ( 1.0 - mood ) * 0.06;
		list.push(
			rx, y, rz, scaleY, q.x, q.y, q.z, q.w,
			( 1 + ( r / l - 1 ) * k ) * v * coolR,
			( 1 + ( g / l - 1 ) * k ) * v * coolG,
			( 1 + ( b / l - 1 ) * k ) * v * coolB,
			scaleXZ,
		);

	}

	// Subtle per-instance linear tint around neutral white (keeps authored SRGB botanical colors true!)
	_tint( hShift, sAmt, lVal ) {

		this._color.setHSL( hShift, sAmt, lVal, SRGBColorSpace );
		return this._color;

	}

	_generateMacroCell( cx, cz ) {

		const rand = mulberry32( hashCell( cx, cz, 0x91a7 ) );
		const vx0 = cx * MACRO_CELL, vz0 = cz * MACRO_CELL;
		const qDensity = this.tier.density;

		// Quick 9-point land-or-shallow-wetland check (allows swamp basins below y=0!)
		let hasSite = false;
		for ( let j = 0; j <= 2 && ! hasSite; j ++ ) {

			for ( let i = 0; i <= 2; i ++ ) {

				if ( this.data.worldHeightAt( vx0 + ( 0.15 + i * 0.35 ) * MACRO_CELL, vz0 + ( 0.15 + j * 0.35 ) * MACRO_CELL ) > - 1.4 ) {

					hasSite = true;
					break;

				}

			}

		}
		if ( ! hasSite ) return { empty: true };

		const out = {
			palm0: [], palm1: [], palm2: [], palm3: [],
			tf0: [], tf1: [], tf2: [],
			bl0: [], bl1: [], bl2: [],
			ban0: [], ban1: [], ban2: [],
			mg0: [], mg1: [], mg2: [],
			cyp0: [], cyp1: [], cyp2: [],
			moss0: [], moss1: [],
			snag0: [], snag1: [],
		};
		let any = false;
		const STEP = 6.2; // tighter lattice for genuinely dense beach forests & lush dread swamps!

		for ( let gz = 0; gz < MACRO_CELL - 1e-4; gz += STEP ) {

			for ( let gx = 0; gx < MACRO_CELL - 1e-4; gx += STEP ) {

				const rx = gx + rand() * STEP;
				const rz = gz + rand() * STEP;
				const vx = vx0 + rx, vz = vz0 + rz;

				if ( this.spawnVirtual && Math.hypot( vx - this.spawnVirtual.x, vz - this.spawnVirtual.z ) < 5.5 ) continue;

				const s = this._sampleSite( vx, vz, true );
				if ( ! s ) continue;

				const grove = 0.5 + 0.88 * this._noiseA.fbm( vx * 0.0055, vz * 0.0055, 3 );
				const clearing = 0.5 + 0.88 * this._noiseB.fbm( vx * 0.013 + 7.1, vz * 0.013 - 4.3, 2 );
				const clump = 0.5 + 0.88 * this._noiseC.fbm( vx * 0.022 - 4.2, vz * 0.022 + 8.7, 2 );

				// ================================================================
				// HABITAT 1: DREAD SWAMP / BAYOU WETLANDS (Image 1 "STILLWATER"!)
				// ================================================================
				if ( s.swamp > 0.18 && s.h < 4.5 && s.h > - 1.15 ) {

					// Keep navigable sloughs & central boat channels strictly open!
					if ( s.nav === 1 || ( s.inInlandWater && s.h < - 0.95 ) ) continue;

					// Also check a small 4m radius around navigable water so tall trees frame channels gracefully without blocking boats
					const swampStr = sstep( 0.18, 0.52, s.swamp );
					const inShallows = s.h < 0.18;
					const onHummock = s.h >= 0.12 && s.h < 2.2;

					// Bald Cypress: towering ancient dark-emerald swamp giant draped in swaying Spanish moss!
					const pCypress = ( inShallows ? 0.28 : onHummock ? 0.34 : 0.22 ) * swampStr * ( 0.65 + 0.65 * clump ) * qDensity;
					// Red Mangrove: dense brooding interlocking stilt-root canopy standing in blackwater shallows!
					const pMangrove = ( inShallows ? 0.38 : onHummock ? 0.30 : 0.14 ) * swampStr * ( 0.60 + 0.70 * grove ) * qDensity;
					// Dread Swamp Dead Snags: haunting skeletal trees standing in eerie pockets
					const pSnag = ( inShallows ? 0.072 : 0.05 ) * swampStr * sstep( 0.36, 0.78, 1 - clump ) * qDensity;
					// Dark Giant Tree Ferns on mossy swamp hummocks & humid wetland borders
					const pSwampTF = ( onHummock ? 0.16 : s.h >= 0.4 ? 0.20 : 0 ) * swampStr * qDensity;

					const roll = rand();
					if ( roll < pCypress ) {

						const variant = ( rand() * 3 ) | 0;
						const scale = 0.82 + rand() * 0.60;
						const scaleY = scale * ( 0.94 + rand() * 0.26 );
						this._euler.set( ( rand() - 0.5 ) * 0.05, rand() * TAU, ( rand() - 0.5 ) * 0.05 );
						this._quat.setFromEuler( this._euler );
						leanTree( s.grid.world, 'cypress', s.lx, s.lz, this._quat );
						const tc = this._tint( 0.34 + rand() * 0.06, 0.30 + rand() * 0.14, 0.44 + rand() * 0.14 );
						const yRoot = Math.max( s.h - 0.18, - 0.92 );
						const dreadMood = 0.76 + rand() * 0.18 - swampStr * 0.12;
						this._pushRec( out[ 'cyp' + variant ], rx, yRoot, rz, scaleY, scale, this._quat, tc.r, tc.g, tc.b, dreadMood );

						// Drape gossamer Spanish Moss curtains under mature Bald Cypress boughs!
						if ( rand() < 0.86 ) {

							const mv = rand() < 0.5 ? 0 : 1;
							const mossH = yRoot + ( 7.8 + rand() * 4.4 ) * scaleY;
							const mc = this._tint( 0.26 + rand() * 0.05, 0.14, 0.62 + rand() * 0.14 );
							this._pushRec( out[ 'moss' + mv ], rx, mossH, rz, scale * ( 0.88 + rand() * 0.42 ), scale * 1.18, this._quat, mc.r, mc.g, mc.b, 0.82 );

						}
						any = true;
						continue;

					} else if ( roll < pCypress + pMangrove ) {

						const variant = ( rand() * 3 ) | 0;
						const scale = 0.78 + rand() * 0.58;
						const scaleY = scale * ( 0.88 + rand() * 0.26 );
						this._euler.set( ( rand() - 0.5 ) * 0.08, rand() * TAU, ( rand() - 0.5 ) * 0.08 );
						this._quat.setFromEuler( this._euler );
						leanTree( s.grid.world, 'mangrove', s.lx, s.lz, this._quat );
						const tc = this._tint( 0.35 + rand() * 0.06, 0.32 + rand() * 0.14, 0.42 + rand() * 0.14 );
						const yRoot = Math.max( s.h - 0.12, - 0.85 );
						const dreadMood = 0.72 + rand() * 0.18 - swampStr * 0.12;
						this._pushRec( out[ 'mg' + variant ], rx, yRoot, rz, scaleY, scale, this._quat, tc.r, tc.g, tc.b, dreadMood );

						// Draped Spanish moss festoon on ancient swamp mangroves
						if ( rand() < 0.45 ) {

							const mv = rand() < 0.5 ? 0 : 1;
							const mossH = yRoot + ( 4.8 + rand() * 2.2 ) * scaleY;
							const mc = this._tint( 0.26, 0.14, 0.68 );
							this._pushRec( out[ 'moss' + mv ], rx, mossH, rz, scale * 0.74, scale * 0.96, this._quat, mc.r, mc.g, mc.b, 0.80 );

						}
						any = true;
						continue;

					} else if ( roll < pCypress + pMangrove + pSnag ) {

						const variant = rand() < 0.5 ? 0 : 1;
						const scale = 0.80 + rand() * 0.64;
						this._euler.set( ( rand() - 0.5 ) * 0.12, rand() * TAU, ( rand() - 0.5 ) * 0.12 );
						this._quat.setFromEuler( this._euler );
						const tc = this._tint( 0.11, 0.08, 0.72 + rand() * 0.16 );
						this._pushRec( out[ 'snag' + variant ], rx, Math.max( s.h - 0.15, - 0.88 ), rz, scale, scale, this._quat, tc.r, tc.g, tc.b, 0.76 );
						any = true;
						continue;

					} else if ( roll < pCypress + pMangrove + pSnag + pSwampTF ) {

						const variant = ( rand() * 3 ) | 0;
						const scale = 0.74 + rand() * 0.54;
						this._euler.set( ( rand() - 0.5 ) * 0.06, rand() * TAU, ( rand() - 0.5 ) * 0.06 );
						this._quat.setFromEuler( this._euler );
						leanTree( s.grid.world, 'treefern', s.lx, s.lz, this._quat );
						const tc = this._tint( 0.34 + rand() * 0.05, 0.32, 0.42 + rand() * 0.14 );
						this._pushRec( out[ 'tf' + variant ], rx, s.h - 0.15, rz, scale, scale, this._quat, tc.r, tc.g, tc.b, 0.56 );
						any = true;
						continue;

					}

				}

				// Below waterline outside wetlands -> skip land canopy
				if ( s.h < 0.22 || s.inInlandWater ) continue;

				// ================================================================
				// HABITAT 2: ESTUARINE COASTAL MANGROVE FRINGE (River mouths & sheltered lagoons)
				// ================================================================
				if ( s.body === 6 || ( s.fresh > 0.35 && s.seaDist < 120 && s.h < 2.2 ) ) {

					if ( rand() < 0.32 * qDensity ) {

						const variant = ( rand() * 3 ) | 0;
						const scale = 0.72 + rand() * 0.48;
						this._euler.set( ( rand() - 0.5 ) * 0.08, rand() * TAU, ( rand() - 0.5 ) * 0.08 );
						this._quat.setFromEuler( this._euler );
						leanTree( s.grid.world, 'mangrove', s.lx, s.lz, this._quat );
						const tc = this._tint( 0.28 + rand() * 0.04, 0.22, 0.64 + rand() * 0.16 );
						this._pushRec( out[ 'mg' + variant ], rx, s.h - 0.15, rz, scale, scale, this._quat, tc.r, tc.g, tc.b );
						any = true;
						continue;

					}

				}

				// ================================================================
				// HABITAT 3: DENSE BEACH TROPICAL FOREST, WOODLAND CREEKS & UPLAND RAINFOREST
				// ================================================================
				const inBeachForest = sstep( 1.05, 2.3, s.h ) * ( 1 - sstep( 55, 165, s.seaDist ) ) * ( 1 - sstep( 0.44, 0.68, s.slope ) );
				const inBackBeach = sstep( 1.0, 2.1, s.h ) * ( 1 - sstep( 26, 75, s.seaDist ) ) * ( 1 - sstep( 0.40, 0.64, s.slope ) );

				// 1) Coconut Palms: LUSH, DENSE coastal beach groves leaning seawards + sunny lagoon & hill stands!
				const coastPalm = inBackBeach * ( 0.55 + 0.45 * sstep( 0.20, 0.66, clump ) );
				const lakePalm = s.fresh * sstep( 0.35, 1.4, s.h ) * ( 1 - sstep( 18, 45, s.h ) ) * ( 1 - sstep( 0.36, 0.58, s.slope ) ) * 0.42;
				const inlandPalm = sstep( 2.2, 7.0, s.h ) * ( 1 - sstep( 90, 170, s.h ) ) * ( 1 - sstep( 0.5, 0.85, s.slope ) ) * sstep( 0.26, 0.66, grove ) * 0.30;
				const pPalm = Math.max( coastPalm * 0.56, inBeachForest * 0.34, lakePalm, inlandPalm ) * qDensity;

				// 2) Tropical Broadleaf Canopy: DENSE coastal tropical jungle wall right behind beaches + riverside woodland (Image 6) + lush upland rainforest!
				const beachCanopy = inBeachForest * sstep( 1.85, 3.6, s.h ) * ( 0.44 + 0.42 * sstep( 0.24, 0.68, grove ) );
				const uplandForest = sstep( 6.0, 18.0, s.h ) * ( 1 - sstep( 185, 290, s.h ) ) * sstep( 0.30, 0.68, grove ) * sstep( 0.22, 0.62, clearing ) * 0.48;
				// continuous lowland + hillside rainforest: no bare lawns between the beach jungle
				// and the mountains; thins (never vanishes) in clearings, climbs steep slopes
				const hillForest = sstep( 2.3, 6.0, s.h ) * ( 1 - sstep( 200, 300, s.h ) ) * ( 0.42 + 0.58 * sstep( 0.18, 0.66, grove ) ) * ( 0.45 + 0.55 * sstep( 0.16, 0.58, clearing ) ) * 0.40 * ( 1 - Math.min( s.swamp * 3, 1 ) );
				const creekWoodland = s.fresh * sstep( 0.45, 2.2, s.h ) * ( 1 - sstep( 0.42, 0.65, s.slope ) ) * 0.46;
				const pBroad = Math.max( beachCanopy * 0.46, uplandForest, creekWoodland, hillForest ) * ( 1 - sstep( 0.68, 1.0, s.slope ) ) * qDensity;

				// 3) Giant Tropical Banana / Heliconia Fans: packing the mid-story right behind the white sand beach & along creeks (Image 3!)
				const beachBanana = inBeachForest * sstep( 1.35, 2.8, s.h ) * ( 1 - sstep( 18, 42, s.h ) ) * ( 0.45 + 0.55 * sstep( 0.28, 0.72, clump ) );
				const humidBanana = Math.max( s.fresh * 0.72, sstep( 5, 22, s.h ) * sstep( 0.45, 0.78, grove ) * 0.55 ) * ( 1 - sstep( 65, 115, s.h ) );
				const pBanana = Math.max( beachBanana * 0.36, humidBanana * 0.24 ) * ( 1 - sstep( 0.55, 0.85, s.slope ) ) * qDensity;

				// 4) Giant Tree Ferns: humid valleys, river/creek canyons, shadowed jungle hillsides
				const humidTF = Math.max( s.fresh * 0.90, inBeachForest * 0.45, sstep( 10, 32, s.h ) * sstep( 0.40, 0.74, grove ) * 0.75 );
				const pTreeFern = Math.max( humidTF, sstep( 3, 12, s.h ) * sstep( 0.3, 0.7, clump ) * 0.55 ) * sstep( 0.4, 1.8, s.h ) * ( 1 - sstep( 140, 230, s.h ) ) * ( 1 - sstep( 0.62, 0.95, s.slope ) ) * 0.24 * qDensity;

				const roll = rand();
				if ( roll < pPalm ) {

					const variant = ( rand() * 4 ) | 0;
					const leanInfo = this.palmLeans[ variant ];
					const seaYaw = Math.atan2( - s.dirZ, - s.dirX ) + ( rand() - 0.5 ) * 1.25;
					const scale = 0.80 + rand() * 0.56;
					this._euler.set( ( rand() - 0.5 ) * 0.08, leanInfo.a - seaYaw, ( rand() - 0.5 ) * 0.08 );
					this._quat.setFromEuler( this._euler );
					leanTree( s.grid.world, 'palm', s.lx, s.lz, this._quat );
					const tc = this._tint( 0.24 + rand() * 0.04, 0.14 + rand() * 0.10, 0.90 + rand() * 0.16 );
					this._pushRec( out[ 'palm' + variant ], rx, s.h - 0.20, rz, scale * ( 0.86 + rand() * 0.28 ), scale, this._quat, tc.r, tc.g, tc.b );
					any = true;

				} else if ( roll < pPalm + pBroad ) {

					const variant = ( rand() * 3 ) | 0;
					const scale = 0.74 + Math.pow( rand(), 0.82 ) * 0.72;
					this._euler.set( ( rand() - 0.5 ) * 0.06, rand() * TAU, ( rand() - 0.5 ) * 0.06 );
					this._quat.setFromEuler( this._euler );
					leanTree( s.grid.world, 'broadleaf', s.lx, s.lz, this._quat );
					const tc = this._tint( 0.25 + rand() * 0.06, 0.14 + rand() * 0.14, 0.84 + rand() * 0.20 );
					this._pushRec( out[ 'bl' + variant ], rx, s.h - 0.24, rz, scale * ( 0.86 + rand() * 0.26 ), scale, this._quat, tc.r, tc.g, tc.b );
					any = true;

				} else if ( roll < pPalm + pBroad + pBanana ) {

					const variant = ( rand() * 3 ) | 0;
					const scale = 0.78 + rand() * 0.62;
					this._euler.set( ( rand() - 0.5 ) * 0.08, rand() * TAU, ( rand() - 0.5 ) * 0.08 );
					this._quat.setFromEuler( this._euler );
					leanTree( s.grid.world, 'banana', s.lx, s.lz, this._quat );
					const tc = this._tint( 0.26 + rand() * 0.04, 0.16, 0.88 + rand() * 0.16 );
					this._pushRec( out[ 'ban' + variant ], rx, s.h - 0.14, rz, scale * ( 0.88 + rand() * 0.26 ), scale, this._quat, tc.r, tc.g, tc.b );
					any = true;

				} else if ( roll < pPalm + pBroad + pBanana + pTreeFern ) {

					const variant = ( rand() * 3 ) | 0;
					const scale = 0.72 + rand() * 0.56;
					this._euler.set( ( rand() - 0.5 ) * 0.06, rand() * TAU, ( rand() - 0.5 ) * 0.06 );
					this._quat.setFromEuler( this._euler );
					leanTree( s.grid.world, 'treefern', s.lx, s.lz, this._quat );
					const tc = this._tint( 0.25 + rand() * 0.04, 0.14, 0.88 + rand() * 0.16 );
					this._pushRec( out[ 'tf' + variant ], rx, s.h - 0.16, rz, scale * ( 0.88 + rand() * 0.24 ), scale, this._quat, tc.r, tc.g, tc.b );
					any = true;

				}

			}

		}

		if ( ! any ) return { empty: true };
		const packed = { empty: false };
		for ( const k in out ) packed[ k ] = out[ k ].length ? new Float32Array( out[ k ] ) : null;
		return packed;

	}

	_generateMicroCell( cx, cz ) {

		const rand = mulberry32( hashCell( cx, cz, 0x5c3d ) );
		const vx0 = cx * MICRO_CELL, vz0 = cz * MICRO_CELL;
		const qDensity = this.tier.density;

		let hasSite = false;
		for ( const [ ox, oz ] of [ [ 0.5, 0.5 ], [ 0.15, 0.15 ], [ 0.85, 0.15 ], [ 0.15, 0.85 ], [ 0.85, 0.85 ] ] ) {

			if ( this.data.worldHeightAt( vx0 + ox * MICRO_CELL, vz0 + oz * MICRO_CELL ) > - 2.2 ) {

				hasSite = true;
				break;

			}

		}
		if ( ! hasSite ) return { empty: true };

		const out = {
			shrub0: [], shrub1: [], shrub2: [],
			fern0: [], fern1: [], fern2: [],
			sedge0: [], sedge1: [],
			reed0: [], reed1: [],
			lily0: [], lily1: [],
			calamites0: [], calamites1: [],
			knees0: [], knees1: [],
			log0: [], log1: [],
			boulder0: [], boulder1: [], boulder2: [],
			coconut0: [],
		};
		let any = false;
		const STEP = 2.45;

		for ( let gz = 0; gz < MICRO_CELL - 1e-4; gz += STEP ) {

			for ( let gx = 0; gx < MICRO_CELL - 1e-4; gx += STEP ) {

				const rx = gx + rand() * STEP;
				const rz = gz + rand() * STEP;
				const vx = vx0 + rx, vz = vz0 + rz;

				const s = this._sampleSite( vx, vz, true );
				if ( ! s ) continue;

				const patch = 0.5 + 0.88 * this._noiseA.fbm( vx * 0.024 - 3.7, vz * 0.024 + 5.9, 2 );
				const micro = 0.5 + 0.88 * this._noiseB.fbm( vx * 0.055 + 1.9, vz * 0.055 - 8.2, 2 );
				const wetBank = Math.max( s.fresh, s.swamp );

				// ================================================================
				// A. AQUATIC & SEMI-AQUATIC SWAMP / LAKE / RIVER WATER PROPS
				// ================================================================
				if ( s.inInlandWater ) {

					if ( s.nav === 1 ) continue; // never clutter open navigable boat sloughs!
					const roll = rand();

					// 1) Floating Lily Pad & Lotus Carpets in calm shallow swamp pools & quiet lake coves (Image 1!)
					if ( s.h < - 0.12 && s.h > - 2.45 && s.flow < 0.24 && patch > 0.44 ) {

						const pLily = ( s.swamp > 0.22 ? 0.34 : 0.16 ) * qDensity;
						if ( roll < pLily ) {

							const v = rand() < 0.5 ? 0 : 1;
							const sc = 0.78 + rand() * 0.68;
							this._euler.set( 0, rand() * TAU, 0 );
							this._quat.setFromEuler( this._euler );
							const tc = this._tint( 0.24 + rand() * 0.05, 0.14, 0.90 + rand() * 0.16 );
							// Anchor right on the water surface (y = 0)
							this._pushRec( out[ 'lily' + v ], rx, 0.0, rz, 1.0, sc, this._quat, tc.r, tc.g, tc.b );
							any = true;
							continue;

						}

					}

					// 2) Shallow emergent marsh cattails & reeds (-0.68m .. +0.08m)
					if ( s.h > - 0.68 && s.flow < 0.32 && patch > 0.36 ) {

						const pReed = ( s.swamp > 0.22 ? 0.42 : 0.24 ) * qDensity;
						if ( roll < pReed ) {

							const v = rand() < 0.5 ? 0 : 1;
							const sc = 0.82 + rand() * 0.65;
							this._euler.set( ( rand() - 0.5 ) * 0.06, rand() * TAU, ( rand() - 0.5 ) * 0.06 );
							this._quat.setFromEuler( this._euler );
							const inSw = s.swamp > 0.22;
							const tc = this._tint( inSw ? 0.30 + rand() * 0.05 : 0.22 + rand() * 0.05, inSw ? 0.24 : 0.12, 0.86 + rand() * 0.14 );
							this._pushRec( out[ 'reed' + v ], rx, s.h - 0.04, rz, sc * ( 0.9 + rand() * 0.25 ), sc, this._quat, tc.r, tc.g, tc.b, inSw ? 0.64 : 1.0 );
							any = true;
							continue;

