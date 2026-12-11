// Builds real fishes with the ported engine and compiles every one of their pipelines exactly as the game does
// (engine MeshRenderer -> buildMeshShader -> composeShader) on Dawn's validating null backend under Node — no
// GPU, no browser. Every WGSL error, vertex-layout mismatch or bind-group problem shows up here; so does any
// three.js call the isle engine does not answer.
//
//   npm i --prefix /tmp/wg webgpu @napi-rs/canvas          (once; any directory, pass it as WEBGPU_NODE_DIR)
//   node_modules/.bin/esbuild tools/fish-gpu-check.entry.mjs --bundle --platform=node --format=esm --outfile=/tmp/fishcheck/check.mjs
//   node /tmp/fishcheck/check.mjs [all | id,id,...] [generated=N]
import { createRequire } from 'node:module';
const req = createRequire( ( process.env.WEBGPU_NODE_DIR || '/tmp/wg' ) + '/' );
const { create, globals } = req( 'webgpu' );
const { createCanvas } = req( '@napi-rs/canvas' );
Object.assign( globalThis, globals );
Object.defineProperty( globalThis, 'navigator', { value: { gpu: create( [ 'backend=null' ] ) }, configurable: true } );
globalThis.document = { createElement: ( t ) => { if ( t !== 'canvas' ) throw new Error( 'createElement ' + t ); return createCanvas( 2, 2 ); } };
const errors = [];
const origErr = console.error;
console.error = ( ...a ) => { errors.push( a.join( ' ' ) ); };
const E = await import( '../src/isle/engine/webgpu.js' );
await E.GPU.init( { headless: true } );
new E.SunShadows( { size: 512, splits: [ 10, 60, 400 ], lightMargin: 200, normalBias: [ 0.015, 0.06, 0.3 ], bias: 0.00002 } );
const { buildFish } = await import( '../src/isle/fish/engine/build' );
const { SPECIES } = await import( '../src/isle/fish/data/species' );
const { discover } = await import( '../src/isle/fish/gen/discover' );
const { HABITATS } = await import( '../src/isle/fish/gen/habitats' );
const { finalizeFish, flushFishTextures, materialsOf, makeLodMaterial } = await import( '../src/isle/fish/FishMaterial.js' );
const { decimate } = await import( '../src/isle/fish/FishLod.js' );
const { Mesh } = await import( '../src/isle/fish/three.js' );
// the detail sets FishLife.js dresses a fish in (the same cells and the same mesh choices): their pipelines and sizes
const LOD_CELL = [ 0, 1 / 40, 1 / 13 ];
const lodTris = [ 0, 0, 0 ];
const arg = process.argv[ 2 ] || 'guppy,great-white-shark,reef-manta-ray,peacock-flounder';
const nGen = Number( ( process.argv[ 3 ] || 'generated=2' ).split( '=' )[ 1 ] );
// slice=a:b — part of the catalogue (the null backend counts every texture ever made against one budget: run the whole catalogue in batches)
const cut = /^slice=(\d+):(\d+)$/.exec( arg );
const jobs = ( cut ? SPECIES.slice( + cut[ 1 ], + cut[ 2 ] ) : arg === 'all' ? SPECIES : arg === 'none' ? [] : arg.split( ',' ).map( ( id ) => SPECIES.find( ( s ) => s.id === id ) || ( errors.push( 'no species ' + id ), null ) ).filter( Boolean ) ).map( ( sp ) => ( { name: sp.id, sp, seed: 1 } ) );
for ( let i = 0; i < nGen; i ++ ) {
	const h = HABITATS[ i % HABITATS.length ].id;
	for ( const want of i % 3 === 0 ? [ 'horse', undefined ] : [ undefined ] ) {
		try {
			const f = discover( want ? 'ornamental' : h, 1000 + i * 7, 0.7, want ? { want } : {} ).fish;
			jobs.push( { name: `gen:${ want || h }:${ f.species.name }`, sp: f.species, seed: f.seed } );
		} catch ( e ) { errors.push( `generate ${ h }: ${ e.stack }` ); }
	}
}
const mr = new E.MeshRenderer();
const passes = [
	{ kind: 'main', colorFormats: [ 'rgba16float' ], depthFormat: 'depth32float', depthCompare: 'greater', passKey: 'main' },
	{ kind: 'main', late: true, colorFormats: [ 'rgba16float' ], depthFormat: 'depth32float', depthCompare: 'greater', passKey: 'late' },
	{ kind: 'main', colorFormats: [ 'rgba16float' ], depthFormat: 'depth32float', depthCompare: 'greater', passKey: 'refraction', defines: { REFRACTION_CLIP: 1, REFRACTION_CLIP_MARGIN: 0.5 } },
	{ kind: 'main', colorFormats: [ 'rgba16float' ], depthFormat: 'depth32float', depthCompare: 'greater', passKey: 'studio', defines: { STUDIO_LIGHTING: 1, NO_MURK: 1 } },
	{ kind: 'color', colorFormats: [ 'rgba16float' ], depthFormat: 'depth32float', depthCompare: 'greater', passKey: 'color' },
	{ kind: 'depth', depthFormat: 'depth32float', depthCompare: 'less', passKey: 'shadow', depthBias: 2, depthBiasSlopeScale: 2 },
];
const seen = new Set();
let built = 0, meshes = 0, tris = 0, pipelines = 0, groups = 0, buffers = 0, token = 0;
const uploaded = new WeakSet();
const t0 = Date.now();
for ( const job of jobs ) {
	const t1 = Date.now();
	let fish;
	try {
		fish = buildFish( job.sp, job.seed );
		finalizeFish( fish.group );
		if ( fish.tick ) fish.tick( { ft: 1, clock: 1, dt: 0.016, fins: true, eyes: true, swim: true, gape: 0.3 } );
	} catch ( e ) {
		errors.push( `BUILD ${ job.name }: ${ e.stack.split( '\n' ).slice( 0, 4 ).join( ' | ' ) }` );
		continue;
	}
	built ++;
	const list = [];
	fish.group.traverse( ( o ) => { if ( o.isMesh ) list.push( o ); } );
	if ( ! fish.tick ) for ( const ch of list.slice() ) {
		const mats = materialsOf( ch );
		if ( ! ch.geometry.index || ! mats.every( ( m ) => m.fishKind === 'fish' ) ) continue;
		const fu = mats[ 0 ].fishFu || {}, flag = ( k ) => !! ( fu[ k ] && fu[ k ].value > 0.5 );
		if ( flag( 'fIsMouth' ) || ch.name === 'teeth' ) continue;
		const dbl = mats.some( ( m ) => m.side === 'double' ), eye = flag( 'fIsEye' );
		lodTris[ 0 ] += ch.geometry.index.count / 3;
		for ( const level of [ 1, 2 ] ) {
			if ( level === 2 && ( flag( 'fIsGill' ) || flag( 'fIsGlass' ) ) ) continue;
			const g = decimate( ch.geometry, eye && level === 2 ? LOD_CELL[ 1 ] : LOD_CELL[ level ], dbl );
			if ( ! g ) { if ( ch.geometry.index.count > 600 ) errors.push( `LOD ${ job.name }/${ ch.name }: no triangles at level ${ level }` ); continue; } // a flap under a cell is simply not in that set
			lodTris[ level ] += g.index.count / 3;
			const lv = eye && level === 2 ? 1 : level;
			const m = new Mesh( g, Array.isArray( ch.material ) ? ch.material.map( ( x ) => makeLodMaterial( x, lv ) ) : makeLodMaterial( ch.material, lv ) );
			m.name = ch.name + ':lod' + level; m.layers.mask = ch.layers.mask;
			list.push( m );
		}
	}
	for ( const mesh of list ) {
		meshes ++;
		tris += ( mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count ) / 3;
		if ( mesh.onBeforeRender ) mesh.onBeforeRender();
		for ( const material of materialsOf( mesh ) ) {
			let vl;
			try { vl = mr._layout( mesh, mesh.geometry, material ); } catch ( e ) { errors.push( `LAYOUT ${ job.name }/${ mesh.name }: ${ e.message }` ); continue; }
			if ( vl.buffers.length > 8 ) errors.push( `${ job.name }/${ mesh.name }: ${ vl.buffers.length } vertex buffers` );
			if ( vl.layout.length > 16 ) errors.push( `${ job.name }/${ mesh.name }: ${ vl.layout.length } vertex attributes` );
			// FISH_SELFTEST=1 breaks the shader on purpose: the check must then fail
			if ( process.env.FISH_SELFTEST && ! seen.size ) material.surface += '\n\tlet fishBroken: vec3f = 1.0;\n';
			const sig = [ material.fishKind, JSON.stringify( material.allDefines() ), material.vertexColors, material.side, material.transparent, material.blending, vl.key ].join( '|' );
			if ( seen.has( sig ) ) continue;
			seen.add( sig );
			for ( const pass of passes ) {
				if ( pass.late !== undefined && ! material.transparent ) continue;
				E.GPU.device.pushErrorScope( 'validation' );
				try {
					const p = mr._createPipeline( material, vl, pass, `${ material.id }|${ vl.key }|${ pass.passKey }` );
					pipelines ++;
					// what a draw needs besides the pipeline: the material's uniform block packed and uploaded, its
					// textures and sampler in a bind group, the geometry's (interleaved) vertex buffer on the GPU
					p.bindings.getBindGroup( ++ token );
					groups ++;
					if ( built <= 2 && ! uploaded.has( mesh.geometry ) ) {
						uploaded.add( mesh.geometry );
						for ( const b of vl.buffers ) mr._attributeBuffer( mesh.geometry, b.attr );
						buffers ++;
					}
				} catch ( e ) { errors.push( `PIPELINE ${ job.name }/${ mesh.name }/${ pass.passKey }: ${ e.stack.split( '\n' ).slice( 0, 3 ).join( ' | ' ) }` ); }
				await new Promise( ( r ) => setTimeout( r, 25 ) );
				const err = await E.GPU.device.popErrorScope();
				if ( err ) errors.push( `${ job.name } / ${ mesh.name || 'mesh' } / ${ pass.passKey }: ${ err.message.slice( 0, 700 ) }` );
			}
		}
	}
	// textures: upload + mip chains, as FishLife does between passes
	E.GPU.device.pushErrorScope( 'validation' );
	try { flushFishTextures(); } catch ( e ) { errors.push( `MIPS ${ job.name }: ${ e.message }` ); }
	const err = await E.GPU.device.popErrorScope();
	if ( err ) errors.push( `${ job.name } textures: ${ err.message.slice( 0, 400 ) }` );
	if ( process.env.FISH_VERBOSE ) console.log( `  ${ job.name }: ${ list.length } meshes, r=${ fish.radius.toFixed( 2 ) }, ${ Date.now() - t1 } ms` );
	try { fish.dispose(); } catch ( e ) { errors.push( `DISPOSE ${ job.name }: ${ e.message }` ); }
}
await new Promise( ( r ) => setTimeout( r, 300 ) );
console.log( `fish-gpu-check: detail sets (fish kind, mouths aside): near ${ Math.round( lodTris[ 0 ] ) } tris, mid ${ Math.round( lodTris[ 1 ] ) } (${ ( 100 * lodTris[ 1 ] / Math.max( lodTris[ 0 ], 1 ) ).toFixed( 1 ) }%), far ${ Math.round( lodTris[ 2 ] ) } (${ ( 100 * lodTris[ 2 ] / Math.max( lodTris[ 0 ], 1 ) ).toFixed( 1 ) }%)` );
console.log( `fish-gpu-check: ${ built }/${ jobs.length } built, ${ meshes } meshes, ${ Math.round( tris ) } triangles, ${ seen.size } material variants, ${ pipelines } pipelines, ${ groups } bind groups, ${ buffers } vertex buffers, ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
const uniq = [ ...new Set( errors ) ];
if ( uniq.length ) {
	console.log( `${ uniq.length } ERROR(S):` );
	for ( const e of uniq.slice( 0, Number( process.env.FISH_MAX_ERRORS || 12 ) ) ) console.log( '- ' + e.slice( 0, Number( process.env.FISH_ERR_LEN || 900 ) ) );
	process.exit( 1 );
}
console.log( 'OK: every pipeline compiled, no validation errors' );
process.exit( 0 );
