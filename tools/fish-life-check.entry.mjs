// The swimming, tried under Node: real fishes (built by the ported engine) are put in a sea with a heavy swell
// over a bed that shoals to a beach, and FishLife swims them for minutes of simulated time. Every frame, for
// every fish: nothing is NaN, no part of it is above the water (snout, middle, tail), it is off the bed where
// the water is deep enough for it, and it moved no farther than its speed allows (no jumps). Then a fish is
// held and looked at with the inspection camera, which has to stay under the waves too.
//
//   npm i --prefix /tmp/wg @napi-rs/canvas
//   node_modules/.bin/esbuild tools/fish-life-check.entry.mjs --bundle --platform=node --format=esm --outfile=/tmp/fishcheck/life.mjs
//   node /tmp/fishcheck/life.mjs [seconds]
import { createRequire } from 'node:module';
const req = createRequire( ( process.env.WEBGPU_NODE_DIR || '/tmp/wg' ) + '/' );
const { createCanvas } = req( '@napi-rs/canvas' );
globalThis.document = { createElement: () => createCanvas( 2, 2 ) };
const { PerspectiveCamera } = await import( '../src/isle/engine/index.js' );
const { G } = await import( '../src/isle/engine/render/Frame.js' );
const { FishLife } = await import( '../src/isle/fish/FishLife.js' );
const { SPECIES } = await import( '../src/isle/fish/data/species' );
// ---- a sea: two heavy wave trains (3.6 m crest to trough together) and a short chop, over a bed that rises from
// 14 m to a beach at x = 70
let time = 0;
const WAVES = [ [ 1.25, 0.21, 0.08, 1.35 ], [ 0.55, - 0.12, 0.47, 2.1 ], [ 0.18, 0.9, - 0.6, 3.4 ] ]; // amplitude, kx, kz, omega
const floorAt = ( x ) => - 14 + 14.6 * Math.min( 1, Math.max( 0, ( x - 25 ) / 45 ) ) ** 1.5;
const water = {
	surfaceAt( x, z, out = {} ) {
		const depth = - floorAt( x );
		let h = 0;
		const shoal = Math.min( 1, Math.max( 0.15, depth / 4 ) );
		for ( const [ a, kx, kz, w ] of WAVES ) h += a * shoal * Math.sin( kx * x + kz * z - w * time );
		out.height = Math.max( h, - Math.max( depth, 0 ) * 0.8 );
		out.level = 0; out.depth = depth; out.nx = 0; out.nz = 0;
		return out;
	},
};
const scene = { children: new Set(), add( o ) { this.children.add( o ); }, remove( o ) { this.children.delete( o ); } };
const camera = new PerspectiveCamera( 60, 1.6, 0.1, 1000 );
camera.position.set( 0, - 4, 0 );
camera.lookAt( 10, - 4, 0 );
G.cameraUnderwater.value = 1;
const life = new FishLife( { scene, camera, water, data: {}, marine: null, engine: null } );
// one species of every swimming mode, a school, and generated seahorses
const picked = new Map();
for ( const s of SPECIES ) if ( ! picked.has( s.swim.mode ) ) picked.set( s.swim.mode, s );
const fail = [];
const ok = ( r, what ) => { if ( ! r.ok ) fail.push( `spawn ${ what }: ${ r.reason }` ); };
for ( const s of picked.values() ) ok( life.spawn( s.id ), s.id );
ok( life.spawn( 'guppy', { count: 5, size: 3 } ), 'guppy school' );
ok( life.spawnRandom( { habitat: 'ornamental', want: 'horse' } ), 'seahorse' );
ok( life.spawnRandom( { habitat: 'reef', count: 2 } ), 'generated' );
const SECONDS = Number( process.argv[ 2 ] || 150 ), DT = 1 / 60;
const stat = new Map();
let frames = 0, minAir = Infinity, maxJump = 0, held = null, heldAt = null, camAir = Infinity, inspected = 0;
const S = {};
for ( let t = 0; t < SECONDS; t += DT ) {
	time += DT;
	frames ++;
	// the diver swims off toward the beach half way through, and comes back: the fishes follow, and stop where it shoals
	const phase = t / SECONDS;
	if ( phase > 0.35 && phase < 0.6 ) camera.position.x += 5 * DT;
	if ( phase > 0.6 && phase < 0.75 ) camera.position.x -= 6 * DT;
	life.update( DT, camera );
	if ( life.inspecting ) {
		life.driveCamera( DT, camera );
		inspected ++;
		if ( inspected % 40 === 0 ) life.orbitBy( 90, inspected % 80 ? - 60 : 45 );
		if ( inspected === 200 ) life.setView( 'top' );
		if ( inspected === 320 ) life.dolly( 0.3 );
		const s = water.surfaceAt( camera.position.x, camera.position.z, S );
		camAir = Math.min( camAir, s.height - camera.position.y );
		if ( ! ( camera.position.y < s.height ) ) fail.push( `t=${ t.toFixed( 2 ) } inspection camera above the water by ${ ( camera.position.y - s.height ).toFixed( 3 ) }` );
	}
	for ( const f of life.fishes ) {
		let st = stat.get( f.uid );
		if ( ! st ) stat.set( f.uid, st = { name: f.name, mode: f.sp.swim.mode, len: f.lenM, modes: {}, air: Infinity, bed: Infinity, vmax: 0, last: null, far: 0 } );
		const p = f.holder.position, q = f.holder.quaternion;
		if ( ! [ p.x, p.y, p.z, q.x, q.y, q.z, q.w, f.speed, f.rate, f.build.uniforms.uAmp.value, f.build.uniforms.uTime.value ].every( Number.isFinite ) ) { fail.push( `t=${ t.toFixed( 2 ) } ${ f.name }: not a number` ); continue; }
		// the highest point of the fish against the water over its snout, middle and tail
		const top = p.y + f.reach;
		const fx = Math.cos( f.yaw ) * f.half.x, fz = - Math.sin( f.yaw ) * f.half.x;
		const over = Math.min( water.surfaceAt( p.x, p.z, S ).height, water.surfaceAt( p.x + fx, p.z + fz, S ).height, water.surfaceAt( p.x - fx, p.z - fz, S ).height );
		const air = over - top;
		st.air = Math.min( st.air, air );
		minAir = Math.min( minAir, air );
		if ( air < 0 ) fail.push( `t=${ t.toFixed( 2 ) } ${ f.name }: ${ ( - air ).toFixed( 3 ) } m out of the water` );
		const depth = - floorAt( p.x );
		if ( depth > f.reach * 2.4 + 4.2 ) { const bed = p.y - f.reach - floorAt( p.x ); st.bed = Math.min( st.bed, bed ); if ( bed < - 1e-3 ) fail.push( `t=${ t.toFixed( 2 ) } ${ f.name }: ${ ( - bed ).toFixed( 3 ) } m into the bed` ); }
		if ( st.last ) {
			const jump = Math.hypot( p.x - st.last.x, p.z - st.last.z );
			const allowed = ( f.burst * 1.25 + 0.02 ) * DT;
			maxJump = Math.max( maxJump, jump / allowed );
			if ( jump > allowed && f.revealT > 0.1 ) fail.push( `t=${ t.toFixed( 2 ) } ${ f.name }: jumped ${ jump.toFixed( 3 ) } m in a frame (allowed ${ allowed.toFixed( 3 ) })` );
		}
		st.last = { x: p.x, z: p.z };
		st.vmax = Math.max( st.vmax, f.speed );
		st.far = Math.max( st.far, Math.hypot( p.x - camera.position.x, p.z - camera.position.z ) );
		const m = f.frozen ? 'held' : f.mode;
		st.modes[ m ] = ( st.modes[ m ] || 0 ) + DT;
	}
	// two thirds through: hold a fish and take a closer look, then let it go
	if ( ! held && phase > 0.78 && life.fishes.length ) {
		held = life.fishes[ 2 ];
		life.inspect( held.uid );
		heldAt = null;
	}
	if ( held && life.inspecting && inspected === 120 ) heldAt = { x: held.pos.x, z: held.pos.z };
	if ( held && life.inspecting && inspected > 120 && Math.hypot( held.pos.x - heldAt.x, held.pos.z - heldAt.z ) > 0.02 * held.bodyLen + 0.002 ) fail.push( `t=${ t.toFixed( 2 ) } held fish drifted` );
	if ( held && life.inspecting && phase > 0.93 ) { life.inspect( null ); if ( camera.fov !== 60 || camera.near !== 0.1 ) fail.push( 'camera not restored after inspection' ); }
}
console.log( `fish-life-check: ${ life.fishes.length } fishes, ${ frames } frames (${ SECONDS } s), waves ${ ( 2 * WAVES.reduce( ( a, w ) => a + w[ 0 ], 0 ) ).toFixed( 1 ) } m crest to trough` );
for ( const st of stat.values() ) {
	const total = Object.values( st.modes ).reduce( ( a, b ) => a + b, 0 );
	const share = Object.entries( st.modes ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ k, v ] ) => `${ k } ${ Math.round( v / total * 100 ) }%` ).join( ', ' );
	console.log( `  ${ st.name.slice( 0, 26 ).padEnd( 26 ) } ${ st.mode.padEnd( 14 ) } ${ st.len.toFixed( 2 ).padStart( 5 ) } m  top speed ${ st.vmax.toFixed( 2 ).padStart( 5 ) } m/s  least water over it ${ st.air.toFixed( 2 ) } m  | ${ share }` );
}
console.log( `least water over any fish: ${ minAir.toFixed( 3 ) } m; largest step: ${ ( maxJump * 100 ).toFixed( 0 ) }% of what its burst speed allows; inspection: ${ inspected } frames, camera at least ${ camAir.toFixed( 2 ) } m under the surface` );
const uniq = [ ...new Set( fail ) ];
if ( uniq.length ) {
	console.log( `${ uniq.length } FAILURE(S) (${ fail.length } frames):` );
	for ( const e of uniq.slice( 0, 12 ) ) console.log( '- ' + e );
	process.exit( 1 );
}
console.log( 'OK: no fish left the water, went into the bed or jumped' );
process.exit( 0 );
