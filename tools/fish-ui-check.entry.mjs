// The marine-life overlay, rendered under Node (react-dom/server): the field-guide plate of every catalogued
// species and of generated ones (seahorses too), the panel and the inspection bar. Any exception while rendering
// shows up here.
//
//   node_modules/.bin/esbuild tools/fish-ui-check.entry.mjs --bundle --platform=node --format=esm --outfile=/tmp/fishcheck/ui.mjs
//   node /tmp/fishcheck/ui.mjs
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
const { default: Thumb } = await import( '../src/ui/FishThumb' );
const { FishPanel, FishInspectOverlay } = await import( '../src/ui/FishPanel' );
const { SWIM_LABEL, fishLength } = await import( '../src/ui/fish' );
const { SPECIES } = await import( '../src/isle/fish/data/species' );
const { discover } = await import( '../src/isle/fish/gen/discover' );
const { HABITATS } = await import( '../src/isle/fish/gen/habitats' );
const fail = [];
let plates = 0, drawn = 0;
const plate = ( sp, what ) => {
	try {
		const html = renderToString( h( Thumb, { sp, w: 72, h: 40 } ) );
		plates ++;
		if ( html.includes( '<path' ) ) drawn ++; else fail.push( `${ what }: plate has no outline` );
	} catch ( e ) { fail.push( `${ what }: ${ e.message }` ); }
};
for ( const s of SPECIES ) {
	plate( s, s.id );
	if ( ! SWIM_LABEL[ s.swim.mode ] ) fail.push( `${ s.id }: no label for swim mode ${ s.swim.mode }` );
	if ( ! ( s.lenM > 0 ) ) fail.push( `${ s.id }: no length` );
}
for ( let i = 0; i < 12; i ++ ) {
	const horse = i % 3 === 0;
	try { const f = discover( horse ? 'ornamental' : HABITATS[ i % HABITATS.length ].id, 300 + i * 11, 0.7, horse ? { want: 'horse' } : {} ).fish; plate( f.species, 'generated ' + f.species.name ); } catch ( e ) { fail.push( 'generate: ' + e.message ); }
}
const rows = [ { uid: 1, name: 'Guppy', sci: 'Poecilia reticulata', id: 'guppy', lenM: 0.04, frozen: false, doing: 'cruising', swim: 'subcarangiform', away: 2.4 }, { uid: 2, name: 'Great White Shark', sci: 'Carcharodon carcharias', id: 'great-white-shark', lenM: 4.6, frozen: true, doing: 'held', swim: 'selachian', away: 14 } ];
const api = {
	catalogue: () => SPECIES, habitats: () => HABITATS.map( ( x ) => ( { id: x.id, name: x.name, glyph: x.glyph, realm: x.realm } ) ), canSpawn: () => '',
	spawn: () => ( { ok: true, name: 'x' } ), spawnRandom: () => ( { ok: true, name: 'x' } ), list: () => rows,
	state: () => ( { version: 1, busy: null, error: null, max: 24, count: 2, frozen: false, inspect: null } ),
	freeze() {}, remove() {}, clear() {}, gather() {}, nearest: () => 1, inspect() {}, setView() {}, orbitBy() {}, dolly() {}, setMotion() {}, setLamp() {}, strike() {},
};
let panel = '', bar = '';
try { panel = renderToString( h( FishPanel, { api, state: { ...api.state(), busy: 'Guppy' }, under: true, onClose() {}, say() {} } ) ); } catch ( e ) { fail.push( 'FishPanel: ' + e.stack.split( '\n' ).slice( 0, 3 ).join( ' | ' ) ); }
try { bar = renderToString( h( FishInspectOverlay, { api, info: { uid: 2, name: 'Great White Shark', sci: 'Carcharodon carcharias', lenM: 4.6, view: 'three', motion: true, lamp: false, swim: 'selachian' } } ) ); } catch ( e ) { fail.push( 'FishInspectOverlay: ' + e.stack.split( '\n' ).slice( 0, 3 ).join( ' | ' ) ); }
const rowsInPanel = ( panel.match( /Spawn /g ) || [] ).length;
if ( rowsInPanel !== SPECIES.length ) fail.push( `panel lists ${ rowsInPanel } species, the catalogue has ${ SPECIES.length }` );
for ( const word of [ 'Marine life', 'Atlas', 'Generate', 'In the water', 'Life size', 'Growing Guppy' ] ) if ( ! panel.includes( word ) ) fail.push( `panel: no "${ word }"` );
for ( const word of [ 'Side', 'Gills', 'Motion on', 'Lamp', 'Strike', 'Done', 'Great White Shark', fishLength( 4.6 ) ] ) if ( ! bar.includes( word ) ) fail.push( `inspection bar: no "${ word }"` );
const groups = new Set( SPECIES.map( ( s ) => s.group ) ), modes = new Set( SPECIES.map( ( s ) => s.swim.mode ) );
console.log( `fish-ui-check: ${ SPECIES.length } catalogued species in ${ groups.size } groups, ${ modes.size } swimming modes; ${ drawn }/${ plates } plates drawn; panel ${ panel.length } chars with ${ rowsInPanel } species rows; inspection bar ${ bar.length } chars` );
if ( fail.length ) { console.log( `${ fail.length } FAILURE(S):` ); for ( const e of fail.slice( 0, 12 ) ) console.log( '- ' + e ); process.exit( 1 ); }
console.log( 'OK: every plate, the panel and the inspection bar render' );
process.exit( 0 );
