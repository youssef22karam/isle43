		// Keep object URL alive long enough for mobile browsers to initiate streaming download
		setTimeout( () => URL.revokeObjectURL( url ), 60000 );
		return { cancelled: false, filename, bytes: packBlob.size, count: tocEntries.length };
	}

	/**
	 * Import a .islefish pack file by reading its footer TOC and streaming individual record slices.
	 * Uses < 5 MB of RAM regardless of file size, and falls back to instant direct-File mounting if
	 * browser storage quota is exceeded!
	 */
	async importPack( file, { onProgress = null } = {} ) {
		await this.init();
		const toc = await readPackToc( file );
		const entries = toc.entries;
		if ( ! entries.length ) throw new Error( 'The selected .islefish pack contains 0 fishes.' );

		this.entries.clear();
		this._mountedFile = file;
		this._mountedOffsets.clear();
		this.preset = toc.preset || 'full';
		this.createdAt = toc.createdAt || Date.now();
		this.mountedOnly = false;

		let totalBytes = 0;
		for ( const e of entries ) {
			const clean = {
				key: e.key,
				source: e.source || ( String( e.key ).startsWith( 'rand:' ) ? 'random' : 'atlas' ),
				kind: e.kind || 'fish',
				id: e.id || e.key,
				name: e.name || e.id || e.key,
				sci: e.sci || '',
				group: e.group || '',
				lenM: e.lenM || 0.3,
				swim: e.swim || 'carangiform',
				habitat: e.habitat || '',
				tier: e.tier || '',
				want: e.want || '',
				seed: e.seed || 1,
				bytes: e.length || e.bytes || 0,
				color: e.color || '#5fb6ea',
			};
			this.entries.set( clean.key, clean );
			this._mountedOffsets.set( clean.key, { offset: e.offset, length: e.length } );
			totalBytes += clean.bytes;
		}

		// Persist into IndexedDB in small batches so it stays ready after reload.
		// If storage quota is tight on a phone, keep the live File mounted for instant spawning this session!
		if ( this._db ) {
			try {
				try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch( () => {} ); } catch ( _e ) {}
				await idbClearAll( this._db );
				const BATCH = 12;
				let doneBytes = 0;
				for ( let i = 0; i < entries.length; i += BATCH ) {
					const slice = entries.slice( i, i + BATCH );
					const pairs = slice.map( ( e ) => {
						doneBytes += e.length;
						return [ e.key, file.slice( e.offset, e.offset + e.length ) ];
					} );
					await idbPutBatch( this._db, STORE_RECORDS, pairs );
					if ( onProgress ) {
						onProgress( {
							done: Math.min( entries.length, i + slice.length ),
							total: entries.length,
							bytes: doneBytes,
							totalBytes,
							label: slice[ slice.length - 1 ].name,
						} );
					}
				}
				await this._saveManifest();
			} catch ( e ) {
				console.warn( 'FishBakeStore: IDB persist skipped (using direct file mount):', e );
				this.mountedOnly = true;
			}
		} else {
			this.mountedOnly = true;
		}

		this._emit();
		return { count: entries.length, bytes: totalBytes, mountedOnly: this.mountedOnly };
	}
}

export const fishBakeStore = new FishBakeStore();
