// Looks at the watercolour plants without a GPU: prints the triangle count of every model and paints
// pixel-accurate previews mirroring WatercolorMaterial.js (both opaque geometry AND view-aligned
// WatercolorAtlas brush-dab canopies & hanging Spanish moss curtains).
//
//   node tools/flora-check.mjs [out.png] [sunAzimuthDeg] [sunElevationDeg] [sheet|bush|meadow|swamp|beach]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { deflateSync } from 'node:zlib';
import { SPECIES, buildModel, buildGrassTuft, buildWildflowerTuft } from '../src/isle/vegetation/WatercolorGeometry.js';
import { buildWatercolorAtlasData, ATLAS_SIZE } from '../src/isle/vegetation/WatercolorAtlas.js';
import { mulberry32 } from '../src/isle/vegetation/FloraUtil.js';

const out = process.argv[ 2 ] || 'artifacts/flora-preview.png';
const az = ( Number( process.argv[ 3 ] ?? 215 ) * Math.PI ) / 180, el = ( Number( process.argv[ 4 ] ?? 42 ) * Math.PI ) / 180;
const scene = process.argv[ 5 ] || 'sheet';

const atlas = buildWatercolorAtlasData();
function sampleAtlas( u, v ) {

	const fx = Math.max( 0, Math.min( ATLAS_SIZE - 1.001, u * ATLAS_SIZE - 0.5 ) );
	const fy = Math.max( 0, Math.min( ATLAS_SIZE - 1.001, v * ATLAS_SIZE - 0.5 ) );
	const x0 = fx | 0, y0 = fy | 0;
	const tx = fx - x0, ty = fy - y0;
	const k00 = ( y0 * ATLAS_SIZE + x0 ) * 4;
	const k10 = k00 + 4;
	const k01 = k00 + ATLAS_SIZE * 4;
	const k11 = k01 + 4;
	const out4 = [ 0, 0, 0, 0 ];
	for ( let c = 0; c < 4; c ++ ) {

		const a = atlas[ k00 + c ] + ( atlas[ k10 + c ] - atlas[ k00 + c ] ) * tx;
		const b = atlas[ k01 + c ] + ( atlas[ k11 + c ] - atlas[ k01 + c ] ) * tx;
		out4[ c ] = ( a + ( b - a ) * ty ) / 255;

	}
	return out4;

}

// ---- budget printout
for ( const k in SPECIES ) {

	const sp = SPECIES[ k ];
	const row = [];
	for ( let l = 0; l < sp.lods; l ++ ) {

		row.push( sp.seeds.map( ( _, v ) => {

			const m = buildModel( k, v, l );
			return ( m.tris || 0 ) + ( m.leaves ? m.leaves.tris : 0 );

		} ).join( '/' ) );

	}
	console.log( k.padEnd( 10 ), row.join( '  |  ' ) );

}
console.log( 'grass tuft'.padEnd( 10 ), buildGrassTuft( 0 ).tris, ' | ', buildGrassTuft( 1 ).tris );
console.log( 'flower'.padEnd( 10 ), buildWildflowerTuft( 29 ).tris );

// ---- camera & backdrop
const W = scene === 'bush' ? 960 : 1440;
const H = scene === 'bush' ? 900 : 820;
const col = new Float32Array( W * H * 3 ), zb = new Float32Array( W * H ).fill( Infinity );
const L = [ Math.cos( el ) * Math.cos( az ), Math.sin( el ), Math.cos( el ) * Math.sin( az ) ];
const SUN = scene === 'swamp' ? [ 2.6, 2.55, 2.25 ] : [ 3.3, 3.0, 2.55 ];
const SKY = scene === 'swamp' ? [ 0.14, 0.21, 0.25 ] : [ 0.20, 0.30, 0.50 ];
const HOR = scene === 'swamp' ? [ 0.28, 0.36, 0.36 ] : [ 0.44, 0.48, 0.52 ];

const sub = ( a, b ) => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const nrm = ( a ) => {

	const l = Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] ) || 1;
	return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ];

};
const sstep = ( a, b, x ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};
const cam = scene === 'sheet'
	? { eye: [ 0, 14, 68 ], at: [ 0, 4.8, 4 ], fov: 44 }
	: scene === 'bush'
		? { eye: [ 0.2, 2.6, 4.0 ], at: [ 0, 0.9, 0 ], fov: 42 }
		: scene === 'meadow'
			? { eye: [ 0.5, 1.55, 14.5 ], at: [ 0, 1.6, - 4 ], fov: 50 }
			: { eye: [ 3, 2.4, 21 ], at: [ 0, 3.6, 0 ], fov: 52 };

const fwd = nrm( sub( cam.at, cam.eye ) );
const right = nrm( cross( fwd, [ 0, 1, 0 ] ) );
const up = cross( right, fwd );
const toCam = [ - fwd[ 0 ], - fwd[ 1 ], - fwd[ 2 ] ];
const focal = ( H / 2 ) / Math.tan( ( cam.fov * Math.PI ) / 360 );
function project( p ) {

	const d = sub( p, cam.eye );
	const z = dot( d, fwd );
	return [ W / 2 + ( dot( d, right ) / z ) * focal, H / 2 - ( dot( d, up ) / z ) * focal, z ];

}

const ground = scene === 'beach' ? [ 0.55, 0.44, 0.24 ] : scene === 'swamp' ? [ 0.032, 0.068, 0.030 ] : [ 0.075, 0.145, 0.028 ];
for ( let y = 0; y < H; y ++ ) {

	for ( let x = 0; x < W; x ++ ) {

		const dir = nrm( [ fwd[ 0 ] + right[ 0 ] * ( x - W / 2 ) / focal + up[ 0 ] * ( H / 2 - y ) / focal, fwd[ 1 ] + right[ 1 ] * ( x - W / 2 ) / focal + up[ 1 ] * ( H / 2 - y ) / focal, fwd[ 2 ] + right[ 2 ] * ( x - W / 2 ) / focal + up[ 2 ] * ( H / 2 - y ) / focal ] );
		const o = ( y * W + x ) * 3;
		if ( scene === 'bush' ) {

			// dark painterly studio backdrop like reference Images 1 & 2!
			col[ o ] = 0.015; col[ o + 1 ] = 0.025; col[ o + 2 ] = 0.018;

		} else if ( dir[ 1 ] >= 0 ) {

			const t = Math.pow( 1 - dir[ 1 ], 2.8 );
			if ( scene === 'swamp' ) {

				col[ o ] = 0.10 + 0.24 * t; col[ o + 1 ] = 0.18 + 0.28 * t; col[ o + 2 ] = 0.20 + 0.24 * t;

			} else {

				col[ o ] = 0.24 + 0.50 * t; col[ o + 1 ] = 0.45 + 0.40 * t; col[ o + 2 ] = 0.86 + 0.10 * t;

			}

		} else {

			const tt = - cam.eye[ 1 ] / dir[ 1 ];
			const gx = cam.eye[ 0 ] + dir[ 0 ] * tt, gz = cam.eye[ 2 ] + dir[ 2 ] * tt;
			const patch = 0.88 + 0.16 * Math.sin( gx * 0.28 + Math.sin( gz * 0.22 ) * 2 ) * Math.sin( gz * 0.25 );
			const lit = L[ 1 ] * 0.66;
			for ( let c = 0; c < 3; c ++ ) col[ o + c ] = ground[ c ] * patch * ( SKY[ c ] + SUN[ c ] / Math.PI * lit );

		}

	}

}

const shadowMask = new Uint8Array( W * H );
function raster( P, fn ) {

	const minX = Math.max( 0, Math.floor( Math.min( P[ 0 ][ 0 ], P[ 1 ][ 0 ], P[ 2 ][ 0 ] ) ) );
	const maxX = Math.min( W - 1, Math.ceil( Math.max( P[ 0 ][ 0 ], P[ 1 ][ 0 ], P[ 2 ][ 0 ] ) ) );
	const minY = Math.max( 0, Math.floor( Math.min( P[ 0 ][ 1 ], P[ 1 ][ 1 ], P[ 2 ][ 1 ] ) ) );
	const maxY = Math.min( H - 1, Math.ceil( Math.max( P[ 0 ][ 1 ], P[ 1 ][ 1 ], P[ 2 ][ 1 ] ) ) );
	const area = ( P[ 1 ][ 0 ] - P[ 0 ][ 0 ] ) * ( P[ 2 ][ 1 ] - P[ 0 ][ 1 ] ) - ( P[ 2 ][ 0 ] - P[ 0 ][ 0 ] ) * ( P[ 1 ][ 1 ] - P[ 0 ][ 1 ] );
	if ( Math.abs( area ) < 1e-9 ) return;
	for ( let y = minY; y <= maxY; y ++ ) {

		for ( let x = minX; x <= maxX; x ++ ) {

			const px = x + 0.5, py = y + 0.5;
			const w0 = ( ( P[ 1 ][ 0 ] - px ) * ( P[ 2 ][ 1 ] - py ) - ( P[ 2 ][ 0 ] - px ) * ( P[ 1 ][ 1 ] - py ) ) / area;
			const w1 = ( ( P[ 2 ][ 0 ] - px ) * ( P[ 0 ][ 1 ] - py ) - ( P[ 0 ][ 0 ] - px ) * ( P[ 2 ][ 1 ] - py ) ) / area;
			const w2 = 1 - w0 - w1;
			if ( w0 < 0 || w1 < 0 || w2 < 0 ) continue;
			fn( x, y, w0, w1, w2 );

		}

	}

}

// ---- scene assembly: [ species, variant, lod, x, y, z, scale, yaw, tint ]
const items = [];
if ( scene === 'bush' ) {

	items.push( [ 'shrub', 1, 0, 0, 0, 0, 1.45, 0.6, [ 1, 1, 1 ] ] );

} else if ( scene === 'sheet' ) {

	const trees = [ [ 'palm', 0 ], [ 'palm', 1 ], [ 'bl', 0 ], [ 'bl', 1 ], [ 'bl', 2 ], [ 'mg', 0 ], [ 'mg', 1 ], [ 'cyp', 0 ], [ 'moss', 0 ], [ 'tf', 0 ], [ 'tf', 1 ], [ 'ban', 0 ], [ 'snag', 0 ] ];
	trees.forEach( ( [ k, v ], i ) => items.push( [ k, v, 0, - 35 + i * 5.8, k === 'moss' ? 8.5 : 0, - 6 - ( i % 2 ) * 2, 1, i * 1.3 ] ) );
	trees.forEach( ( [ k, v ], i ) => items.push( [ k, v, 1, - 33 + i * 5.4, k === 'moss' ? 5.5 : 0, 7, 0.55, i * 1.3 ] ) );
	trees.forEach( ( [ k, v ], i ) => items.push( [ k, v, 2, - 28 + i * 4.7, k === 'moss' ? 4.0 : 0, 15, 0.42, i * 1.3 ] ) );
	const small = [ [ 'shrub', 0 ], [ 'shrub', 1 ], [ 'shrub', 2 ], [ 'fern', 0 ], [ 'fern', 1 ], [ 'fern', 2 ], [ 'sedge', 0 ], [ 'sedge', 1 ], [ 'reed', 0 ], [ 'lily', 0 ], [ 'lily', 1 ], [ 'calamites', 0 ], [ 'knees', 0 ], [ 'log', 0 ], [ 'boulder', 0 ], [ 'boulder', 1 ], [ 'coconut', 0 ] ];
	small.forEach( ( [ k, v ], i ) => items.push( [ k, v, 0, - 16.5 + i * 2.05, 0, 24, 1, i * 0.9 ] ) );
	small.slice( 0, 11 ).forEach( ( [ k, v ], i ) => items.push( [ k, v, 1, - 10 + i * 1.9, 0, 29, 1, i * 0.9 ] ) );
	for ( let i = 0; i < 24; i ++ ) items.push( [ i % 5 === 0 ? 'flower' : 'grass', 0, i < 16 ? 0 : 1, - 9 + i * 0.78, 0, 34, 0.75 + 0.25 * Math.sin( i ), i * 2.1, [ 0.075, 0.145, 0.026 ] ] );

} else if ( scene === 'meadow' ) {

	const rand = mulberry32( 8811 );
	// Background painterly broadleaf trees & watercolor bushes framing a dense sunlit wildflower meadow!
	for ( let i = 0; i < 10; i ++ ) {

		const x = - 18 + i * 4.0 + ( rand() - 0.5 ) * 2.2;
		const z = - 16 + ( rand() - 0.5 ) * 9;
		items.push( [ i % 4 === 0 ? 'palm' : 'bl', i % 3, z > - 12 ? 0 : 1, x, 0, z, 0.85 + rand() * 0.35, rand() * 6.28 ] );

	}
	for ( let i = 0; i < 22; i ++ ) {

		const x = - 14 + rand() * 28;
		const z = - 9 + rand() * 14;
		if ( Math.abs( x ) < 3.6 && z > 2 ) continue;
		items.push( [ i % 3 === 0 ? 'fern' : 'shrub', i % 3, 0, x, 0, z, 0.72 + rand() * 0.62, rand() * 6.28 ] );

	}
	// Dense overlapping velvety grass carpet (0.52m spacing!) + clustered cream meadow daisies!
	for ( let gz = - 6; gz <= 13; gz += 0.52 ) {

		for ( let gx = - 12; gx <= 12; gx += 0.52 ) {

			const x = gx + ( rand() - 0.5 ) * 0.42;
			const z = gz + ( rand() - 0.5 ) * 0.42;
			if ( z > 13.6 ) continue;
			const patch = 0.5 + 0.5 * Math.sin( x * 0.32 + Math.sin( z * 0.25 ) * 1.6 );
			const gCol = [ 0.055 + 0.045 * patch, 0.125 + 0.055 * patch, 0.022 + 0.012 * patch ];
			const flowerPatch = ( Math.sin( x * 0.55 + 1.2 ) * Math.cos( z * 0.55 - 0.8 ) ) > 0.35 && x < 1.2 && z > 4.5 && rand() < 0.42;
			const sc = 0.62 + 0.38 * rand();
			items.push( [ flowerPatch ? 'flower' : 'grass', 0, z > 1 ? 0 : 1, x, 0, z, sc, rand() * 6.28, gCol ] );

		}

	}

} else {

	// Dread swamp or beach grove
	const rand = mulberry32( scene === 'beach' ? 77 : 4242 );
	const pick = scene === 'beach' ? [ 'palm', 'palm', 'palm', 'bl', 'ban' ] : [ 'cyp', 'mg', 'cyp', 'mg', 'snag', 'cyp', 'mg' ];
	for ( let i = 0; i < 28; i ++ ) {

		const k = pick[ ( rand() * pick.length ) | 0 ], z = - 26 + rand() * 34, x = ( rand() - 0.5 ) * ( 46 - z * 0.5 );
		if ( Math.hypot( x - cam.eye[ 0 ], z - cam.eye[ 2 ] ) < 8.5 ) continue;
		const sc = 0.82 + rand() * 0.46;
		const tint = scene === 'swamp' ? [ 0.72, 0.84, 0.78 ] : [ 1, 1, 1 ];
		items.push( [ k, ( rand() * 3 ) | 0, z > 2 ? 0 : 1, x, 0, z, sc, rand() * 6.28, tint ] );
		if ( scene === 'swamp' && k === 'cyp' ) {

			items.push( [ 'moss', i % 2, z > 2 ? 0 : 1, x, 9.2 * sc, z, sc, rand() * 6.28, [ 0.80, 0.88, 0.80 ] ] );

		}

	}
	const und = scene === 'beach' ? [ 'sedge', 'shrub', 'sedge', 'coconut', 'boulder' ] : [ 'reed', 'reed', 'knees', 'fern', 'lily', 'calamites', 'shrub' ];
	for ( let i = 0; i < 160; i ++ ) {

		const k = und[ ( rand() * und.length ) | 0 ], z = - 14 + rand() * 32, x = ( rand() - 0.5 ) * ( 40 - z * 0.7 );
		const tint = scene === 'swamp' && ( k === 'shrub' || k === 'fern' || k === 'reed' ) ? [ 0.66, 0.78, 0.70 ] : [ 1, 1, 1 ];
		const v = k === 'shrub' && scene === 'swamp' ? 2 : ( rand() * 3 ) | 0;
		items.push( [ k, v, z > 4 ? 0 : 1, x, 0, z, 0.72 + rand() * 0.65, rand() * 6.28, tint ] );

	}
	for ( let i = 0; i < 1200; i ++ ) {

		const z = - 4 + rand() * 23, x = ( rand() - 0.5 ) * ( 34 - z * 0.8 );
		const g = scene === 'beach' ? [ 0.2, 0.2, 0.07 ] : [ 0.022 + 0.018 * rand(), 0.056 + 0.032 * rand(), 0.018 ];
		items.push( [ 'grass', 0, z > 6 ? 0 : 1, x, 0, z, 0.55 + 0.45 * rand(), rand() * 6.28, g ] );

	}

}

const opaqueTris = [];
const leafTris = [];
const hRight = nrm( [ right[ 0 ], 0, right[ 2 ] ] );

for ( const [ k, v, lod, x, y, z, sc, yaw, tint ] of items ) {

	const g = k === 'grass' ? buildGrassTuft( lod ) : k === 'flower' ? buildWildflowerTuft( 29 ) : buildModel( k, v, lod );
	const cy = Math.cos( yaw ), sy = Math.sin( yaw );
	const rndI = ( Math.sin( x * 12.9898 + z * 78.233 ) * 43758.5453 ) % 1;
	const t = tint || [ 1, 1, 1 ];

	if ( g.tris > 0 ) {

		const WP = [], WN = [], WC = [], MX = [];
		for ( let i = 0; i < g.n; i ++ ) {

			const px = g.pos[ i * 3 ], py = g.pos[ i * 3 + 1 ], pz = g.pos[ i * 3 + 2 ];
			WP.push( [ x + ( px * cy + pz * sy ) * sc, y + py * sc, z + ( - px * sy + pz * cy ) * sc ] );
			const nx = g.nor[ i * 3 ], ny = g.nor[ i * 3 + 1 ], nz = g.nor[ i * 3 + 2 ];
			WN.push( [ nx * cy + nz * sy, ny, - nx * sy + nz * cy ] );
			const code = g.wc[ i * 4 + 1 ], two = code > 1.5 ? 1 : 0, leaf = code - 2 * two;
			const isPetal = leaf >= 0.92 ? 1 : 0;
			const wash = Math.sin( ( px * 1.31 + py * 0.87 + pz * 1.73 ) * 0.85 + rndI * 6.28 ) * ( 1 - 0.65 * isPetal );
			const it = isPetal ? [ 1, 1, 1 ] : t;
			WC.push( [ g.col[ i * 3 ] * it[ 0 ] * ( 1 + 0.065 * wash ), g.col[ i * 3 + 1 ] * it[ 1 ] * ( 1 + 0.02 * wash ), g.col[ i * 3 + 2 ] * it[ 2 ] * ( 1 - 0.08 * wash ) ] );
			MX.push( [ leaf, g.wc[ i * 4 + 2 ], two ] );

		}
		for ( let i = 0; i < g.idx.length; i += 3 ) opaqueTris.push( [ WP, WN, WC, MX, g.idx[ i ], g.idx[ i + 1 ], g.idx[ i + 2 ] ] );

	}

	if ( g.leaves && g.leaves.tris > 0 ) {

		const lf = g.leaves;
		const WP = [], WN = [], WUV = [], WC = [], MX = [];
		for ( let i = 0; i < lf.n; i ++ ) {

			const px = lf.pos[ i * 3 ], py = lf.pos[ i * 3 + 1 ], pz = lf.pos[ i * 3 + 2 ];
			const cxW = x + ( px * cy + pz * sy ) * sc;
			const cyW = y + py * sc;
			const czW = z + ( - px * sy + pz * cy ) * sc;
			const nx = lf.nor[ i * 3 ], ny = lf.nor[ i * 3 + 1 ], nz = lf.nor[ i * 3 + 2 ];
			WN.push( [ nx * cy + nz * sy, ny, - nx * sy + nz * cy ] );
			WUV.push( [ lf.uv[ i * 2 ], lf.uv[ i * 2 + 1 ] ] );

			const modeCode = lf.wc[ i * 4 + 1 ], isMoss = modeCode > 1.5 ? 1 : 0;
			const leafVal = modeCode - 2 * isMoss;
			const ao = lf.wc[ i * 4 + 2 ], phase = lf.wc[ i * 4 + 3 ];
			const cX = lf.card[ i * 4 ], cY = lf.card[ i * 4 + 1 ], cRad = lf.card[ i * 4 + 2 ], cExtra = lf.card[ i * 4 + 3 ];

			let wx, wy, wz;
			if ( isMoss ) {

				const hw = cRad * sc, mLen = cExtra * sc;
				wx = cxW + hRight[ 0 ] * cX * hw;
				wy = cyW + cY * mLen;
				wz = czW + hRight[ 2 ] * cX * hw;

			} else {

				const ca = Math.cos( cExtra ), sa = Math.sin( cExtra );
				const rx = cX * ca - cY * sa, ry = cX * sa + cY * ca;
				const sz = cRad * sc;
				const db = sz * 0.24 * ( ao - 0.38 );
				wx = cxW + right[ 0 ] * rx * sz + up[ 0 ] * ry * sz + toCam[ 0 ] * db;
				wy = cyW + right[ 1 ] * rx * sz + up[ 1 ] * ry * sz + toCam[ 1 ] * db;
				wz = czW + right[ 2 ] * rx * sz + up[ 2 ] * ry * sz + toCam[ 2 ] * db;

			}
			WP.push( [ wx, wy, wz ] );
			const wash = Math.sin( ( px * 1.23 + py * 0.91 + pz * 1.57 ) * 0.8 + rndI * 6.28 + phase * 3.1 );
			WC.push( [ lf.col[ i * 3 ] * t[ 0 ] * ( 1 + 0.075 * wash ), lf.col[ i * 3 + 1 ] * t[ 1 ] * ( 1 + 0.025 * wash ), lf.col[ i * 3 + 2 ] * t[ 2 ] * ( 1 - 0.085 * wash ) ] );
			MX.push( [ leafVal, ao, isMoss ] );

		}
		for ( let i = 0; i < lf.idx.length; i += 3 ) leafTris.push( [ WP, WN, WUV, WC, MX, lf.idx[ i ], lf.idx[ i + 1 ], lf.idx[ i + 2 ] ] );

	}

}

// Ground shadows (skip on studio bush backdrop)
if ( scene !== 'bush' ) {

	for ( const [ WP, , , , a, b, c ] of opaqueTris ) {

		const S = [ a, b, c ].map( ( i ) => {

			const p = WP[ i ], t = Math.max( 0, p[ 1 ] ) / L[ 1 ];
			return project( [ p[ 0 ] - L[ 0 ] * t, 0, p[ 2 ] - L[ 2 ] * t ] );

		} );
		if ( S.some( ( s ) => s[ 2 ] < 0.5 ) ) continue;
		raster( S, ( x, y ) => { shadowMask[ y * W + x ] = 1; } );

	}
	for ( const [ WP, , WUV, , , a, b, c ] of leafTris ) {

		const S = [ a, b, c ].map( ( i ) => {

			const p = WP[ i ], t = Math.max( 0, p[ 1 ] ) / L[ 1 ];
			return project( [ p[ 0 ] - L[ 0 ] * t, 0, p[ 2 ] - L[ 2 ] * t ] );

		} );
		if ( S.some( ( s ) => s[ 2 ] < 0.5 ) ) continue;
		raster( S, ( x, y, w0, w1, w2 ) => {

			const uu = WUV[ a ][ 0 ] * w0 + WUV[ b ][ 0 ] * w1 + WUV[ c ][ 0 ] * w2;
			const vv = WUV[ a ][ 1 ] * w0 + WUV[ b ][ 1 ] * w1 + WUV[ c ][ 1 ] * w2;
			if ( sampleAtlas( uu, vv )[ 3 ] >= 0.42 ) shadowMask[ y * W + x ] = 1;

		} );

	}
	for ( let i = 0; i < W * H; i ++ ) if ( shadowMask[ i ] ) {

		const sh = scene === 'swamp' ? [ 0.34, 0.44, 0.54 ] : [ 0.38, 0.46, 0.62 ];
		for ( let c = 0; c < 3; c ++ ) col[ i * 3 + c ] *= sh[ c ];

	}

}

// Rasterize opaque triangles (trunks, fronds, dense grass, wildflowers, rocks, reeds)
for ( const [ WP, WN, WC, MX, a, b, c ] of opaqueTris ) {

	const S = [ project( WP[ a ] ), project( WP[ b ] ), project( WP[ c ] ) ];
	if ( S.some( ( s ) => s[ 2 ] < 0.25 ) ) continue;
	const fn = cross( sub( WP[ b ], WP[ a ] ), sub( WP[ c ], WP[ a ] ) );
	const front = dot( fn, sub( cam.eye, WP[ a ] ) ) > 0;
	raster( S, ( x, y, w0, w1, w2 ) => {

		const i0 = w0 / S[ 0 ][ 2 ], i1 = w1 / S[ 1 ][ 2 ], i2 = w2 / S[ 2 ][ 2 ], is = i0 + i1 + i2;
		const u = i0 / is, v = i1 / is, w = i2 / is;
		const z = 1 / is;
		const k = y * W + x;
		if ( z >= zb[ k ] ) return;
		zb[ k ] = z;
		const mixv = ( A ) => [ A[ a ][ 0 ] * u + A[ b ][ 0 ] * v + A[ c ][ 0 ] * w, A[ a ][ 1 ] * u + A[ b ][ 1 ] * v + A[ c ][ 1 ] * w, A[ a ][ 2 ] * u + A[ b ][ 2 ] * v + A[ c ][ 2 ] * w ];
		const P = mixv( WP ), base = mixv( WC ), m = mixv( MX );
		let N = nrm( mixv( WN ) );
		if ( m[ 2 ] > 0.5 && ! front ) N = [ - N[ 0 ], - N[ 1 ], - N[ 2 ] ];
		const leaf = m[ 0 ], ao = m[ 1 ];
		const isGrass = leaf >= 0.78 && leaf < 0.92 ? 1 : 0;
		const isPetal = leaf >= 0.92 ? 1 : 0;
		const wob = Math.sin( P[ 0 ] * 1.9 + Math.sin( P[ 2 ] * 1.3 + P[ 1 ] * 0.7 ) * 1.6 ) * Math.sin( P[ 1 ] * 2.3 + P[ 2 ] * 1.1 );
		const ndlRaw = dot( N, L );
		const ndl = ndlRaw + wob * ( isGrass ? 0.035 : 0.07 );
		const grassWrap = sstep( - 0.30, 0.65, ndlRaw );
		const k1 = sstep( 0.01, 0.18, ndl ) * ( 1 - isGrass * 0.82 ) + grassWrap * ( isGrass * 0.82 );
		const k2 = sstep( 0.54, 0.76, ndl );
		const Na = nrm( [ N[ 0 ], N[ 1 ] + ( isGrass ? 1.4 : 0.7 ), N[ 2 ] ] );
		const lum = base[ 0 ] * 0.2126 + base[ 1 ] * 0.7152 + base[ 2 ] * 0.0722;
		const dread = sstep( 0.14, 0.035, lum ) * Math.min( 1, leaf * 2 );
		const lf = Math.min( 1, Math.max( 0, leaf * 2.2 ) );
		const shadeT = [
			( 0.90 - 0.16 * lf ) * ( 1 - dread * 0.7 ) + 0.62 * dread * 0.7,
			( 0.95 - 0.05 * lf ) * ( 1 - dread * 0.7 ) + 0.85 * dread * 0.7,
			( 1.0 + 0.07 * lf ) * ( 1 - dread * 0.7 ) + 0.96 * dread * 0.7,
		];
		const hiT = isPetal ? [ 1.16, 1.15, 1.05 ] : [ 1.28, 1.18, 0.74 ];
		const thru = dread > 0.5 ? [ 0.88, 1.24, 0.62 ] : [ 1.26, 1.20, 0.48 ];
		const pool = isGrass ? 1.0 : 1 - 0.12 * ( 1 - Math.abs( 2 * k1 - 1 ) ) * ( 1 - isPetal * 0.7 );
		const o = k * 3;
		for ( let ch = 0; ch < 3; ch ++ ) {

			const amb = ( HOR[ ch ] * 0.25 + ( SKY[ ch ] - HOR[ ch ] * 0.25 ) * ( Na[ 1 ] * 0.5 + 0.5 ) ) * ( 0.46 + 0.54 * ao ) + ground[ ch ] * 0.12 * Math.max( 0, - N[ 1 ] * 0.5 + 0.5 );
			const direct = SUN[ ch ] / Math.PI;
			const lightAlb = base[ ch ] + ( base[ ch ] * hiT[ ch ] + ( ch < 2 ? 0.01 : 0 ) - base[ ch ] ) * k2;
			const sss = leaf * ( ( 1 - k1 ) * 0.28 + isGrass * 0.22 * ao );
			col[ o + ch ] = ( base[ ch ] * shadeT[ ch ] * amb + lightAlb * direct * ( k1 * 0.68 + k2 * 0.28 ) * ( 0.80 + 0.20 * ao ) + base[ ch ] * thru[ ch ] * direct * sss ) * pool;

		}

	} );

}

// Rasterize watercolor leaf-dab & Spanish moss triangles using WatercolorAtlas!
for ( const [ WP, WN, WUV, WC, MX, a, b, c ] of leafTris ) {

	const S = [ project( WP[ a ] ), project( WP[ b ] ), project( WP[ c ] ) ];
	if ( S.some( ( s ) => s[ 2 ] < 0.25 ) ) continue;
	raster( S, ( x, y, w0, w1, w2 ) => {

		const i0 = w0 / S[ 0 ][ 2 ], i1 = w1 / S[ 1 ][ 2 ], i2 = w2 / S[ 2 ][ 2 ], is = i0 + i1 + i2;
		const u = i0 / is, v = i1 / is, w = i2 / is;
		const z = 1 / is;
		const k = y * W + x;
		if ( z >= zb[ k ] ) return;
		const uu = WUV[ a ][ 0 ] * u + WUV[ b ][ 0 ] * v + WUV[ c ][ 0 ] * w;
		const vv = WUV[ a ][ 1 ] * u + WUV[ b ][ 1 ] * v + WUV[ c ][ 1 ] * w;
		const tex = sampleAtlas( uu, vv );
		const cut = Math.max( 0.26, Math.min( 0.43, 0.43 - z * 0.00052 ) );
		if ( tex[ 3 ] < cut ) return;
		zb[ k ] = z;

		const mixv = ( A ) => [ A[ a ][ 0 ] * u + A[ b ][ 0 ] * v + A[ c ][ 0 ] * w, A[ a ][ 1 ] * u + A[ b ][ 1 ] * v + A[ c ][ 1 ] * w, A[ a ][ 2 ] * u + A[ b ][ 2 ] * v + A[ c ][ 2 ] * w ];
		const P = mixv( WP ), rawBase = mixv( WC ), m = mixv( MX );
		const N = nrm( mixv( WN ) );
		const leaf = m[ 0 ], ao = m[ 1 ], isMoss = m[ 2 ];
		const wash = tex[ 0 ], poolT = tex[ 1 ], tip = tex[ 2 ];

		const base = [
			rawBase[ 0 ] * ( 0.78 + 0.42 * wash ),
			rawBase[ 1 ] * ( 0.84 + 0.34 * wash ),
			rawBase[ 2 ] * ( 0.90 + 0.04 * wash ),
		];
		const wob = Math.sin( P[ 0 ] * 1.7 + Math.sin( P[ 2 ] * 1.4 + P[ 1 ] * 0.8 ) * 1.5 ) * Math.sin( P[ 1 ] * 2.1 + P[ 2 ] * 1.2 );
		const ndl = dot( N, L ) + ( wash - 0.5 ) * 0.32 + wob * 0.06;
		const k1 = sstep( - 0.18, 0.24, ndl );
		const k2 = sstep( 0.42, 0.76, ndl + tip * 0.16 );
		const lum = base[ 0 ] * 0.2126 + base[ 1 ] * 0.7152 + base[ 2 ] * 0.0722;
		const dread = sstep( 0.11, 0.025, lum ) * ( 1 - isMoss * 0.5 );
		const shadeT = [ 0.64 - 0.04 * dread, 0.88 + 0.06 * dread, 1.08 - 0.16 * dread ];
		const hiT = isMoss ? [ 1.14, 1.16, 1.02 ] : [ 1.34 - 0.22 * dread, 1.26 + 0.02 * dread, 0.60 + 0.16 * dread ];
		const tipT = isMoss ? [ 1.10, 1.18, 0.94 ] : [ 1.38 - 0.62 * dread, 1.34 - 0.02 * dread, 0.46 + 0.22 * dread ];

		const aoDepth = 0.40 + 0.60 * ( ao * ao * 0.30 + ao * 0.70 );
		const Na = nrm( [ N[ 0 ], N[ 1 ] + 0.72, N[ 2 ] ] );
		const V = nrm( sub( cam.eye, P ) );
		const backSun = Math.pow( Math.max( 0, dot( [ - V[ 0 ], - V[ 1 ], - V[ 2 ] ], L ) ), 2.2 );
		const edgePool = poolT * ( 0.20 + 0.14 * ( 1 - k1 ) ) + 0.09 * ( 1 - Math.abs( 2 * k1 - 1 ) );
		const o = k * 3;
		for ( let ch = 0; ch < 3; ch ++ ) {

			const amb = ( HOR[ ch ] * 0.28 + ( SKY[ ch ] - HOR[ ch ] * 0.28 ) * ( Na[ 1 ] * 0.5 + 0.5 ) ) * aoDepth + ground[ ch ] * 0.12 * ( 0.50 + 0.50 * ao );
			const direct = SUN[ ch ] / Math.PI;
			const lightAlb = base[ ch ] + ( base[ ch ] * hiT[ ch ] + ( ch < 2 ? 0.012 : 0.003 ) * ( 1 - dread * 0.5 ) - base[ ch ] ) * k2;
			const sss = leaf * ( ( 1 - k1 ) * 0.28 + tip * ( 0.25 + 0.48 * backSun ) * ( 0.45 + 0.55 * ao ) );
			let cc = base[ ch ] * shadeT[ ch ] * amb + lightAlb * direct * ( k1 * 0.70 + k2 * 0.34 ) * ( 0.60 + 0.40 * ao ) + base[ ch ] * tipT[ ch ] * direct * sss;
			col[ o + ch ] = cc * ( 1 - edgePool );

		}

	} );

}

// Tone map (ACES filmic) and write PNG
const px = Buffer.alloc( ( W * 3 + 1 ) * H );
for ( let y = 0; y < H; y ++ ) {

	px[ y * ( W * 3 + 1 ) ] = 0;
	for ( let x = 0; x < W; x ++ ) {

		for ( let c = 0; c < 3; c ++ ) {

			const v = col[ ( y * W + x ) * 3 + c ] * 1.15;
			const t = ( v * ( 2.51 * v + 0.03 ) ) / ( v * ( 2.43 * v + 0.59 ) + 0.14 );
			px[ y * ( W * 3 + 1 ) + 1 + x * 3 + c ] = Math.round( 255 * Math.pow( Math.min( 1, Math.max( 0, t ) ), 1 / 2.2 ) );

		}

	}

}
const crcT = new Uint32Array( 256 ).map( ( _, n ) => {

	let c = n;
	for ( let k = 0; k < 8; k ++ ) c = c & 1 ? 0xedb88320 ^ ( c >>> 1 ) : c >>> 1;
	return c >>> 0;

} );
const crc = ( buf ) => {

	let c = 0xffffffff;
	for ( const b of buf ) c = crcT[ ( c ^ b ) & 255 ] ^ ( c >>> 8 );
	return ( c ^ 0xffffffff ) >>> 0;

};
const chunk = ( type, data ) => {

	const len = Buffer.alloc( 4 ), body = Buffer.concat( [ Buffer.from( type ), data ] ), sum = Buffer.alloc( 4 );
	len.writeUInt32BE( data.length );
	sum.writeUInt32BE( crc( body ) );
	return Buffer.concat( [ len, body, sum ] );

};
const head = Buffer.alloc( 13 );
head.writeUInt32BE( W, 0 );
head.writeUInt32BE( H, 4 );
head[ 8 ] = 8;
head[ 9 ] = 2;
mkdirSync( dirname( out ), { recursive: true } );
writeFileSync( out, Buffer.concat( [ Buffer.from( [ 137, 80, 78, 71, 13, 10, 26, 10 ] ), chunk( 'IHDR', head ), chunk( 'IDAT', deflateSync( px ) ), chunk( 'IEND', Buffer.alloc( 0 ) ) ] ) );
console.log( `painted ${ opaqueTris.length } opaque + ${ leafTris.length } watercolor-leaf tris of ${ items.length } plants -> ${ out }` );
