	const darkVar = seed % 3 === 1;
	const lo = darkVar ? K.deepFernLo : K.fernLo, mid = darkVar ? K.deepFern : K.fern, hi = darkVar ? K.deepFernHi : K.fernHi;
	const segs = [ 4, 2, 1 ][ lod ], sides = [ 5, 4, 3 ][ lod ];
	const path = [];
	for ( let i = 0; i <= segs; i ++ ) {

		const t = i / segs;
		path.push( { p: [ lean * t * t, H * t, lean * 0.4 * t ], r: 0.17 - 0.05 * t + ( i === 0 ? 0.06 : 0 ), c: mixC( K.barkLo, K.bark, 0.18 + 0.48 * t ), sway: 0.18 * t * t, ao: 0.48 + 0.44 * Math.min( 1, t * 3 ) } );

	}
	tube( g, path, sides );
	const top = [ lean, H - 0.04, lean * 0.4 ];
	const nF = [ 9, 6, 4 ][ lod ], fSegs = [ 5, 3, 2 ][ lod ], width = [ 0.62, 0.76, 1.02 ][ lod ];
	const y0 = rand() * TAU;
	for ( let i = 0; i < nF; i ++ ) {

		const u = nF > 1 ? i / ( nF - 1 ) : 0;
		frond( g, {
			base: top, yaw: y0 + i * 2.39996 + ( rand() - 0.5 ) * 0.25, elev: 0.94 - 0.82 * u, len: rnd( rand, 2.4, 3.1 ), width, segs: fSegs,
			droop: 0.95 + 1.15 * u, fold: 0.22, teeth: lod === 0 ? 0.48 : 0.3, cBase: mixC( lo, mid, 0.35 ), cTip: mixC( mid, hi, 1 - u * 0.7 ),
			sway0: 0.18, sway1: 0.68, leaf: 0.62, ao0: 0.46, phase: rand(),
		} );

	}
	return g.done();

}

// Banana / heliconia fan: broad luminous paddles on a short green stem.
function buildBanana( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint();
	const hs = rnd( rand, 1.1, 1.8 );
	tube( g, [
		{ p: [ 0, 0, 0 ], r: 0.24, c: mixC( K.bananaLo, K.stem, 0.4 ), sway: 0, ao: 0.5 },
		...( lod === 0 ? [ { p: [ 0.03, hs * 0.5, 0.02 ], r: 0.18, c: K.stem, sway: 0.04, ao: 0.8 } ] : [] ),
		{ p: [ 0.06, hs, 0.04 ], r: 0.12, c: mixC( K.stem, K.bananaHi, 0.4 ), sway: 0.09, ao: 0.9 },
	], [ 5, 4, 3 ][ lod ] );
	const top = [ 0.06, hs - 0.05, 0.04 ];
	const nF = [ 7, 5, 4 ][ lod ], fSegs = [ 4, 2, 2 ][ lod ], width = [ 0.52, 0.60, 0.74 ][ lod ];
	const y0 = rand() * TAU;
	for ( let i = 0; i < nF; i ++ ) {

		const u = nF > 1 ? i / ( nF - 1 ) : 0;
		frond( g, {
			base: top, yaw: y0 + i * 2.39996 + ( rand() - 0.5 ) * 0.3, elev: 1.28 - 0.85 * u, len: rnd( rand, 2.3, 3.1 ), width, segs: fSegs,
			droop: 0.36 + 0.92 * u, fold: 0.34, teeth: 0, round: 0.45, cBase: mixC( K.bananaLo, K.banana, 0.48 ), cTip: mixC( K.banana, K.bananaHi, 1 - u * 0.7 ),
			sway0: 0.09, sway1: 0.56, leaf: 0.7, ao0: 0.48, phase: rand(),
		} );

	}
	return g.done();

}

// DREAD RED MANGROVE: twisted dark wet mahogany-peat stilt roots + brooding dark-green feathery umbrella + swaying moss wisps!
function buildMangrove( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint(), lp = new LeafPaint();
	const H = rnd( rand, 5.8, 7.9 ), hb = rnd( rand, 1.6, 2.2 );
	const nRoots = [ 8, 5, 3 ][ lod ], a0 = rand() * TAU;
	const wet = mixC( K.mgBarkLo, K.mgBark, 0.22 );
	for ( let i = 0; i < nRoots; i ++ ) {

		const a = a0 + i * TAU / nRoots + ( rand() - 0.5 ) * 0.48;
		const R = rnd( rand, 1.6, 2.9 ), ca = Math.cos( a ), sa = Math.sin( a );
		const foot = { p: [ ca * R, - 0.62, sa * R ], r: 0.09, c: wet, ao: 0.38 };
		const kneeH = hb * rnd( rand, 0.58, 0.86 );
		const knee = { p: [ ca * R * 0.72, kneeH, sa * R * 0.72 ], r: 0.11, c: mixC( K.mgBark, K.mgBarkHi, 0.45 ), ao: 0.76 };
		const join = { p: [ ca * 0.1, hb * rnd( rand, 0.9, 1.08 ), sa * 0.1 ], r: 0.145, c: K.mgBark, ao: 0.64 };
		tube( g, lod === 2 ? [ foot, join ] : [ foot, knee, join ], 3 );
		if ( lod === 0 && i % 2 === 0 ) {

			const b = a + rnd( rand, 0.35, 0.7 ) * ( rand() < 0.5 ? - 1 : 1 );
			tube( g, [
				{ p: [ ca * R * 0.5, kneeH + ( join.p[ 1 ] - kneeH ) * 0.45, sa * R * 0.5 ], r: 0.075, c: K.mgBark, ao: 0.68 },
				{ p: [ Math.cos( b ) * R * 1.08, - 0.62, Math.sin( b ) * R * 1.08 ], r: 0.06, c: wet, ao: 0.38 },
			], 3 );

		}

	}
	const tx = rnd( rand, - 0.55, 0.55 ), tz = rnd( rand, - 0.55, 0.55 ), th = H * 0.60;
	const trunk = [
		{ p: [ 0, hb * 0.84, 0 ], r: 0.22, c: K.mgBark, sway: 0.02, ao: 0.54 },
		...( lod < 2 ? [ { p: [ - tx * 0.5, hb + ( th - hb ) * 0.5, tz * 0.6 ], r: 0.18, c: mixC( K.mgBark, K.mgBarkHi, 0.35 ), sway: 0.07, ao: 0.76 } ] : [] ),
		{ p: [ tx, th, tz ], r: 0.13, c: K.mgBark, sway: 0.14, ao: 0.54 },
	];
	tube( g, trunk, [ 5, 4, 3 ][ lod ] );
	const core = [ tx, H * 0.78, tz ];

	if ( lod === 2 ) {

		dabCloud( lp, [ tx, H * 0.80, tz ], [ 3.4, 1.6, 3.2 ], 6, {
			rand, top: K.mgHi, mid: K.mg, bottom: K.mgLo, coreCol: K.mgCore, flat: 0.55,
			tiles: [ 1, 0 ], dabScale: 0.90, rotSpin: 1.1, sway: 0.24, swayR: 0.12, ao0: 0.28, ao1: 0.95, core, coreMix: 0.5,
		} );
		return g.done( lp );

	}

	const nP = lod === 0 ? 4 : 3, p0 = rand() * TAU;
	for ( let k = 0; k < nP; k ++ ) {

		const u = nP > 1 ? k / ( nP - 1 ) : 1;
		const a = p0 + k * 2.15, d = k === nP - 1 ? rnd( rand, 0.1, 0.5 ) : rnd( rand, 1.2, 2.2 );
		const rx = rnd( rand, 1.7, 2.5 ) * ( 1 - 0.18 * u );
		const c = [ tx + Math.cos( a ) * d, H * ( 0.66 + 0.28 * u ), tz + Math.sin( a ) * d ];
		if ( lod === 0 ) {

			tube( g, [
				{ p: [ tx, th - 0.12, tz ], r: 0.095, c: K.mgBark, sway: 0.14, ao: 0.52 },
				{ p: [ c[ 0 ], c[ 1 ] - rx * 0.12, c[ 2 ] ], r: 0.05, c: K.mgBarkLo, sway: 0.22, ao: 0.38 },
			], 3 );

		}
		// Brooding dark swamp-emerald watercolor leaf plume (Tile 1 + Tile 0)
		dabCloud( lp, c, [ rx * 1.15, rx * 0.54, rx * rnd( rand, 0.90, 1.12 ) ], lod === 0 ? 11 : 4, {
			rand, top: mixC( K.mg, K.mgHi, 0.45 + 0.50 * u ), mid: K.mg, bottom: K.mgLo, coreCol: K.mgCore, flat: 0.56,
			tiles: [ 1, 1, 0 ], dabScale: lod === 0 ? 0.62 : 0.88, rotSpin: 0.95, sway: 0.18 + 0.16 * u, swayR: 0.12, ao0: 0.26, ao1: 0.98, core, coreMix: 0.48,
		} );
		// Occasional hanging damp Spanish moss wisp beneath outer mangrove boughs
		if ( lod === 0 && k < 2 ) {

			const ma = a + ( rand() - 0.5 ) * 0.7;
			const mx = c[ 0 ] + Math.cos( ma ) * rx * 0.55;
			const mz = c[ 2 ] + Math.sin( ma ) * rx * 0.55;
			lp.moss( [ mx, c[ 1 ] - rx * 0.16, mz ], [ Math.cos( ma ) * 0.6, 0.5, Math.sin( ma ) * 0.6 ], rnd( rand, 0.55, 0.85 ), rnd( rand, 1.5, 2.6 ), mixC( K.mossLo, K.moss, rand() ), 0.24, 0.62, rand() );

		}

	}
	return g.done( lp );

}

// DREAD BALD CYPRESS: monumental dark fluted swamp giant with sweeping weeping needle tiers & swaying Spanish moss curtains!
function buildCypress( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint(), lp = new LeafPaint();
	const H = rnd( rand, 13.5, 17.5 );
	const node = ( y, r, flute, t ) => ( {
		p: [ Math.sin( t * 2.4 + seed ) * 0.24 * t, y, Math.cos( t * 2 + seed ) * 0.24 * t ],
		r, flute,
		c: mixC( K.cypBarkLo, K.cypBark, 0.18 + 0.82 * Math.min( 1, t * 4 ) ),
		sway: 0.22 * t * t,
		ao: 0.42 + 0.58 * Math.min( 1, t * 5 ),
	} );
	const path = lod === 0
		? [ node( - 0.3, 1.25, 0.34, 0 ), node( 1.0, 0.70, 0.24, 0.06 ), node( 2.8, 0.46, 0.08, 0.17 ), node( H * 0.52, 0.34, 0, 0.52 ), node( H * 0.90, 0.14, 0, 0.90 ) ]
		: lod === 1 ? [ node( - 0.3, 1.02, 0.18, 0 ), node( 2.6, 0.46, 0, 0.16 ), node( H * 0.90, 0.14, 0, 0.90 ) ]
			: [ node( - 0.3, 0.82, 0, 0 ), node( H * 0.90, 0.14, 0, 0.90 ) ];
	tube( g, path, [ 8, 5, 3 ][ lod ] );

	const core = [ 0, H * 0.72, 0 ];
	const nT = [ 4, 3, 2 ][ lod ];
	const b0 = rand() * TAU;

	for ( let k = 0; k < nT; k ++ ) {

		const u = nT > 1 ? k / ( nT - 1 ) : 1;
		const tierY = H * lerp( 0.48, 0.94, u );
		const rx = lerp( 4.1, 1.85, u ) * rnd( rand, 0.92, 1.12 ) * ( lod === 2 ? 1.18 : 1 );
		const offA = b0 + k * 2.1, off = rx * 0.16;
		const cx = Math.cos( offA ) * off, cz = Math.sin( offA ) * off;

		// Gnarled horizontal dark cypress boughs visibly reaching out underneath the wide canopy tiers!
		if ( lod === 0 && k < nT - 1 ) {

			const nBough = k === 0 ? 4 : 3;
			for ( let b = 0; b < nBough; b ++ ) {

				const ba = b0 + k * 1.3 + b * TAU / nBough + ( rand() - 0.5 ) * 0.4;
				const bl = rx * rnd( rand, 0.65, 0.92 );
				const by = tierY - 0.35 - rand() * 0.25;
				const ex = cx + Math.cos( ba ) * bl, ez = cz + Math.sin( ba ) * bl;
				tube( g, [
					{ p: [ cx * 0.2, by - 0.2, cz * 0.2 ], r: 0.14 * ( 1 - u * 0.35 ), c: K.cypBark, sway: 0.14 + 0.12 * u, ao: 0.5 },
					{ p: [ ex * 0.55, by + 0.12, ez * 0.55 ], r: 0.085, c: K.cypBark, sway: 0.20 + 0.14 * u, ao: 0.55 },
					{ p: [ ex, by - 0.12, ez ], r: 0.04, c: K.cypBarkLo, sway: 0.26 + 0.16 * u, ao: 0.45 },
				], 3 );
				// Draped eerie Spanish moss curtain hanging right off each gnarled cypress limb!
				if ( b % 2 === 0 || k === 0 ) {

					const mx = cx + Math.cos( ba ) * bl * rnd( rand, 0.58, 0.92 );
					const mz = cz + Math.sin( ba ) * bl * rnd( rand, 0.58, 0.92 );
					const mCol = mixC( K.mossLo, K.mossHi, 0.25 + 0.55 * rand() );
					lp.moss(
						[ mx, by - 0.05, mz ],
						[ Math.cos( ba ) * 0.65, 0.45, Math.sin( ba ) * 0.65 ],
						rnd( rand, 0.72, 1.25 ),
						rnd( rand, 2.4, 4.8 ) * ( 1.0 - u * 0.3 ),
						mCol,
						0.22 + 0.14 * u,
						0.58 + 0.25 * u,
						rand(),
					);

				}

			}

		} else if ( lod === 1 && k === 0 ) {

			// Mid LOD keeps 2 silhouette-defining swaying Spanish moss curtains under the lowest bough!
			for ( let b = 0; b < 2; b ++ ) {

				const ba = b0 + b * Math.PI + rand() * 0.8;
				const mx = Math.cos( ba ) * rx * 0.65, mz = Math.sin( ba ) * rx * 0.65;
				lp.moss( [ mx, tierY - 0.25, mz ], [ Math.cos( ba ) * 0.6, 0.5, Math.sin( ba ) * 0.6 ], 1.1, 3.6, K.moss, 0.22, 0.62, rand() );

			}

		}

		// Sweeping ancient brooding dark-green cypress needle-plume tier (Tile 1!)
		const nDabs = lod === 0 ? ( k === 0 ? 16 : k === nT - 1 ? 9 : 13 ) : lod === 1 ? ( k === 0 ? 6 : 4 ) : 3;
		dabCloud( lp, [ cx, tierY, cz ], [ rx * 1.14, rx * lerp( 0.38, 0.54, u ), rx * 1.14 ], nDabs, {
			rand,
			top: mixC( K.cyp, K.cypHi, 0.35 + 0.60 * u ),
			mid: K.cyp,
			bottom: K.cypLo,
			coreCol: K.cypCore,
			flat: 0.58,
			tiles: [ 1 ], // Tile 1: brooding horizontal cypress weeping needle plumes!
			dabScale: lod === 0 ? 0.58 : lod === 1 ? 0.88 : 1.06,
			rotSpin: 0.62, // gentle horizontal alignment so cypress tiers look gracefully layered, not chaotic
			sway: 0.15 + 0.22 * u,
			swayR: 0.14,
			ao0: 0.26,
			ao1: 0.96,
			core,
			coreMix: 0.42,
		} );

	}
	return g.done( lp );

}

// SPANISH MOSS CURTAINS (newly wired species `moss` — fills out ancient Bald Cypress & Mangrove canopies!)
function buildMoss( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint(), lp = new LeafPaint();
	const nC = [ 6, 4, 2 ][ lod ];
	const a0 = rand() * TAU;
	for ( let i = 0; i < nC; i ++ ) {

		const a = a0 + i * TAU / nC + ( rand() - 0.5 ) * 0.45;
		const dist = rnd( rand, 1.35, 3.35 );
		const yOff = rnd( rand, - 1.3, 0.7 );
		const hw = rnd( rand, 0.78, 1.45 ) * ( lod === 2 ? 1.25 : 1 );
		const len = rnd( rand, 2.5, 5.2 );
		const col = mixC( K.mossLo, K.mossHi, 0.22 + 0.68 * rand() );
		lp.moss(
			[ Math.cos( a ) * dist, yOff, Math.sin( a ) * dist ],
			[ Math.cos( a ) * 0.7, 0.45, Math.sin( a ) * 0.7 ],
			hw,
			len,
			col,
			0.24,
			0.55 + 0.35 * rand(),
			rand(),
		);

	}
	return g.done( lp );

}

// Dead dread swamp snag: weathered charcoal-bone twisted trunk + crooked limbs + clinging tattered moss wisps!
function buildSnag( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint(), lp = new LeafPaint();
	const H = rnd( rand, 6.8, 10.0 );
	const pts = [];
	const n = [ 4, 2, 1 ][ lod ];
	let x = 0, z = 0;
	for ( let i = 0; i <= n; i ++ ) {

		const t = i / n;
		pts.push( { p: [ x, H * t - 0.25, z ], r: 0.38 - 0.27 * t, c: mixC( K.snagLo, K.snag, 0.22 + 0.78 * t ), sway: 0.05 * t, ao: 0.45 + 0.55 * Math.min( 1, t * 3 ) } );
		x += rnd( rand, - 0.38, 0.38 );
		z += rnd( rand, - 0.38, 0.38 );

	}
	tube( g, pts, [ 5, 4, 3 ][ lod ], { cap: true } );
	const nb = [ 3, 2, 0 ][ lod ];
	for ( let i = 0; i < nb; i ++ ) {

		const t = 0.44 + 0.42 * i / Math.max( 1, nb - 1 ), a = rand() * TAU, L = rnd( rand, 1.6, 2.8 );
		const b = [ Math.sin( t * 2 ) * 0.22, H * t, 0 ];
		const e = [ b[ 0 ] + Math.cos( a ) * L * 0.62, b[ 1 ] + L * 0.36, b[ 2 ] + Math.sin( a ) * L * 0.62 ];
		const path = [ { p: b, r: 0.105, c: K.snag, ao: 0.72 }, { p: e, r: 0.055, c: K.snag, ao: 0.92 } ];
		if ( lod === 0 ) {

			path.push( { p: [ e[ 0 ] + Math.cos( a + 0.8 ) * L * 0.32, e[ 1 ] + L * 0.48, e[ 2 ] + Math.sin( a + 0.8 ) * L * 0.32 ], r: 0.025, c: mulC( K.snag, 1.08 ), ao: 1 } );
			// Haunting tattered moss wisp hanging from dead snag branch
			if ( i < 2 ) {

				lp.moss( [ ( b[ 0 ] + e[ 0 ] ) * 0.5, ( b[ 1 ] + e[ 1 ] ) * 0.5, ( b[ 2 ] + e[ 2 ] ) * 0.5 ], [ Math.cos( a ) * 0.7, 0.5, Math.sin( a ) * 0.7 ], rnd( rand, 0.45, 0.72 ), rnd( rand, 1.4, 2.5 ), K.mossLo, 0.14, 0.65, rand() );

			}

		}
		tube( g, path, 3, { cap: true } );

	}
	return g.done( lp );

}

// ---------------------------------------------------------------------------------- understory (lod 0 near, 1 far)

// WATERCOLOR BUSH — DIRECT HOMAGE TO REFERENCE IMAGES 1 & 2 ("Watercolor Bush")!
// Fine intricate tapestry of 44-50 layered feathery watercolor brush splatters (~92 tris near — still 40%
// fewer than the old 154-tri polygon blob, 16 tris far!). Variant 2 (seed 571) is a brooding dark
// emerald bog-briar shrub for dread wetlands & deep forest floor.
function buildShrub( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint(), lp = new LeafPaint();
	const core = [ 0, 0.45, 0 ];
	const isDread = seed === 571;
	const hiCol = isDread ? K.mgHi : K.shrubHi;
	const midCol = isDread ? K.mg : K.shrub;
	const loCol = isDread ? K.mgLo : K.shrubLo;
	const coreCol = isDread ? K.mgCore : K.bushCore;
	const tiles = isDread ? [ 1, 0 ] : [ 0, 0, 2 ];

	if ( lod ) {

		dabCloud( lp, [ 0, 0.58, 0 ], [ 1.18, 0.90, 1.18 ], 8, {
			rand, top: hiCol, mid: midCol, bottom: loCol, coreCol, flat: 0.45,
			tiles, dabScale: 0.72, sway: 0.12, swayR: 0.08, ao0: 0.25, ao1: 1.0, core, coreMix: 0.45,
		} );
		return g.done( lp );

	}

	const R = rnd( rand, 0.84, 1.04 );
	// Main plush watercolor bush dome (30 finely scaled feathery dabs creating intricate painted brushwork!)
	dabCloud( lp, [ 0, R * 0.68, 0 ], [ R * 1.08, R * 0.88, R * 1.08 ], 30, {
		rand, top: hiCol, mid: midCol, bottom: loCol, coreCol, flat: 0.42,
		tiles, dabScale: 0.40, sway: 0.10, swayR: 0.09, ao0: 0.20, ao1: 1.0, core, coreMix: 0.40,
	} );

	// 2-3 organic side mounds tucked snugly into the main bush dome for a lush cohesive silhouette
	const n = 2 + ( seed % 2 ), a0 = rand() * TAU;
	for ( let i = 0; i < n; i ++ ) {

		const a = a0 + i * TAU / n + ( rand() - 0.5 ) * 0.5, r = R * rnd( rand, 0.60, 0.76 ), d = R * rnd( rand, 0.44, 0.64 );
		dabCloud( lp, [ Math.cos( a ) * d, r * 0.56, Math.sin( a ) * d ], [ r * 1.04, r * 0.80, r * 1.04 ], 7, {
			rand, top: mixC( midCol, hiCol, 0.55 + 0.35 * rand() ), mid: midCol, bottom: loCol, coreCol, flat: 0.48,
			tiles, dabScale: 0.48, sway: 0.08, swayR: 0.08, ao0: 0.22, ao1: 0.96, core, coreMix: 0.46,
		} );

	}

	if ( seed === 501 ) {

		// Delicate watercolor wild-blossom flecks dancing on the sunlit coastal bush crown
		for ( let i = 0; i < 6; i ++ ) {

			const a = rand() * TAU, e = rnd( rand, 0.30, 1.12 );
			const d = [ Math.cos( a ) * Math.cos( e ), Math.sin( e ), Math.sin( a ) * Math.cos( e ) ];
			fleck( g, [ d[ 0 ] * R * 1.06, R * 0.68 + d[ 1 ] * R * 0.88, d[ 2 ] * R * 1.06 ], d, 0.048, K.blossom, 0.16, 0.96, rand() );

		}

	}
	return g.done( lp );

}

function buildFern( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint();
	const fam = seed % 3;
	// Deep rich forest & damp moss fern greens (eliminated bright cyan!)
	const lo = fam === 1 ? K.deepFernLo : K.fernLo;
	const mid = fam === 1 ? K.deepFern : K.fern;
	const hi = fam === 1 ? K.deepFernHi : fam === 2 ? K.bushHi : K.fernHi;
	const nF = lod ? 4 : 7, y0 = rand() * TAU;
	for ( let i = 0; i < nF; i ++ ) {

		const len = rnd( rand, 0.95, 1.42 );
		frond( g, {
			base: [ 0, 0.04, 0 ], yaw: y0 + i * TAU / nF + ( rand() - 0.5 ) * 0.4, elev: rnd( rand, 0.72, 1.08 ), len, width: lod ? 0.32 : 0.22, segs: lod ? 2 : 4,
			droop: len * rnd( rand, 0.35, 0.62 ), fold: 0.2, teeth: lod ? 0.25 : 0.48, cBase: mixC( lo, mid, 0.32 ), cTip: mixC( mid, hi, 0.35 + 0.60 * rand() ),
			sway0: 0.02, sway1: 0.22, leaf: 0.62, ao0: 0.44, phase: rand(),
		} );

	}
	return g.done();

}

function tuft( g, rand, o ) {

	const a0 = rand() * TAU;
	for ( let i = 0; i < o.n; i ++ ) {

		const a = a0 + i * TAU / o.n + ( rand() - 0.5 ) * ( o.angJitter ?? 0.68 );
		const d = o.foot * Math.sqrt( ( i + 0.35 + 0.65 * rand() ) / o.n );
		const tall = i < o.tall;
		const h = ( tall ? rnd( rand, 0.84, 1.08 ) : rnd( rand, 0.52, 0.88 ) ) * o.h;
		blade( g, {
			root: [ Math.cos( a ) * d, - 0.04, Math.sin( a ) * d ], dir: a + ( rand() - 0.5 ) * 0.58, h, w: o.w * rnd( rand, 0.82, 1.24 ),
			bend: h * rnd( rand, o.bend * 0.52, o.bend ), segs: tall ? o.segs : 1, cBase: o.cBase, cTip: mixC( o.cTip, o.cTip2 ?? o.cTip, rand() ),
			sway: o.sway * h, leaf: o.leaf ?? 0.55, phase: rand(), nUp: o.nUp, nOut: o.nOut, ao0: o.ao0,
		} );

	}

}

function buildSedge( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint();
	tuft( g, rand, { n: lod ? 5 : 9, tall: lod ? 0 : 3, foot: 0.16, h: 0.96, w: lod ? 0.088 : 0.054, bend: 0.44, segs: 2, cBase: K.sedgeLo, cTip: K.sedge, cTip2: seed % 2 ? K.sedgeHi : K.sedge, sway: 0.24 } );
	return g.done();

}

function buildReed( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint();
	// Moody dark marsh-olive reeds & deep espresso cattails for atmospheric dread wetlands!
	tuft( g, rand, { n: lod ? 6 : 10, tall: lod ? 0 : 5, foot: 0.45, h: 2.4, w: lod ? 0.105 : 0.058, bend: 0.24, segs: 2, cBase: K.reedLo, cTip: K.reed, cTip2: K.reedHi, sway: 0.20, nUp: 0.6 } );
	if ( ! lod ) {

		for ( let i = 0; i < 3; i ++ ) {

			const a = rand() * TAU, d = 0.32 * rand(), h = rnd( rand, 1.55, 2.2 );
			const x = Math.cos( a ) * d, z = Math.sin( a ) * d;
			tube( g, [ { p: [ x, 0, z ], r: 0.016, c: K.reedLo, ao: 0.45 }, { p: [ x + 0.04, h, z ], r: 0.012, c: K.reed, sway: 0.36 } ], 3 );
			tube( g, [ { p: [ x + 0.04, h, z ], r: 0.044, c: K.cattail, sway: 0.36 }, { p: [ x + 0.05, h + 0.25, z ], r: 0.042, c: mulC( K.cattail, 1.25 ), sway: 0.42 } ], 3, { cap: true } );

		}

	}
	return g.done();

}

function buildLily( seed, lod ) {

	const rand = mulberry32( seed ), g = new Paint();
	const nP = lod ? 3 : 5;
	let fx = 0, fz = 0;
	for ( let i = 0; i < nP; i ++ ) {

		const a = rand() * TAU, d = i === 0 ? 0 : rnd( rand, 0.45, 1.18 ), r = rnd( rand, 0.32, 0.54 );
		const c = [ Math.cos( a ) * d, 0.018 + i * 0.004, Math.sin( a ) * d ];
		pad( g, c, r, rand() * TAU, lod ? 5 : 7, mixC( K.lily, K.lilyHi, 0.35 + 0.55 * rand() ), mulC( K.lily, 0.78 + 0.22 * rand() ), rand() );
		if ( i === 1 ) {

			fx = c[ 0 ] + r * 0.5;
			fz = c[ 2 ] + r * 0.3;

		}

	}
	if ( ! lod ) {

		// Luminous lotus bloom contrasting jewel-like against dark swamp water
		const col = seed % 2 ? K.petalW : K.petal;
		const base = g.v( [ fx, 0.03, fz ], [ 0, 1, 0 ], mulC( col, 0.8 ), 0.025, 0.96, 0.9, 0 );
		const tips = [];
		for ( let i = 0; i <= 6; i ++ ) {

			const a = i * TAU / 6, rr = i % 2 ? 0.15 : 0.11;
			tips.push( g.v( [ fx + Math.cos( a ) * rr, 0.15 + ( i % 2 ) * 0.03, fz + Math.sin( a ) * rr ], [ Math.cos( a ) * 0.5, 0.85, Math.sin( a ) * 0.5 ], col, 0.035, 0.96, 1, 0 ) );

		}
		for ( let i = 0; i < 6; i ++ ) g.tri( base, tips[ i ], tips[ i + 1 ] );
		fleck( g, [ fx, 0.09, fz ], [ 0, 1, 0 ], 0.04, K.pollen, 0.03, 0.96, 0 );

	}
	return g.done();

}

function buildCalamites( seed ) {

	const rand = mulberry32( seed ), g = new Paint();
	for ( let i = 0; i < 4; i ++ ) {

		const a = rand() * TAU, d = 0.34 * Math.sqrt( rand() ), h = rnd( rand, 1.15, 1.95 );
		const x = Math.cos( a ) * d, z = Math.sin( a ) * d, lx = ( rand() - 0.5 ) * 0.2, lz = ( rand() - 0.5 ) * 0.2;
		tube( g, [ { p: [ x, - 0.05, z ], r: 0.036, c: K.horsetailLo, ao: 0.45 }, { p: [ x + lx, h, z + lz ], r: 0.014, c: K.horsetail, sway: 0.28 } ], 3, { cap: true } );
		for ( const t of [ 0.45, 0.75 ] ) {

			const w0 = rand() * TAU;
			for ( let k = 0; k < 3; k ++ ) {

				blade( g, { root: [ x + lx * t, h * t, z + lz * t ], dir: w0 + k * TAU / 3, h: 0.22, w: 0.024, bend: 0.22, segs: 1, cBase: K.horsetailLo, cTip: K.horsetail, sway: 0.30 + 0.12 * t, leaf: 0.55, phase: rand(), ao0: 0.85 } );

			}

		}

	}
	return g.done();

}

function buildKnees( seed ) {

	const rand = mulberry32( seed ), g = new Paint();
	for ( let i = 0; i < 6; i ++ ) {

		const a = rand() * TAU, d = 0.75 * Math.sqrt( rand() ), h = rnd( rand, 0.28, 0.74 ), r = rnd( rand, 0.075, 0.125 );
		const x = Math.cos( a ) * d, z = Math.sin( a ) * d;
		tube( g, [ { p: [ x, - 0.14, z ], r, c: K.cypBarkLo, ao: 0.40 }, { p: [ x + ( rand() - 0.5 ) * 0.06, h, z + ( rand() - 0.5 ) * 0.06 ], r: r * 0.3, c: K.cypBark, ao: 0.92 } ], 3, { cap: true } );

	}
	return g.done();

}

function buildLog( seed ) {

	const rand = mulberry32( seed ), g = new Paint();
	const L = rnd( rand, 3, 4.2 ), r = rnd( rand, 0.26, 0.34 ), sag = rnd( rand, 0.05, 0.18 );
	tube( g, [
		{ p: [ - L / 2, r * 0.8, 0 ], r, c: K.wood, ao: 0.7 },
		{ p: [ 0, r * 0.8 - sag, rnd( rand, - 0.15, 0.15 ) ], r: r * 0.94, c: mixC( K.woodLo, K.logMoss, 0.48 ), ao: 0.65 },
		{ p: [ L / 2, r * 0.74, 0 ], r: r * 0.8, c: K.wood, ao: 0.7 },
	], 6, { capFlat: [ K.woodCut, K.woodCut ] } );
	const bx = rnd( rand, - L * 0.2, L * 0.25 );
	tube( g, [ { p: [ bx, r, 0 ], r: 0.09, c: K.wood, ao: 0.75 }, { p: [ bx + 0.25, r + 0.55, rnd( rand, - 0.3, 0.3 ) ], r: 0.05, c: K.woodLo, ao: 0.95 } ], 3, { cap: true } );
	return g.done();

}

function buildBoulder( seed ) {

	const rand = mulberry32( seed ), g = new Paint();
	rock( g, [ 0, 0.3, 0 ], [ 1, 0.74, 0.86 ], rand );
	if ( seed % 5 < 2 ) rock( g, [ 0.85, 0.12, 0.3 ], [ 0.5, 0.4, 0.46 ], rand );
	return g.done();

}

function buildCoconut( seed ) {

	const rand = mulberry32( seed ), g = new Paint();
	coreBlob( g, [ 0, 0.13, 0 ], [ 0.15, 0.17, 0.15 ], { rand, top: K.coconut, bottom: mulC( K.coconut, 0.55 ), bump: 0.05, leaf: 0, ao0: 0.5, ao1: 0.95 } );
	return g.done();

}

// ---------------------------------------------------------------------------------- dense velvety grass cover & wildflowers (Images 3 & 4!)
// Painted in seamless root-to-tip greys so each tuft takes the exact underlying terrain meadow / swamp tint:
//   - Near LOD 0: wide 0.44m overlapping plush clump of 11 velvety tapered blades (15 tris total!)
//   - Far  LOD 1: wide 0.60m overlapping clump of 5 broad painterly blades (5 tris total!)
//   - High skyward dome normals (nUp = 1.8) + leaf = 0.85 produce Björn Ottosson's smooth continuous lawn carpet!
export function buildGrassTuft( lod, seed = 11 ) {

	const rand = mulberry32( seed ), g = new Paint();
	const foot = [ 0.68, 0.75, 0.68 ], tip = [ 1.18, 1.16, 0.88 ], tip2 = [ 1.30, 1.24, 0.82 ];
	if ( lod === 0 ) {

		tuft( g, rand, {
			n: 11, tall: 2, foot: 0.44, h: 1.04, w: 0.070, bend: 0.46, segs: 2,
			cBase: foot, cTip: tip, cTip2: tip2, sway: 0.32, leaf: 0.85, nUp: 1.85, nOut: 0.34, ao0: 0.76,
		} );

	} else {

		tuft( g, rand, {
			n: 5, tall: 0, foot: 0.60, h: 1.22, w: 0.155, bend: 0.52, segs: 1,
			cBase: foot, cTip: tip, cTip2: tip2, sway: 0.32, leaf: 0.85, nUp: 1.95, nOut: 0.30, ao0: 0.78,
		} );

	}
	return g.done();

}

// Tiny dainty star-shaped meadow daisy (5-point radial blossom + warm golden center, 5 tris total!).
function daisy( g, p, n, size, col, sway, phase ) {

	const N = norm3( n );
	const A = Math.abs( N[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ];
	const U = norm3( [ A[ 1 ] * N[ 2 ] - A[ 2 ] * N[ 1 ], A[ 2 ] * N[ 0 ] - A[ 0 ] * N[ 2 ], A[ 0 ] * N[ 1 ] - A[ 1 ] * N[ 0 ] ] );
	const W = [ N[ 1 ] * U[ 2 ] - N[ 2 ] * U[ 1 ], N[ 2 ] * U[ 0 ] - N[ 0 ] * U[ 2 ], N[ 0 ] * U[ 1 ] - N[ 1 ] * U[ 0 ] ];
	const center = g.v( [ p[ 0 ] + N[ 0 ] * size * 0.14, p[ 1 ] + N[ 1 ] * size * 0.14, p[ 2 ] + N[ 2 ] * size * 0.14 ], N, K.pollen, sway, 0.96, 1, phase );
	const rim = [];
	const rot = phase * TAU;
	for ( let i = 0; i < 5; i ++ ) {

		const a = rot + i * TAU / 5;
		const ca = Math.cos( a ), sa = Math.sin( a );
		rim.push( g.v( [
			p[ 0 ] + ( U[ 0 ] * ca + W[ 0 ] * sa ) * size,
			p[ 1 ] + ( U[ 1 ] * ca + W[ 1 ] * sa ) * size,
			p[ 2 ] + ( U[ 2 ] * ca + W[ 2 ] * sa ) * size,
		], N, col, sway, 0.96, 1, phase ) );

	}
	for ( let i = 0; i < 5; i ++ ) g.tri( center, rim[ i ], rim[ ( i + 1 ) % 5 ] );

}

// Charming clustered meadow daisy wildflower tuft (like bottom-left of reference Image 4!).
// Drawn with the exact same WatercolorOpaque material (ZERO extra pipelines, 36 tris total!).
export function buildWildflowerTuft( seed = 29 ) {

	const rand = mulberry32( seed ), g = new Paint();
	const foot = [ 0.68, 0.75, 0.68 ], tip = [ 1.18, 1.16, 0.88 ];
	tuft( g, rand, {
		n: 9, tall: 1, foot: 0.42, h: 0.96, w: 0.068, bend: 0.44, segs: 2,
		cBase: foot, cTip: tip, cTip2: tip, sway: 0.30, leaf: 0.85, nUp: 1.85, nOut: 0.34, ao0: 0.76,
	} );
	// 5 delicate dainty star-shaped cream-white & soft buttercup daisies with warm golden hearts!
	const cream = K.blossomW;
	const butter = K.buttercup;
	const a0 = rand() * TAU;
	for ( let i = 0; i < 5; i ++ ) {

		const a = a0 + i * TAU / 5 + ( rand() - 0.5 ) * 0.55;
		const d = rnd( rand, 0.06, 0.38 );
		const fh = rnd( rand, 0.54, 0.84 );
		const col = i === 4 ? butter : cream;
		const fx = Math.cos( a ) * d, fz = Math.sin( a ) * d;
		const tiltN = [ Math.cos( a ) * 0.32, 0.92, Math.sin( a ) * 0.32 ];
		daisy( g, [ fx, fh, fz ], tiltN, rnd( rand, 0.036, 0.052 ), col, 0.28 * fh, rand() );

	}
	return g.done();

}

// ---------------------------------------------------------------------------------- registry
export const SPECIES = {
	palm: { build: buildPalm, seeds: [ 211, 264, 317, 358 ], lods: 3 },
	tf: { build: buildTreeFern, seeds: [ 1402, 1419, 1438 ], lods: 3 },
	bl: { build: buildBroadleaf, seeds: [ 101, 138, 175 ], lods: 3 },
	ban: { build: buildBanana, seeds: [ 411, 439, 467 ], lods: 3 },
	mg: { build: buildMangrove, seeds: [ 1201, 1237, 1263 ], lods: 3 },
	cyp: { build: buildCypress, seeds: [ 1601, 1637, 1679 ], lods: 3 },
	moss: { build: buildMoss, seeds: [ 1701, 1747 ], lods: 3 },
	snag: { build: buildSnag, seeds: [ 1301, 1318 ], lods: 3 },
	shrub: { build: buildShrub, seeds: [ 501, 536, 571 ], lods: 2 },
	fern: { build: buildFern, seeds: [ 601, 632, 666 ], lods: 2 },
	sedge: { build: buildSedge, seeds: [ 701, 734 ], lods: 2 },
	reed: { build: buildReed, seeds: [ 1101, 1132 ], lods: 2 },
	lily: { build: buildLily, seeds: [ 1151, 1177 ], lods: 2 },
	calamites: { build: buildCalamites, seeds: [ 801, 833 ], lods: 1 },
	knees: { build: buildKnees, seeds: [ 1501, 1533 ], lods: 1 },
	log: { build: buildLog, seeds: [ 1001, 1037 ], lods: 1 },
	boulder: { build: buildBoulder, seeds: [ 901, 937, 973 ], lods: 1 },
	coconut: { build: buildCoconut, seeds: [ 951 ], lods: 1 },
};

export function buildModel( species, variant, lod ) {

	const sp = SPECIES[ species ];
	return sp.build( sp.seeds[ variant % sp.seeds.length ], Math.min( lod, sp.lods - 1 ) );

}
