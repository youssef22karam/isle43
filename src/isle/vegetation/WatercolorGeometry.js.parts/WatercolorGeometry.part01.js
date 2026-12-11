// WatercolorGeometry.js — every land plant of the island as ultra-light painterly watercolor artwork.
//
// Hybrid architecture (cheap on triangles, breathtaking in silhouette & depth):
//   - Structural & crisp opaque parts (trunks, stilt roots, branches, fronds, dense velvety grass tufts,
//     wildflowers, reeds, sedge, lily pads, rocks, logs) use opaque early-Z triangles (Paint).
//   - Bush & tree canopies + hanging Spanish moss curtains use view-aligned feathery watercolor brush-dab
//     cards (LeafPaint) with smooth transferred volumetric canopy normals, cutting tree triangle counts by
//     50-70% while replacing geometric low-poly blobs with hand-painted watercolor brushwork.
//
// This file has no engine imports: it also runs directly under Node (tools/flora-check.mjs).
import { mulberry32 } from './FloraUtil.js';

const TAU = Math.PI * 2;
const lerp = ( a, b, t ) => a + ( b - a ) * t;
const clamp01 = ( x ) => Math.min( 1, Math.max( 0, x ) );
const rnd = ( rand, a, b ) => a + ( b - a ) * rand();

// sRGB hex -> linear rgb
function C( hex ) {

	const f = ( c ) => {

		c /= 255;
		return c <= 0.04045 ? c / 12.92 : Math.pow( ( c + 0.055 ) / 1.055, 2.4 );

	};
	return [ f( ( hex >> 16 ) & 255 ), f( ( hex >> 8 ) & 255 ), f( hex & 255 ) ];

}
const mixC = ( a, b, t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
const mulC = ( a, k ) => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
function norm3( v ) {

	const l = Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ) || 1;
	return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ];

}

// ---------------------------------------------------------------------------------- palette
const K = {
	// palms
	palmHi: C( 0x9cd146 ), palm: C( 0x4b9e32 ), palmLo: C( 0x22682f ),
	palmBarkHi: C( 0xb88c58 ), palmBark: C( 0x896039 ), palmBarkLo: C( 0x523624 ),

	// broadleaf canopy & watercolor bushes (vibrant painterly emerald -> luminous sunlit chartreuse like reference Images 1 & 2!)
	sun: C( 0xa8e044 ), bushHi: C( 0x83cf32 ), leafA: C( 0x44a22c ), leafB: C( 0x358c2c ), leafC: C( 0x26793b ),
	deep: C( 0x133f28 ), bushCore: C( 0x0d2e1e ),
	bark: C( 0x674935 ), barkHi: C( 0x8c6849 ), barkLo: C( 0x35241d ),

	// ferns & tropical understory (rich deep forest greens — NO neon cyan!)
	fern: C( 0x3e8c33 ), fernHi: C( 0x85c444 ), fernLo: C( 0x1a4f28 ),
	deepFern: C( 0x1f5a30 ), deepFernHi: C( 0x48823c ), deepFernLo: C( 0x0f3220 ),
	banana: C( 0x4da33b ), bananaHi: C( 0xa4d652 ), bananaLo: C( 0x216a38 ), stem: C( 0x7b983f ),

	// DREAD WETLANDS: brooding dark pine-emerald, ancient blackwater cypress & tattered misty moss!
	mgHi: C( 0x41783c ), mg: C( 0x205432 ), mgLo: C( 0x113222 ), mgCore: C( 0x0b2218 ),
	mgBarkHi: C( 0x623a25 ), mgBark: C( 0x3e2418 ), mgBarkLo: C( 0x1c110e ),
	cypHi: C( 0x3c6c37 ), cyp: C( 0x1d4b2f ), cypLo: C( 0x102e20 ), cypCore: C( 0x0b2017 ),
	cypBark: C( 0x4c3c2f ), cypBarkLo: C( 0x261e18 ),
	mossHi: C( 0x738263 ), moss: C( 0x4e5f46 ), mossLo: C( 0x2f3d2d ),
	snag: C( 0x736d61 ), snagLo: C( 0x36312b ),

	// ground plants & marshland
	shrubHi: C( 0x8ed638 ), shrub: C( 0x3f982b ), shrubLo: C( 0x184c28 ),
	sedge: C( 0x476d2b ), sedgeHi: C( 0x779438 ), sedgeLo: C( 0x1f3c1b ),
	reed: C( 0x4f642c ), reedHi: C( 0x7a853c ), reedLo: C( 0x21351b ), cattail: C( 0x382012 ),
	lily: C( 0x1e4e2a ), lilyHi: C( 0x3d763c ), petal: C( 0xf2b5c8 ), petalW: C( 0xfaf0dc ), pollen: C( 0xf2c13c ),
	horsetail: C( 0x2f5e2c ), horsetailLo: C( 0x15351d ),
	blossom: C( 0xf27d8e ), blossomW: C( 0xfef4de ), buttercup: C( 0xf8dc72 ),

	// props
	rock: C( 0x9e9789 ), rockLo: C( 0x5b554b ), wood: C( 0x5f4735 ), woodLo: C( 0x2d2119 ), woodCut: C( 0xa68961 ),
	logMoss: C( 0x224a24 ), coconut: C( 0x73502e ),
};

// ---------------------------------------------------------------------------------- opaque mesh builder
class Paint {

	constructor() {

		this.pos = [];
		this.nor = [];
		this.col = [];
		this.wc = [];
		this.idx = [];
		this.n = 0;

	}

	v( p, n, c, sway, leaf, ao, phase ) {

		const l = Math.hypot( n[ 0 ], n[ 1 ], n[ 2 ] ) || 1;
		this.pos.push( p[ 0 ], p[ 1 ], p[ 2 ] );
		this.nor.push( n[ 0 ] / l, n[ 1 ] / l, n[ 2 ] / l );
		this.col.push( c[ 0 ], c[ 1 ], c[ 2 ] );
		this.wc.push( sway, leaf, ao, phase );
		return this.n ++;

	}

	tri( a, b, c ) {

		const P = this.pos, N = this.nor;
		const ax = P[ a * 3 ], ay = P[ a * 3 + 1 ], az = P[ a * 3 + 2 ];
		const ux = P[ b * 3 ] - ax, uy = P[ b * 3 + 1 ] - ay, uz = P[ b * 3 + 2 ] - az;
		const vx = P[ c * 3 ] - ax, vy = P[ c * 3 + 1 ] - ay, vz = P[ c * 3 + 2 ] - az;
		const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
		const nx = N[ a * 3 ] + N[ b * 3 ] + N[ c * 3 ], ny = N[ a * 3 + 1 ] + N[ b * 3 + 1 ] + N[ c * 3 + 1 ], nz = N[ a * 3 + 2 ] + N[ b * 3 + 2 ] + N[ c * 3 + 2 ];
		if ( fx * nx + fy * ny + fz * nz < 0 ) this.idx.push( a, c, b );
		else this.idx.push( a, b, c );

	}

	done( leafPaint = null ) {

		const leaves = leafPaint && leafPaint.idx.length ? leafPaint.done() : null;
		return {
			pos: new Float32Array( this.pos ), nor: new Float32Array( this.nor ), col: new Float32Array( this.col ),
			wc: new Float32Array( this.wc ), idx: this.idx, n: this.n, tris: this.idx.length / 3,
			leaves,
		};

	}

}

// ---------------------------------------------------------------------------------- watercolor leaf-dab & Spanish moss builder
// Emits view-aligned painterly brush-dab quads (2 tris each) sharing the trunk's instance buffer.
class LeafPaint {

	constructor() {

		this.pos = [];
		this.nor = [];
		this.uv = [];
		this.col = [];
		this.wc = [];
		this.card = [];
		this.idx = [];
		this.n = 0;

	}

	// Spherical view-aligned watercolor leaf dab (tiles 0, 1, 2 in the 2x2 WatercolorAtlas).
	dab( c, nor, tile, radius, spin, col, sway, leaf, ao, phase ) {

		const N = norm3( nor );
		const tx = tile & 1, ty = ( tile >> 1 ) & 1;
		const pad = 0.004;
		const u0 = tx * 0.5 + pad, u1 = ( tx + 1 ) * 0.5 - pad;
		const v0 = ty * 0.5 + pad, v1 = ( ty + 1 ) * 0.5 - pad;
		const base = this.n;
		const corners = [
			[ - 1, - 1, u0, v1 ],
			[ 1, - 1, u1, v1 ],
			[ 1, 1, u1, v0 ],
			[ - 1, 1, u0, v0 ],
		];
		for ( const [ cx, cy, u, v ] of corners ) {

			this.pos.push( c[ 0 ], c[ 1 ], c[ 2 ] );
			this.nor.push( N[ 0 ], N[ 1 ], N[ 2 ] );
			this.uv.push( u, v );
			this.col.push( col[ 0 ], col[ 1 ], col[ 2 ] );
			this.wc.push( sway, leaf, ao, phase );
			this.card.push( cx, cy, radius, spin );
			this.n ++;

		}
		this.idx.push( base, base + 1, base + 2, base, base + 2, base + 3 );

	}

	// Cylindrical Y-hanging gossamer Spanish moss curtain (tile 3 in WatercolorAtlas).
	// Pinned to topAnchor (cY = 0), hangs downward by hangLen (cY = -1) and swings in wind!
	moss( topAnchor, nor, halfWidth, hangLen, col, sway, ao, phase ) {

		const N = norm3( nor );
		const pad = 0.004;
		const u0 = 0.5 + pad, u1 = 1.0 - pad;
		const v0 = 0.5 + pad, v1 = 1.0 - pad;
		const base = this.n;
		const corners = [
			[ - 1, - 1, u0, v1 ], // bottom-left trailing tip
			[ 1, - 1, u1, v1 ],   // bottom-right trailing tip
			[ 1, 0, u1, v0 ],     // top-right pinned to bough
			[ - 1, 0, u0, v0 ],   // top-left pinned to bough
		];
		for ( const [ cx, cy, u, v ] of corners ) {

			this.pos.push( topAnchor[ 0 ], topAnchor[ 1 ], topAnchor[ 2 ] );
			this.nor.push( N[ 0 ], N[ 1 ], N[ 2 ] );
			this.uv.push( u, v );
			this.col.push( col[ 0 ], col[ 1 ], col[ 2 ] );
			// leafCode >= 2.0 signals cylindrical Y-hanging Spanish moss mode in WC_LEAF_VERTEX
			this.wc.push( sway, 2.0 + 0.65, ao, phase );
			this.card.push( cx, cy, halfWidth, hangLen );
			this.n ++;

		}
		this.idx.push( base, base + 1, base + 2, base, base + 2, base + 3 );

	}

	done() {

		return {
			pos: new Float32Array( this.pos ),
			nor: new Float32Array( this.nor ),
			uv: new Float32Array( this.uv ),
			col: new Float32Array( this.col ),
			wc: new Float32Array( this.wc ),
			card: new Float32Array( this.card ),
			idx: this.idx,
			n: this.n,
			tris: this.idx.length / 3,
		};

	}

}

// ---------------------------------------------------------------------------------- stratified watercolor dab cloud
// Populates an organic ellipsoidal foliage billow with Fibonacci-stratified painterly brush dabs:
// deep shadowed interior dabs + rich lush mid-shell dabs + feathery sunlit outer crown dabs!
function dabCloud( lp, c, r, count, o ) {

	const rand = o.rand;
	const rx = r[ 0 ], ry = r[ 1 ], rz = r[ 2 ];
	const avgR = ( rx + ry + rz ) / 3;
	const flat = o.flat ?? 0.25;
	const core = o.core || c;
	const coreMix = o.core ? ( o.coreMix ?? 0.55 ) : 0.25;
	const tiles = o.tiles || [ 0, 2 ];
	const dabScale = o.dabScale ?? 0.56;
	const rotSpin = o.rotSpin ?? TAU; // smaller spin range for horizontal cypress plumes (tile 1)
	const y0 = rand() * TAU;
	const golden = 2.39996323;

	for ( let i = 0; i < count; i ++ ) {

		const u = ( i + 0.5 ) / count;
		// Stratify into inner shadow heart (first ~24%), body (~44%), outer feathery silhouette (~32%)
		let shellR, szMul, aoBase;
		if ( count >= 8 && i < Math.floor( count * 0.24 ) ) {

			shellR = rnd( rand, 0.22, 0.56 );
			szMul = rnd( rand, 1.12, 1.38 );
			aoBase = rnd( rand, 0.20, 0.42 );

		} else if ( count >= 6 && i < Math.floor( count * 0.68 ) ) {

			shellR = rnd( rand, 0.60, 0.90 );
			szMul = rnd( rand, 0.92, 1.18 );
			aoBase = rnd( rand, 0.48, 0.78 );

		} else {

			shellR = rnd( rand, 0.82, 0.98 );
			szMul = rnd( rand, 0.78, 1.04 );
			aoBase = rnd( rand, 0.78, 1.0 );

		}

		// Golden-angle Fibonacci distribution over the sphere with organic jitter
		const sy = clamp01( u ) * 2 - 1;
		const dirY = Math.max( - 0.92, Math.min( 0.96, - sy + ( rand() - 0.5 ) * 0.22 ) );
		const ring = Math.sqrt( Math.max( 0.01, 1 - dirY * dirY ) );
		const ang = y0 + i * golden + ( rand() - 0.5 ) * 0.42;
		const dx = Math.cos( ang ) * ring;
		const dz = Math.sin( ang ) * ring;
		const dy = dirY < 0 ? dirY * ( 1 - flat ) : dirY;

		const px = c[ 0 ] + dx * rx * shellR;
		const py = c[ 1 ] + dy * ry * shellR;
		const pz = c[ 2 ] + dz * rz * shellR;

		// Smooth volumetric canopy normal transferred from both local lobe & global tree crown core!
		let n = norm3( [ dx / Math.max( rx, 0.1 ), ( dy + 0.22 ) / Math.max( ry, 0.1 ), dz / Math.max( rz, 0.1 ) ] );
		const dCore = norm3( [ px - core[ 0 ], ( py - core[ 1 ] ) + 0.25, pz - core[ 2 ] ] );
		n = norm3( [ lerp( n[ 0 ], dCore[ 0 ], coreMix ), lerp( n[ 1 ], dCore[ 1 ], coreMix ), lerp( n[ 2 ], dCore[ 2 ], coreMix ) ] );

		// Height & shell-depth painterly watercolor gradient: deep shadow interior -> luminous sunlit crown
		const hGrad = clamp01( dirY * 0.5 + 0.5 );
		const hs = hGrad * hGrad * ( 3 - 2 * hGrad );
		const shellGrad = clamp01( ( shellR - 0.25 ) / 0.80 );
		let col = mixC( o.bottom, o.mid || o.top, hs * 0.78 + shellGrad * 0.22 );
		if ( o.top && hs > 0.35 && shellGrad > 0.45 ) {

			col = mixC( col, o.top, clamp01( ( hs - 0.32 ) * 1.35 * shellGrad ) );

		}
		if ( o.coreCol && shellR < 0.62 ) {

			col = mixC( o.coreCol, col, clamp01( ( shellR - 0.22 ) / 0.40 ) );

		}
		// Subtle warm/cool painterly pigment drift per dab
		const pig = 0.88 + rand() * 0.24;
		col = [ col[ 0 ] * pig * ( 0.94 + rand() * 0.12 ), col[ 1 ] * pig, col[ 2 ] * pig * ( 0.92 + rand() * 0.16 ) ];

		const ao = clamp01( lerp( o.ao0 ?? 0.28, o.ao1 ?? 1.0, aoBase * ( 0.45 + 0.55 * hs ) ) );
		const tile = tiles[ ( rand() * tiles.length ) | 0 ];
		const rad = avgR * dabScale * szMul;
		const spin = ( rand() - 0.5 ) * rotSpin;
		const sway = ( o.sway ?? 0.2 ) + ( o.swayR ?? 0.12 ) * Math.hypot( dx, dz ) * shellR;

		lp.dab( [ px, py, pz ], n, tile, rad, spin, col, sway, o.leaf ?? 0.62, ao, rand() );

	}

}

// ---------------------------------------------------------------------------------- icosahedra (compact cores, boulders, coconuts)
function buildIco( detail ) {

	const t = ( 1 + Math.sqrt( 5 ) ) / 2;
	const v = [
		[ - 1, t, 0 ], [ 1, t, 0 ], [ - 1, - t, 0 ], [ 1, - t, 0 ], [ 0, - 1, t ], [ 0, 1, t ],
		[ 0, - 1, - t ], [ 0, 1, - t ], [ t, 0, - 1 ], [ t, 0, 1 ], [ - t, 0, - 1 ], [ - t, 0, 1 ],
	].map( norm3 );
	let f = [
		[ 0, 11, 5 ], [ 0, 5, 1 ], [ 0, 1, 7 ], [ 0, 7, 10 ], [ 0, 10, 11 ], [ 1, 5, 9 ], [ 5, 11, 4 ], [ 11, 10, 2 ], [ 10, 7, 6 ], [ 7, 1, 8 ],
		[ 3, 9, 4 ], [ 3, 4, 2 ], [ 3, 2, 6 ], [ 3, 6, 8 ], [ 3, 8, 9 ], [ 4, 9, 5 ], [ 2, 4, 11 ], [ 6, 2, 10 ], [ 8, 6, 7 ], [ 9, 8, 1 ],
	];
	for ( let d = 0; d < detail; d ++ ) {

		const cache = new Map();
		const mid = ( a, b ) => {

			const key = a < b ? a + '_' + b : b + '_' + a;
			let m = cache.get( key );
			if ( m === undefined ) {

				m = v.length;
				v.push( norm3( [ v[ a ][ 0 ] + v[ b ][ 0 ], v[ a ][ 1 ] + v[ b ][ 1 ], v[ a ][ 2 ] + v[ b ][ 2 ] ] ) );
				cache.set( key, m );

			}
			return m;

		};
		const nf = [];
		for ( const [ a, b, c ] of f ) {

			const ab = mid( a, b ), bc = mid( b, c ), ca = mid( c, a );
			nf.push( [ a, ab, ca ], [ b, bc, ab ], [ c, ca, bc ], [ ab, bc, ca ] );

		}
		f = nf;

	}
	return { v, f };

}
const ICO = [ buildIco( 0 ) ];

// Compact opaque interior volume (only 20 tris) — provides early-Z occlusion & rich shadowed heart inside canopies!
function coreBlob( g, c, r, o ) {

	const mesh = ICO[ 0 ];
	const rand = o.rand;
	const yaw = rand() * TAU, cy = Math.cos( yaw ), sy = Math.sin( yaw );
	const bump = o.bump ?? 0.08, flat = o.flat ?? 0.25;
	const map = [];
	for ( const u0 of mesh.v ) {

		const u = [ u0[ 0 ] * cy - u0[ 2 ] * sy, u0[ 1 ], u0[ 0 ] * sy + u0[ 2 ] * cy ];
		const k = 1 + ( rand() * 2 - 1 ) * bump;
		const uy = u[ 1 ] < 0 ? u[ 1 ] * ( 1 - flat ) : u[ 1 ];
		const p = [ c[ 0 ] + u[ 0 ] * r[ 0 ] * k, c[ 1 ] + uy * r[ 1 ] * k, c[ 2 ] + u[ 2 ] * r[ 2 ] * k ];
		const n = norm3( [ u[ 0 ] / r[ 0 ], u[ 1 ] / r[ 1 ], u[ 2 ] / r[ 2 ] ] );
		const h = u[ 1 ] * 0.5 + 0.5;
		const col = mixC( o.bottom, o.top, h );
		map.push( g.v( p, n, col, o.sway ?? 0, o.leaf ?? 0.3, lerp( o.ao0 ?? 0.22, o.ao1 ?? 0.52, h ), o.phase ?? 0 ) );

	}
	for ( const f of mesh.f ) g.tri( map[ f[ 0 ] ], map[ f[ 1 ] ], map[ f[ 2 ] ] );

}

// ---------------------------------------------------------------------------------- solid primitives (tube, frond, blade, rock, pad, fleck)
function tube( g, path, sides, o = {} ) {

	const rings = [];
	let U = null;
	const tangents = [];
	for ( let i = 0; i < path.length; i ++ ) {

		const a = path[ Math.max( 0, i - 1 ) ].p, b = path[ Math.min( path.length - 1, i + 1 ) ].p;
		const T = norm3( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] );
		tangents.push( T );
		if ( ! U ) U = Math.abs( T[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ];
		const d = U[ 0 ] * T[ 0 ] + U[ 1 ] * T[ 1 ] + U[ 2 ] * T[ 2 ];
		U = norm3( [ U[ 0 ] - T[ 0 ] * d, U[ 1 ] - T[ 1 ] * d, U[ 2 ] - T[ 2 ] * d ] );
		const W = [ T[ 1 ] * U[ 2 ] - T[ 2 ] * U[ 1 ], T[ 2 ] * U[ 0 ] - T[ 0 ] * U[ 2 ], T[ 0 ] * U[ 1 ] - T[ 1 ] * U[ 0 ] ];
		const node = path[ i ];
		const ring = [];
		for ( let s = 0; s < sides; s ++ ) {

			const ang = ( s / sides ) * TAU;
			const ca = Math.cos( ang ), sa = Math.sin( ang );
			const n = [ U[ 0 ] * ca + W[ 0 ] * sa, U[ 1 ] * ca + W[ 1 ] * sa, U[ 2 ] * ca + W[ 2 ] * sa ];
			const rr = node.r * ( node.flute ? ( s % 2 ? 1 - node.flute : 1 + node.flute ) : 1 );
			ring.push( g.v( [ node.p[ 0 ] + n[ 0 ] * rr, node.p[ 1 ] + n[ 1 ] * rr, node.p[ 2 ] + n[ 2 ] * rr ], n, node.c, node.sway || 0, o.leaf || 0, node.ao ?? 1, o.phase || 0 ) );

		}
		rings.push( ring );

	}
	for ( let i = 0; i < rings.length - 1; i ++ ) {

		for ( let s = 0; s < sides; s ++ ) {

			const s1 = ( s + 1 ) % sides;
			g.tri( rings[ i ][ s ], rings[ i ][ s1 ], rings[ i + 1 ][ s1 ] );
			g.tri( rings[ i ][ s ], rings[ i + 1 ][ s1 ], rings[ i + 1 ][ s ] );

		}

	}
	const last = path.length - 1;
	if ( o.cap ) {

		const node = path[ last ], T = tangents[ last ];
		const tip = g.v( [ node.p[ 0 ] + T[ 0 ] * node.r * 1.5, node.p[ 1 ] + T[ 1 ] * node.r * 1.5, node.p[ 2 ] + T[ 2 ] * node.r * 1.5 ], T, node.c, node.sway || 0, o.leaf || 0, node.ao ?? 1, o.phase || 0 );
		for ( let s = 0; s < sides; s ++ ) g.tri( rings[ last ][ s ], rings[ last ][ ( s + 1 ) % sides ], tip );

	}
	if ( o.capFlat ) {

		for ( const end of [ 0, 1 ] ) {

			const col = o.capFlat[ end ];
			if ( ! col ) continue;
			const i = end ? last : 0, node = path[ i ];
			const T = end ? tangents[ i ] : [ - tangents[ i ][ 0 ], - tangents[ i ][ 1 ], - tangents[ i ][ 2 ] ];
			const centre = g.v( node.p, T, col, 0, 0, node.ao ?? 1, 0 );
			const rim = rings[ i ].map( ( vi ) => g.v( [ g.pos[ vi * 3 ], g.pos[ vi * 3 + 1 ], g.pos[ vi * 3 + 2 ] ], T, mulC( col, 0.82 ), 0, 0, node.ao ?? 1, 0 ) );
			for ( let s = 0; s < sides; s ++ ) g.tri( centre, rim[ s ], rim[ ( s + 1 ) % sides ] );

		}

	}

}

function frond( g, o ) {

	const segs = Math.max( 2, o.segs );
	const dx = Math.cos( o.yaw ), dz = Math.sin( o.yaw );
	const S = [ - dz, 0, dx ];
	const ce = Math.cos( o.elev ), se = Math.sin( o.elev );
	const pts = [];
	for ( let i = 0; i <= segs; i ++ ) {

		const t = i / segs, a = o.len * t;
		pts.push( [ o.base[ 0 ] + dx * a * ce, o.base[ 1 ] + a * se - o.droop * t * t, o.base[ 2 ] + dz * a * ce ] );

	}
	const cf = Math.cos( o.fold ), sf = Math.sin( o.fold );
	const leaf = ( o.leaf ?? 0.55 ) + 2;
	const rows = [ [], [] ];
	for ( let i = 0; i <= segs; i ++ ) {

		const t = i / segs;
		const a = pts[ Math.max( 0, i - 1 ) ], b = pts[ Math.min( segs, i + 1 ) ];
		const T = norm3( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] );
		const U = norm3( [ - S[ 2 ] * T[ 1 ], S[ 2 ] * T[ 0 ] - S[ 0 ] * T[ 2 ], S[ 0 ] * T[ 1 ] ] );
		const prof = Math.pow( Math.sin( Math.PI * Math.min( 1, 0.07 + 0.93 * t ) ), o.round ?? 0.72 );
		const w = o.width * prof * ( o.teeth && i % 2 === 0 ? 1 - o.teeth : 1 );
		const col = mixC( o.cBase, o.cTip, t );
		const sway = lerp( o.sway0, o.sway1, t * t );
		const ao = lerp( o.ao0 ?? 0.55, 1, Math.min( 1, t * 2.2 ) );
		for ( let s = 0; s < 2; s ++ ) {

			const side = s ? 1 : - 1;
			const N = [ cf * U[ 0 ] - side * sf * S[ 0 ], cf * U[ 1 ], cf * U[ 2 ] - side * sf * S[ 2 ] ];
			const c = mulC( col, s ? 1 : ( o.split ?? 0.84 ) );
			const sp = g.v( pts[ i ], N, c, sway, leaf, ao, o.phase ?? 0 );
			let ed = sp;
			if ( i < segs ) {

				const E = [ S[ 0 ] * side * cf + U[ 0 ] * sf, U[ 1 ] * sf, S[ 2 ] * side * cf + U[ 2 ] * sf ];
				ed = g.v( [ pts[ i ][ 0 ] + E[ 0 ] * w, pts[ i ][ 1 ] + E[ 1 ] * w, pts[ i ][ 2 ] + E[ 2 ] * w ], N, mulC( c, 1.1 ), sway, leaf, ao, o.phase ?? 0 );

			}
			rows[ s ].push( [ sp, ed ] );

		}

	}
	for ( let s = 0; s < 2; s ++ ) {

		for ( let i = 0; i < segs; i ++ ) {

			const [ a, ae ] = rows[ s ][ i ], [ b, be ] = rows[ s ][ i + 1 ];
			if ( i < segs - 1 ) {

				g.tri( a, b, be );
				g.tri( a, be, ae );

			} else g.tri( a, b, ae );

		}

	}

}

function blade( g, o ) {

	const lx = Math.cos( o.dir ), lz = Math.sin( o.dir );
	const wx = - lz, wz = lx;
	const nOut = o.nOut ?? 0.55;
	const N = [ lx * nOut, o.nUp ?? 0.9, lz * nOut ];
	const rows = [];
	for ( let i = 0; i <= o.segs; i ++ ) {

		const t = i / o.segs;
		const cx = o.root[ 0 ] + lx * o.bend * t * t, cy = o.root[ 1 ] + o.h * t, cz = o.root[ 2 ] + lz * o.bend * t * t;
		const hw = o.w * ( 1 - t * 0.90 );
		const col = mixC( o.cBase, o.cTip, t );
		const sw = o.sway * t * t;
		const ao = lerp( o.ao0 ?? 0.65, 1, Math.min( 1, t * 1.9 ) );
		if ( i < o.segs ) {

			rows.push( [
				g.v( [ cx - wx * hw, cy, cz - wz * hw ], N, col, sw, o.leaf ?? 0.5, ao, o.phase ?? 0 ),
				g.v( [ cx + wx * hw, cy, cz + wz * hw ], N, col, sw, o.leaf ?? 0.5, ao, o.phase ?? 0 ),
			] );

		} else rows.push( [ g.v( [ cx, cy, cz ], N, col, sw, o.leaf ?? 0.5, ao, o.phase ?? 0 ) ] );

	}
	for ( let i = 0; i < o.segs; i ++ ) {

		const a = rows[ i ], b = rows[ i + 1 ];
		if ( b.length === 2 ) {

			g.tri( a[ 0 ], a[ 1 ], b[ 1 ] );
			g.tri( a[ 0 ], b[ 1 ], b[ 0 ] );

		} else g.tri( a[ 0 ], a[ 1 ], b[ 0 ] );

	}

}

function rock( g, c, r, rand, o = {} ) {

	const yaw = rand() * TAU, cy = Math.cos( yaw ), sy = Math.sin( yaw );
	const P = ICO[ 0 ].v.map( ( u ) => {

		const k = 1 + ( rand() * 2 - 1 ) * ( o.bump ?? 0.22 );
		const y = u[ 1 ] < 0 ? u[ 1 ] * ( o.sink ?? 0.5 ) : u[ 1 ];
		return [ c[ 0 ] + ( u[ 0 ] * cy - u[ 2 ] * sy ) * r[ 0 ] * k, c[ 1 ] + y * r[ 1 ] * k, c[ 2 ] + ( u[ 0 ] * sy + u[ 2 ] * cy ) * r[ 2 ] * k ];

	} );
	for ( const f of ICO[ 0 ].f ) {

		const A = P[ f[ 0 ] ], B = P[ f[ 1 ] ], D = P[ f[ 2 ] ];
		const ux = B[ 0 ] - A[ 0 ], uy = B[ 1 ] - A[ 1 ], uz = B[ 2 ] - A[ 2 ];
		const vx = D[ 0 ] - A[ 0 ], vy = D[ 1 ] - A[ 1 ], vz = D[ 2 ] - A[ 2 ];
		let n = norm3( [ uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx ] );
		const mx = ( A[ 0 ] + B[ 0 ] + D[ 0 ] ) / 3 - c[ 0 ], my = ( A[ 1 ] + B[ 1 ] + D[ 1 ] ) / 3 - c[ 1 ], mz = ( A[ 2 ] + B[ 2 ] + D[ 2 ] ) / 3 - c[ 2 ];
		if ( n[ 0 ] * mx + n[ 1 ] * my + n[ 2 ] * mz < 0 ) n = [ - n[ 0 ], - n[ 1 ], - n[ 2 ] ];
		const col = mulC( mixC( o.lo ?? K.rockLo, o.hi ?? K.rock, clamp01( n[ 1 ] * 0.6 + 0.5 ) ), 0.92 + rand() * 0.16 );
		const ao = lerp( 0.5, 1, clamp01( my / r[ 1 ] * 0.6 + 0.5 ) );
		g.tri( g.v( A, n, col, 0, 0, ao, 0 ), g.v( B, n, col, 0, 0, ao, 0 ), g.v( D, n, col, 0, 0, ao, 0 ) );

	}

}

function pad( g, c, r, rot, n, cIn, cRim, phase ) {

	const up = [ 0, 1, 0 ];
	const centre = g.v( c, up, cIn, 0.025, 0.35, 1, phase );
	const gap = 0.58, rim = [];
	for ( let i = 0; i <= n; i ++ ) {

		const a = rot + gap * 0.5 + ( TAU - gap ) * i / n;
		rim.push( g.v( [ c[ 0 ] + Math.cos( a ) * r, c[ 1 ], c[ 2 ] + Math.sin( a ) * r ], up, cRim, 0.025, 0.35, 1, phase ) );

	}
	for ( let i = 0; i < n; i ++ ) g.tri( centre, rim[ i ], rim[ i + 1 ] );

}

function fleck( g, p, n, size, col, sway = 0.22, leaf = 0.96, phase = 0 ) {

	const N = norm3( n );
	const A = Math.abs( N[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ];
	const U = norm3( [ A[ 1 ] * N[ 2 ] - A[ 2 ] * N[ 1 ], A[ 2 ] * N[ 0 ] - A[ 0 ] * N[ 2 ], A[ 0 ] * N[ 1 ] - A[ 1 ] * N[ 0 ] ] );
	const W = [ N[ 1 ] * U[ 2 ] - N[ 2 ] * U[ 1 ], N[ 2 ] * U[ 0 ] - N[ 0 ] * U[ 2 ], N[ 0 ] * U[ 1 ] - N[ 1 ] * U[ 0 ] ];
	const q = ( a, b ) => g.v( [ p[ 0 ] + ( U[ 0 ] * a + W[ 0 ] * b ) * size, p[ 1 ] + ( U[ 1 ] * a + W[ 1 ] * b ) * size, p[ 2 ] + ( U[ 2 ] * a + W[ 2 ] * b ) * size ], N, col, sway, leaf, 1, phase );
	const a = q( 1, 0 ), b = q( 0, 1 ), c = q( - 1, 0 ), d = q( 0, - 1 );
	g.tri( a, b, c );
	g.tri( a, c, d );

}

// ---------------------------------------------------------------------------------- trees (lod 0 near, 1 mid, 2 far)

// Coconut palm: graceful leaning banded trunk + fuller arched crown of folded pinnate fronds.
function buildPalm( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint();
	const H = rnd( rand, 8.8, 12.8 ), bend = rnd( rand, 1.7, 3.5 );
	const segs = [ 6, 3, 1 ][ lod ], sides = [ 6, 4, 3 ][ lod ];
	const path = [];
	for ( let i = 0; i <= segs; i ++ ) {

		const t = i / segs;
		const tone = i % 2 ? K.palmBark : K.palmBarkHi;
		path.push( { p: [ bend * Math.pow( t, 1.8 ), H * t, 0 ], r: 0.31 - 0.13 * t + ( i === 0 ? 0.14 : 0 ), c: mixC( K.palmBarkLo, tone, 0.3 + 0.7 * Math.min( 1, t * 2.5 ) ), sway: 0.34 * t * t, ao: 0.52 + 0.48 * Math.min( 1, t * 3 ) } );

	}
	tube( g, path, sides );
	const top = [ bend, H - 0.05, 0 ];
	const nF = [ 10, 6, 4 ][ lod ], fSegs = [ 5, 3, 2 ][ lod ], width = [ 0.90, 1.10, 1.55 ][ lod ];
	const y0 = rand() * TAU;
	for ( let i = 0; i < nF; i ++ ) {

		const u = nF > 1 ? i / ( nF - 1 ) : 0;
		frond( g, {
			base: top, yaw: y0 + i * 2.39996 + ( rand() - 0.5 ) * 0.28, elev: 1.05 - 1.25 * u + ( rand() - 0.5 ) * 0.12,
			len: rnd( rand, 3.4, 4.3 ) * ( 0.86 + 0.28 * Math.sin( Math.PI * u ) ), width, segs: fSegs, droop: 0.75 + 1.55 * u,
			fold: - 0.52, teeth: lod === 0 ? 0.44 : 0.28, cBase: mixC( K.palmLo, K.palm, 0.42 ), cTip: mixC( K.palm, K.palmHi, 1 - u * 0.78 ),
			sway0: 0.34, sway1: 0.94, leaf: 0.55, ao0: 0.52, phase: rand(),
		} );

	}
	if ( lod === 0 ) {

		for ( let i = 0; i < 2; i ++ ) {

			const a = y0 + i * 2.6 + 1.1;
			coreBlob( g, [ top[ 0 ] + Math.cos( a ) * 0.3, top[ 1 ] - 0.28, top[ 2 ] + Math.sin( a ) * 0.3 ], [ 0.17, 0.19, 0.17 ], { rand, top: K.coconut, bottom: mulC( K.coconut, 0.55 ), bump: 0.04, leaf: 0, sway: 0.34, ao0: 0.55, ao1: 0.9 } );

		}

	}
	return g.done();

}

// Broadleaf tropical canopy tree: sculpted forked trunk + lush watercolor brushstroke leaf-dab crown!
// Near ~170 tris (down from 564!), Mid ~60 tris, Far ~18 tris — stunning feathery painterly silhouette!
function buildBroadleaf( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint(), lp = new LeafPaint();
	const H = rnd( rand, 9.2, 13.2 ), crownY = H * rnd( rand, 0.58, 0.66 ), R = rnd( rand, 2.7, 3.4 );
	const lean = [ rnd( rand, - 0.7, 0.7 ), rnd( rand, - 0.7, 0.7 ) ];
	const fam = [ K.leafA, K.leafB, K.leafC ][ seed % 3 ];
	const topCol = mixC( fam, K.sun, 0.74 );
	const midCol = mixC( fam, K.bushHi, 0.28 );
	const botCol = mixC( fam, K.deep, 0.72 );
	const coreCol = mixC( fam, K.bushCore, 0.85 );

	const segs = [ 5, 2, 1 ][ lod ], sides = [ 6, 4, 3 ][ lod ];
	const wig = rand() * TAU;
	const path = [];
	for ( let i = 0; i <= segs; i ++ ) {

		const t = i / segs;
		path.push( {
			p: [ lean[ 0 ] * t * t + Math.sin( t * 3 + wig ) * 0.16 * t, crownY * t, lean[ 1 ] * t * t + Math.cos( t * 2.6 + wig ) * 0.16 * t ],
			r: 0.37 - 0.17 * t + ( i === 0 ? 0.16 : 0 ),
			c: mixC( K.barkLo, lod ? K.bark : ( i % 2 ? K.bark : K.barkHi ), 0.25 + 0.75 * Math.min( 1, t * 2 ) ),
			sway: 0.22 * t * t,
			ao: 0.48 + 0.52 * Math.min( 1, t * 2.5 ) * ( 1 - 0.38 * Math.max( 0, t - 0.68 ) / 0.32 ),
		} );

	}
	tube( g, path, sides );
	const tp = path[ segs ].p;
	const core = [ tp[ 0 ], crownY + R * 0.35, tp[ 2 ] ];

	if ( lod === 2 ) {

		// Far LOD: just 7 large painterly watercolor brush dabs — 14 leaf tris + 6 trunk tris = 20 tris total!
		dabCloud( lp, [ core[ 0 ], crownY + R * 0.62, core[ 2 ] ], [ R * 1.48, R * 1.05, R * 1.48 ], 7, {
			rand, top: topCol, mid: midCol, bottom: botCol, coreCol, flat: 0.22,
			tiles: [ 0, 2 ], dabScale: 0.92, sway: 0.32, swayR: 0.12, ao0: 0.34, ao1: 1.0, core, coreMix: 0.5,
		} );
		return g.done( lp );

	}

	// Compact dark inner core on near LOD (20 tris, zero overdraw, deep emerald heart shadow!)
	if ( lod === 0 ) {

		coreBlob( g, [ core[ 0 ], crownY + R * 0.45, core[ 2 ] ], [ R * 0.72, R * 0.52, R * 0.72 ], {
			rand, top: botCol, bottom: coreCol, flat: 0.35, leaf: 0.35, sway: 0.24, ao0: 0.2, ao1: 0.42,
		} );

	}

	// Central main crown billow (finer dense painterly brushwork!)
	dabCloud( lp, [ core[ 0 ], crownY + R * 0.48, core[ 2 ] ], [ R * 1.08, R * 0.84, R * 1.08 ], lod === 0 ? 22 : 7, {
		rand, top: topCol, mid: midCol, bottom: botCol, coreCol, flat: 0.22,
		tiles: [ 0, 0, 2 ], dabScale: lod === 0 ? 0.48 : 0.76, sway: 0.26, swayR: 0.14, ao0: 0.26, ao1: 1.0, core, coreMix: 0.52,
	} );

	// 4 spreading asymmetric side billows supported by visible dark limbs
	const nSide = lod === 0 ? 4 : 3, a0 = rand() * TAU;
	for ( let i = 0; i < nSide; i ++ ) {

		const a = a0 + i * TAU / nSide + ( rand() - 0.5 ) * 0.5;
		const d = R * rnd( rand, 0.80, 1.04 ), r = R * rnd( rand, 0.62, 0.80 );
		const c = [ core[ 0 ] + Math.cos( a ) * d, crownY + R * rnd( rand, 0.0, 0.34 ), core[ 2 ] + Math.sin( a ) * d ];
		if ( lod === 0 ) {

			tube( g, [
				{ p: [ tp[ 0 ], tp[ 1 ] - R * 0.25, tp[ 2 ] ], r: 0.14, c: K.bark, sway: 0.20, ao: 0.55 },
				{ p: [ c[ 0 ], c[ 1 ] - r * 0.15, c[ 2 ] ], r: 0.06, c: K.barkLo, sway: 0.32, ao: 0.45 },
			], 3 );

		}
		dabCloud( lp, c, [ r * 1.08, r * 0.78, r * 1.08 ], lod === 0 ? 10 : 4, {
			rand, top: mixC( fam, K.sun, 0.5 + 0.35 * rand() ), mid: midCol, bottom: botCol, coreCol, flat: 0.28,
			tiles: [ 0, 2 ], dabScale: lod === 0 ? 0.54 : 0.84, sway: 0.28, swayR: 0.16, ao0: 0.28, ao1: 0.98, core, coreMix: 0.55,
		} );

	}

	// Sunlit upper watercolor crown tuft catching golden rim light
	const ta = rand() * TAU;
	dabCloud( lp, [ core[ 0 ] + Math.cos( ta ) * R * 0.34, crownY + R * 1.06, core[ 2 ] + Math.sin( ta ) * R * 0.34 ], [ R * 0.72, R * 0.54, R * 0.72 ], lod === 0 ? 9 : 3, {
		rand, top: K.sun, mid: topCol, bottom: midCol, coreCol: botCol, flat: 0.15,
		tiles: [ 0, 2 ], dabScale: lod === 0 ? 0.54 : 0.85, sway: 0.38, swayR: 0.16, ao0: 0.60, ao1: 1.0, core, coreMix: 0.48,
	} );

	return g.done( lp );

}

// Tree fern: dark mossy trunk + graceful wheel of lush deep-emerald toothed fronds (NO neon cyan!).
function buildTreeFern( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint();
	const H = rnd( rand, 4.2, 6.4 ), lean = rnd( rand, - 0.5, 0.5 );
