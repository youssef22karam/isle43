// Dedicated Web Worker for parallel multi-core fish baking.
// Imports the OffscreenCanvas document shim BEFORE the fish engine.
import './workerDomShim.js';
import { buildFish } from './engine/build';
import { SPECIES } from './data/species';
import { discover } from './gen/discover';
import { HABITATS } from './gen/habitats';
import { encodeFishBuild } from './FishBakeFormat.js';

function applyPreset( preset ) {
	globalThis.__isleBakeTexCap = preset === 'turbo' ? 1024 : 0;
}

async function runJob( msg ) {
	const preset = msg.preset || 'full';
	applyPreset( preset );

	if ( msg.type === 'bake-atlas' ) {
		const sp = SPECIES[ msg.index ];
		if ( ! sp ) throw new Error( 'Species index out of range: ' + msg.index );
		self.postMessage( { type: 'started', jobId: msg.jobId, label: sp.name } );
		const build = buildFish( sp, 1 );
		try {
			const { buffer, summary } = await encodeFishBuild(
				build,
				{
					key: 'atlas:' + sp.id,
					source: 'atlas',
					sp: build.model.sp,
					seed: 1,
					name: sp.name,
					sci: sp.sci || '',
				},
				{ preset },
			);
			return { buffer, summary };
		} finally {
			try { build.dispose(); } catch ( _e ) {}
		}
	}

	if ( msg.type === 'bake-random' ) {
		const slot = msg.slot;
		const want = msg.want || '';
		const baseHabitat = msg.habitat || HABITATS[ slot % HABITATS.length ].id;
		const novelty = typeof msg.novelty === 'number' ? msg.novelty : 0.68;
		const baseSeed = msg.seed | 0;
		let lastErr = null;
		// Try up to 6 seeds so a rare invalid procedural combination never drops a slot
		for ( let attempt = 0; attempt < 6; attempt ++ ) {
			const seed = ( ( baseSeed + attempt * 7919 ) % 999983 ) + 1;
			const hid = want ? 'ornamental' : baseHabitat;
			let build = null;
			try {
				const found = discover( hid, seed, novelty, want ? { want } : {} );
				const f = found.fish;
				const name = f.common || f.species.name;
				const sci = f.latin || f.species.sci || '';
				if ( attempt === 0 ) self.postMessage( { type: 'started', jobId: msg.jobId, label: name } );
				build = buildFish( f.species, f.seed );
				const { buffer, summary } = await encodeFishBuild(
					build,
					{
						key: msg.key || ( 'rand:' + String( slot ).padStart( 3, '0' ) ),
						source: 'random',
						sp: build.model.sp,
						seed: f.seed,
						genSeed: seed,
						name,
						sci,
						habitat: hid,
						tier: found.label || '',
						want,
					},
					{ preset },
				);
				return { buffer, summary };
			} catch ( e ) {
				lastErr = e;
			} finally {
				if ( build ) { try { build.dispose(); } catch ( _e ) {} }
			}
		}
		throw lastErr || new Error( 'Failed to generate random fish slot ' + slot );
	}

	throw new Error( 'Unknown worker job type: ' + msg.type );
}

self.onmessage = async ( ev ) => {
	const msg = ev.data;
	if ( ! msg || ! msg.type ) return;
	try {
		const { buffer, summary } = await runJob( msg );
		self.postMessage( { type: 'done', jobId: msg.jobId, key: summary.key, summary, buffer }, [ buffer ] );
	} catch ( e ) {
		self.postMessage( {
			type: 'error',
			jobId: msg.jobId,
			key: msg.key || '',
			error: e && e.message ? e.message : String( e ),
		} );
	}
};
