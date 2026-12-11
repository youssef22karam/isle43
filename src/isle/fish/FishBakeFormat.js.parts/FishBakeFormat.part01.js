// Compact binary format for baked procedural fishes (geometry + pre-computed LOD 1/2 + encoded textures
// + materials + uniforms + seahorse articulation). Designed for parallel Web Worker baking on phones and
// zero-freeze asynchronous hydration at spawn time.
//
// Single fish record framing:
//   [u32 magic 0x43524649 'IFRC'] [u32 version = 1] [u32 flags] [u32 metaLen] [u32 geoLen]
//   [metaJson UTF-8 bytes (metaLen)]
//   [geoPayload bytes (geoLen, deflate-raw when flags & 1)]
//   [texture bytes concatenated at meta.textures[i].offset .. +length]
//
// Multi-fish pack file (.islefish):
//   Header (16B): 'ISLEFISH' (8B) | u32 version (1) | u32 flags (0)
//   Body:         contiguous fish records (streamed / zero-copy Blob slices)
//   TOC:          UTF-8 JSON manifest with per-entry { key, offset, length, ... }
//   Footer (24B): f64 tocOffset | u32 tocLength | u32 entryCount | 'FISHEND!' (8B)

import {
	Group, Vector2, Vector3, Vector4, Quaternion, Euler, Color, Box3,
	BufferGeometry, BufferAttribute,
} from '../engine/index.js';
import { InterleavedBuffer, InterleavedBufferAttribute } from '../engine/geometry/index.js';
import { SRGBColorSpace } from '../engine/math/index.js';
import { LAYERS } from '../engine/render/SceneRenderer.js';
import { Mesh } from './three.js';
import { decimate } from './FishLod.js';
import { FISH_SHARED, FISH_LOCAL, HORSE_SHARED } from './fishUniforms.js';
import {
	Texture, DataTexture, MeshPhysicalMaterial,
	configureFishMaterial, configureHorseMaterial,
	interleave, markPacked, materialsOf,
} from './FishMaterial.js';
import { makeUniforms } from './engine/shader';

export const RECORD_MAGIC = 0x43524649; // 'IFRC'
export const RECORD_VERSION = 1;
export const PACK_MAGIC = 'ISLEFISH';
export const PACK_END_MAGIC = 'FISHEND!';
export const PACK_VERSION = 1;
export const LOD_CELL = [ 0, 1 / 40, 1 / 13 ];

const FLAG_GEO_DEFLATE = 1;
const encUtf8 = new TextEncoder();
const decUtf8 = new TextDecoder();
// Attributes quantized to 8-bit when small range (visual/weight data); geometry positions/UVs/anchors stay 16-bit.
const U8_ATTRS = new Set( [ 'color', 'normal', 'aMorphN', 'aFlap', 'aGill', 'aAncW', 'aFq', 'aHead', 'aGlow' ] );
const EXACT_I8_ATTRS = new Set( [ 'aSide' ] );

// Build decimated LOD 1 & LOD 2 geometries for a fish's meshes (shared with FishLife.js).
export function buildFamilyLods( build ) {
	const levels = [ null, new Map(), new Map() ];
	for ( const ch of build.group.children ) {
		if ( ! ch.isMesh || ! ch.geometry || ! ch.geometry.index ) continue;
		const mats = materialsOf( ch );
		if ( ! mats.every( ( m ) => m.fishKind === 'fish' ) ) continue;
		const fu = mats[ 0 ].fishFu || {};
		const flag = ( k ) => !! ( fu[ k ] && fu[ k ].value > 0.5 );
		const mouth = flag( 'fIsMouth' ) || ch.name === 'teeth';
		const gill = flag( 'fIsGill' );
		const glass = flag( 'fIsGlass' );
		const eye = flag( 'fIsEye' );
		const dbl = mats.some( ( m ) => m.side === 'double' );
		if ( mouth ) continue;
		const g1 = decimate( ch.geometry, LOD_CELL[ 1 ], dbl );
		if ( g1 ) levels[ 1 ].set( ch.geometry, g1 );
		if ( gill || glass ) continue;
		const g2 = decimate( ch.geometry, eye ? LOD_CELL[ 1 ] : LOD_CELL[ 2 ], dbl );
		if ( g2 ) levels[ 2 ].set( ch.geometry, g2 );
	}
	return levels;
}

const HAS_COMPRESS = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function deflateRaw( bytes ) {
	if ( ! HAS_COMPRESS || bytes.byteLength < 256 ) return { data: bytes, compressed: false };
	try {
		const cs = new CompressionStream( 'deflate-raw' );
		const w = cs.writable.getWriter();
		w.write( bytes );
		w.close();
		const ab = await new Response( cs.readable ).arrayBuffer();
		if ( ab.byteLength >= bytes.byteLength ) return { data: bytes, compressed: false };
		return { data: new Uint8Array( ab ), compressed: true };
	} catch ( _e ) {
		return { data: bytes, compressed: false };
	}
}

async function inflateRaw( bytes ) {
	const ds = new DecompressionStream( 'deflate-raw' );
	const w = ds.writable.getWriter();
	w.write( bytes );
	w.close();
	return new Uint8Array( await new Response( ds.readable ).arrayBuffer() );
}

const r6 = ( x ) => ( Number.isFinite( x ) ? Math.round( x * 1e6 ) / 1e6 : 0 );

function serVal( v, regTex ) {
	if ( v === null || v === undefined ) return null;
	const t = typeof v;
	if ( t === 'number' ) return Number.isFinite( v ) ? Math.round( v * 1e6 ) / 1e6 : 0;
	if ( t === 'boolean' || t === 'string' ) return v;
	if ( v.isFishTexture ) return [ 'T', regTex( v ) ];
	if ( v.isColor ) return [ 'C', r6( v.r ), r6( v.g ), r6( v.b ) ];
	if ( v.isVector4 ) return [ 'V4', r6( v.x ), r6( v.y ), r6( v.z ), r6( v.w ) ];
	if ( v.isVector3 ) return [ 'V3', r6( v.x ), r6( v.y ), r6( v.z ) ];
	if ( v.isVector2 ) return [ 'V2', r6( v.x ), r6( v.y ) ];
	if ( Array.isArray( v ) ) return [ 'A', v.map( ( x ) => serVal( x, regTex ) ) ];
	return null;
}

function deserVal( s, textures ) {
	if ( s === null || s === undefined || typeof s !== 'object' ) return s;
	if ( ! Array.isArray( s ) ) return null;
	const tag = s[ 0 ];
	if ( tag === 'T' ) return textures[ s[ 1 ] ] || null;
	if ( tag === 'C' ) { const c = new Color(); c.r = s[ 1 ]; c.g = s[ 2 ]; c.b = s[ 3 ]; return c; }
	if ( tag === 'V2' ) return new Vector2( s[ 1 ], s[ 2 ] );
	if ( tag === 'V3' ) return new Vector3( s[ 1 ], s[ 2 ], s[ 3 ] );
	if ( tag === 'V4' ) return new Vector4( s[ 1 ], s[ 2 ], s[ 3 ], s[ 4 ] );
	if ( tag === 'A' ) return s[ 1 ].map( ( x ) => deserVal( x, textures ) );
	return null;
}

function getRawRgba( tex ) {
	const img = tex.image;
	const w = img.width, h = img.height;
	if ( img.data && ! img.getContext ) {
		const b = img.data instanceof Uint8Array ? img.data : new Uint8Array( img.data.buffer, img.data.byteOffset, img.data.byteLength );
		return { w, h, bytes: b };
	}
	const ctx = img.getContext( '2d', { willReadFrequently: true } );
	const d = ctx.getImageData( 0, 0, w, h ).data;
	return { w, h, bytes: new Uint8Array( d.buffer, d.byteOffset, d.byteLength ) };
}

function canvasFromData( data, w, h ) {
	if ( typeof ImageData === 'undefined' ) return null;
	const clamped = data instanceof Uint8ClampedArray
		? data
		: new Uint8ClampedArray( data.buffer, data.byteOffset, w * h * 4 );
	const imgData = new ImageData( clamped, w, h );
	if ( typeof OffscreenCanvas !== 'undefined' ) {
		const cv = new OffscreenCanvas( w, h );
		cv.getContext( '2d' ).putImageData( imgData, 0, 0 );
		return cv;
	}
	const cv = document.createElement( 'canvas' );
	cv.width = w; cv.height = h;
	cv.getContext( '2d' ).putImageData( imgData, 0, 0 );
	return cv;
}

async function canvasToBlobBytes( cv, type, quality ) {
	if ( typeof cv.convertToBlob === 'function' ) {
		const blob = await cv.convertToBlob( { type, quality } );
		return { mime: blob.type || type, bytes: new Uint8Array( await blob.arrayBuffer() ) };
	}
	if ( typeof cv.toBlob === 'function' ) {
		const blob = await new Promise( ( resolve, reject ) => {
			cv.toBlob( ( b ) => ( b ? resolve( b ) : reject( new Error( 'toBlob returned null' ) ) ), type, quality );
		} );
		return { mime: blob.type || type, bytes: new Uint8Array( await blob.arrayBuffer() ) };
	}
	return null;
}

async function encodeTexture( tex, role, preset ) {
	const img = tex.image;
	const w = img ? img.width : 1;
	const h = img ? img.height : 1;
	const base = {
		w, h,
		cs: tex.colorSpace || '',
		wS: tex.wrapS, wT: tex.wrapT,
		mag: tex.magFilter, min: tex.minFilter,
		mip: !! tex.generateMipmaps,
		aniso: tex.anisotropy || 1,
		flipY: !! tex.flipY,
	};
	// Pair depth map or tiny textures stay bit-exact RGBA (deflated if worth it).
	if ( role === 'exact' || w * h <= 4096 ) {
		const { bytes } = getRawRgba( tex );
		const { data, compressed } = await deflateRaw( bytes );
		return { meta: { ...base, enc: compressed ? 'rgba-z' : 'rgba', mime: '' }, bytes: data };
	}
	// Head map packs independent RG slopes, B cavity tone, and A integument class (where A may be 0 while RGB is non-zero).
	// Use lossless PNG so RGB is never dropped or blurred where A == 0.
	const turbo = preset === 'turbo';
	const isHead = role === 'head';
	const isColor = tex.colorSpace === SRGBColorSpace;
	const mimeWant = isHead ? 'image/png' : 'image/webp';
	const quality = isHead ? undefined : ( isColor ? ( turbo ? 0.80 : 0.89 ) : ( turbo ? 0.82 : 0.91 ) );
	let cv = null;
	if ( img && ( typeof img.convertToBlob === 'function' || typeof img.toBlob === 'function' ) ) {
		cv = img;
	} else if ( img && img.data ) {
		cv = canvasFromData( img.data, w, h );
	}
	if ( cv ) {
		try {
			const res = await canvasToBlobBytes( cv, mimeWant, quality );
			if ( res && res.bytes.byteLength > 0 ) {
				return { meta: { ...base, enc: 'img', mime: res.mime }, bytes: res.bytes };
			}
		} catch ( _e ) {
			// fall back to lossless RGBA
		}
	}
	const { bytes } = getRawRgba( tex );
	const { data, compressed } = await deflateRaw( bytes );
	return { meta: { ...base, enc: compressed ? 'rgba-z' : 'rgba', mime: '' }, bytes: data };
}

function attrView( a ) {
	if ( a.isInterleavedBufferAttribute ) {
		return { arr: a.data.array, stride: a.data.stride, off: a.offset, size: a.itemSize, count: a.count };
	}
	return { arr: a.array, stride: a.itemSize, off: 0, size: a.itemSize, count: a.count };
}

function pushAligned( chunks, state, typedArr ) {
	const pad = ( 4 - ( state.len & 3 ) ) & 3;
	if ( pad ) { chunks.push( new Uint8Array( pad ) ); state.len += pad; }
	const u8 = typedArr instanceof Uint8Array
		? typedArr
		: new Uint8Array( typedArr.buffer, typedArr.byteOffset, typedArr.byteLength );
	const off = state.len;
	chunks.push( u8 );
	state.len += u8.byteLength;
	return { off, len: u8.byteLength };
}

// Per-component planar delta + split-byte packing: smooth lofted fish vertices & grid indices
// turn into near-zero byte streams that deflate-raw shrinks ~3.5x smaller and faster!
function packGeometry( g, lod1, lod2, chunks, state ) {
	const posA = g.attributes.position;
	const n = posA.count;
	const names = Object.keys( g.attributes );
	const attrs = [];
	for ( const name of names ) {
		const a = g.attributes[ name ];
		const v = attrView( a );
		const s = v.size, src = v.arr, stride = v.stride, off = v.off;
		const isU8 = U8_ATTRS.has( name );
		const isI8 = EXACT_I8_ATTRS.has( name );
		const comps = new Array( s );
		for ( let c = 0; c < s; c ++ ) {
			let mn = Infinity, mx = - Infinity;
			for ( let i = 0; i < n; i ++ ) {
				const x = src[ i * stride + off + c ];
				if ( x < mn ) mn = x;
				if ( x > mx ) mx = x;
			}
			if ( ! Number.isFinite( mn ) ) mn = 0;
			if ( ! Number.isFinite( mx ) ) mx = 0;
			const sp = mx - mn;
			if ( sp <= 1e-7 ) {
				// mode 0: constant scalar channel — 0 bytes!
				comps[ c ] = [ 0, r6( mn ) ];
				continue;
			}
			if ( isI8 ) {
				let ok = true;
				const out = new Int8Array( n );
				for ( let i = 0; i < n; i ++ ) {
					const x = src[ i * stride + off + c ];
					const r = Math.round( x );
					if ( Math.abs( x - r ) > 1e-5 || r < - 127 || r > 127 ) { ok = false; break; }
					out[ i ] = r;
				}
				if ( ok ) {
					const loc = pushAligned( chunks, state, out );
					comps[ c ] = [ 3, loc.off ];
					continue;
				}
			}
			if ( isU8 && sp <= 2.5 ) {
				// mode 1: planar 8-bit delta-encoded channel
				const out = new Uint8Array( n );
				const inv = 255 / sp;
				let prev = 0;
				for ( let i = 0; i < n; i ++ ) {
					let q = Math.round( ( src[ i * stride + off + c ] - mn ) * inv );
					if ( q < 0 ) q = 0; else if ( q > 255 ) q = 255;
					out[ i ] = ( q - prev ) & 0xff;
					prev = q;
				}
				const loc = pushAligned( chunks, state, out );
				comps[ c ] = [ 1, loc.off, r6( mn ), r6( sp ) ];
			} else {
				// mode 2: planar 16-bit delta + split-byte (high bytes then low bytes)
				const out = new Uint8Array( n * 2 );
				const inv = 65535 / sp;
				let prev = 0;
				for ( let i = 0; i < n; i ++ ) {
					let q = Math.round( ( src[ i * stride + off + c ] - mn ) * inv );
					if ( q < 0 ) q = 0; else if ( q > 65535 ) q = 65535;
					const d = ( q - prev ) & 0xffff;
					prev = q;
					out[ i ] = d >>> 8;
					out[ n + i ] = d & 0xff;
				}
				const loc = pushAligned( chunks, state, out );
				comps[ c ] = [ 2, loc.off, mn, sp ];
			}
		}
		attrs.push( { name, s, c: comps } );
	}
	const packIdx = ( geo ) => {
		if ( ! geo || ! geo.index || ! geo.index.array || ! geo.index.array.length ) return null;
		const arr = geo.index.array;
		const count = arr.length;
		const use32 = n > 65535;
		if ( ! use32 ) {
			// Delta + split-byte Uint16 index buffer (compresses ~4x better than raw indices)
			const out = new Uint8Array( count * 2 );
			let prev = 0;
			for ( let i = 0; i < count; i ++ ) {
				const v = arr[ i ] & 0xffff;
				const d = ( v - prev ) & 0xffff;
				prev = v;
				out[ i ] = d >>> 8;
				out[ count + i ] = d & 0xff;
			}
			const loc = pushAligned( chunks, state, out );
			return { u32: 0, count, off: loc.off };
		}
		const out = new Uint8Array( count * 4 );
		let prev = 0;
		for ( let i = 0; i < count; i ++ ) {
			const v = arr[ i ] >>> 0;
			const d = ( v - prev ) >>> 0;
			prev = v;
			out[ i ] = d >>> 24;
			out[ count + i ] = ( d >>> 16 ) & 0xff;
			out[ count * 2 + i ] = ( d >>> 8 ) & 0xff;
			out[ count * 3 + i ] = d & 0xff;
		}
		const loc = pushAligned( chunks, state, out );
		return { u32: 1, count, off: loc.off };
	};
	const groups = ( g.groups && g.groups.length )
		? g.groups.map( ( gr ) => [ gr.start, gr.count, gr.materialIndex || 0 ] )
		: null;
	const hasMorph = !! ( g.morphAttributes && g.morphAttributes.position && g.morphAttributes.position.length );
	return {
		n,
		attrs,
		i0: packIdx( g ),
		i1: packIdx( lod1 ),
		i2: packIdx( lod2 ),
		groups,
		morph: hasMorph ? 1 : 0,
	};
}

/**
 * Encode a freshly built FishBuild into a self-contained ArrayBuffer record.
 * Safe to call inside a Web Worker (no GPU device required).
 */
export async function encodeFishBuild( build, info, { preset = 'full' } = {} ) {
	const box = new Box3().setFromObject( build.group );
	// Pack geometries into interleaved buffers (same layout as finalizeFish, without GPU texture upload)
	const meshes = [];
	build.group.traverse( ( o ) => {
		if ( ! o.isMesh ) return;
		o.castShadow = false;
		if ( materialsOf( o ).some( ( m ) => m.transparent ) ) o.layers.set( LAYERS.TRANSPARENT );
		interleave( o.geometry );
		meshes.push( o );
	} );
	const isHorse = !! ( info.sp && info.sp.horse ) || !! build.tick;
	const lodGeo = isHorse ? null : buildFamilyLods( build );

	// Collect unique textures + roles so pairMap stays lossless and headMap preserves RGBA cleanly.
	const texMap = new Map();
	const texList = [];
	const texRoles = [];
	const regTex = ( t, role = 'std' ) => {
		if ( ! t || ! t.isFishTexture ) return - 1;
		let idx = texMap.get( t );
		if ( idx === undefined ) {
			idx = texList.length;
			texMap.set( t, idx );
			texList.push( t );
			texRoles.push( role );
		} else if ( role === 'exact' || ( role === 'head' && texRoles[ idx ] === 'std' ) ) {
			texRoles[ idx ] = role;
		}
		return idx;
	};
	if ( build.uniforms && build.uniforms.uPairMap && build.uniforms.uPairMap.value ) {
		regTex( build.uniforms.uPairMap.value, 'exact' );
	}

	// Collect unique materials
	const matMap = new Map();
	const matMetas = [];
	let horseU = null;
	const regMat = ( m ) => {
		let idx = matMap.get( m );
		if ( idx !== undefined ) return idx;
		idx = matMetas.length;
		matMap.set( m, idx );
		const three = {};
		if ( m.three ) {
			for ( const k in m.three ) {
				const v = m.three[ k ];
				if ( v !== undefined ) three[ k ] = serVal( v, regTex );
			}
		}
		if ( m.fishKind === 'horse' ) {
			if ( ! horseU && m.horseU ) horseU = m.horseU;
			matMetas.push( { kind: 'horse', three, opt: m.horseOpt || {} } );
		} else if ( m.fishKind === 'fish' ) {
			const fu = {};
			if ( m.fishFu ) {
				if ( m.fishFu.sHeadTex && m.fishFu.sHeadTex.value ) regTex( m.fishFu.sHeadTex.value, 'head' );
				for ( const [ name ] of FISH_LOCAL ) {
					if ( m.fishFu[ name ] !== undefined ) fu[ name ] = serVal( m.fishFu[ name ].value, regTex );
				}
				// also preserve texture handles inside fu (sBumpTex, sHeadTex)
				if ( m.fishFu.sBumpTex ) fu.sBumpTex = serVal( m.fishFu.sBumpTex.value, regTex );
				if ( m.fishFu.sHeadTex ) fu.sHeadTex = serVal( m.fishFu.sHeadTex.value, ( tx ) => regTex( tx, 'head' ) );
			}
			matMetas.push( { kind: 'fish', three, fu, opt: m.fishOpt || {} } );
		} else {
			matMetas.push( { kind: 'std', three } );
		}
		return idx;
	};

	// Shared fish uniforms
	const sharedU = {};
	for ( const [ name ] of FISH_SHARED ) {
		if ( build.uniforms[ name ] !== undefined ) sharedU[ name ] = serVal( build.uniforms[ name ].value, regTex );
	}
	if ( build.uniforms.uPairMap ) {
		sharedU.uPairMap = serVal( build.uniforms.uPairMap.value, ( tx ) => regTex( tx, 'exact' ) );
	}

	// Collect unique geometries & mesh descriptors
	const geoMap = new Map();
	const geoMetas = [];
	const geoChunks = [];
	const geoState = { len: 0 };
	const meshMetas = [];

	for ( const o of meshes ) {
		let gi = geoMap.get( o.geometry );
		if ( gi === undefined ) {
			gi = geoMetas.length;
			geoMap.set( o.geometry, gi );
			const g1 = lodGeo ? lodGeo[ 1 ].get( o.geometry ) : null;
			const g2 = lodGeo ? lodGeo[ 2 ].get( o.geometry ) : null;
			geoMetas.push( packGeometry( o.geometry, g1, g2, geoChunks, geoState ) );
		}
		const mi = Array.isArray( o.material ) ? o.material.map( regMat ) : regMat( o.material );
		meshMetas.push( {
			name: o.name || '',
			g: gi,
			m: mi,
			ord: o.renderOrder || 0,
			lay: o.layers ? o.layers.mask : 1,
			p: [ r6( o.position.x ), r6( o.position.y ), r6( o.position.z ) ],
			q: [ r6( o.quaternion.x ), r6( o.quaternion.y ), r6( o.quaternion.z ), r6( o.quaternion.w ) ],
			s: [ r6( o.scale.x ), r6( o.scale.y ), r6( o.scale.z ) ],
		} );
	}

	let sharedHorse = null;
	if ( isHorse && horseU ) {
		sharedHorse = {};
		for ( const [ name ] of HORSE_SHARED ) {
			if ( horseU[ name ] !== undefined ) sharedHorse[ name ] = serVal( horseU[ name ].value, regTex );
		}
	}

	// Concatenate raw geometry buffer
	const rawGeo = new Uint8Array( geoState.len );
	let gOff = 0;
	for ( const c of geoChunks ) { rawGeo.set( c, gOff ); gOff += c.byteLength; }

	// Compress geometry AND encode all textures in parallel!
	const [ geoPacked, ...texPacked ] = await Promise.all( [
		deflateRaw( rawGeo ),
		...texList.map( ( t, i ) => encodeTexture( t, texRoles[ i ], preset ) ),
	] );

	// Free temporary LOD geometries
	if ( lodGeo ) {
		for ( const lv of [ 1, 2 ] ) for ( const g of lodGeo[ lv ].values() ) g.dispose();
	}

	let tOff = 0;
	const texMetas = texPacked.map( ( tp ) => {
		const m = { ...tp.meta, off: tOff, len: tp.bytes.byteLength };
		tOff += tp.bytes.byteLength;
		return m;
	} );

	const gq = build.group.quaternion;
	const meta = {
		v: RECORD_VERSION,
		key: info.key,
		source: info.source || 'atlas',
		kind: isHorse ? 'horse' : 'fish',
		name: info.name,
		sci: info.sci || '',
		habitat: info.habitat || '',
		tier: info.tier || '',
		want: info.want || '',
		seed: info.seed || 1,
		genSeed: info.genSeed || 0,
		sp: info.sp,
		bent: !! ( build.model && build.model.bent ),
		radius: r6( build.radius ),
		wing: r6( build.wing || 0 ),
		swim: build.swim,
		box: [
			r6( box.min.x ), r6( box.min.y ), r6( box.min.z ),
			r6( box.max.x ), r6( box.max.y ), r6( box.max.z ),
		],
		gq: [ r6( gq.x ), r6( gq.y ), r6( gq.z ), r6( gq.w ) ],
		u: sharedU,
		hu: sharedHorse,
		textures: texMetas,
		materials: matMetas,
		geometries: geoMetas,
		meshes: meshMetas,
	};

	const metaBytes = encUtf8.encode( JSON.stringify( meta ) );
	const headerLen = 20;
	const totalLen = headerLen + metaBytes.byteLength + geoPacked.data.byteLength + tOff;
	const out = new ArrayBuffer( totalLen );
	const dv = new DataView( out );
	dv.setUint32( 0, RECORD_MAGIC, true );
	dv.setUint32( 4, RECORD_VERSION, true );
	dv.setUint32( 8, geoPacked.compressed ? FLAG_GEO_DEFLATE : 0, true );
	dv.setUint32( 12, metaBytes.byteLength, true );
	dv.setUint32( 16, geoPacked.data.byteLength, true );

	const u8 = new Uint8Array( out );
	let pos = headerLen;
	u8.set( metaBytes, pos ); pos += metaBytes.byteLength;
	u8.set( geoPacked.data, pos ); pos += geoPacked.data.byteLength;
	for ( const tp of texPacked ) {
		u8.set( tp.bytes, pos );
		pos += tp.bytes.byteLength;
	}

	const sp = info.sp;
	const summary = {
		key: info.key,
		source: info.source || 'atlas',
		kind: isHorse ? 'horse' : 'fish',
		id: sp.id,
		name: info.name,
		sci: info.sci || sp.sci || '',
		group: sp.group || '',
		lenM: sp.lenM || 0.3,
		swim: ( sp.swim && sp.swim.mode ) || 'carangiform',
		plan: sp.plan || 'std',
		habitat: info.habitat || '',
		tier: info.tier || '',
		want: info.want || ( isHorse ? 'horse' : '' ),
		seed: info.genSeed || info.seed || 1,
		bytes: totalLen,
		color: sp.color ? ( sp.color.side || sp.color.back || '#5fb6ea' ) : ( sp.horse && sp.horse.pal && sp.horse.pal.ramp ? sp.horse.pal.ramp[ 1 ] || '#5fb6ea' : '#5fb6ea' ),
	};

	return { buffer: out, summary };
}

function unpackGeometry( gm, geoU8 ) {
	const n = gm.n;
	let stride = 0;
	const offs = new Array( gm.attrs.length );
	for ( let i = 0; i < gm.attrs.length; i ++ ) {
		offs[ i ] = stride;
		stride += gm.attrs[ i ].s;
	}
	const arr = new Float32Array( n * stride );
	const baseBuf = geoU8.buffer;
	const baseOff = geoU8.byteOffset;

	for ( let ai = 0; ai < gm.attrs.length; ai ++ ) {
		const a = gm.attrs[ ai ];
		const s = a.s, dstBase = offs[ ai ], comps = a.c;
		for ( let c = 0; c < s; c ++ ) {
			const ch = comps[ c ];
			const mode = ch[ 0 ];
			const dst = dstBase + c;
			if ( mode === 0 ) {
				const val = ch[ 1 ];
				if ( val === 0 ) continue; // Float32Array is already zero-initialized
				for ( let i = 0; i < n; i ++ ) arr[ i * stride + dst ] = val;
			} else if ( mode === 3 ) {
				const src = new Int8Array( baseBuf, baseOff + ch[ 1 ], n );
				for ( let i = 0; i < n; i ++ ) arr[ i * stride + dst ] = src[ i ];
			} else if ( mode === 1 ) {
				const src = new Uint8Array( baseBuf, baseOff + ch[ 1 ], n );
				const mn = ch[ 2 ], sc = ch[ 3 ] / 255;
				let acc = 0;
				for ( let i = 0; i < n; i ++ ) {
					acc = ( acc + src[ i ] ) & 0xff;
					arr[ i * stride + dst ] = mn + acc * sc;
				}
			} else {
				const src = new Uint8Array( baseBuf, baseOff + ch[ 1 ], n * 2 );
				const mn = ch[ 2 ], sc = ch[ 3 ] / 65535;
				let acc = 0;
				for ( let i = 0; i < n; i ++ ) {
					acc = ( acc + ( ( src[ i ] << 8 ) | src[ n + i ] ) ) & 0xffff;
					arr[ i * stride + dst ] = mn + acc * sc;
				}
			}
		}
	}

	const ib = new InterleavedBuffer( arr, stride );
	ib.sharedGPU = true;
	const g = new BufferGeometry();
	for ( let ai = 0; ai < gm.attrs.length; ai ++ ) {
		const a = gm.attrs[ ai ];
		g.setAttribute( a.name, new InterleavedBufferAttribute( ib, a.s, offs[ ai ] ) );
	}
	const makeIndex = ( im ) => {
		if ( ! im ) return null;
		const count = im.count;
		if ( ! im.u32 ) {
			const src = new Uint8Array( baseBuf, baseOff + im.off, count * 2 );
			const out = new Uint16Array( count );
			let acc = 0;
			for ( let i = 0; i < count; i ++ ) {
				acc = ( acc + ( ( src[ i ] << 8 ) | src[ count + i ] ) ) & 0xffff;
				out[ i ] = acc;
			}
			return new BufferAttribute( out, 1 );
		}
		const src = new Uint8Array( baseBuf, baseOff + im.off, count * 4 );
		const out = new Uint32Array( count );
		let acc = 0;
		for ( let i = 0; i < count; i ++ ) {
			const d = ( ( src[ i ] << 24 ) | ( src[ count + i ] << 16 ) | ( src[ count * 2 + i ] << 8 ) | src[ count * 3 + i ] ) >>> 0;
			acc = ( acc + d ) >>> 0;
			out[ i ] = acc;
		}
		return new BufferAttribute( out, 1 );
	};
	const idx0 = makeIndex( gm.i0 );
	if ( idx0 ) g.setIndex( idx0 );
	if ( gm.groups ) {
		for ( const gr of gm.groups ) g.addGroup( gr[ 0 ], gr[ 1 ], gr[ 2 ] );
	}
	if ( gm.morph && g.attributes.aMorphP ) {
		g.morphAttributes = { position: [ g.attributes.aMorphP ] };
		if ( g.attributes.aMorphN ) g.morphAttributes.normal = [ g.attributes.aMorphN ];
	}
	markPacked( g );

	const makeLod = ( im ) => {
		if ( ! im ) return null;
		const lg = new BufferGeometry();
		for ( const k in g.attributes ) lg.setAttribute( k, g.attributes[ k ] );
		lg.setIndex( makeIndex( im ) );
		if ( gm.groups ) for ( const gr of gm.groups ) lg.addGroup( gr[ 0 ], gr[ 1 ], gr[ 2 ] );
		lg.lodTriangles = im.count / 3;
		markPacked( lg );
		return lg;
	};
	return { g0: g, g1: makeLod( gm.i1 ), g2: makeLod( gm.i2 ) };
}

async function decodeTexture( tm, sliceU8 ) {
	let tex;
	if ( tm.enc === 'img' && typeof createImageBitmap === 'function' ) {
		const blob = new Blob( [ sliceU8 ], { type: tm.mime || 'image/webp' } );
		let bmp;
		try {
			bmp = await createImageBitmap( blob, {
				imageOrientation: 'none',
				colorSpaceConversion: 'none',
				premultiplyAlpha: 'none',
			} );
		} catch ( _e ) {
			bmp = await createImageBitmap( blob );
		}
		tex = new Texture( bmp );
	} else {
		const raw = tm.enc === 'rgba-z' ? await inflateRaw( sliceU8 ) : new Uint8Array( sliceU8 );
		tex = new DataTexture( raw, tm.w, tm.h );
	}
	tex.colorSpace = tm.cs || '';
	tex.wrapS = tm.wS;
	tex.wrapT = tm.wT;
	tex.magFilter = tm.mag;
	tex.minFilter = tm.min;
	tex.generateMipmaps = !! tm.mip;
	tex.anisotropy = tm.aniso || 1;
	tex.flipY = !! tm.flipY;
	tex.needsUpdate = true;
	return tex;
}

function makeHorseTick( group, U, morphed, headMesh, eyeMeshes ) {
	const Z = new Vector3( 0, 0, 1 );
	const pivot = new Vector3( U.uPivot.value.x, U.uPivot.value.y, 0 );
	const eul = new Euler(), qq = new Quaternion(), qn = new Quaternion();
	const eyes = eyeMeshes.map( ( mesh ) => ( {
		mesh,
		p0: mesh.position.clone(),
		base: mesh.quaternion.clone(),
		y: 0, p: 0, ty: 0, tp: 0, next: Math.random() * 2,
	} ) );
	let rock = 0;
	return ( { ft, clock, dt, fins: finsOn, eyes: eyesOn, swim, gape } ) => {
		U.uT.value = ft;
		U.uAct.value += ( ( finsOn ? 1 : 0 ) - U.uAct.value ) * Math.min( 1, dt * 4 );
		rock += ( ( swim ? 1 : 0 ) - rock ) * Math.min( 1, dt * 2 );
		group.rotation.z = rock * 0.04 * Math.sin( clock * 0.52 );
		group.rotation.y = rock * 0.07 * Math.sin( clock * 0.31 + 1 );
		const curl = rock * ( 0.5 - 0.5 * Math.cos( clock * 0.42 ) );
		for ( const m of morphed ) if ( m.morphTargetInfluences ) m.morphTargetInfluences[ 0 ] = curl;
		if ( headMesh && headMesh.morphTargetInfluences ) headMesh.morphTargetInfluences[ 0 ] = Math.max( 0, Math.min( 1, gape ) );
		const nod = rock * ( 0.036 * Math.sin( clock * 0.73 ) + 0.017 * Math.sin( clock * 1.9 + 1.2 ) ) + gape * 0.045;
		U.uNod.value = nod;
		qn.setFromAxisAngle( Z, nod );
		const kk = 1 - Math.exp( - dt * 16 );
		for ( const e of eyes ) {
			if ( eyesOn ) {
				e.next -= dt;
				if ( e.next <= 0 ) {
					e.next = 0.5 + Math.random() * 2.6;
					e.ty = ( Math.random() - 0.5 ) * 0.9;
					e.tp = ( Math.random() - 0.5 ) * 0.6;
				}
			} else { e.ty = 0; e.tp = 0; }
			e.y += ( e.ty - e.y ) * kk;
			e.p += ( e.tp - e.p ) * kk;
			e.mesh.position.copy( e.p0 ).sub( pivot ).applyQuaternion( qn ).add( pivot );
			e.mesh.quaternion.copy( qn ).multiply( e.base ).multiply( qq.setFromEuler( eul.set( e.p, e.y, 0 ) ) );
		}
	};
}

/**
 * Decode a baked fish record ArrayBuffer asynchronously (textures decode on browser background threads).
 * Returns { build, box, lodGeo, meta, sole } ready for instant insertion in FishLife.
 */
export async function decodeFishRecord( arrayBuffer ) {
	const dv = new DataView( arrayBuffer );
	if ( arrayBuffer.byteLength < 20 || dv.getUint32( 0, true ) !== RECORD_MAGIC ) {
		throw new Error( 'Invalid baked fish record magic' );
	}
	const version = dv.getUint32( 4, true );
	if ( version !== RECORD_VERSION ) throw new Error( 'Unsupported fish record version: ' + version );
	const flags = dv.getUint32( 8, true );
	const metaLen = dv.getUint32( 12, true );
	const geoLen = dv.getUint32( 16, true );

	const meta = JSON.parse( decUtf8.decode( new Uint8Array( arrayBuffer, 20, metaLen ) ) );
	const geoStart = 20 + metaLen;
	const texStart = geoStart + geoLen;
	const geoSlice = new Uint8Array( arrayBuffer, geoStart, geoLen );

	// Decompress geometry & decode all image bitmaps concurrently off the main thread!
	const [ geoRaw, ...textures ] = await Promise.all( [
		( flags & FLAG_GEO_DEFLATE ) ? inflateRaw( geoSlice ) : Promise.resolve( geoSlice ),
		...meta.textures.map( ( tm ) => decodeTexture( tm, new Uint8Array( arrayBuffer, texStart + tm.off, tm.len ) ) ),
	] );

	// Ensure 4-byte aligned view for typed-array unpacking
	const geoU8 = ( geoRaw.byteOffset & 3 ) === 0 ? geoRaw : new Uint8Array( geoRaw );
