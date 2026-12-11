	'atlantic-mackerel':            P( [ 'ocean', 'kelp', 'reef', 'lagoon' ], [ 70, 180 ], 'baitball', [ 0.12, 0.54 ], { waterKind: 'marine', behavior: 'pelagic_roam', minDepth: 2.4, maxDepth: 108, weight: 1.55 } ),
	'blue-marlin':                  P( [ 'ocean' ], [ 1, 1 ], 'solitary', [ 0.10, 0.48 ], { waterKind: 'marine', behavior: 'pelagic_roam', shoreBand: 'offshore', minDepth: 7.0, maxDepth: 135, weight: 0.46 } ),
	'blue-shark':                   P( [ 'ocean', 'twilight' ], [ 1, 2 ], 'solitary', [ 0.18, 0.66 ], { waterKind: 'marine', behavior: 'pelagic_roam', shoreBand: 'offshore', minDepth: 6.0, maxDepth: 155, weight: 0.56 } ),
	'great-white-shark':            P( [ 'ocean', 'kelp' ], [ 1, 1 ], 'solitary', [ 0.22, 0.68 ], { waterKind: 'marine', behavior: 'pelagic_roam', shoreBand: 'offshore', minDepth: 6.5, maxDepth: 145, weight: 0.34 } ),
	'live-sharksucker':             P( [ 'ocean', 'reef' ], [ 2, 4 ], 'pair', [ 0.22, 0.64 ], { waterKind: 'marine', behavior: 'pelagic_roam', minDepth: 3.0, maxDepth: 96, weight: 0.72 } ),
	'mahi-mahi':                    P( [ 'ocean', 'reef' ], [ 12, 36 ], 'ribbon', [ 0.06, 0.36 ], { waterKind: 'marine', behavior: 'surface_skim', minDepth: 3.2, maxDepth: 88, weight: 1.12 } ),
	'ocean-sunfish':                P( [ 'ocean', 'twilight' ], [ 1, 2 ], 'solitary', [ 0.14, 0.58 ], { waterKind: 'marine', behavior: 'pelagic_roam', benthic: false, midwaterStill: true, minDepth: 6.5, maxDepth: 165, weight: 0.42 } ),
	'sailfish':                     P( [ 'ocean', 'reef' ], [ 1, 2 ], 'solitary', [ 0.08, 0.42 ], { waterKind: 'marine', behavior: 'surface_skim', minDepth: 5.2, maxDepth: 112, weight: 0.52 } ),
	'scalloped-hammerhead':         P( [ 'ocean', 'reef', 'kelp', 'twilight' ], [ 10, 26 ], 'ribbon', [ 0.24, 0.70 ], { waterKind: 'marine', behavior: 'pelagic_roam', minDepth: 6.0, maxDepth: 148, weight: 0.54 } ),
	'shortfin-mako':                P( [ 'ocean', 'twilight' ], [ 1, 1 ], 'solitary', [ 0.16, 0.58 ], { waterKind: 'marine', behavior: 'pelagic_roam', shoreBand: 'offshore', minDepth: 6.5, maxDepth: 155, weight: 0.46 } ),
	'skipjack-tuna':                P( [ 'ocean', 'reef', 'kelp' ], [ 32, 98 ], 'ribbon', [ 0.12, 0.54 ], { waterKind: 'marine', behavior: 'pelagic_roam', minDepth: 3.8, maxDepth: 118, weight: 1.25 } ),
	'swordfish':                    P( [ 'ocean', 'twilight', 'abyss' ], [ 1, 1 ], 'solitary', [ 0.20, 0.74 ], { waterKind: 'marine', behavior: 'pelagic_roam', shoreBand: 'offshore', minDepth: 7.5, maxDepth: 215, weight: 0.46 } ),
	'tiger-shark':                  P( [ 'ocean', 'reef', 'sandflat' ], [ 1, 1 ], 'solitary', [ 0.28, 0.74 ], { waterKind: 'marine', behavior: 'pelagic_roam', minDepth: 4.8, maxDepth: 122, weight: 0.38 } ),
	'tropical-two-wing-flyingfish': P( [ 'ocean', 'reef', 'lagoon' ], [ 44, 132 ], 'ribbon', [ 0.04, 0.22 ], { waterKind: 'marine', behavior: 'surface_skim', minDepth: 1.6, maxDepth: 84, weight: 1.50 } ),
	'whale-shark':                  P( [ 'ocean', 'twilight' ], [ 1, 1 ], 'solitary', [ 0.14, 0.50 ], { waterKind: 'marine', behavior: 'pelagic_roam', shoreBand: 'offshore', minDepth: 12.0, maxDepth: 190, weight: 0.24 } ),
	'yellowfin-tuna':               P( [ 'ocean', 'twilight' ], [ 16, 48 ], 'ribbon', [ 0.14, 0.58 ], { waterKind: 'marine', behavior: 'pelagic_roam', minDepth: 5.5, maxDepth: 145, weight: 1.12 } ),

	// ---- Deep Ocean: Twilight Canyons, Seafloor Holes & Abyssal Trenches ----
	'atlantic-halibut':             P( [ 'twilight', 'abyss', 'sandflat', 'kelp' ], [ 1, 2 ], 'benthic', [ 0.88, 0.99 ], { waterKind: 'marine', behavior: 'bottom_rest', benthic: true, substrate: 'sand', tempBand: 'cold', minDepth: 16.0, maxDepth: 270, weight: 0.95 } ),
	'black-dragonfish':             P( [ 'twilight', 'abyss', 'cave' ], [ 1, 2 ], 'solitary', [ 0.36, 0.80 ], { waterKind: 'marine', behavior: 'cruise', tempBand: 'cold', minDepth: 32.0, maxDepth: 310, weight: 0.98 } ),
	'blue-lanternfish':             P( [ 'twilight', 'abyss', 'cave' ], [ 68, 190 ], 'baitball', [ 0.28, 0.78 ], { waterKind: 'marine', behavior: 'pelagic_roam', tempBand: 'cold', minDepth: 22.0, maxDepth: 290, weight: 1.65 } ),
	'giant-oarfish':                P( [ 'twilight', 'abyss' ], [ 1, 1 ], 'solitary', [ 0.24, 0.70 ], { waterKind: 'marine', behavior: 'pelagic_roam', tempBand: 'cold', minDepth: 28.0, maxDepth: 310, weight: 0.36 } ),
	'greenland-shark':              P( [ 'abyss', 'twilight' ], [ 1, 1 ], 'solitary', [ 0.56, 0.88 ], { waterKind: 'marine', behavior: 'pelagic_roam', tempBand: 'cold', minDepth: 36.0, maxDepth: 330, weight: 0.42 } ),
	'humpback-anglerfish':          P( [ 'abyss', 'twilight' ], [ 1, 2 ], 'solitary', [ 0.34, 0.74 ], { waterKind: 'marine', behavior: 'cruise', benthic: false, midwaterStill: true, tempBand: 'cold', minDepth: 34.0, maxDepth: 330, weight: 1.05 } ),
	'mariana-snailfish':            P( [ 'abyss', 'twilight' ], [ 10, 26 ], 'cloud', [ 0.84, 0.98 ], { waterKind: 'marine', behavior: 'bottom_walk', benthic: true, substrate: 'mud', tempBand: 'cold', minDepth: 40.0, maxDepth: 360, weight: 1.25 } ),
	'pacific-hagfish':              P( [ 'abyss', 'twilight' ], [ 10, 22 ], 'shoal', [ 0.82, 0.98 ], { waterKind: 'marine', behavior: 'undulate_bed', substrate: 'mud', tempBand: 'cold', minDepth: 28.0, maxDepth: 330, weight: 1.12 } ),
	'roundnose-grenadier':          P( [ 'twilight', 'abyss' ], [ 12, 34 ], 'ribbon', [ 0.62, 0.90 ], { waterKind: 'marine', behavior: 'cruise', substrate: 'mud', tempBand: 'cold', minDepth: 28.0, maxDepth: 310, weight: 1.20 } ),
	'pelican-eel':                  P( [ 'abyss', 'twilight' ], [ 1, 2 ], 'solitary', [ 0.38, 0.80 ], { waterKind: 'marine', behavior: 'cruise', tempBand: 'cold', minDepth: 36.0, maxDepth: 330, weight: 0.96 } ),
	'sloane-s-viperfish':           P( [ 'twilight', 'abyss' ], [ 1, 2 ], 'solitary', [ 0.34, 0.78 ], { waterKind: 'marine', behavior: 'cruise', tempBand: 'cold', minDepth: 30.0, maxDepth: 310, weight: 1.02 } ),
	'spotted-ratfish':              P( [ 'twilight', 'rocky', 'kelp', 'abyss' ], [ 2, 3 ], 'pair', [ 0.68, 0.93 ], { waterKind: 'marine', behavior: 'undulate_bed', substrate: 'rock', tempBand: 'cold', minDepth: 15.0, maxDepth: 270, weight: 1.04 } ),
	'west-indian-ocean-coelacanth': P( [ 'cave', 'twilight', 'abyss' ], [ 1, 2 ], 'solitary', [ 0.56, 0.88 ], { waterKind: 'marine', behavior: 'cave_lurk', substrate: 'cave', tempBand: 'cold', minDepth: 22.0, maxDepth: 290, weight: 0.70 } ),
};

// Map generator HabitatIds -> authentic world zones (strict freshwater isolation preserved!)
export const GEN_HABITAT_ZONES = {
	lake:       [ 'lake' ],
	stream:     [ 'river', 'lake' ],
	river:      [ 'river', 'lake' ],
	amazon:     [ 'river', 'swamp' ],
	swamp:      [ 'swamp', 'river' ],
	cave:       [ 'cave', 'twilight' ],
	estuary:    [ 'estuary', 'lagoon' ],
	ornamental: [ 'reef', 'lagoon' ],
	reef:       [ 'reef', 'lagoon' ],
	seagrass:   [ 'lagoon', 'reef', 'estuary' ],
	sandflat:   [ 'sandflat', 'lagoon' ],
	kelp:       [ 'kelp', 'rocky' ],
	rocky:      [ 'rocky', 'kelp', 'cave' ],
	pelagic:    [ 'ocean' ],
	polar:      [ 'kelp', 'twilight', 'abyss' ],
	twilight:   [ 'twilight', 'abyss', 'cave' ],
	abyss:      [ 'abyss', 'twilight' ],
	hadal:      [ 'abyss' ],
};

// Reverse map: world zone -> candidate procedural generator HabitatIds (and optional want)
const ZONE_GEN_SPECS = {
	lake:     [ { habitat: 'lake' }, { habitat: 'stream' }, { habitat: 'river' }, { habitat: 'ornamental', want: 'show' } ],
	river:    [ { habitat: 'river' }, { habitat: 'stream' }, { habitat: 'amazon' }, { habitat: 'lake' } ],
	swamp:    [ { habitat: 'swamp' }, { habitat: 'amazon' }, { habitat: 'ornamental', want: 'show' } ],
	estuary:  [ { habitat: 'estuary' }, { habitat: 'seagrass' } ],
	lagoon:   [ { habitat: 'seagrass' }, { habitat: 'reef' }, { habitat: 'sandflat' }, { habitat: 'ornamental', want: 'horse' } ],
	sandflat: [ { habitat: 'sandflat' }, { habitat: 'seagrass' } ],
	rocky:    [ { habitat: 'rocky' }, { habitat: 'kelp' }, { habitat: 'cave' } ],
	reef:     [ { habitat: 'reef' }, { habitat: 'ornamental', want: 'show' }, { habitat: 'ornamental', want: 'horse' }, { habitat: 'seagrass' } ],
	kelp:     [ { habitat: 'kelp' }, { habitat: 'rocky' }, { habitat: 'ornamental', want: 'horse' } ],
	cave:     [ { habitat: 'cave' }, { habitat: 'rocky' }, { habitat: 'twilight' } ],
	ocean:    [ { habitat: 'pelagic' } ],
	twilight: [ { habitat: 'twilight' }, { habitat: 'polar' }, { habitat: 'cave' } ],
	abyss:    [ { habitat: 'abyss' }, { habitat: 'hadal' }, { habitat: 'twilight' } ],
};

export function genSpecForZone( zone, rng ) {
	const list = ZONE_GEN_SPECS[ zone ] || ZONE_GEN_SPECS.reef;
	const pick = list[ Math.floor( rng() * list.length ) ];
	return { habitat: pick.habitat, want: pick.want || '' };
}

// Infer authentic ecological & schooling behavior from a species' genome traits & source habitat
export function profileForSpecies( sp, meta = null ) {
	if ( sp && SPECIES_ECOLOGY[ sp.id ] ) return SPECIES_ECOLOGY[ sp.id ];
	const hid = ( meta && meta.habitat ) || 'reef';
	const isHorse = !! ( ( sp && sp.horse ) || ( meta && ( meta.kind === 'horse' || meta.want === 'horse' ) ) );
	const isShow = !! ( meta && meta.want === 'show' );
	const lenM = Math.max( 0.02, ( sp && sp.lenM ) || ( meta && meta.lenM ) || 0.28 );
	const mode = ( sp && sp.swim && sp.swim.mode ) || ( meta && meta.swim ) || 'subcarangiform';
	const plan = ( sp && sp.plan ) || ( meta && meta.plan ) || 'std';
	const isFlat = plan === 'flatR' || plan === 'flatL';
	const isRay = plan === 'ray';
	const seedHash = hash32( ( meta && meta.seed ) || 1, hid.length, Math.round( lenM * 100 ) );

	let zones = GEN_HABITAT_ZONES[ hid ] ? GEN_HABITAT_ZONES[ hid ].slice() : [ 'reef', 'lagoon' ];
	// Seahorses/seadragons are strictly marine; split show/ornamental cleanly by seed so each belongs to ONE salinity
	if ( isHorse ) {
		zones = [ 'reef', 'kelp', 'lagoon' ];
	} else if ( isShow && hid === 'ornamental' ) {
		zones = ( seedHash & 3 ) === 0 ? [ 'swamp', 'lake' ] : [ 'reef', 'lagoon' ];
	} else if ( hid === 'cave' && ! ( sp && sp.extras && sp.extras.length ) && ( seedHash & 2 ) === 0 ) {
		zones = [ 'river', 'lake' ];
	}

	const isDeep = hid === 'twilight' || hid === 'abyss' || hid === 'hadal';
	const minDepth = hid === 'hadal' ? 42 : hid === 'abyss' ? 32 : hid === 'twilight' ? 20 : hid === 'pelagic' ? 4.5 : hid === 'kelp' ? 2.5 : Math.max( 0.55, lenM * 1.4 );
	const maxDepth = hid === 'seagrass' ? 18 : hid === 'sandflat' ? 68 : hid === 'reef' || hid === 'ornamental' ? 46 : hid === 'kelp' ? 76 : 400;

	if ( isHorse ) {
		return P( zones, [ 1, 3 ], 'pair', [ 0.44, 0.84 ], {
			waterKind: 'marine', behavior: lenM < 0.1 ? 'hover_reef' : 'canopy_drift', minDepth: 0.9, maxDepth: 42, lenBias: lenM < 0.05 ? 1.4 : 1.0,
		} );
	}
	if ( isFlat ) {
		return P( zones, [ 1, 2 ], 'benthic', [ 0.88, 0.99 ], { behavior: 'bottom_rest', benthic: true, minDepth, maxDepth } );
	}
	if ( mode === 'still' ) {
		const midStill = isDeep || hid === 'pelagic';
		return P( zones, [ 1, 2 ], midStill ? 'solitary' : 'benthic', midStill ? [ 0.34, 0.76 ] : [ 0.88, 0.99 ], {
			behavior: midStill ? 'cruise' : 'bottom_walk', benthic: ! midStill, midwaterStill: midStill, minDepth, maxDepth,
		} );
	}
	if ( isRay ) {
		const bottomRay = lenM < 1.5 && hid !== 'pelagic';
		return P( zones, [ 1, 2 ], bottomRay ? 'benthic' : 'pair', bottomRay ? [ 0.78, 0.97 ] : [ 0.22, 0.62 ], {
			behavior: bottomRay ? 'bottom_rest' : 'pelagic_roam', benthic: bottomRay, minDepth: Math.max( minDepth, 1.4 ), maxDepth,
		} );
	}
	if ( mode === 'anguilliform' ) {
		return P( zones, [ 1, 2 ], 'solitary', isDeep ? [ 0.38, 0.82 ] : [ 0.68, 0.95 ], {
			behavior: hid === 'cave' || hid === 'rocky' ? 'cave_lurk' : 'undulate_bed', minDepth, maxDepth,
		} );
	}
	if ( mode === 'selachian' || lenM >= 1.4 ) {
		const socialShark = mode === 'selachian' && lenM < 2.6 && hid === 'pelagic' && ( seedHash % 5 === 0 );
		return P( zones, socialShark ? [ 10, 22 ] : [ 1, 2 ], socialShark ? 'ribbon' : 'solitary', [ 0.20, 0.68 ], {
			behavior: hid === 'pelagic' ? 'pelagic_roam' : 'cruise', minDepth: Math.max( minDepth, 2.2 ), maxDepth, weight: 0.62,
		} );
	}
	// Social / schooling behavior derived from genome length, locomotion mode, and habitat exposure
	const depthFrac = hid === 'swamp' || hid === 'stream'
		? [ 0.10, 0.50 ]
		: hid === 'hadal'
			? [ 0.76, 0.96 ]
			: hid === 'sandflat'
				? [ 0.56, 0.90 ]
				: [ 0.16, 0.72 ];
	const behavior = hid === 'reef' && mode === 'labriform'
		? 'hover_reef'
		: hid === 'kelp' && ( mode === 'labriform' || mode === 'ornate' )
			? 'canopy_drift'
			: hid === 'cave'
				? 'cave_lurk'
				: hid === 'pelagic'
					? 'pelagic_roam'
					: hid === 'hadal'
						? 'bottom_walk'
						: depthFrac[ 1 ] <= 0.50
							? 'surface_skim'
							: 'cruise';
	const hasMouthPred = sp && sp.mouth && sp.mouth.gape > 0.14 && lenM > 0.45;
	if ( ! hasMouthPred && lenM <= 0.16 ) {
		const mega = mode === 'carangiform' || mode === 'thunniform' || hid === 'pelagic' || hid === 'amazon' || hid === 'twilight';
		return P( zones, mega ? [ 60, 185 ] : [ 22, 88 ], mega ? 'baitball' : 'cloud', depthFrac, { behavior, minDepth, maxDepth, benthic: hid === 'hadal' } );
	}
	if ( ! hasMouthPred && lenM <= 0.48 && mode !== 'ostraciiform' ) {
		const fast = mode === 'thunniform' || mode === 'carangiform';
		const socialRoll = ( seedHash % 10 ) < ( fast || hid === 'pelagic' ? 9 : 6 );
		if ( socialRoll ) {
			return P( zones, fast ? [ 28, 130 ] : [ 12, 42 ], fast ? 'ribbon' : 'cloud', depthFrac, { behavior, minDepth, maxDepth } );
		}
	}
	if ( ! hasMouthPred && ( mode === 'thunniform' || mode === 'carangiform' ) && lenM < 1.4 ) {
		return P( zones, [ 10, 34 ], 'ribbon', [ 0.15, 0.62 ], { behavior, minDepth, maxDepth } );
	}
	return P( zones, [ 1, 2 ], 'pair', depthFrac, { behavior, minDepth, maxDepth } );
}

// Dynamic census of the live catalogue (zero hardcoded counts!)
export function censusCatalogue( list = SPECIES ) {
	const entries = [];
	const byId = new Map();
	const byZone = {};
	for ( const z of ALL_ZONES ) byZone[ z ] = [];
	for ( let i = 0; i < list.length; i ++ ) {
		const sp = list[ i ];
		const prof = profileForSpecies( sp, null );
		const entry = {
			key: 'atlas:' + sp.id,
			index: i,
			source: 'atlas',
			kind: sp.horse ? 'horse' : 'fish',
			sp,
			meta: null,
			prof,
		};
		entries.push( entry );
		byId.set( sp.id, entry );
		for ( const z of prof.zones ) {
			if ( byZone[ z ] ) byZone[ z ].push( entry );
		}
	}
	return { count: entries.length, entries, byId, byZone };
}

export function isZoneCompatible( prof, zone, fresh ) {
	if ( ! prof ) return false;
	if ( fresh && prof.waterKind === 'marine' ) return false;
	if ( ! fresh && zone !== 'estuary' && prof.waterKind === 'fresh' ) return false;
	return prof.zones.includes( zone );
}

// --------------------------------------------------------------------------- world habitat zone classification
const _ws = { h: 0, wet: 0, swamp: 0, fresh: 0, body: 1, level: 0, seaDist: 0 };
const _wsX = { h: 0, wet: 0, swamp: 0, fresh: 0, body: 1, level: 0, seaDist: 0 };
const _wsZ = { h: 0, wet: 0, swamp: 0, fresh: 0, body: 1, level: 0, seaDist: 0 };

export function sampleWaterZone( data, vx, vz, seaLevel = 0, marine = null ) {
	if ( ! data || ! data.worldSample ) return null;
	data.worldSample( vx, vz, _ws );
	const depth = seaLevel - _ws.h;
	if ( depth < 0.46 ) return null;
	const b = _ws.body;
	if ( b === 2 ) return { zone: 'lake', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: true, body: b };
	if ( b === 3 || b === 4 ) return { zone: 'river', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: true, body: b };
	if ( b === 5 || ( _ws.swamp > 0.38 && _ws.fresh > 0.2 ) ) return { zone: 'swamp', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: true, body: 5 };
	if ( b === 6 ) return { zone: 'estuary', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: b };

	// Saltwater sea & ocean stratification using depth, slope, live marine chunk cues (kelp/coral) & broad biome noise
	if ( depth >= 112 ) return { zone: 'abyss', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
	if ( depth >= 58 ) return { zone: 'twilight', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };

	// Estimate seabed slope for sandy flat vs rocky ledge discrimination
	data.worldSample( vx + 6, vz, _wsX );
	data.worldSample( vx, vz + 6, _wsZ );
	const slope = Math.hypot( _wsX.h - _ws.h, _wsZ.h - _ws.h ) / 6;

	// If a marine chunk is loaded right here, inspect its actual kelp stalks & coral/sponge density
	let hasKelp = false, hasCoral = false;
	if ( marine && marine.chunksMap ) {
		const ch = marine.chunksMap.get( `${ Math.floor( vx / CHUNK_W ) },${ Math.floor( vz / CHUNK_W ) }` );
		if ( ch && ! ch.empty ) {
			if ( ch.fishKelp && ch.fishKelp.length >= 24 ) hasKelp = true;
			if ( ch.fishObst && ch.fishObst.length >= 40 ) hasCoral = true;
		}
	}

	const patch = Math.sin( vx * 0.0052 + Math.cos( vz * 0.0047 ) * 1.4 );
	const patch2 = Math.cos( vx * 0.0039 - vz * 0.0043 + 0.8 );

	if ( depth < 12.5 ) {
		if ( slope < 0.065 && patch2 > 0.12 ) return { zone: 'sandflat', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
		if ( slope > 0.24 && patch < 0 ) return { zone: 'rocky', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
		if ( depth > 3.0 && ( hasCoral || _ws.seaDist >= 62 || patch > 0.22 ) ) return { zone: 'reef', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
		return { zone: 'lagoon', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
	}
	if ( depth < 38 ) {
		if ( slope < 0.05 && patch2 > 0.48 && ! hasCoral ) return { zone: 'sandflat', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
		if ( slope > 0.30 && patch < - 0.12 ) return { zone: 'rocky', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
		if ( patch > - 0.22 ) return { zone: 'reef', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
		return { zone: hasKelp || patch2 > - 0.25 ? 'kelp' : 'rocky', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
	}
	// 38 m .. 58 m shelf transition: kelp basins, rocky drop-offs, and open blue pelagic water
	if ( hasKelp || ( depth < 52 && patch2 > 0.18 ) ) return { zone: 'kelp', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
	if ( slope > 0.32 && patch < - 0.25 ) return { zone: 'rocky', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
	return { zone: 'ocean', depth, floor: _ws.h, seaDist: _ws.seaDist, fresh: false, body: 1 };
}

// Fast check of whether virtual point (vx, vz) matches a species' salinity rule
export function waterKindAllowsAt( data, vx, vz, waterKind ) {
	if ( ! data || ! data.worldSample || waterKind === 'euryhaline' ) return true;
	data.worldSample( vx, vz, _ws );
	const b = _ws.body;
	const fresh = b === 2 || b === 3 || b === 4 || b === 5 || ( _ws.swamp > 0.38 && _ws.fresh > 0.2 );
	if ( waterKind === 'fresh' ) return fresh;
	if ( waterKind === 'brackish' ) return b === 6 || ( b === 1 && _ws.seaDist < 120 );
	return ! fresh;
}

// Scan an island's explicit hydrological features (every lake, river, and wetland/marsh) for exact anchor sites
export function scanIslandHydroSites( data, desc, seaLevel = 0 ) {
	const sites = [];
	if ( ! data || ! desc ) return sites;
	const grid = data.gridFor( desc );
	if ( ! grid ) return sites;
	const probes = [ [ 0, 0 ], [ 6, 0 ], [ - 6, 0 ], [ 0, 6 ], [ 0, - 6 ], [ 12, 9 ], [ - 12, - 9 ], [ - 11, 11 ], [ 11, - 11 ] ];

	const tryAdd = ( vx, vz, fallbackZone, salt, tier = 'primary' ) => {
		let bestVX = vx, bestVZ = vz, bestD = - 1;
		for ( let i = 0; i < probes.length; i ++ ) {
			const px = vx + probes[ i ][ 0 ], pz = vz + probes[ i ][ 1 ];
			data.worldSample( px, pz, _ws );
			const d = seaLevel - _ws.h;
			if ( d > bestD && ( _ws.body >= 2 || _ws.wet > 0 || _ws.swamp > 0.25 ) ) {
				bestD = d; bestVX = px; bestVZ = pz;
			}
		}
		if ( bestD < 0.48 ) return;
		const zInfo = sampleWaterZone( data, bestVX, bestVZ, seaLevel );
		const zone = zInfo ? zInfo.zone : fallbackZone;
		const fresh = FRESH_ZONES.has( zone );
		const id = `hydro:${ desc.key }:${ zone }:${ Math.round( bestVX ) }:${ Math.round( bestVZ ) }:${ salt }`;
		sites.push( { id, vx: bestVX, vz: bestVZ, zone, depth: bestD, floor: seaLevel - bestD, fresh, feature: tier, seed: hash32( Math.round( bestVX ), Math.round( bestVZ ), salt ) } );
	};

	for ( let i = 0; i < ( grid.lakes || [] ).length; i ++ ) {
		const lk = grid.lakes[ i ];
		const cx = desc.cx + lk.x, cz = desc.cz + lk.z;
		tryAdd( cx, cz, 'lake', 100 + i * 7, 'open' );
		const r = Math.max( 16, ( lk.r || 40 ) * 0.46 );
		const nSub = clamp( Math.floor( ( lk.r || 40 ) / 24 ), 2, 6 );
		for ( let k = 0; k < nSub; k ++ ) {
			const a = ( k / nSub ) * Math.PI * 2 + i * 0.7;
			tryAdd( cx + Math.cos( a ) * r, cz + Math.sin( a ) * r, 'lake', 200 + i * 13 + k, k % 2 === 0 ? 'school' : 'solo' );
		}
	}

	for ( let i = 0; i < ( grid.rivers || [] ).length; i ++ ) {
		const rv = grid.rivers[ i ];
		const pts = rv.pts || [];
		const stride = Math.max( 10, Math.floor( pts.length / 18 ) ) & ~1;
		for ( let p = 2; p < pts.length - 1; p += Math.max( 10, stride ) ) {
			const isMouth = p > pts.length * 0.84;
			tryAdd( desc.cx + pts[ p ], desc.cz + pts[ p + 1 ], isMouth ? 'estuary' : 'river', 400 + i * 31 + p, isMouth ? 'estuary' : ( ( p / 2 ) & 1 ? 'school' : 'solo' ) );
		}
	}

	for ( let i = 0; i < ( grid.marshes || [] ).length; i ++ ) {
		const m = grid.marshes[ i ];
		const cx = desc.cx + m.x, cz = desc.cz + m.z;
		tryAdd( cx, cz, 'swamp', 700 + i * 11, 'school' );
		const r = Math.max( 12, ( m.r || 36 ) * 0.44 );
		for ( let k = 0; k < 4; k ++ ) {
			const a = ( k / 4 ) * Math.PI * 2 + i * 1.1;
			tryAdd( cx + Math.cos( a ) * r, cz + Math.sin( a ) * r, 'swamp', 800 + i * 17 + k, k % 2 === 0 ? 'solo' : 'school' );
		}
	}

	return sites;
}

// Read real deterministic cave tunnels, vertical blue-hole sinkholes & rock arches from SeakelpWorld primitives
// so morays, groupers, lionfish, cleaner wrasse, lanternfish & coelacanths actually live inside them.
export function scanMarineFeatureSites( data, cx, cz, seaLevel = 0 ) {
	const sites = [];
	const prims = getLocalChunkPrims( cx, cz );
	if ( ! prims ) return sites;

	const pushFeature = ( vx, vz, relY, kind, idx ) => {
		if ( data && data.worldSample ) {
			data.worldSample( vx, vz, _ws );
			if ( _ws.body !== 1 ) return;
			const depth = seaLevel - _ws.h;
			if ( depth < 4.5 ) return;
			const baseY = _ws.h;
			const targetY = clamp( baseY + relY, baseY + 1.0, seaLevel - 1.4 );
			const zone = depth >= 116 ? 'abyss' : ( kind === 'hole' || depth < 72 ) ? 'cave' : 'twilight';
			sites.push( {
				id: `feat:${ cx },${ cz }:${ kind }:${ idx }`,
				vx,
				vz,
				targetY,
				zone,
				depth,
				floor: baseY,
				fresh: false,
				feature: kind,
				seed: hash32( cx * 73 + idx * 17, cz * 97 + ( kind === 'hole' ? 1 : 2 ), 0x51a7 ),
			} );
		} else {
			const baseY = seakelpSeaFloor( vx, vz );
			const depth = seaLevel - baseY;
			if ( depth < 4.5 ) return;
			sites.push( {
				id: `feat:${ cx },${ cz }:${ kind }:${ idx }`,
				vx,
				vz,
				targetY: clamp( baseY + relY, baseY + 1.0, seaLevel - 1.4 ),
				zone: depth >= 116 ? 'abyss' : 'cave',
				depth,
				floor: baseY,
				fresh: false,
				feature: kind,
				seed: hash32( cx * 73 + idx * 17, cz * 97, 0x51a7 ),
			} );
		}
	};

	for ( let i = 0; i < prims.holes.length; i ++ ) {
		const h = prims.holes[ i ];
		const mx = ( h[ 0 ] + h[ 4 ] ) * 0.5;
		const my = Math.max( 1.2, ( Math.max( 0.8, h[ 1 ] ) + h[ 5 ] ) * 0.45 );
		const mz = ( h[ 2 ] + h[ 6 ] ) * 0.5;
		pushFeature( mx, mz, my, 'hole', i );
	}
	for ( let i = 0; i < prims.arches.length; i ++ ) {
		const a = prims.arches[ i ];
		pushFeature( a[ 0 ], a[ 2 ], Math.max( 1.6, a[ 1 ] * 0.55 + 1.4 ), 'arch', i );
	}
	return sites;
}
