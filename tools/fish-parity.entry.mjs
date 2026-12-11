// Parity of the port: every fish is built twice — by the fishes project's own sources on real three.js, and by
// the port (src/isle/fish) on the isle engine — and the two are compared: the generator's species, every mesh,
// every vertex attribute and index, every uniform the shader reads, and the painted textures.
//
//   git clone https://github.com/youssef22karam/fishes /tmp/fishes && node /tmp/fishes/tools/reassemble.mjs
//   npm i --prefix /tmp/wg three@0.187 @napi-rs/canvas
//   NODE_PATH=/tmp/wg/node_modules node_modules/.bin/esbuild tools/fish-parity.entry.mjs --bundle --platform=node --format=esm --outfile=/tmp/fishcheck/parity.mjs
//   node /tmp/fishcheck/parity.mjs [all | id,id,...] [generated=N]
import { createRequire } from 'node:module';
const req = createRequire( ( process.env.WEBGPU_NODE_DIR || '/tmp/wg' ) + '/' );
const { createCanvas } = req( '@napi-rs/canvas' );
globalThis.document = { createElement: () => createCanvas( 2, 2 ) };
// the builders may roll dice (eye saccade timers): the same dice for both
let seedState = 1;
Math.random = () => ( ( seedState = ( Math.imul( seedState, 1664525 ) + 1013904223 ) >>> 0 ) / 4294967296 );
const REF = { ...( await import( '/tmp/fishes/src/engine/build.ts' ) ), ...( await import( '/tmp/fishes/src/data/species.ts' ) ), ...( await import( '/tmp/fishes/src/gen/discover.ts' ) ), ...( await import( '/tmp/fishes/src/gen/habitats.ts' ) ) };
const PORT = { ...( await import( '../src/isle/fish/engine/build' ) ), ...( await import( '../src/isle/fish/data/species' ) ), ...( await import( '../src/isle/fish/gen/discover' ) ) };
const { FISH_SHARED, FISH_LOCAL, HORSE_SHARED } = await import( '../src/isle/fish/fishUniforms.js' );
const flat = ( v ) => {
	if ( typeof v === 'number' ) return [ v ];
	if ( typeof v === 'boolean' ) return [ + v ];
	if ( Array.isArray( v ) ) { const o = []; for ( const x of v ) { const f = flat( x ); if ( ! f ) return null; o.push( ...f ); } return o; }
	if ( v && v.isColor ) return [ v.r, v.g, v.b ];
	if ( v && typeof v.x === 'number' ) return [ v.x, v.y, ...( v.z !== undefined ? [ v.z ] : [] ), ...( v.w !== undefined ? [ v.w ] : [] ) ];
	return null;
};
const diff = ( a, b ) => {
	if ( ! a || ! b ) return a === b || ( ! a && ! b ) ? 0 : Infinity;
	if ( a.length !== b.length ) return Infinity;
	let m = 0;
	for ( let i = 0; i < a.length; i ++ ) { const d = Math.abs( a[ i ] - b[ i ] ); if ( d > m ) m = d; else if ( d !== d && ! ( a[ i ] !== a[ i ] && b[ i ] !== b[ i ] ) ) return Infinity; }
	return m;
};
const pixels = ( t ) => {
	if ( ! t || ! t.image ) return null;
	const img = t.image;
	return img.getContext ? img.getContext( '2d' ).getImageData( 0, 0, img.width, img.height ).data : img.data;
};
const mats = ( m ) => ( Array.isArray( m.material ) ? m.material : [ m.material ] );
// what three's shader would have been given: run the original onBeforeCompile against an empty shader
const refUniforms = ( m ) => { const sh = { uniforms: {}, vertexShader: '', fragmentShader: '' }; if ( m.onBeforeCompile ) m.onBeforeCompile( sh ); return sh.uniforms; };
const arg = process.argv[ 2 ] || 'guppy,great-white-shark';
const nGen = Number( ( process.argv[ 3 ] || 'generated=3' ).split( '=' )[ 1 ] );
const TOL = 2e-5;
const problems = [];
let checked = 0, attrs = 0, unis = 0, texs = 0, worst = 0;
const jobs = ( arg === 'all' ? REF.SPECIES.map( ( s ) => s.id ) : arg === 'none' ? [] : arg.split( ',' ) ).map( ( id ) => ( { name: id, ref: REF.SPECIES.find( ( s ) => s.id === id ), port: PORT.SPECIES.find( ( s ) => s.id === id ), seed: 1 } ) );
if ( REF.SPECIES.length !== PORT.SPECIES.length ) problems.push( `catalogue: ${ REF.SPECIES.length } vs ${ PORT.SPECIES.length } species` );
for ( let i = 0; i < REF.SPECIES.length; i ++ ) if ( JSON.stringify( REF.SPECIES[ i ] ) !== JSON.stringify( PORT.SPECIES[ i ] ) ) problems.push( `catalogue: ${ REF.SPECIES[ i ].id } differs` );
for ( let i = 0; i < nGen; i ++ ) {
	const h = i % 4 === 0 ? 'ornamental' : REF.HABITATS[ i % REF.HABITATS.length ].id, o = i % 8 === 0 ? { want: 'horse' } : {};
	seedState = 7 + i; const a = REF.discover( h, 500 + i * 13, 0.7, o ).fish;
	seedState = 7 + i; const b = PORT.discover( h, 500 + i * 13, 0.7, o ).fish;
	if ( JSON.stringify( a ) !== JSON.stringify( b ) ) problems.push( `generator: ${ h } seed ${ 500 + i * 13 } differs (${ a.species.name } / ${ b.species.name })` );
	jobs.push( { name: `gen:${ h }:${ a.species.name }`, ref: a.species, port: b.species, seed: a.seed } );
}
for ( const job of jobs ) {
	if ( ! job.ref || ! job.port ) { problems.push( `${ job.name }: not in the catalogue` ); continue; }
	const bad = ( msg ) => problems.push( `${ job.name }: ${ msg }` );
	let A, B;
	try { seedState = 99; A = REF.buildFish( job.ref, job.seed ); seedState = 99; B = PORT.buildFish( job.port, job.seed ); } catch ( e ) { bad( 'build threw: ' + e.stack.split( '\n' ).slice( 0, 3 ).join( ' | ' ) ); continue; }
	checked ++;
	for ( const k of [ 'radius', 'wing', 'maxGape' ] ) if ( diff( flat( A[ k ] ?? 0 ), flat( B[ k ] ?? 0 ) ) > TOL ) bad( `${ k }: ${ A[ k ] } vs ${ B[ k ] }` );
	if ( JSON.stringify( A.swim ) !== JSON.stringify( B.swim ) ) bad( 'swim constants differ' );
	if ( diff( flat( A.group.rotation.x ), flat( B.group.rotation.x ) ) > TOL ) bad( 'plan rotation differs' );
	const ma = A.group.children, mb = B.group.children;
	if ( ma.length !== mb.length ) { bad( `${ ma.length } vs ${ mb.length } meshes` ); continue; }
	for ( let i = 0; i < ma.length; i ++ ) {
		const a = ma[ i ], b = mb[ i ], tag = `mesh ${ i } '${ a.name }'`;
		if ( a.name !== b.name || a.renderOrder !== b.renderOrder ) bad( `${ tag }: name / order` );
		for ( const [ k, x, y ] of [ [ 'position', a.position, b.position ], [ 'quaternion', a.quaternion, b.quaternion ], [ 'scale', a.scale, b.scale ] ] ) if ( diff( flat( x ), flat( y ) ) > TOL ) bad( `${ tag }: ${ k }` );
		const ga = a.geometry, gb = b.geometry;
		const na = Object.keys( ga.attributes ).sort(), nb = Object.keys( gb.attributes ).sort();
		if ( na.join() !== nb.join() ) { bad( `${ tag }: attributes ${ na } vs ${ nb }` ); continue; }
		for ( const k of na ) {
			const d = ga.attributes[ k ].itemSize !== gb.attributes[ k ].itemSize ? Infinity : diff( ga.attributes[ k ].array, gb.attributes[ k ].array );
			attrs ++;
			worst = Math.max( worst, d === Infinity ? 0 : d );
			if ( ! ( d <= TOL ) ) bad( `${ tag }: attribute ${ k } differs by ${ d }` );
		}
		if ( diff( ga.index ? ga.index.array : null, gb.index ? gb.index.array : null ) !== 0 ) bad( `${ tag }: index` );
		if ( JSON.stringify( ga.groups ) !== JSON.stringify( gb.groups ) ) bad( `${ tag }: groups` );
		for ( const k of [ 'position', 'normal' ] ) {
			const x = ga.morphAttributes[ k ]?.[ 0 ], y = gb.morphAttributes[ k ]?.[ 0 ];
			if ( ! ( diff( x ? x.array : null, y ? y.array : null ) <= TOL ) ) bad( `${ tag }: morph ${ k }` );
		}
		const xa = mats( a ), xb = mats( b );
		if ( xa.length !== xb.length ) { bad( `${ tag }: material count` ); continue; }
		for ( let j = 0; j < xa.length; j ++ ) {
			const p = xa[ j ], q = xb[ j ], U = refUniforms( p );
			for ( const [ name ] of q.fishKind === 'horse' ? HORSE_SHARED : [ ...FISH_SHARED, ...FISH_LOCAL ] ) {
				const d = diff( flat( U[ name ].value ), flat( q.uniforms[ name ].value ) );
				unis ++;
				if ( ! ( d <= TOL ) ) bad( `${ tag }: uniform ${ name } = ${ JSON.stringify( flat( U[ name ].value ) ).slice( 0, 60 ) } vs ${ JSON.stringify( flat( q.uniforms[ name ].value ) ).slice( 0, 60 ) }` );
			}
			// three's own parameters
			const side = [ 'front', 'back', 'double' ][ p.side ], sheen = p.sheenColor ? p.sheenColor.clone().multiplyScalar( p.sheen ) : { r: 0, g: 0, b: 0 };
			const pairs = [
				[ 'color', flat( p.color ), flat( q.color ) ], [ 'opacity', [ p.opacity ], [ q.opacity ] ], [ 'roughness', [ p.roughness ], [ q.roughness ] ], [ 'metalness', [ p.metalness ], [ q.metalness ] ],
				[ 'emissive', flat( p.emissive.clone().multiplyScalar( p.emissiveIntensity ) ), flat( q.emissive ) ],
				[ 'coat', [ p.clearcoat ?? 0, p.clearcoatRoughness ?? 0, p.iridescence ?? 0, p.iridescenceIOR ?? 1.3 ], flat( q.uniforms.pCoat.value ) ],
				[ 'film', [ p.iridescenceThicknessMinimum ?? 100, p.iridescenceThicknessMaximum ?? 400 ], flat( q.uniforms.pFilm.value ).slice( 0, 2 ) ],
				[ 'sheen', [ sheen.r, sheen.g, sheen.b, p.sheenRoughness ?? 1 ], flat( q.uniforms.pSheen.value ) ],
				[ 'flags', [ + p.transparent, + p.depthWrite, + p.vertexColors ], [ + q.transparent, + q.depthWrite, + q.vertexColors ] ],
			];
			for ( const [ k, x, y ] of pairs ) if ( ! ( diff( x, y ) <= TOL ) ) bad( `${ tag }: material ${ k } ${ JSON.stringify( x ) } vs ${ JSON.stringify( y ) }` );
			if ( side !== q.side ) bad( `${ tag }: side ${ side } vs ${ q.side }` );
			for ( const [ k, x, y ] of [ [ 'map', p.map, q.map ], [ 'normalMap', p.normalMap, q.normalMap ], [ 'roughnessMap', p.roughnessMap, q.roughnessMap ], [ 'emissiveMap', p.emissiveMap, q.emissiveMap ], [ 'sBumpTex', U.sBumpTex?.value, q.fishFu?.sBumpTex.value ], [ 'sHeadTex', U.sHeadTex?.value, q.fishFu?.sHeadTex.value ], [ 'uPairMap', U.uPairMap?.value, q.fishU?.uPairMap.value ] ] ) {
				if ( ! x !== ! y ) { bad( `${ tag }: texture ${ k } present ${ !! x } vs ${ !! y }` ); continue; }
				if ( ! x || x.__same === y ) continue;
				x.__same = y; // shared by many materials: compared once
				texs ++;
				const d = diff( pixels( x ), pixels( y ) );
				if ( d !== 0 ) bad( `${ tag }: texture ${ k } (${ x.image.width }x${ x.image.height }) differs by ${ d }` );
				if ( ( x.colorSpace === 'srgb' ) !== ( y.colorSpace === 'srgb' ) || x.flipY !== y.flipY || x.wrapT !== y.wrapT ) bad( `${ tag }: texture ${ k } colour space / flip / wrap` );
			}
		}
	}
	if ( process.env.FISH_VERBOSE ) console.log( `  ${ job.name }: ${ ma.length } meshes` );
	try { A.dispose(); B.dispose(); } catch ( e ) { bad( 'dispose threw: ' + e.message ); }
}
console.log( `fish-parity: ${ checked }/${ jobs.length } fishes, ${ attrs } vertex attributes (largest difference ${ worst.toExponential( 2 ) }), ${ unis } uniforms, ${ texs } textures compared` );
const uniq = [ ...new Set( problems ) ];
if ( uniq.length ) {
	console.log( `${ uniq.length } DIFFERENCE(S):` );
	for ( const e of uniq.slice( 0, Number( process.env.FISH_MAX_ERRORS || 14 ) ) ) console.log( '- ' + e.slice( 0, 260 ) );
	process.exit( 1 );
}
console.log( 'OK: the port builds exactly what the fishes project builds' );
process.exit( 0 );
