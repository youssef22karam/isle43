// Minimal DOM canvas shim so the fish engine's 2D skin/head/mouth painters run natively inside
// Web Workers using OffscreenCanvas across all CPU cores.
if ( typeof globalThis.document === 'undefined' ) {
	globalThis.document = {
		createElement( tag ) {
			if ( String( tag ).toLowerCase() === 'canvas' ) {
				if ( typeof OffscreenCanvas !== 'undefined' ) return new OffscreenCanvas( 1, 1 );
				throw new Error( 'OffscreenCanvas is not available in this browser worker' );
			}
			throw new Error( 'Worker shim only supports canvas elements, got: ' + tag );
		},
	};
}
