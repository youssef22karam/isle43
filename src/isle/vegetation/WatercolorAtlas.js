// WatercolorAtlas.js — single 512x512 RGBA8 procedural watercolor brushstroke atlas (2x2 tiles).
//
// Pure math (zero DOM / Canvas dependency) so both the WebGPU renderer and Node tools rasterize the
// exact same hand-painted foliage silhouettes. Generated once in ~65 ms and cached.
//
// Tiles (256x256 each):
//   (0, 0) tile 0 : Feathery watercolor bush splatter (layered ovoid leaf dabs + delicate painterly flicks)
//   (1, 0) tile 1 : Dread wetland cypress & mangrove weeping bough plume (asymmetric dense mossy cluster)
//   (0, 1) tile 2 : Crisp sunlit tropical leaf rosette (distinct botanical leaves with open airy notches)
//   (1, 1) tile 3 : Lacy gossamer dread Spanish moss curtain (irregular draped bayou festoons)
//
// Channels:
//   R : watercolor pigment wash, wet-on-wet tone bloom & cold-press paper granulation (0..1)
//   G : pigment pooling / darker drying backrun rim along brushstroke margins (0..1)
//   B : outer thin leaf-tip translucency for warm sunlit backlit glow (0..1)
//   A : crisp painterly alpha coverage mask (0..1)
import { mulberry32 } from './FloraUtil.js';

export const ATLAS_SIZE = 512;
export const TILE_SIZE = 256;

const TAU = Math.PI * 2;
const clamp01 = ( x ) => ( x < 0 ? 0 : x > 1 ? 1 : x );
const sstep = ( a, b, x ) => {

	const t = clamp01( ( x - a ) / ( b - a ) );
	return t * t * ( 3 - 2 * t );

};

function hash2( ix, iy, seed ) {

	let h = ( Math.imul( ix | 0, 374761393 ) ^ Math.imul( iy | 0, 668265261 ) ^ Math.imul( seed | 0, 1442695041 ) ) >>> 0;
	h = Math.imul( h ^ ( h >>> 15 ), 2246822507 );
	h = Math.imul( h ^ ( h >>> 13 ), 3266489909 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;

}

function vnoise( x, y, seed ) {

	const ix = Math.floor( x ), iy = Math.floor( y );
	let fx = x - ix, fy = y - iy;
	fx = fx * fx * ( 3 - 2 * fx );
	fy = fy * fy * ( 3 - 2 * fy );
	const a = hash2( ix, iy, seed );
	const b = hash2( ix + 1, iy, seed );
	const c = hash2( ix, iy + 1, seed );
	const d = hash2( ix + 1, iy + 1, seed );
	return ( a + ( b - a ) * fx ) * ( 1 - fy ) + ( c + ( d - c ) * fx ) * fy;

}

function fbm( x, y, seed ) {

	return vnoise( x, y, seed ) * 0.58
		+ vnoise( x * 2.13 + 13.1, y * 2.13 - 7.4, seed + 19 ) * 0.28
		+ vnoise( x * 4.37 - 5.7, y * 4.37 + 11.2, seed + 41 ) * 0.14;

}

function makeTile() {

	const n = TILE_SIZE * TILE_SIZE;
	return {
		alpha: new Float32Array( n ),
		wash: new Float32Array( n ),
		pool: new Float32Array( n ),
		tip: new Float32Array( n ),
	};

}

// Stamp one smooth painterly watercolor leaf brushstroke (pointed ovoid / curved lance with soft dry-brush edge).
function stampLeaf( tile, o ) {

	const S = TILE_SIZE;
	const ca = Math.cos( o.ang ), sa = Math.sin( o.ang );
	const len = o.len, wMax = o.w, bend = o.bend || 0;
	const pad = wMax * 1.35 + Math.abs( bend ) + 0.025;
	const x1 = o.x + ca * len - sa * bend;
	const y1 = o.y + sa * len + ca * bend;
	const minX = Math.max( 3, Math.floor( ( Math.min( o.x, x1 ) - pad ) * S ) );
	const maxX = Math.min( S - 4, Math.ceil( ( Math.max( o.x, x1 ) + pad ) * S ) );
	const minY = Math.max( 3, Math.floor( ( Math.min( o.y, y1 ) - pad ) * S ) );
	const maxY = Math.min( S - 4, Math.ceil( ( Math.max( o.y, y1 ) + pad ) * S ) );

	const round = o.round ?? 0.65;
	const notch = o.notch ?? 0.0;
	const tone = o.tone ?? 0.55;
	const strength = o.strength ?? 1.0;
	const tipBoost = o.tipBoost ?? 0.72;
	const seed = o.seed | 0;

	for ( let py = minY; py <= maxY; py ++ ) {

		const ny = ( py + 0.5 ) / S - o.y;
		for ( let px = minX; px <= maxX; px ++ ) {

			const nx = ( px + 0.5 ) / S - o.x;
			const u = nx * ca + ny * sa;
			const t = u / len;
			if ( t < - 0.10 || t > 1.06 ) continue;
			const v = ( - nx * sa + ny * ca ) - bend * t * t;

			// graceful botanical leaf taper: fuller near 0.35..0.55, smoothly pointed at tip
			const tc = clamp01( t );
			const asym = Math.pow( tc, 0.82 );
			let profile = Math.pow( Math.sin( Math.PI * clamp01( 0.06 + 0.94 * asym ) ), round );
			if ( notch > 0 ) {

				// subtle organic petal/leaflet scallop (never harsh sawtooth)
				profile *= 1.0 - notch * 0.25 * ( 0.5 - 0.5 * Math.cos( tc * 4.0 * Math.PI + seed ) );

			}

			// quick coarse reject before noise
			if ( Math.abs( v ) > wMax * ( profile * 1.4 + 0.08 ) ) continue;

			const wNoise = vnoise( px * 0.085 + seed * 1.7, py * 0.085 - seed * 2.1, seed + 7 );
			const hw = wMax * profile * ( 0.84 + 0.32 * wNoise );
			if ( hw <= 0.0006 ) continue;

			const d = Math.abs( v ) / hw;
			const endD = t < 0 ? - t / 0.10 : t > 1 ? ( t - 1 ) / 0.06 : 0;
			const dist = Math.hypot( d, endD * 1.2 );
			if ( dist >= 1.08 ) continue;

			const cov = sstep( 1.06, 0.30, dist ) * strength;
			if ( cov <= 0.003 ) continue;

			const k = py * S + px;
			const prevA = tile.alpha[ k ];
			const nextA = Math.min( 1.0, prevA + cov * ( 1.0 - prevA * 0.55 ) );
			// newer outer leaves slightly overwrite inner wash so individual overlapping brushstrokes stay visible!
			const blend = clamp01( cov * ( 0.72 + 0.28 * ( 1 - prevA ) ) );

			// soft luminous mid-wash + watercolor pigment gradient along leaf length
			const midrib = Math.exp( - d * d * 7.0 ) * 0.11;
			const strokeTone = clamp01( tone * ( 0.82 + 0.30 * tc ) + midrib + ( wNoise - 0.5 ) * 0.14 );
			tile.wash[ k ] = tile.wash[ k ] * ( 1 - blend ) + strokeTone * blend;

			// watercolor backrun: dark pigment settles along the drying rim of each painted leaf!
			const rim = sstep( 0.56, 0.88, dist ) * ( 1.0 - sstep( 0.90, 1.08, dist ) );
			tile.pool[ k ] = Math.min( 1.0, Math.max( tile.pool[ k ] * ( 1 - cov * 0.45 ), rim * 0.85 * strength ) );

			const tipVal = clamp01( ( tc * tc * 0.74 + sstep( 0.48, 0.94, dist ) * 0.40 ) * tipBoost );
			tile.tip[ k ] = Math.max( tile.tip[ k ], tipVal * cov );

			tile.alpha[ k ] = nextA;

		}

	}

}

// Stamp a soft wet-on-wet watercolor blotch (used for lush organic pigment hearts and misty moss pads).
function stampWashDab( tile, cx, cy, rx, ry, ang, tone, strength, tipVal, seed ) {

	const S = TILE_SIZE;
	const ca = Math.cos( ang ), sa = Math.sin( ang );
	const rMax = Math.max( rx, ry ) * 1.32;
	const minX = Math.max( 3, Math.floor( ( cx - rMax ) * S ) );
	const maxX = Math.min( S - 4, Math.ceil( ( cx + rMax ) * S ) );
	const minY = Math.max( 3, Math.floor( ( cy - rMax ) * S ) );
	const maxY = Math.min( S - 4, Math.ceil( ( cy + rMax ) * S ) );

	for ( let py = minY; py <= maxY; py ++ ) {

		const dy = ( py + 0.5 ) / S - cy;
		for ( let px = minX; px <= maxX; px ++ ) {

			const dx = ( px + 0.5 ) / S - cx;
			const lx = ( dx * ca + dy * sa ) / rx;
			const ly = ( - dx * sa + dy * ca ) / ry;
			const r = Math.hypot( lx, ly );
			if ( r > 1.35 ) continue;
			const n = vnoise( px * 0.08 + seed * 3.1, py * 0.08 - seed * 1.9, seed + 11 );
			const d = r / ( 0.80 + 0.40 * n );
			if ( d >= 1.08 ) continue;

			const cov = sstep( 1.06, 0.24, d ) * strength;
			const k = py * S + px;
			const prevA = tile.alpha[ k ];
			tile.alpha[ k ] = Math.min( 1.0, prevA + cov * ( 1.0 - prevA * 0.55 ) );
			const blend = cov / ( prevA + cov + 1e-4 );
			tile.wash[ k ] = tile.wash[ k ] * ( 1 - blend ) + clamp01( tone + ( n - 0.5 ) * 0.18 ) * blend;
			const rim = sstep( 0.58, 0.88, d ) * ( 1.0 - sstep( 0.92, 1.08, d ) );
			tile.pool[ k ] = Math.min( 1.0, Math.max( tile.pool[ k ], rim * 0.72 * strength ) );
			tile.tip[ k ] = Math.max( tile.tip[ k ], tipVal * cov );

		}

	}

}

// Stamp a delicate miniature fan of 3-5 tiny painterly leaves radiating from a twig tip —
// THIS is what gives reference Images 1 & 2 ("Watercolor Bush") its lush feathery botanical detail!
function stampLeafletFan( tile, x, y, baseAng, scale, tone, rand, seedBase ) {

	const count = 3 + ( rand() < 0.5 ? 2 : 0 );
	const spread = 1.05 + rand() * 0.45;
	for ( let i = 0; i < count; i ++ ) {

		const u = count > 1 ? ( i / ( count - 1 ) ) * 2 - 1 : 0;
		const ang = baseAng + u * spread * 0.55 + ( rand() - 0.5 ) * 0.18;
		const len = scale * ( 1.0 - Math.abs( u ) * 0.26 ) * ( 0.84 + rand() * 0.34 );
		stampLeaf( tile, {
			x: x + Math.cos( ang ) * scale * 0.08,
			y: y + Math.sin( ang ) * scale * 0.08,
			ang,
			len,
			w: len * ( 0.24 + rand() * 0.10 ),
			bend: ( rand() - 0.5 ) * len * 0.24,
			round: 0.62,
			notch: 0.22,
			tone: clamp01( tone + ( rand() - 0.5 ) * 0.24 ),
			strength: 0.92,
			tipBoost: 0.94,
			seed: seedBase + i * 17,
		} );

	}

}

function finalizeTile( atlas, tx, ty, tile, seed, opts = {} ) {

	const S = TILE_SIZE;
	const ox = tx * S, oy = ty * S;
	const edgeCutoff = opts.edgeCutoff ?? 0.22;
	const edgeBoost = opts.edgeBoost ?? 1.24;

	for ( let y = 0; y < S; y ++ ) {

		for ( let x = 0; x < S; x ++ ) {

			const k = y * S + x;
			const rawA = tile.alpha[ k ];
			const o = ( ( oy + y ) * ATLAS_SIZE + ( ox + x ) ) * 4;
			if ( rawA <= 0.01 ) {

				atlas[ o ] = 128; atlas[ o + 1 ] = 0; atlas[ o + 2 ] = 0; atlas[ o + 3 ] = 0;
				continue;

			}

			// cold-press watercolor paper granulation
			const paper = fbm( x * 0.072, y * 0.072, seed + 101 );
			const tooth = vnoise( x * 0.22, y * 0.22, seed + 207 );

			let a = clamp01( ( rawA + ( paper - 0.48 ) * 0.14 - edgeCutoff ) / ( 1.0 - edgeCutoff ) * edgeBoost );
			const border = Math.min( x, y, S - 1 - x, S - 1 - y );
			if ( border < 4 ) a *= border / 4;

			const r = clamp01( tile.wash[ k ] * 0.78 + paper * 0.15 + tooth * 0.08 );
			const outerEdge = sstep( 0.14, 0.54, a ) * ( 1.0 - sstep( 0.58, 0.95, a ) );
			const g = clamp01( tile.pool[ k ] * 0.70 + outerEdge * 0.52 + ( 1.0 - paper ) * 0.12 );
			const b = clamp01( tile.tip[ k ] * 0.84 + outerEdge * 0.24 );

			atlas[ o ] = ( r * 255 + 0.5 ) | 0;
			atlas[ o + 1 ] = ( g * 255 + 0.5 ) | 0;
			atlas[ o + 2 ] = ( b * 255 + 0.5 ) | 0;
			atlas[ o + 3 ] = ( a * 255 + 0.5 ) | 0;

		}

	}

}

// ---------------------------------------------------------------------------------- Tile 0: Watercolor Bush Splatter (Images 1 & 2!)
// Lush organic watercolor brush-splatter made from overlapping feathery leaflet fans + wet wash core + delicate outer leaf tips!
function paintBushSplatter( atlas ) {

	const rand = mulberry32( 104729 );
	const tile = makeTile();

	// 1) Compact textured watercolor pigment heart with airy organic gaps
	for ( let i = 0; i < 6; i ++ ) {

		const a = i * TAU / 6 + rand() * 0.6;
		const d = 0.03 + rand() * 0.08;
		stampWashDab( tile, 0.5 + Math.cos( a ) * d, 0.5 + Math.sin( a ) * d, 0.11 + rand() * 0.05, 0.09 + rand() * 0.04, rand() * TAU, 0.32 + rand() * 0.22, 0.82, 0.20, 10 + i * 19 );

	}

	// 2) Inner layered cluster of crisp varied watercolor leaves (stronger tone contrast so individual brush dabs pop!)
	for ( let i = 0; i < 22; i ++ ) {

		const ang = ( i / 22 ) * TAU + ( rand() - 0.5 ) * 0.38;
		const r0 = 0.02 + rand() * 0.12;
		stampLeaf( tile, {
			x: 0.5 + Math.cos( ang ) * r0,
			y: 0.5 + Math.sin( ang ) * r0,
			ang: ang + ( rand() - 0.5 ) * 0.52,
			len: 0.14 + rand() * 0.11,
			w: 0.040 + rand() * 0.022,
			bend: ( rand() - 0.5 ) * 0.04,
			round: 0.58,
			notch: 0.22,
			tone: 0.30 + rand() * 0.50,
			strength: 0.92,
			tipBoost: 0.72,
			seed: 120 + i * 17,
		} );

	}

	// 3) Asymmetric lacy ring of 16 fine botanical leaflet fans (tighter delicate sprigs like reference Images 1 & 2!)
	for ( let i = 0; i < 16; i ++ ) {

		const ang = ( i / 16 ) * TAU + ( rand() - 0.5 ) * 0.28;
		const r0 = 0.13 + rand() * 0.12;
		const scale = ( i % 3 === 0 ? 0.17 : 0.12 ) + rand() * 0.05;
		stampLeafletFan( tile, 0.5 + Math.cos( ang ) * r0, 0.5 + Math.sin( ang ) * r0, ang + ( rand() - 0.5 ) * 0.30, scale, 0.48 + rand() * 0.42, rand, 450 + i * 67 );

	}

	// 4) Fine outer watercolor brush-flicks & tiny stray leaf tips around the airy feathered rim
	for ( let i = 0; i < 20; i ++ ) {

		const ang = rand() * TAU;
		const r0 = 0.28 + rand() * 0.13;
		stampLeaf( tile, {
			x: 0.5 + Math.cos( ang ) * r0,
			y: 0.5 + Math.sin( ang ) * r0,
			ang: ang + ( rand() - 0.5 ) * 0.7,
			len: 0.045 + rand() * 0.042,
			w: 0.015 + rand() * 0.011,
			bend: ( rand() - 0.5 ) * 0.014,
			round: 0.52,
			tone: 0.62 + rand() * 0.34,
			strength: 0.88,
			tipBoost: 1.0,
			seed: 1350 + i * 23,
		} );

	}

	finalizeTile( atlas, 0, 0, tile, 11, { edgeCutoff: 0.22, edgeBoost: 1.24 } );

}

// ---------------------------------------------------------------------------------- Tile 1: Dread Wetland Cypress & Mangrove Weeping Plume
// Asymmetric horizontal cloud of dense dark needle-sprigs & organically clustered drooping weeping boughs!
function paintWetlandPlume( atlas ) {

	const rand = mulberry32( 229117 );
	const tile = makeTile();

	// 1) Asymmetric dark brooding bough heart (slightly arched on top, wider left-to-right)
	const lumps = [
		[ 0.27, 0.48, 0.13, 0.09 ], [ 0.42, 0.42, 0.16, 0.11 ], [ 0.58, 0.41, 0.17, 0.11 ],
		[ 0.72, 0.47, 0.14, 0.09 ], [ 0.50, 0.51, 0.18, 0.09 ],
	];
	for ( let i = 0; i < lumps.length; i ++ ) {

		const [ cx, cy, rx, ry ] = lumps[ i ];
		stampWashDab( tile, cx, cy, rx, ry, ( rand() - 0.5 ) * 0.4, 0.30 + rand() * 0.20, 0.90, 0.20, 40 + i * 29 );

	}

	// 2) Layered cypress & willow-like needle sprays fanning outward & arching gently downward along the silhouette
	for ( let i = 0; i < 16; i ++ ) {

		const u = ( i / 15 ) * 2 - 1;
		const cx = 0.5 + u * 0.26 + ( rand() - 0.5 ) * 0.06;
		const cy = 0.43 + u * u * 0.09 + ( rand() - 0.5 ) * 0.05;
		// upper & side bough sprays arch out horizontally and slightly up/down
		const ang = u >= 0 ? ( - 0.45 + rand() * 1.15 ) : ( Math.PI + 0.45 - rand() * 1.15 );
		stampLeafletFan( tile, cx, cy, ang, 0.13 + ( 1 - Math.abs( u ) * 0.35 ) * 0.08, 0.40 + rand() * 0.30, rand, 1800 + i * 71 );

	}

	// 3) Uneven soft crown billows along the top arch
	for ( let i = 0; i < 7; i ++ ) {

		const u = ( i / 6 ) * 2 - 1;
		const cx = 0.5 + u * 0.24;
		const cy = 0.38 + u * u * 0.08;
		const ang = - Math.PI * 0.5 + u * 0.65 + ( rand() - 0.5 ) * 0.35;
		stampLeafletFan( tile, cx, cy, ang, 0.12 + rand() * 0.06, 0.54 + rand() * 0.28, rand, 2900 + i * 53 );

	}

	// 4) Organic asymmetrically-clustered weeping cypress tips draping gracefully along bottom corners & middle
	const droopClusters = [
		{ x: 0.24, y: 0.53, ang: 2.15, sc: 0.15 },
		{ x: 0.37, y: 0.54, ang: 1.78, sc: 0.17 },
		{ x: 0.53, y: 0.55, ang: 1.48, sc: 0.19 },
		{ x: 0.68, y: 0.53, ang: 1.18, sc: 0.16 },
		{ x: 0.78, y: 0.51, ang: 0.92, sc: 0.13 },
	];
	for ( let i = 0; i < droopClusters.length; i ++ ) {

		const dc = droopClusters[ i ];
		stampLeafletFan( tile, dc.x, dc.y, dc.ang, dc.sc, 0.26 + rand() * 0.22, rand, 3400 + i * 61 );

	}

	finalizeTile( atlas, 1, 0, tile, 23, { edgeCutoff: 0.20, edgeBoost: 1.25 } );

}

// ---------------------------------------------------------------------------------- Tile 2: Crisp Airy Tropical Leaf Rosette
// Distinct graceful almond-shaped painterly leaves & soft buds with airy open gaps (great for shrubs & bright crowns).
function paintTropicalSpray( atlas ) {

	const rand = mulberry32( 319993 );
	const tile = makeTile();

	stampWashDab( tile, 0.5, 0.51, 0.13, 0.12, 0.4, 0.38, 0.84, 0.22, 31 );
	stampWashDab( tile, 0.47, 0.47, 0.10, 0.09, - 0.6, 0.48, 0.80, 0.26, 47 );

	// 15 overlapping lush pointed botanical leaves radiating organically
	for ( let i = 0; i < 15; i ++ ) {

		const ang = ( i / 15 ) * TAU + ( rand() - 0.5 ) * 0.30;
		const r0 = 0.03 + rand() * 0.08;
		const big = i % 2 === 0;
		stampLeaf( tile, {
			x: 0.5 + Math.cos( ang ) * r0,
			y: 0.5 + Math.sin( ang ) * r0,
			ang: ang + ( rand() - 0.5 ) * 0.22,
			len: ( big ? 0.31 : 0.23 ) + rand() * 0.07,
			w: ( big ? 0.072 : 0.056 ) + rand() * 0.016,
			bend: ( rand() - 0.5 ) * 0.052,
			round: 0.64,
			notch: 0.12,
			tone: 0.42 + rand() * 0.42,
			strength: 0.94,
			tipBoost: 0.90,
			seed: 4200 + i * 19,
		} );

	}

	// 9 smaller sunlit foreground leaf sprigs layered over the rosette for depth
	for ( let i = 0; i < 9; i ++ ) {

		const ang = ( i / 9 ) * TAU + 0.32 + ( rand() - 0.5 ) * 0.28;
		const r0 = 0.12 + rand() * 0.10;
		stampLeafletFan( tile, 0.5 + Math.cos( ang ) * r0, 0.5 + Math.sin( ang ) * r0, ang, 0.13 + rand() * 0.04, 0.60 + rand() * 0.30, rand, 4700 + i * 47 );

	}

	finalizeTile( atlas, 0, 1, tile, 37, { edgeCutoff: 0.22, edgeBoost: 1.24 } );

}

// ---------------------------------------------------------------------------------- Tile 3: Lacy Gossamer Dread Spanish Moss Curtain
// Organic arched bough-drape top + 12 irregular lacy tattered bayou moss festoons of wildly varied length.
function paintSpanishMoss( atlas ) {

	const rand = mulberry32( 481921 );
	const tile = makeTile();
	const S = TILE_SIZE;

	// Curved organic top attachment cluster (tapers gracefully at left & right ends — no boxy bar!)
	for ( let i = 0; i < 9; i ++ ) {

		const u = ( i / 8 ) * 2 - 1;
		const cx = 0.5 + u * 0.34;
		const cy = 0.09 + u * u * 0.07 + ( rand() - 0.5 ) * 0.025;
		const rx = ( 0.085 - Math.abs( u ) * 0.032 ) * ( 0.85 + rand() * 0.3 );
		stampWashDab( tile, cx, cy, rx, 0.052, u * 0.35, 0.32 + rand() * 0.18, 0.84, 0.25, 5100 + i * 23 );

	}

	// 12 organic lacy tattered festoons of varying length, clustering naturally in the middle
	const strands = [
		{ x: 0.16, y0: 0.15, len: 0.34, w: 0.028, freq: 11, sway: 0.018 },
		{ x: 0.23, y0: 0.12, len: 0.56, w: 0.036, freq: 13, sway: - 0.022 },
		{ x: 0.30, y0: 0.10, len: 0.44, w: 0.024, freq: 15, sway: 0.016 },
		{ x: 0.36, y0: 0.08, len: 0.78, w: 0.044, freq: 12, sway: - 0.024 },
		{ x: 0.43, y0: 0.07, len: 0.64, w: 0.032, freq: 14, sway: 0.020 },
		{ x: 0.50, y0: 0.06, len: 0.87, w: 0.048, freq: 11, sway: - 0.026 },
		{ x: 0.57, y0: 0.07, len: 0.72, w: 0.036, freq: 13, sway: 0.022 },
		{ x: 0.63, y0: 0.08, len: 0.82, w: 0.042, freq: 12, sway: - 0.020 },
		{ x: 0.70, y0: 0.10, len: 0.52, w: 0.028, freq: 14, sway: 0.018 },
		{ x: 0.76, y0: 0.12, len: 0.62, w: 0.034, freq: 12, sway: - 0.022 },
		{ x: 0.82, y0: 0.14, len: 0.38, w: 0.024, freq: 11, sway: 0.015 },
		{ x: 0.47, y0: 0.09, len: 0.50, w: 0.026, freq: 16, sway: 0.026 },
	];

	for ( let si = 0; si < strands.length; si ++ ) {

		const st = strands[ si ];
		const yStart = st.y0;
		const yEnd = Math.min( 0.95, yStart + st.len );
		const minY = Math.max( 4, Math.floor( yStart * S ) );
		const maxY = Math.min( S - 4, Math.ceil( yEnd * S ) );

		for ( let py = minY; py <= maxY; py ++ ) {

			const v = ( py + 0.5 ) / S;
			const t = clamp01( ( v - yStart ) / ( yEnd - yStart ) );
			const cx = st.x + Math.sin( t * 4.6 + si * 2.1 ) * st.sway + ( vnoise( t * 5.0, si * 4.3, 701 ) - 0.5 ) * 0.03;
			// irregular tattered moss-tuft lumps + fine lacy wisps
			const lump = 0.45 + 0.75 * Math.pow( 0.5 + 0.5 * Math.sin( t * st.freq * Math.PI + si * 1.7 ), 1.6 );
			const hw = st.w * ( 1.0 - t * 0.78 ) * lump;

			const minX = Math.max( 4, Math.floor( ( cx - hw * 2.0 ) * S ) );
			const maxX = Math.min( S - 4, Math.ceil( ( cx + hw * 2.0 ) * S ) );

			for ( let px = minX; px <= maxX; px ++ ) {

				const u = ( px + 0.5 ) / S;
				const dx = Math.abs( u - cx ) / Math.max( hw, 0.002 );
				if ( dx > 1.55 ) continue;

				const wisp = fbm( u * 30.0 + si * 2.3, v * 16.0, 773 + si * 13 );
				const fine = vnoise( u * 64.0, v * 32.0, 811 + si * 7 );
				const d = dx + ( wisp - 0.5 ) * 0.88 + ( fine - 0.5 ) * 0.44;
				const endFade = sstep( 1.0, 0.74, t );
				const cov = sstep( 1.08, 0.24, d ) * endFade * ( 0.68 + 0.40 * wisp );
				if ( cov <= 0.005 ) continue;

				const k = py * S + px;
				const prevA = tile.alpha[ k ];
				tile.alpha[ k ] = Math.min( 1.0, prevA + cov * ( 1.0 - prevA * 0.45 ) );
				const tone = clamp01( 0.26 + 0.52 * t + ( wisp - 0.5 ) * 0.24 );
				const blend = cov / ( prevA + cov + 1e-4 );
				tile.wash[ k ] = tile.wash[ k ] * ( 1 - blend ) + tone * blend;
				tile.pool[ k ] = Math.max( tile.pool[ k ], sstep( 0.52, 0.90, d ) * 0.62 * cov );
				tile.tip[ k ] = Math.max( tile.tip[ k ], clamp01( ( 0.35 + 0.65 * t ) * cov ) );

			}

		}

	}

	finalizeTile( atlas, 1, 1, tile, 53, { edgeCutoff: 0.18, edgeBoost: 1.28 } );

}

let _cachedData = null;

export function buildWatercolorAtlasData() {

	if ( _cachedData ) return _cachedData;
	const data = new Uint8Array( ATLAS_SIZE * ATLAS_SIZE * 4 );
	paintBushSplatter( data );
	paintWetlandPlume( data );
	paintTropicalSpray( data );
	paintSpanishMoss( data );
	_cachedData = data;
	return data;

}

let _cachedTex = null;

export function getWatercolorAtlasTexture( TextureClass, generateMipmapsFn ) {

	if ( _cachedTex ) return _cachedTex;
	const data = buildWatercolorAtlasData();
	const tex = new TextureClass( {
		label: 'watercolorLeafAtlas',
		width: ATLAS_SIZE,
		height: ATLAS_SIZE,
		format: 'rgba8unorm',
		mips: true,
		usage: [ 'sample', 'copyDst' ],
		sampler: 'linearClamp',
		data,
	} );
	tex.getGPU();
	generateMipmapsFn( tex );
	_cachedTex = tex;
	return tex;

}
