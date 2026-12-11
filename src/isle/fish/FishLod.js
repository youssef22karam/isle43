// The detail sets of a fish's geometry (FishLife.js).
//
// A fish is lofted at a density made for the eye a hand's breadth away: the body alone is ~30 000 vertices. Farther
// off it is the same fish with fewer triangles over the SAME vertices: the mesh is clustered on a grid of `cell`
// model units, every cluster keeps the one original vertex nearest its middle, and the triangles are re-indexed
// onto those. Nothing is re-lofted and no new vertex exists, so the body wave, the fins' beat, the gill's lift and
// the jaw — all vertex-shader work on the original attributes — are the same motion at every distance, and the
// silhouette stays within half a cell of the near set's (chosen to be under a pixel where the set is used).
// The vertex buffer is the family's one interleaved buffer (FishMaterial.interleave, sharedGPU): a set costs only
// its index buffer.
import { BufferGeometry, BufferAttribute } from '../engine/index.js';
const view = ( a ) => ( a.isInterleavedBufferAttribute ? { arr: a.data.array, stride: a.data.stride, off: a.offset } : { arr: a.array, stride: a.itemSize, off: 0 } );
// A sparser index set over `src`'s vertices: triangles clustered on `cell` (model units). `dedupe`: drop triangles
// that cover the same three vertices either way round (two-layer fin shells collapsing onto one another).
export function decimate( src, cell, dedupe = false ) {
	const posA = src.attributes.position, nrmA = src.attributes.normal, index = src.index;
	if ( ! posA || ! index ) return null;
	const n = posA.count, P = view( posA ), N = nrmA ? view( nrmA ) : null;
	let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = - Infinity, y1 = - Infinity, z1 = - Infinity;
	for ( let i = 0; i < n; i ++ ) {
		const b = i * P.stride + P.off, x = P.arr[ b ], y = P.arr[ b + 1 ], z = P.arr[ b + 2 ];
		if ( x < x0 ) x0 = x; if ( x > x1 ) x1 = x; if ( y < y0 ) y0 = y; if ( y > y1 ) y1 = y; if ( z < z0 ) z0 = z; if ( z > z1 ) z1 = z;
	}
	const inv = 1 / Math.max( cell, 1e-5 );
	const ny = Math.floor( ( y1 - y0 ) * inv ) + 2, nz = Math.floor( ( z1 - z0 ) * inv ) + 2;
	// cluster of each vertex: its cell, and which way it faces (a fin's two skins stay two skins)
	const keyOf = new Int32Array( n ), clusters = new Map();
	for ( let i = 0; i < n; i ++ ) {
		const b = i * P.stride + P.off;
		const ix = Math.floor( ( P.arr[ b ] - x0 ) * inv ), iy = Math.floor( ( P.arr[ b + 1 ] - y0 ) * inv ), iz = Math.floor( ( P.arr[ b + 2 ] - z0 ) * inv );
		let oct = 0;
		if ( N ) { const c = i * N.stride + N.off; oct = ( N.arr[ c ] > 0 ? 1 : 0 ) | ( N.arr[ c + 1 ] > 0 ? 2 : 0 ) | ( N.arr[ c + 2 ] > 0 ? 4 : 0 ); }
		const key = ( ( ix * ny + iy ) * nz + iz ) * 8 + oct;
		keyOf[ i ] = key;
		let c = clusters.get( key );
		if ( ! c ) clusters.set( key, c = { sx: 0, sy: 0, sz: 0, k: 0, rep: - 1, best: Infinity } );
		c.sx += P.arr[ b ]; c.sy += P.arr[ b + 1 ]; c.sz += P.arr[ b + 2 ]; c.k ++;
	}
	// the representative: the vertex nearest the cluster's middle
	for ( let i = 0; i < n; i ++ ) {
		const c = clusters.get( keyOf[ i ] ), b = i * P.stride + P.off;
		const dx = P.arr[ b ] - c.sx / c.k, dy = P.arr[ b + 1 ] - c.sy / c.k, dz = P.arr[ b + 2 ] - c.sz / c.k, d = dx * dx + dy * dy + dz * dz;
		if ( d < c.best ) { c.best = d; c.rep = i; }
	}
	const rep = new Uint32Array( n );
	for ( let i = 0; i < n; i ++ ) rep[ i ] = clusters.get( keyOf[ i ] ).rep;
	const src_ = index.array, out = [], seen = dedupe ? new Set() : null;
	for ( let t = 0; t + 2 < src_.length; t += 3 ) {
		const a = rep[ src_[ t ] ], b = rep[ src_[ t + 1 ] ], c = rep[ src_[ t + 2 ] ];
		if ( a === b || b === c || a === c ) continue;
		if ( seen ) {
			const lo = Math.min( a, b, c ), hi = Math.max( a, b, c ), mid = a + b + c - lo - hi, k = ( lo * n + mid ) * n + hi;
			if ( seen.has( k ) ) continue;
			seen.add( k );
		}
		out.push( a, b, c );
	}
	if ( ! out.length ) return null;
	const g = new BufferGeometry();
	for ( const k in src.attributes ) g.setAttribute( k, src.attributes[ k ] );
	g.setIndex( new BufferAttribute( n > 65535 ? new Uint32Array( out ) : new Uint16Array( out ), 1 ) );
	if ( src.boundingSphere ) g.boundingSphere = src.boundingSphere.clone();
	if ( src.boundingBox ) g.boundingBox = src.boundingBox.clone();
	g.lodTriangles = out.length / 3;
	return g;
}
// every interleaved buffer a group's geometries wear (one per geometry: FishMaterial.interleave)
export function sharedBuffersOf( group ) {
	const out = new Set();
	group.traverse( ( o ) => {
		if ( ! o.isMesh || ! o.geometry ) return;
		for ( const k in o.geometry.attributes ) { const a = o.geometry.attributes[ k ]; if ( a.isInterleavedBufferAttribute && a.data.sharedGPU ) out.add( a.data ); }
	} );
	return [ ...out ];
}
