// Ecological census, per-species habitat, depth, substrate, locomotion & schooling profiles derived
// dynamically from the live SPECIES catalogue (no hardcoded species counts) plus genome-inherited profiles
// for procedurally generated species across every freshwater, brackish, coastal, reef, kelp, sandy,
// rocky, cave/hole, pelagic ocean, twilight canyon, and abyssal trench biome.
import { SPECIES } from './data/species';
import { KELP_TIERS, CHUNK_W, seakelpSeaFloor } from '../marine/SeakelpMath.js';
import { getLocalChunkPrims } from '../marine/SeakelpWorld.js';

const clamp = ( x, a, b ) => ( x < a ? a : x > b ? b : x );
const lerp = ( a, b, t ) => a + ( b - a ) * t;

export function hash32( a, b = 0, c = 0 ) {
	let h = ( Math.imul( a | 0, 374761393 ) ^ Math.imul( b | 0, 668265263 ) ^ Math.imul( c | 0, 1274126177 ) ^ 0x9e3779b9 ) >>> 0;
	h = Math.imul( h ^ ( h >>> 13 ), 1274126177 ) >>> 0;
	return ( h ^ ( h >>> 16 ) ) >>> 0;
}

export function seededRng( seed ) {
	let a = ( seed >>> 0 ) || 1;
	return () => {
		a = ( a + 0x6D2B79F5 ) | 0;
		let t = Math.imul( a ^ ( a >>> 15 ), 1 | a );
		t = ( t + Math.imul( t ^ ( t >>> 7 ), 61 | t ) ) ^ t;
		return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;
	};
}

export const ALL_ZONES = [
	'lake', 'river', 'swamp', 'estuary',
	'lagoon', 'sandflat', 'rocky', 'reef', 'kelp', 'cave', 'ocean', 'twilight', 'abyss',
];

export const FRESH_ZONES = new Set( [ 'lake', 'river', 'swamp' ] );

export const ZONE_LABELS = {
	lake: 'Freshwater Lake',
	river: 'River Channel',
	swamp: 'Wetlands',
	estuary: 'Estuary',
	lagoon: 'Sunlit Lagoon',
	sandflat: 'Sand Flats',
	rocky: 'Rocky Reef',
	reef: 'Coral Reef',
	kelp: 'Kelp Forest',
	cave: 'Reef Cave',
	ocean: 'Open Ocean',
	twilight: 'Twilight Zone',
	abyss: 'Abyssal Trench',
};

export const habitatLabel = ( zone ) => ZONE_LABELS[ zone ] || 'Open Water';

// Per-quality streaming, culling & live-fish budgets paired with KELP_TIERS so phone FPS stays rock-solid.
export const FISH_TIER_BUDGETS = {
	light: {
		streamR: ( KELP_TIERS.light?.reach ?? 64 ) + 8,
		despawnR: ( KELP_TIERS.light?.reach ?? 64 ) + 26,
		murkCap: ( KELP_TIERS.light?.murkEnd ?? 54 ) + 8,
		aboveCap: ( KELP_TIERS.light?.aboveReach ?? 52 ) + 14,
		maxSchools: 10,
		maxIndividuals: 22,
		maxLiveFish: 560,
		maxHeroPerSchool: 4,
		schoolScale: 0.65,
		maxCachedFamilies: 28,
		bgWorkers: 1,
		bgGapMs: 120,
		bakePreset: 'turbo',
		mipsPerFrame: 2,
		budgetMs: 2.2,
	},
	balanced: {
		streamR: ( KELP_TIERS.balanced?.reach ?? 78 ) + 10,
		despawnR: ( KELP_TIERS.balanced?.reach ?? 78 ) + 30,
		murkCap: ( KELP_TIERS.balanced?.murkEnd ?? 66 ) + 10,
		aboveCap: ( KELP_TIERS.balanced?.aboveReach ?? 68 ) + 16,
		maxSchools: 16,
		maxIndividuals: 34,
		maxLiveFish: 1020,
		maxHeroPerSchool: 7,
		schoolScale: 0.85,
		maxCachedFamilies: 48,
		bgWorkers: 2,
		bgGapMs: 65,
		bakePreset: 'full',
		mipsPerFrame: 3,
		budgetMs: 2.6,
	},
	high: {
		streamR: ( KELP_TIERS.high?.reach ?? 100 ) + 12,
		despawnR: ( KELP_TIERS.high?.reach ?? 100 ) + 34,
		murkCap: ( KELP_TIERS.high?.murkEnd ?? 88 ) + 12,
		aboveCap: ( KELP_TIERS.high?.aboveReach ?? 92 ) + 20,
		maxSchools: 24,
		maxIndividuals: 50,
		maxLiveFish: 1750,
		maxHeroPerSchool: 12,
		schoolScale: 1.0,
		maxCachedFamilies: 76,
		bgWorkers: 2,
		bgGapMs: 35,
		bakePreset: 'full',
		mipsPerFrame: 4,
		budgetMs: 3.0,
	},
};

export function getFishBudget( quality = 'balanced' ) {
	return FISH_TIER_BUDGETS[ quality ] || FISH_TIER_BUDGETS.balanced;
}

// --------------------------------------------------------------------------- rewarding fishing-rod size curve
// Right-skewed von-Bertalanffy-inspired tier table (mass scales cubically with length, so a Trophy at 1.48x
// carries ~3.2x body weight and a Legendary at 1.72x towers at ~5.1x body weight).
export const SIZE_TIERS = [
	{ id: 'juvenile',  label: 'Juvenile',  prob: 0.240, min: 0.58, max: 0.79 },
	{ id: 'adult',     label: 'Adult',     prob: 0.460, min: 0.79, max: 1.04 },
	{ id: 'prime',     label: 'Prime',     prob: 0.190, min: 1.04, max: 1.22 },
	{ id: 'lunker',    label: 'Lunker',    prob: 0.075, min: 1.22, max: 1.38 },
	{ id: 'trophy',    label: 'Trophy',    prob: 0.028, min: 1.38, max: 1.56 },
	{ id: 'legendary', label: 'Legendary', prob: 0.007, min: 1.56, max: 1.82 },
];

// Very tiny fishes (e.g. pygmy seahorse / neon tetra) stay readable; colossal fishes (whale shark / oarfish)
// compress extreme upper variance slightly so giants stay majestic without wedging across narrow terrain.
function shapeScaleForLen( rawScale, baseLenM ) {
	if ( baseLenM >= 4.5 && rawScale > 1.0 ) {
		const k = clamp( 1.0 - ( baseLenM - 4.5 ) * 0.075, 0.38, 0.92 );
		return 1.0 + ( rawScale - 1.0 ) * k;
	}
	if ( baseLenM < 0.05 && rawScale < 0.85 ) {
		return lerp( 0.85, rawScale, 0.5 );
	}
	return rawScale;
}

export function classifyFishSize( rawScale ) {
	for ( let i = SIZE_TIERS.length - 1; i >= 0; i -- ) {
		if ( rawScale >= SIZE_TIERS[ i ].min ) return SIZE_TIERS[ i ];
	}
	return SIZE_TIERS[ 0 ];
}

export function sampleIndividualSize( rng, sp, prof = null ) {
	const baseLenM = Math.max( 0.015, ( sp && sp.lenM ) || 0.28 );
	let r = rng();
	let tier = SIZE_TIERS[ 1 ];
	for ( let i = 0; i < SIZE_TIERS.length; i ++ ) {
		r -= SIZE_TIERS[ i ].prob;
		if ( r <= 0 ) { tier = SIZE_TIERS[ i ]; break; }
	}
	// Smooth beta-like taper toward the lower side inside rare upper tiers so near-max Legendaries feel iconic
	const u = tier.min >= 1.22 ? Math.pow( rng(), 1.55 ) : tier.id === 'adult' ? ( rng() + rng() ) * 0.5 : rng();
	const rawScale = lerp( tier.min, tier.max, u );
	const baseBias = prof && prof.lenBias ? prof.lenBias : 1.0;
	return {
		rawScale,
		sizeScale: shapeScaleForLen( rawScale, baseLenM ) * baseBias,
		tier: tier.id,
		tierLabel: tier.label,
	};
}

// Hydrodynamic size assortment for schools: members share a realistic cohort median with rare standout elders
export function sampleSchoolCohortSize( rng, sp ) {
	const baseLenM = Math.max( 0.015, ( sp && sp.lenM ) || 0.22 );
	const u = rng();
	let rawCohort;
	if ( u < 0.22 ) rawCohort = lerp( 0.68, 0.84, rng() );        // juvenile school
	else if ( u < 0.78 ) rawCohort = lerp( 0.84, 1.05, ( rng() + rng() ) * 0.5 ); // prime adult school
	else if ( u < 0.96 ) rawCohort = lerp( 1.05, 1.20, Math.pow( rng(), 1.2 ) );  // big veteran shoal
	else rawCohort = lerp( 1.20, 1.34, Math.pow( rng(), 1.6 ) );                  // trophy-class shoal
	return { rawCohort, cohortScale: shapeScaleForLen( rawCohort, baseLenM ) };
}

export function sampleSchoolMemberSize( rng, rawCohort, sp ) {
	const baseLenM = Math.max( 0.015, ( sp && sp.lenM ) || 0.22 );
	const roll = rng();
	let rawScale;
	if ( roll < 0.0009 ) rawScale = lerp( 1.56, 1.78, Math.pow( rng(), 1.6 ) );     // legendary monarch of the shoal
	else if ( roll < 0.0055 ) rawScale = lerp( 1.38, 1.56, Math.pow( rng(), 1.4 ) ); // trophy standout
	else if ( roll < 0.028 ) rawScale = lerp( 1.22, 1.38, Math.pow( rng(), 1.3 ) );  // dominant lunker
	else {
		// Tight Gaussian-like cluster around the school cohort median
		const jitter = ( rng() + rng() + rng() ) / 3 - 0.5; // [-0.5, 0.5], bell-shaped
		rawScale = clamp( rawCohort * ( 1 + jitter * 0.34 ), 0.56, 1.32 );
	}
	const tier = classifyFishSize( rawScale );
	return {
		rawScale,
		sizeScale: shapeScaleForLen( rawScale, baseLenM ),
		tier: tier.id,
		tierLabel: tier.label,
	};
}

// Fulton's condition factor weight estimate (kg = K * L_dm^3 / 100) for inspection and future fishing rod hooks.
export function estimateFishWeightKg( sp, lenM ) {
	const mode = ( sp && sp.swim && sp.swim.mode ) || 'subcarangiform';
	const plan = ( sp && sp.plan ) || 'std';
	let k = 1.18;
	if ( mode === 'anguilliform' ) k = 0.22;
	else if ( mode === 'syngnathiform' || ( sp && sp.horse ) ) k = 0.28;
	else if ( mode === 'thunniform' ) k = 1.65;
	else if ( mode === 'ostraciiform' || mode === 'still' ) k = 2.05;
	else if ( mode === 'selachian' ) k = 0.78;
	else if ( plan === 'ray' ) k = 1.85;
	else if ( plan === 'flatR' || plan === 'flatL' ) k = 1.35;
	else if ( sp && sp.id === 'ocean-sunfish' ) k = 4.6;
	else if ( sp && sp.id === 'giant-oarfish' ) k = 0.055;
	const dm = Math.max( 0.15, lenM * 10 );
	return ( k * dm * dm * dm ) / 100;
}

export function formatFishWeight( kg ) {
	if ( ! Number.isFinite( kg ) || kg <= 0 ) return '';
	if ( kg < 0.01 ) return `${ Math.max( 1, Math.round( kg * 1000 ) ) } g`;
	if ( kg < 1 ) return `${ Math.round( kg * 1000 ) } g`;
	if ( kg < 20 ) return `${ kg.toFixed( 1 ) } kg`;
	return `${ Math.round( kg ).toLocaleString( 'en-US' ) } kg`;
}

// --------------------------------------------------------------------------- species profile builder
// behavior:
//   'cruise'       standard active cruiser
//   'hover_reef'   station-keeps closely above its anchor coral head / structure
//   'bottom_walk'  hops & rests directly on the floor, hugging contour slope
//   'bottom_rest'  skims low over sand/silt flats, settling flat on the seabed
//   'undulate_bed' winds close above rocky floor, roots, silt, and ledges
//   'pelagic_roam' wide sweeping blue-water transit loops holding species depth band
//   'cave_lurk'    patrols calmly inside caves, rock arches, overhangs & sinkhole shafts
//   'canopy_drift' drifts gently inside tall kelp fronds / seagrass blades
//   'surface_skim' holds just beneath wave troughs (clearly visible from boat & shore)
const P = ( zones, school, formation, depthFrac, opts = {} ) => {
	const hasFresh = zones.some( ( z ) => FRESH_ZONES.has( z ) );
	const hasMarine = zones.some( ( z ) => ! FRESH_ZONES.has( z ) && z !== 'estuary' );
	const waterKind = opts.waterKind || ( hasFresh && hasMarine ? 'euryhaline' : hasFresh ? ( zones.includes( 'estuary' ) ? 'euryhaline' : 'fresh' ) : ( zones.length === 1 && zones[ 0 ] === 'estuary' ? 'brackish' : 'marine' ) );
	const benthic = opts.benthic ?? ( formation === 'benthic' );
	const behavior = opts.behavior || ( benthic ? 'bottom_rest' : depthFrac[ 1 ] <= 0.45 ? 'surface_skim' : zones[ 0 ] === 'ocean' ? 'pelagic_roam' : zones[ 0 ] === 'cave' ? 'cave_lurk' : 'cruise' );
	return {
		zones,
		waterKind,
		school,
		formation,
		depthFrac,
		substrate: opts.substrate || ( zones.includes( 'reef' ) ? 'coral' : zones.includes( 'sandflat' ) ? 'sand' : zones.includes( 'kelp' ) ? 'weed' : zones.includes( 'rocky' ) ? 'rock' : zones.includes( 'cave' ) ? 'cave' : 'open' ),
		shoreBand: opts.shoreBand || ( zones[ 0 ] === 'ocean' ? 'offshore' : zones[ 0 ] === 'lagoon' ? 'nearshore' : 'any' ),
		tempBand: opts.tempBand || ( zones.includes( 'abyss' ) || zones.includes( 'twilight' ) ? 'cold' : zones.includes( 'kelp' ) ? 'temperate' : 'warm' ),
		behavior,
		minDepth: opts.minDepth ?? 0.55,
		maxDepth: opts.maxDepth ?? 400,
		benthic,
		midwaterStill: !! opts.midwaterStill,
		rarityWeight: opts.weight ?? 1.0,
		lenBias: opts.lenBias ?? 1.0,
		speedMul: opts.speedMul ?? 1.0,
		isSchooling: school[ 1 ] >= 10,
	};
};

// Explicit biological profiles keyed by species id. Runtime always censuses `SPECIES` dynamically so any
// future addition to src/isle/fish/data/species*.ts automatically gets covered via profileForSpecies().
export const SPECIES_ECOLOGY = {
	// ---- Strictly Freshwater: Lakes, Rivers & Wetlands ----
	'alligator-gar':                P( [ 'river', 'swamp', 'estuary' ], [ 1, 2 ], 'solitary', [ 0.08, 0.42 ], { behavior: 'surface_skim', substrate: 'weed', minDepth: 1.0, weight: 0.48 } ),
	'american-paddlefish':          P( [ 'lake', 'river' ], [ 1, 2 ], 'solitary', [ 0.25, 0.68 ], { waterKind: 'fresh', substrate: 'open', minDepth: 1.7, weight: 0.45 } ),
	'arapaima':                     P( [ 'river', 'swamp', 'lake' ], [ 1, 2 ], 'solitary', [ 0.12, 0.52 ], { waterKind: 'fresh', behavior: 'surface_skim', substrate: 'weed', minDepth: 1.3, weight: 0.44 } ),
	'atlantic-salmon':              P( [ 'river', 'lake', 'estuary', 'ocean' ], [ 14, 42 ], 'ribbon', [ 0.16, 0.54 ], { waterKind: 'euryhaline', behavior: 'cruise', substrate: 'rock', minDepth: 0.9, weight: 1.25 } ),
	'australian-lungfish':          P( [ 'river', 'swamp' ], [ 1, 2 ], 'solitary', [ 0.72, 0.94 ], { waterKind: 'fresh', behavior: 'undulate_bed', substrate: 'weed', minDepth: 0.8, benthic: false, weight: 0.65 } ),
	'beluga-sturgeon':              P( [ 'lake', 'river', 'estuary', 'ocean' ], [ 1, 1 ], 'solitary', [ 0.68, 0.94 ], { waterKind: 'euryhaline', behavior: 'undulate_bed', substrate: 'sand', minDepth: 2.2, weight: 0.30 } ),
	'bluegill':                     P( [ 'lake', 'swamp', 'river' ], [ 18, 52 ], 'cloud', [ 0.20, 0.68 ], { waterKind: 'fresh', behavior: 'hover_reef', substrate: 'weed', minDepth: 0.55, weight: 1.45 } ),
	'bowfin':                       P( [ 'swamp', 'lake', 'river' ], [ 1, 2 ], 'solitary', [ 0.58, 0.88 ], { waterKind: 'fresh', behavior: 'undulate_bed', substrate: 'weed', minDepth: 0.65, weight: 0.78 } ),
	'brown-trout':                  P( [ 'river', 'lake' ], [ 10, 28 ], 'ribbon', [ 0.20, 0.66 ], { waterKind: 'fresh', substrate: 'rock', minDepth: 0.7, weight: 1.30 } ),
	'channel-catfish':              P( [ 'river', 'lake', 'swamp' ], [ 1, 3 ], 'solitary', [ 0.76, 0.96 ], { waterKind: 'fresh', behavior: 'undulate_bed', substrate: 'mud', minDepth: 0.85, weight: 0.90 } ),
	'common-carp':                  P( [ 'lake', 'river', 'swamp' ], [ 10, 28 ], 'shoal', [ 0.45, 0.86 ], { waterKind: 'fresh', substrate: 'mud', minDepth: 0.75, weight: 1.15 } ),
	'discus':                       P( [ 'river', 'swamp', 'lake' ], [ 12, 34 ], 'cloud', [ 0.28, 0.72 ], { waterKind: 'fresh', behavior: 'hover_reef', substrate: 'weed', minDepth: 0.65, weight: 1.05 } ),
	'electric-eel':                 P( [ 'swamp', 'river' ], [ 1, 1 ], 'solitary', [ 0.64, 0.94 ], { waterKind: 'fresh', behavior: 'undulate_bed', substrate: 'mud', minDepth: 0.8, weight: 0.52 } ),
	'european-eel':                 P( [ 'river', 'swamp', 'estuary', 'rocky', 'kelp' ], [ 1, 2 ], 'solitary', [ 0.70, 0.96 ], { waterKind: 'euryhaline', behavior: 'undulate_bed', substrate: 'rock', minDepth: 0.65, weight: 0.72 } ),
	'freshwater-angelfish':         P( [ 'river', 'swamp', 'lake' ], [ 12, 32 ], 'cloud', [ 0.26, 0.70 ], { waterKind: 'fresh', behavior: 'canopy_drift', substrate: 'weed', minDepth: 0.60, weight: 1.15 } ),
	'goldfish':                     P( [ 'swamp', 'lake' ], [ 14, 42 ], 'cloud', [ 0.16, 0.62 ], { waterKind: 'fresh', behavior: 'surface_skim', substrate: 'weed', minDepth: 0.50, weight: 1.10 } ),
	'guppy':                        P( [ 'swamp', 'river', 'lake' ], [ 36, 120 ], 'cloud', [ 0.06, 0.38 ], { waterKind: 'fresh', behavior: 'surface_skim', substrate: 'weed', minDepth: 0.42, weight: 1.55, lenBias: 1.15 } ),
	'koi-carp':                     P( [ 'lake', 'swamp' ], [ 10, 26 ], 'ribbon', [ 0.10, 0.48 ], { waterKind: 'fresh', behavior: 'surface_skim', substrate: 'weed', minDepth: 0.65, weight: 1.30 } ),
	'largemouth-bass':              P( [ 'lake', 'river', 'swamp' ], [ 1, 3 ], 'solitary', [ 0.26, 0.72 ], { waterKind: 'fresh', behavior: 'hover_reef', substrate: 'weed', minDepth: 0.8, weight: 1.15 } ),
	'mexican-tetra-cave-form':      P( [ 'river', 'lake', 'swamp' ], [ 24, 72 ], 'cloud', [ 0.52, 0.88 ], { waterKind: 'fresh', behavior: 'cave_lurk', substrate: 'rock', minDepth: 0.65, weight: 0.90 } ),
	'neon-tetra':                   P( [ 'river', 'swamp', 'lake' ], [ 70, 190 ], 'baitball', [ 0.22, 0.64 ], { waterKind: 'fresh', behavior: 'hover_reef', substrate: 'weed', minDepth: 0.48, weight: 1.60, lenBias: 1.2 } ),
	'nile-tilapia':                 P( [ 'lake', 'river', 'swamp', 'estuary' ], [ 16, 48 ], 'ribbon', [ 0.30, 0.76 ], { waterKind: 'euryhaline', substrate: 'weed', minDepth: 0.7, weight: 1.10 } ),
	'northern-pike':                P( [ 'lake', 'river', 'swamp' ], [ 1, 1 ], 'solitary', [ 0.24, 0.68 ], { waterKind: 'fresh', behavior: 'hover_reef', substrate: 'weed', minDepth: 0.85, weight: 0.82 } ),
	'oscar':                        P( [ 'river', 'lake', 'swamp' ], [ 2, 3 ], 'pair', [ 0.36, 0.78 ], { waterKind: 'fresh', behavior: 'hover_reef', substrate: 'weed', minDepth: 0.7, weight: 0.95 } ),
	'pearl-gourami':                P( [ 'swamp', 'lake' ], [ 12, 32 ], 'cloud', [ 0.10, 0.46 ], { waterKind: 'fresh', behavior: 'surface_skim', substrate: 'weed', minDepth: 0.48, weight: 1.20 } ),
	'rainbow-trout':                P( [ 'river', 'lake' ], [ 14, 44 ], 'ribbon', [ 0.14, 0.56 ], { waterKind: 'fresh', substrate: 'rock', minDepth: 0.7, weight: 1.40 } ),
	'red-bellied-piranha':          P( [ 'river', 'lake', 'swamp' ], [ 28, 86 ], 'baitball', [ 0.26, 0.70 ], { waterKind: 'fresh', substrate: 'weed', minDepth: 0.75, weight: 1.10 } ),
	'round-goby':                   P( [ 'lake', 'river', 'estuary' ], [ 10, 26 ], 'cloud', [ 0.84, 0.98 ], { waterKind: 'euryhaline', behavior: 'bottom_walk', benthic: true, substrate: 'rock', minDepth: 0.5, weight: 1.15 } ),
	'sea-lamprey':                  P( [ 'river', 'lake', 'estuary', 'ocean' ], [ 1, 2 ], 'solitary', [ 0.55, 0.88 ], { waterKind: 'euryhaline', behavior: 'undulate_bed', substrate: 'rock', minDepth: 0.9, weight: 0.50 } ),
	'siamese-fighting-fish':        P( [ 'swamp' ], [ 1, 2 ], 'solitary', [ 0.08, 0.40 ], { waterKind: 'fresh', behavior: 'surface_skim', substrate: 'weed', minDepth: 0.42, weight: 1.15, lenBias: 1.2 } ),
	'silver-arowana':               P( [ 'river', 'swamp', 'lake' ], [ 1, 2 ], 'solitary', [ 0.04, 0.24 ], { waterKind: 'fresh', behavior: 'surface_skim', substrate: 'weed', minDepth: 0.85, weight: 0.85 } ),
	'sockeye-salmon':               P( [ 'river', 'lake', 'estuary', 'ocean' ], [ 20, 62 ], 'ribbon', [ 0.18, 0.60 ], { waterKind: 'euryhaline', substrate: 'rock', minDepth: 0.75, weight: 1.30 } ),
	'walleye':                      P( [ 'lake', 'river' ], [ 10, 24 ], 'ribbon', [ 0.52, 0.88 ], { waterKind: 'fresh', substrate: 'rock', minDepth: 1.0, weight: 1.00 } ),
	'wels-catfish':                 P( [ 'lake', 'river' ], [ 1, 1 ], 'solitary', [ 0.76, 0.96 ], { waterKind: 'fresh', behavior: 'undulate_bed', substrate: 'mud', minDepth: 1.6, weight: 0.42 } ),
	'yellow-perch':                 P( [ 'lake', 'river' ], [ 24, 72 ], 'ribbon', [ 0.34, 0.78 ], { waterKind: 'fresh', substrate: 'weed', minDepth: 0.7, weight: 1.35 } ),
	'zebrafish':                    P( [ 'river', 'swamp', 'lake' ], [ 52, 150 ], 'baitball', [ 0.08, 0.42 ], { waterKind: 'fresh', behavior: 'surface_skim', substrate: 'weed', minDepth: 0.42, weight: 1.50, lenBias: 1.18 } ),

	// ---- Estuaries, Shallow Sunlit Lagoons, Seagrass & Sand Flats ----
	'atlantic-mudskipper':          P( [ 'estuary', 'lagoon' ], [ 10, 22 ], 'cloud', [ 0.86, 0.99 ], { waterKind: 'brackish', behavior: 'bottom_walk', benthic: true, substrate: 'mud', shoreBand: 'nearshore', minDepth: 0.42, maxDepth: 5.5, weight: 1.05 } ),
	'atlantic-tarpon':              P( [ 'estuary', 'lagoon', 'reef', 'ocean' ], [ 10, 28 ], 'ribbon', [ 0.10, 0.48 ], { waterKind: 'euryhaline', behavior: 'surface_skim', substrate: 'open', minDepth: 1.5, weight: 0.92 } ),
	'bay-pipefish':                 P( [ 'lagoon', 'estuary', 'reef' ], [ 10, 24 ], 'cloud', [ 0.52, 0.88 ], { waterKind: 'marine', behavior: 'canopy_drift', substrate: 'weed', shoreBand: 'nearshore', minDepth: 0.65, maxDepth: 18, weight: 1.05 } ),
	'bonefish':                     P( [ 'sandflat', 'lagoon', 'estuary' ], [ 28, 88 ], 'ribbon', [ 0.56, 0.90 ], { waterKind: 'euryhaline', behavior: 'cruise', substrate: 'sand', shoreBand: 'nearshore', minDepth: 0.8, maxDepth: 26, weight: 1.38 } ),
	'european-plaice':              P( [ 'sandflat', 'lagoon', 'kelp' ], [ 1, 2 ], 'benthic', [ 0.90, 0.99 ], { waterKind: 'marine', behavior: 'bottom_rest', benthic: true, substrate: 'sand', tempBand: 'temperate', minDepth: 1.1, maxDepth: 78, weight: 1.25 } ),
	'peacock-flounder':             P( [ 'sandflat', 'lagoon', 'reef' ], [ 1, 2 ], 'benthic', [ 0.90, 0.99 ], { waterKind: 'marine', behavior: 'bottom_rest', benthic: true, substrate: 'sand', minDepth: 0.9, maxDepth: 42, weight: 1.28 } ),
	'smalltooth-sawfish':           P( [ 'estuary', 'sandflat', 'lagoon' ], [ 1, 1 ], 'solitary', [ 0.72, 0.96 ], { waterKind: 'euryhaline', behavior: 'undulate_bed', substrate: 'sand', shoreBand: 'nearshore', minDepth: 2.0, maxDepth: 48, weight: 0.36 } ),
	'southern-stingray':            P( [ 'sandflat', 'lagoon', 'reef', 'estuary' ], [ 1, 2 ], 'benthic', [ 0.80, 0.98 ], { waterKind: 'marine', behavior: 'bottom_rest', benthic: true, substrate: 'sand', shoreBand: 'nearshore', minDepth: 1.0, maxDepth: 48, weight: 1.12 } ),
	'thornback-skate':              P( [ 'sandflat', 'rocky', 'kelp', 'twilight' ], [ 1, 2 ], 'benthic', [ 0.86, 0.98 ], { waterKind: 'marine', behavior: 'bottom_rest', benthic: true, substrate: 'sand', tempBand: 'temperate', minDepth: 3.5, maxDepth: 125, weight: 0.95 } ),

	// ---- Coral Reefs, Caves & Tropical Gardens (including canonical dermal-morphogenesis Syngnathids) ----
	'lined-seahorse':               P( [ 'reef', 'lagoon', 'estuary' ], [ 2, 3 ], 'pair', [ 0.48, 0.86 ], { waterKind: 'marine', behavior: 'canopy_drift', substrate: 'coral', minDepth: 0.9, maxDepth: 28, weight: 0.98 } ),
	'bargibants-pygmy-seahorse':    P( [ 'reef' ], [ 2, 4 ], 'pair', [ 0.46, 0.84 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.8, maxDepth: 40, weight: 0.88, lenBias: 1.45 } ),
	'leafy-seadragon':              P( [ 'kelp', 'reef', 'lagoon' ], [ 1, 2 ], 'pair', [ 0.40, 0.82 ], { waterKind: 'marine', behavior: 'canopy_drift', substrate: 'weed', tempBand: 'temperate', minDepth: 2.0, maxDepth: 46, weight: 0.90 } ),
	'weedy-seadragon':              P( [ 'kelp', 'reef', 'rocky' ], [ 1, 2 ], 'pair', [ 0.44, 0.84 ], { waterKind: 'marine', behavior: 'canopy_drift', substrate: 'weed', tempBand: 'temperate', minDepth: 2.0, maxDepth: 48, weight: 0.90 } ),
	'blue-tang':                    P( [ 'reef', 'lagoon' ], [ 22, 68 ], 'cloud', [ 0.24, 0.74 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.1, maxDepth: 38, weight: 1.50 } ),
	'bluebarred-parrotfish':        P( [ 'reef', 'lagoon', 'rocky' ], [ 10, 24 ], 'shoal', [ 0.36, 0.82 ], { waterKind: 'marine', behavior: 'cruise', substrate: 'coral', minDepth: 1.3, maxDepth: 38, weight: 1.20 } ),
	'bluestreak-cleaner-wrasse':    P( [ 'reef', 'cave', 'lagoon' ], [ 12, 32 ], 'cloud', [ 0.34, 0.80 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.1, maxDepth: 40, weight: 1.25 } ),
	'clown-triggerfish':            P( [ 'reef', 'rocky' ], [ 1, 2 ], 'solitary', [ 0.30, 0.76 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.6, maxDepth: 46, weight: 0.96 } ),
	'copperband-butterflyfish':     P( [ 'reef', 'lagoon' ], [ 10, 26 ], 'cloud', [ 0.28, 0.76 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.2, maxDepth: 36, weight: 1.26 } ),
	'emperor-angelfish':            P( [ 'reef', 'cave' ], [ 1, 2 ], 'pair', [ 0.34, 0.80 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.6, maxDepth: 46, weight: 1.02 } ),
	'giant-moray':                  P( [ 'cave', 'reef', 'rocky' ], [ 1, 1 ], 'solitary', [ 0.70, 0.95 ], { waterKind: 'marine', behavior: 'cave_lurk', substrate: 'cave', minDepth: 2.0, maxDepth: 54, weight: 0.82 } ),
	'giant-trevally':               P( [ 'reef', 'lagoon', 'ocean' ], [ 12, 34 ], 'ribbon', [ 0.16, 0.64 ], { waterKind: 'marine', behavior: 'cruise', substrate: 'open', minDepth: 1.8, maxDepth: 78, weight: 1.08 } ),
	'great-barracuda':              P( [ 'reef', 'lagoon', 'ocean' ], [ 14, 42 ], 'ribbon', [ 0.12, 0.52 ], { waterKind: 'marine', behavior: 'cruise', substrate: 'open', minDepth: 1.6, maxDepth: 72, weight: 1.02 } ),
	'green-moray':                  P( [ 'cave', 'reef', 'rocky' ], [ 1, 1 ], 'solitary', [ 0.72, 0.95 ], { waterKind: 'marine', behavior: 'cave_lurk', substrate: 'cave', minDepth: 1.6, maxDepth: 44, weight: 0.80 } ),
	'humphead-wrasse':              P( [ 'reef', 'cave' ], [ 1, 1 ], 'solitary', [ 0.30, 0.74 ], { waterKind: 'marine', behavior: 'cruise', substrate: 'coral', minDepth: 2.6, maxDepth: 58, weight: 0.58 } ),
	'longhorn-cowfish':             P( [ 'reef', 'lagoon', 'sandflat' ], [ 1, 2 ], 'pair', [ 0.42, 0.82 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.3, maxDepth: 38, weight: 1.04 } ),
	'nassau-grouper':               P( [ 'cave', 'reef', 'rocky' ], [ 1, 2 ], 'solitary', [ 0.54, 0.88 ], { waterKind: 'marine', behavior: 'cave_lurk', substrate: 'rock', minDepth: 2.2, maxDepth: 68, weight: 0.92 } ),
	'nurse-shark':                  P( [ 'cave', 'reef', 'sandflat', 'lagoon' ], [ 1, 2 ], 'solitary', [ 0.72, 0.94 ], { waterKind: 'marine', behavior: 'undulate_bed', substrate: 'sand', minDepth: 1.8, maxDepth: 58, weight: 0.66 } ),
	'ocellaris-clownfish':          P( [ 'reef', 'lagoon' ], [ 10, 26 ], 'cloud', [ 0.44, 0.86 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.0, maxDepth: 32, weight: 1.55, lenBias: 1.1 } ),
	'porcupinefish':                P( [ 'reef', 'cave', 'lagoon' ], [ 1, 2 ], 'solitary', [ 0.38, 0.82 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.3, maxDepth: 44, weight: 1.02 } ),
	'red-lionfish':                 P( [ 'cave', 'reef', 'rocky' ], [ 1, 3 ], 'pair', [ 0.44, 0.84 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 1.6, maxDepth: 58, weight: 1.08 } ),
	'reef-manta-ray':               P( [ 'reef', 'ocean', 'lagoon' ], [ 1, 2 ], 'pair', [ 0.16, 0.56 ], { waterKind: 'marine', behavior: 'pelagic_roam', substrate: 'open', minDepth: 3.0, maxDepth: 96, weight: 0.58 } ),
	'reef-stonefish':               P( [ 'reef', 'rocky', 'lagoon' ], [ 1, 1 ], 'benthic', [ 0.90, 0.99 ], { waterKind: 'marine', behavior: 'bottom_walk', benthic: true, substrate: 'rock', minDepth: 1.3, maxDepth: 44, weight: 0.90 } ),
	'sergeant-major':               P( [ 'reef', 'lagoon', 'rocky' ], [ 46, 145 ], 'cloud', [ 0.14, 0.62 ], { waterKind: 'marine', behavior: 'hover_reef', substrate: 'coral', minDepth: 0.9, maxDepth: 34, weight: 1.60 } ),
	'warty-frogfish':               P( [ 'reef', 'cave', 'lagoon' ], [ 1, 2 ], 'benthic', [ 0.88, 0.99 ], { waterKind: 'marine', behavior: 'bottom_walk', benthic: true, substrate: 'coral', minDepth: 1.4, maxDepth: 38, weight: 0.88 } ),

	// ---- Kelp Forests, Rocky Floors & Temperate Shelves ----
	'atlantic-cod':                 P( [ 'kelp', 'rocky', 'ocean', 'twilight' ], [ 20, 62 ], 'ribbon', [ 0.48, 0.86 ], { waterKind: 'marine', substrate: 'rock', tempBand: 'cold', minDepth: 4.0, maxDepth: 145, weight: 1.25 } ),
	'atlantic-herring':             P( [ 'kelp', 'ocean', 'reef' ], [ 95, 200 ], 'baitball', [ 0.14, 0.60 ], { waterKind: 'marine', behavior: 'pelagic_roam', substrate: 'open', tempBand: 'cold', minDepth: 2.5, maxDepth: 112, weight: 1.55 } ),
	'atlantic-wolffish':            P( [ 'rocky', 'cave', 'kelp', 'twilight' ], [ 1, 2 ], 'solitary', [ 0.74, 0.95 ], { waterKind: 'marine', behavior: 'cave_lurk', substrate: 'rock', tempBand: 'cold', minDepth: 4.5, maxDepth: 124, weight: 0.86 } ),
	'pacific-angelshark':           P( [ 'sandflat', 'kelp', 'lagoon' ], [ 1, 2 ], 'benthic', [ 0.88, 0.99 ], { waterKind: 'marine', behavior: 'bottom_rest', benthic: true, substrate: 'sand', tempBand: 'temperate', minDepth: 2.6, maxDepth: 78, weight: 0.72 } ),
	'pacific-herring':              P( [ 'kelp', 'ocean', 'lagoon' ], [ 90, 200 ], 'baitball', [ 0.14, 0.58 ], { waterKind: 'marine', behavior: 'pelagic_roam', substrate: 'open', tempBand: 'temperate', minDepth: 2.2, maxDepth: 102, weight: 1.50 } ),
	'pacific-sardine':              P( [ 'ocean', 'kelp', 'reef', 'lagoon' ], [ 110, 200 ], 'baitball', [ 0.10, 0.54 ], { waterKind: 'marine', behavior: 'surface_skim', substrate: 'open', minDepth: 1.8, maxDepth: 96, weight: 1.70 } ),
	'tompot-blenny':                P( [ 'rocky', 'kelp', 'cave', 'reef' ], [ 2, 3 ], 'pair', [ 0.84, 0.98 ], { waterKind: 'marine', behavior: 'bottom_walk', benthic: true, substrate: 'rock', tempBand: 'temperate', minDepth: 1.5, maxDepth: 40, weight: 1.18 } ),

	// ---- Open Pelagic Ocean, Speedsters & Giants ----
	'atlantic-bluefin-tuna':        P( [ 'ocean', 'twilight' ], [ 12, 32 ], 'ribbon', [ 0.16, 0.62 ], { waterKind: 'marine', behavior: 'pelagic_roam', shoreBand: 'offshore', minDepth: 6.0, maxDepth: 165, weight: 0.88 } ),
