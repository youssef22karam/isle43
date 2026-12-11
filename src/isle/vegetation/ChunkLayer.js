// ChunkLayer.js — one instanced plant layer split into world-sector chunks, so the DRAW follows the
// camera frustum instead of drawing a 360-degree bubble around the player.
//
// Each layer's instances live in one small instanced mesh per world sector. The sectors' records stay
// resident as the streaming system wrote them, and every frame only the chunks whose tight instance
// bounds intersect the camera frustum draw in the main pass. Shadow-casting chunks keep a tight
// world-space boundingBox on the mesh with frustumCulled = true, so MeshRenderer culls them per pass
// against the active pass camera (main view frustum in main pass, cascade frustum in shadow pass).
import { Mesh } from '../engine/index.js';
import { Box3 } from '../engine/math/index.js';
import { LAYERS } from '../core/SceneRenderer.js';
import { createInstancedFlora, FLORA_RECORD } from './WatercolorMaterial.js';

const SHADOW_BACK_RADIUS = 28; // m behind the camera where a near tree may still cast a sun shadow into view

export class ChunkedInstancedLayer {

	constructor( { scene, kit, model, name, band, castShadow = false, budget = Infinity, sector = 64, radiusPad = 5, heightPad = 28, leaf = true, initialCap = 64 } ) {

		this.scene = scene;
		this.kit = kit;
		this.model = model;
		this.name = name;
		this.band = band;
		this.castShadow = castShadow;
		this.budget = budget;
		this.sector = sector;
		this.radiusPad = radiusPad;
		this.heightPad = heightPad;
		this.leaf = leaf;
		this.initialCap = initialCap;
		this.chunks = new Map();
		this.n = 0; // instances routed across all chunks (checked against budget)
		this.hidden = false;
		this.tris = createInstancedFlora( model, 0 ).tris;
		this._defaultChunk = null;

	}

	// Compatibility getters for direct single-chunk access in standalone draw-check tools
	_ensureDefault() {

		if ( ! this._defaultChunk ) this._defaultChunk = this.chunkFor( 0, 0 );
		return this._defaultChunk;

	}
	get mesh() { return this._ensureDefault().mesh; }
	get leafMesh() { return this._ensureDefault().leafMesh; }
	get data() { return this._ensureDefault().data; }
	get geometry() { return this._ensureDefault().geometry; }
	get buffer() { return this._ensureDefault().buffer; }

	// The chunk holding virtual point (vx, vz) — created on first use, then kept resident.
	chunkFor( vx, vz ) {

		const sx = Math.floor( vx / this.sector ), sz = Math.floor( vz / this.sector );
		const key = sx + ',' + sz;
		let c = this.chunks.get( key );
		if ( ! c ) {

			c = this._makeChunk( sx, sz );
			this.chunks.set( key, c );

		}
		return c;

	}

	_makeChunk( sx, sz ) {

		const inst = createInstancedFlora( this.model, this.initialCap );
		const box = new Box3();
		let mesh = null;
		if ( inst.geometry ) {

			mesh = new Mesh( inst.geometry, this.kit.material );
			mesh.name = this.name;
			mesh.frustumCulled = true;
			mesh.boundingBox = box;
			mesh.castShadow = this.castShadow;
			mesh.receiveShadow = true;
			mesh.staticVelocity = true;
			mesh.visible = false;
			mesh.drawParams = this.band;
			mesh.layers.set( LAYERS.OPAQUE );
			this.scene.add( mesh );

		}
		let leafMesh = null;
		if ( this.leaf && inst.leafGeometry ) {

			leafMesh = new Mesh( inst.leafGeometry, this.kit.leafMaterial );
			leafMesh.name = this.name + ' leaves';
			leafMesh.frustumCulled = true;
			leafMesh.boundingBox = box;
			leafMesh.castShadow = this.castShadow;
			leafMesh.receiveShadow = true;
			leafMesh.staticVelocity = true;
			leafMesh.visible = false;
			leafMesh.drawParams = this.band;
			leafMesh.layers.set( LAYERS.OPAQUE );
			this.scene.add( leafMesh );

		}
		return {
			...inst, mesh, leafMesh, box, n: 0,
			vx0: sx * this.sector, vz0: sz * this.sector,
			minX: Infinity, maxX: - Infinity,
			minY: Infinity, maxY: - Infinity,
			minZ: Infinity, maxZ: - Infinity,
		};

	}

	_grow( c, extra ) {

		if ( c.n + extra <= c.capacity ) return;
		const cap = Math.max( c.capacity * 2, c.n + extra );
		const inst = createInstancedFlora( this.model, cap );
		inst.data.set( c.data.subarray( 0, c.n * FLORA_RECORD ) );
		c.data = inst.data;
		c.buffer = inst.buffer;
		c.capacity = inst.capacity;
		c.geometry = inst.geometry;
		c.leafGeometry = inst.leafGeometry;
		if ( c.mesh && inst.geometry ) c.mesh.geometry = inst.geometry;
		if ( c.leafMesh && inst.leafGeometry ) c.leafMesh.geometry = inst.leafGeometry;

	}

	_notePoint( c, x, y, z ) {

		if ( x < c.minX ) c.minX = x;
		if ( x > c.maxX ) c.maxX = x;
		if ( y < c.minY ) c.minY = y;
		if ( y > c.maxY ) c.maxY = y;
		if ( z < c.minZ ) c.minZ = z;
		if ( z > c.maxZ ) c.maxZ = z;

	}

	// Copy one cell's whole record block into chunk c (records get the cell's world offset bx, bz).
	put( c, src, bx, bz ) {

		if ( ! src ) return true;
		const count = src.length / FLORA_RECORD;
		if ( this.n + count > this.budget ) return false;
		this._grow( c, count );
		const dst = c.data;
		const base = c.n * FLORA_RECORD;
		dst.set( src, base );
		for ( let i = 0; i < count; i ++ ) {

			const o = base + i * FLORA_RECORD;
			const x = dst[ o ] + bx;
			const y = dst[ o + 1 ];
			const z = dst[ o + 2 ] + bz;
			dst[ o ] = x;
			dst[ o + 2 ] = z;
			this._notePoint( c, x, y, z );

		}
		c.n += count;
		this.n += count;
		return true;

	}

	// Copy only the records whose distance from the eye (ex, ez relative to the cell origin) is in
	// [ lo, hi ] — the flora LOD band edge case.
	putRange( c, src, bx, bz, ex, ez, lo, hi ) {

		const dst = c.data;
		const count = src.length / FLORA_RECORD;
		for ( let i = 0; i < count; i ++ ) {

			if ( this.n >= this.budget ) break;
			const s = i * FLORA_RECORD;
			const d = Math.hypot( src[ s ] - ex, src[ s + 2 ] - ez );
			if ( d < lo || d > hi ) continue;
			this._grow( c, 1 );
			const o = c.n * FLORA_RECORD;
			for ( let j = 0; j < FLORA_RECORD; j ++ ) dst[ o + j ] = src[ s + j ];
			const x = dst[ o ] + bx;
			const y = dst[ o + 1 ];
			const z = dst[ o + 2 ] + bz;
			dst[ o ] = x;
			dst[ o + 2 ] = z;
			this._notePoint( c, x, y, z );
			c.n ++;
			this.n ++;

		}

	}

	reset() {

		this.n = 0;
		for ( const c of this.chunks.values() ) {

			c.n = 0;
			c.minX = Infinity; c.maxX = - Infinity;
			c.minY = Infinity; c.maxY = - Infinity;
			c.minZ = Infinity; c.maxZ = - Infinity;

		}

	}

	upload() {

		const rPad = this.radiusPad, hPad = this.heightPad;
		for ( const c of this.chunks.values() ) {

			if ( c.geometry ) c.geometry.instanceCount = c.n;
			if ( c.leafGeometry ) c.leafGeometry.instanceCount = c.n;
			const vis = ! this.hidden && c.n > 0;
			if ( c.mesh ) c.mesh.visible = vis;
			if ( c.leafMesh ) c.leafMesh.visible = vis;
			if ( c.n === 0 ) continue;
			c.box.min.set( c.minX - rPad, c.minY - 2, c.minZ - rPad );
			c.box.max.set( c.maxX + rPad, c.maxY + hPad, c.maxZ + rPad );
			if ( Array.isArray( c.buffer.updateRanges ) ) {

				c.buffer.updateRanges.length = 0;
				c.buffer.updateRanges.push( { start: 0, count: c.n * FLORA_RECORD } );

			}
			c.buffer.needsUpdate = true;

		}

	}

	setHidden( h ) {

		this.hidden = !! h;
		for ( const c of this.chunks.values() ) {

			const vis = ! this.hidden && c.n > 0;
			if ( c.mesh ) c.mesh.visible = vis;
			if ( c.leafMesh ) c.leafMesh.visible = vis;

		}

	}

	hideChunks() {

		for ( const c of this.chunks.values() ) {

			if ( c.mesh ) c.mesh.visible = false;
			if ( c.leafMesh ) c.leafMesh.visible = false;

		}

	}

	chunkMeshCount() {

		let m = 0;
		for ( const c of this.chunks.values() ) m += ( c.mesh ? 1 : 0 ) + ( c.leafMesh ? 1 : 0 );
		return m;

	}

	// Per-frame draw culling: a chunk is active only if its tight instance bounds meet the camera frustum
	// (or, for shadow casters right behind the player, lie within SHADOW_BACK_RADIUS so they can still cast
	// into shadow cascade 0 while MeshRenderer's per-pass _inFrustum culls them from the main camera pass).
	applyVisibility( frustum, camX, camZ ) {

		for ( const c of this.chunks.values() ) {

			if ( c.n === 0 || this.hidden ) {

				if ( c.mesh ) c.mesh.visible = false;
				if ( c.leafMesh ) c.leafMesh.visible = false;
				continue;

			}
			let vis = true;
			if ( frustum ) {

				vis = frustum.intersectsBox( c.box );
				if ( ! vis && this.castShadow ) {

					const dx = Math.max( c.box.min.x - camX, 0, camX - c.box.max.x );
					const dz = Math.max( c.box.min.z - camZ, 0, camZ - c.box.max.z );
					vis = dx * dx + dz * dz <= SHADOW_BACK_RADIUS * SHADOW_BACK_RADIUS;

				}

			}
			if ( c.mesh ) c.mesh.visible = vis;
			if ( c.leafMesh ) c.leafMesh.visible = vis;

		}

	}

}
