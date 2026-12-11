// The fishes2 watercolor engine's materials and textures, natively on isle's WebGPU engine.
//
// Zero-freeze design:
//   1. Program-keyed GPURenderPipeline sharing (`mat.programKey` + `mat.programId`): all 103 atlas
//      species, all procedural specimens, all clones, and all LOD levels share just a tiny handful of
//      compiled pipelines (zero per-fish shader compilation or WGSL parsing on spawn).
//   2. Canonical vertex attribute interleaving (`interleave`): every fish geometry uses identical
//      attribute ordering/offsets so vertex layout keys match across species.
//   3. Zero-readback GPU texture upload (`copyExternalImageToTexture` directly from ImageBitmap,
//      OffscreenCanvas, or HTMLCanvasElement — no synchronous getImageData() or JS flipY loop).
//   4. Lean NPR watercolor shaders (`lit: false, lightingHooks: false`): skips the entire PBR /
//      clearcoat / sheen / 12-UBO scene lighting graph while keeping vivid world-lit watercolor
//      shading, calligraphic dip-pen silhouettes, jewel-like eyes, and underwater distance murk.
import { Material } from '../engine/render/Material.js';
import { UniformBlock } from '../engine/gpu/Uniforms.js';
import { Texture as GpuTexture } from '../engine/gpu/Texture.js';
import { generateMipmaps } from '../engine/gpu/Mipmaps.js';
import { GPU } from '../engine/gpu/GPU.js';
import { ShaderModule } from '../engine/gpu/Shader.js';
import { commonModule } from '../engine/render/wgsl/common.js';
import { surfaceModule } from '../engine/render/wgsl/lighting.js';
import { LAYERS } from '../engine/render/SceneRenderer.js';
import { Color, Vector2, Vector3, Vector4, SRGBColorSpace } from '../engine/math/index.js';
import { BufferGeometry, BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute } from '../engine/geometry/index.js';
import { Mesh as IsleMesh } from '../engine/scene/Mesh.js';
import { FISH_SHARED, FISH_LOCAL, PBR_EXTRA, HORSE_SHARED, HORSE_WC, HORSE_LOCAL } from './fishUniforms.js';
import {
	FILM_FUNCS, FISH_VERT_FUNCS, FISH_FUNCS, FISH_EYE_FUNCS,
	FISH_VERTEX, FISH_INK_VERTEX,
	FISH_SURFACE, FISH_SURFACE_LITE, FISH_INK_SURFACE, FISH_EYE_SURFACE, FISH_GLASS_SURFACE, FISH_OUTPUT,
	HORSE_VERTEX, HORSE_INK_VERTEX, HORSE_SURFACE, HORSE_INK_SURFACE,
	IMPOSTER_VERTEX, IMPOSTER_SURFACE,
} from './FishWGSL.js';

// three.js constants referenced by engine/*.ts
export const NearestFilter = 1003, LinearFilter = 1006, LinearMipmapLinearFilter = 1008;
export const RepeatWrapping = 1000, ClampToEdgeWrapping = 1001, RGBAFormat = 1023;
export const NormalBlending = 1, AdditiveBlending = 2, CustomBlending = 5;
export const AddEquation = 100, OneFactor = 201, OneMinusSrcAlphaFactor = 205;

// Stable numeric IDs for opaque pipeline sorting (minimizes rp.setPipeline switches across schools)
const PROG_ID = {
	'wc-fish-ink-cut': 9001,
	'wc-fish-ink': 9002,
	'wc-fish-cut': 9003,
	'wc-fish': 9004,
	'wc-fish-lite': 9005,
	'wc-fish-eye': 9006,
	'wc-fish-glass': 9007,
	'wc-horse-ink': 9008,
	'wc-horse': 9009,
	'wc-fish-imposter': 9010,
};

// ---------------------------------------------------------------------------------- textures
const pendingMips = new Set();

function isBitmap( img ) {
	return typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap;
}
function isDirectCanvas( img ) {
	if ( ! img ) return false;
	if ( typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement ) return true;
	if ( typeof OffscreenCanvas !== 'undefined' && img instanceof OffscreenCanvas ) return true;
	return false;
}

export class Texture {
	constructor( image = null ) {
		this.isFishTexture = true;
		this.image = image;
		this.colorSpace = '';
		this.wrapS = this.wrapT = ClampToEdgeWrapping;
		this.magFilter = LinearFilter;
		this.minFilter = LinearMipmapLinearFilter;
		this.generateMipmaps = true;
		this.anisotropy = 1;
		this.flipY = true;
		this.shared = false;
		this.sharedId = '';
		this.version = 0;
		this._gpu = null;
		this._gpuVersion = - 1;
	}
	set needsUpdate( v ) { if ( v ) this.version ++; }
	_pixels() {
		const img = this.image;
		const w = img.width, h = img.height;
		let bytes;
		if ( img.data && ! img.getContext ) {
			bytes = img.data instanceof Uint8Array ? img.data : new Uint8Array( img.data.buffer, img.data.byteOffset, img.data.byteLength );
		} else if ( isBitmap( img ) ) {
			const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas( w, h ) : Object.assign( document.createElement( 'canvas' ), { width: w, height: h } );
			const ctx = cv.getContext( '2d', { willReadFrequently: true } );
			ctx.drawImage( img, 0, 0 );
			const d = ctx.getImageData( 0, 0, w, h ).data;
			bytes = new Uint8Array( d.buffer, d.byteOffset, d.byteLength );
		} else {
			const d = img.getContext( '2d', { willReadFrequently: true } ).getImageData( 0, 0, w, h ).data;
			bytes = new Uint8Array( d.buffer, d.byteOffset, d.byteLength );
		}
		if ( this.flipY ) {
			const row = w * 4, out = new Uint8Array( bytes.length );
			for ( let y = 0; y < h; y ++ ) out.set( bytes.subarray( y * row, y * row + row ), ( h - 1 - y ) * row );
			bytes = out;
		}
		return { w, h, bytes };
	}
	gpu() {
		if ( this._gpu && this._gpuVersion === this.version ) return this._gpu;
		const img = this.image;
		if ( ! img || img._closed ) return this._gpu || white();
		const w = img.width, h = img.height;
		const mips = this.generateMipmaps && this.minFilter >= 1004 && this.minFilter !== LinearFilter && ( w > 1 || h > 1 );
		const fmt = this.colorSpace === SRGBColorSpace ? 'rgba8unorm-srgb' : 'rgba8unorm';
		// Fast zero-readback GPU copy for ImageBitmap, OffscreenCanvas and HTMLCanvasElement
		const bmp = isBitmap( img );
		if ( ( bmp || isDirectCanvas( img ) ) && GPU.queue && GPU.queue.copyExternalImageToTexture ) {
			try {
				if ( ! this._gpu || this._gpu.width !== w || this._gpu.height !== h || this._gpu.format !== fmt ) {
					if ( this._gpu ) this._gpu.destroy();
					this._gpu = new GpuTexture( {
						label: 'fish.' + ( this.sharedId || ( this.colorSpace === SRGBColorSpace ? 'colour' : 'data' ) ),
						width: w, height: h, format: fmt, mips, usage: [ 'sample', 'copyDst', 'render' ],
					} );
				}
				GPU.queue.copyExternalImageToTexture(
					{ source: img, flipY: !! this.flipY },
					{ texture: this._gpu.getGPU(), premultipliedAlpha: false },
					{ width: w, height: h },
				);
				if ( mips ) pendingMips.add( this );
				this._gpuVersion = this.version;
				if ( bmp ) {
					img.close();
					this.image = { width: w, height: h, _closed: true };
				}
				return this._gpu;
			} catch ( _e ) {
				// Fall through to CPU pixel upload when copyExternalImageToTexture isn't available (e.g. headless Dawn)
			}
		}
		const p = this._pixels();
		if ( ! this._gpu || this._gpu.width !== p.w || this._gpu.height !== p.h || this._gpu.format !== fmt ) {
			if ( this._gpu ) this._gpu.destroy();
			this._gpu = new GpuTexture( {
				label: 'fish.' + ( this.sharedId || ( this.colorSpace === SRGBColorSpace ? 'colour' : 'data' ) ),
				width: p.w, height: p.h, format: fmt, mips, usage: [ 'sample', 'copyDst' ],
			} );
		}
		this._gpu.upload( p.bytes );
		if ( isBitmap( this.image ) ) {
			this.image.close();
			this.image = { width: p.w, height: p.h, _closed: true };
		}
		if ( mips ) pendingMips.add( this );
		this._gpuVersion = this.version;
		return this._gpu;
	}
	dispose() {
		// Singleton textures (watercolor paper atlas, 1x1 neutral bump) stay alive across all fishes
		if ( this.shared ) return;
		pendingMips.delete( this );
		if ( isBitmap( this.image ) ) { try { this.image.close(); } catch ( _e ) {} this.image = null; }
		if ( this._gpu ) this._gpu.destroy();
		this._gpu = null;
	}
}

export class DataTexture extends Texture {
	constructor( data, width, height ) {
		super( { data, width, height } );
		this.magFilter = this.minFilter = NearestFilter;
		this.generateMipmaps = false;
		this.flipY = false;
	}
}

export class CanvasTexture extends Texture {
	constructor( canvas ) {
		super( canvas );
		this.needsUpdate = true;
	}
}

// Between passes: build mip chains of textures uploaded since the last call (never while a render pass is open).
// Pass `maxPerFrame` during active gameplay to stay strictly inside the per-frame GPU/CPU budget.
export function flushFishTextures( maxPerFrame = Infinity ) {
	if ( ! pendingMips.size ) return;
	let done = 0;
	for ( const t of pendingMips ) {
		pendingMips.delete( t );
		if ( t._gpu ) generateMipmaps( t._gpu );
		if ( ++ done >= maxPerFrame ) break;
	}
}

let _white = null;
const white = () => _white || ( _white = new GpuTexture( { label: 'fish.white', width: 1, height: 1, format: 'rgba8unorm', data: new Uint8Array( [ 255, 255, 255, 255 ] ) } ) );
const gpuOf = ( t ) => ( t && t.isFishTexture ? t.gpu() : white() );

let _dummySchoolTex = null;
export const dummySchoolTex = () => _dummySchoolTex || ( _dummySchoolTex = new GpuTexture( {
	label: 'fish.schoolDummy', width: 1, height: 1, format: 'rgba32float',
	usage: [ 'sample', 'copyDst' ], data: new Float32Array( [ 0, 0, 0, 1 ] ),
} ) );
const gpuSchoolOf = ( t ) => ( t || dummySchoolTex() );

export function createSchoolInstanceTexture( maxCount = 256 ) {
	return new GpuTexture( {
		label: 'fish.schoolInst', width: maxCount, height: 4, format: 'rgba32float',
		usage: [ 'sample', 'copyDst' ], data: new Float32Array( maxCount * 4 * 4 ),
	} );
}

// Seahorse skin maps wrap around the girth (V = repeat) and clamp along the body (U = clamp).
let _wrapV = null;
function samplerFor( tex ) {
	if ( ! tex || tex.wrapT !== RepeatWrapping || ! GPU.device ) return 'anisoClamp';
	return _wrapV || ( _wrapV = GPU.device.createSampler( {
		label: 'fish.wrapV', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear',
		addressModeU: 'clamp-to-edge', addressModeV: 'repeat', maxAnisotropy: 8,
	} ) );
}

// ---------------------------------------------------------------------------------- three-compatible materials
const SIDE = [ 'front', 'back', 'double' ];
function isleOptions( p ) {
	const transparent = !! p.transparent;
	let blending = transparent ? 'normal' : 'none';
	if ( p.blending === CustomBlending && p.blendSrc === OneFactor ) blending = 'premultiplied'; // (ONE, 1 - a): cornea catchlight
	else if ( p.blending === AdditiveBlending ) blending = 'additive';
	const emissive = new Color( p.emissive !== undefined ? p.emissive : 0x000000 ).multiplyScalar( p.emissiveIntensity ?? 1 );
	return {
		name: 'fish',
		color: p.color, opacity: p.opacity ?? 1, roughness: p.roughness ?? 1, metalness: p.metalness ?? 0, emissive,
		side: SIDE[ p.side ?? 0 ], transparent, blending, depthWrite: p.depthWrite ?? true, vertexColors: !! p.vertexColors,
		depthBias: p.polygonOffset ? Math.round( - ( p.polygonOffsetUnits ?? 0 ) * 2 ) : 0,
		depthBiasSlopeScale: p.polygonOffset ? - ( p.polygonOffsetFactor ?? 0 ) : 0,
		lit: false,
		lightingHooks: false,
		// FISH_CAST: keep vivid watercolor hues through near/mid water while fading organically into distant ocean murk.
		defines: { FISH_SOCKET_CUT: 0, FISH_CAST: 1, FISH_LOD: 0, NO_MURK: 0 },
		underwaterLighting: 'none',
		receiveShadows: false,
	};
}

export class MeshStandardMaterial extends Material {
	constructor( p = {} ) {
		super( isleOptions( p ) );
		this.isMeshStandardMaterial = true;
		this.three = p;
		this.map = p.map || null;
		this.normalMap = p.normalMap || null;
		this.roughnessMap = p.roughnessMap || null;
		this.emissiveMap = p.emissiveMap || null;
	}
	dispose() {
		super.dispose();
		const b = this.uniformBlock;
		if ( b && b.buffer ) { b.buffer.destroy(); b.buffer = null; }
	}
}
export class MeshPhysicalMaterial extends MeshStandardMaterial {
	constructor( p = {} ) {
		super( p );
		this.isMeshPhysicalMaterial = true;
	}
}
export class MeshLambertMaterial extends MeshStandardMaterial {
	constructor( p = {} ) {
		super( p );
		this.isMeshLambertMaterial = true;
	}
}
export class ShaderMaterial extends MeshStandardMaterial {
	constructor( p = {} ) {
		super( p );
		this.isShaderMaterial = true;
	}
}
export const MeshBasicMaterial = MeshStandardMaterial;

// Cached uniform-block field descriptor templates (avoids rebuilding spec objects per material)
const FISH_SPECS = [ ...FISH_SHARED, ...FISH_LOCAL, ...PBR_EXTRA ];
const HORSE_SPECS = [ ...HORSE_SHARED, ...HORSE_WC, ...HORSE_LOCAL, ...PBR_EXTRA ];

function swapBlock( mat, structName, specs ) {
	const old = mat.uniforms;
	const fields = {
		color: [ 'vec3f', old.color.value ], opacity: [ 'f32', old.opacity.value ], emissive: [ 'vec3f', old.emissive.value ],
		roughness: [ 'f32', old.roughness.value ], metalness: [ 'f32', old.metalness.value ], alphaTest: [ 'f32', old.alphaTest.value ],
	};
	for ( let i = 0; i < specs.length; i ++ ) fields[ specs[ i ][ 0 ] ] = specs[ i ][ 1 ];
	mat.uniformBlock = new UniformBlock( structName, fields, { label: structName } );
	mat.uniforms = mat.uniformBlock.fields;
	return mat.uniforms;
}

function physical( mat ) {
	const p = mat.three || {}, f = mat.uniforms;
	const ior = p.ior ?? 1.5, f0 = Math.pow( ( ior - 1 ) / ( ior + 1 ), 2 ) / 0.04;
	f.pCoat.value = new Vector4( p.clearcoat ?? 0, p.clearcoatRoughness ?? 0, p.iridescence ?? 0, p.iridescenceIOR ?? 1.3 );
	f.pFilm.value = new Vector4( p.iridescenceThicknessMinimum ?? 100, p.iridescenceThicknessMaximum ?? 400, ( p.specularIntensity ?? 1 ) * f0, mat.map ? 1 : 0 );
	const sheen = new Color( p.sheenColor !== undefined ? p.sheenColor : 0x000000 ).multiplyScalar( p.sheen ?? 0 );
	// pSheen.w stores this material's LOD slot index (0 = near, 1 = mid, 2 = far) so LODs share one GPU pipeline
	f.pSheen.value = new Vector4( sheen.r, sheen.g, sheen.b, 0 );
}

// Shared lightweight WGSL modules (no heavy PBR / lighting hooks!)
const filmModule = new ShaderModule( { name: 'fishWcCore', deps: [ commonModule, surfaceModule ], code: FILM_FUNCS } );
const fishVertModule = new ShaderModule( { name: 'fishVert', deps: [ filmModule ], code: FISH_VERT_FUNCS } );
const fishModule = new ShaderModule( { name: 'fishWcIntegument', deps: [ fishVertModule ], code: FISH_FUNCS } );
const fishEyeModule = new ShaderModule( { name: 'fishWcEye', deps: [ fishVertModule ], code: FISH_EYE_FUNCS } );

const FISH_ATTRIBUTES = { aJaw: 'f32', aFlap: 'f32', aSide: 'f32', aGill: 'f32', aPlastic: 'vec4f', aFin: 'vec4f', aEye: 'vec4f', aAnc: 'vec4f', aAncPl: 'vec4f', aAncW: 'f32' };
const FISH_VARYINGS = { vFinA: 'vec4f', vEye: 'vec4f', vEyeO: 'vec4f', vBind: 'vec4f', vInstCov: 'f32' };
const HORSE_ATTRIBUTES = { aSway: 'vec4f', aFq: 'f32', aHead: 'f32', aGlow: 'f32', aFuv: 'vec2f', aTip: 'vec4f', aMorphP: 'vec3f', aMorphN: 'vec3f' };
const HORSE_VARYINGS = { vHorse: 'vec4f', vTip: 'vec4f', vHLocal: 'vec4f' };

// Canonical attribute layout order so every species generates the exact same WebGPU vertex buffer layout key.
const CANONICAL_ORDER = [
	'position', 'normal', 'uv', 'color',
	'aJaw', 'aFlap', 'aSide', 'aGill', 'aPlastic', 'aFin', 'aEye', 'aAnc', 'aAncPl', 'aAncW',
	'aSway', 'aFq', 'aHead', 'aGlow', 'aFuv', 'aTip', 'aMorphP', 'aMorphN',
];
const CANONICAL_RANK = new Map( CANONICAL_ORDER.map( ( n, i ) => [ n, i ] ) );

function setProg( mat, key ) {
	mat.programKey = key;
	mat.programId = PROG_ID[ key ] || 9099;
	mat.name = key;
}

function bindFish( mat, u ) {
	mat.bindings = {
		map: { texture: () => gpuOf( mat.map ) },
		uPaperTex: { texture: () => gpuOf( u.uPaperTex ? u.uPaperTex.value : null ) },
		uPairMap: { texture: () => gpuOf( u.uPairMap ? u.uPairMap.value : null ) },
		uSchoolTex: { texture: () => gpuSchoolOf( mat.schoolTex ), sampleType: 'unfilterable-float' },
		fishSmp: { sampler: samplerFor( mat.map ) },
	};
	mat.fishTextures = () => [ mat.map, u.uPaperTex && u.uPaperTex.value, u.uPairMap && u.uPairMap.value ];
}

function bindFishLean( mat, u ) {
	mat.bindings = {
		uPairMap: { texture: () => gpuOf( u.uPairMap ? u.uPairMap.value : null ) },
		uSchoolTex: { texture: () => gpuSchoolOf( mat.schoolTex ), sampleType: 'unfilterable-float' },
		fishSmp: { sampler: 'anisoClamp' },
	};
	mat.fishTextures = () => [ u.uPairMap && u.uPairMap.value ];
}

function bindHorse( mat, fu ) {
	mat.bindings = {
		map: { texture: () => gpuOf( mat.map ) },
		emissiveMap: { texture: () => gpuOf( mat.emissiveMap ) },
		uPaperTex: { texture: () => gpuOf( fu && fu.uPaperTex ? fu.uPaperTex.value : null ) },
		uSchoolTex: { texture: () => gpuSchoolOf( mat.schoolTex ), sampleType: 'unfilterable-float' },
		fishSmp: { sampler: samplerFor( mat.map || mat.emissiveMap ) },
	};
	mat.fishTextures = () => [ mat.map, mat.emissiveMap, fu && fu.uPaperTex && fu.uPaperTex.value ];
}

function bindHorseInk( mat ) {
	mat.bindings = {
		uSchoolTex: { texture: () => gpuSchoolOf( mat.schoolTex ), sampleType: 'unfilterable-float' },
	};
	mat.fishTextures = () => [];
}

// engine/shader.ts patchMaterial()
export function configureFishMaterial( mat, u, fu, opt = {} ) {
	const f = swapBlock( mat, 'FishParams', FISH_SPECS );
	for ( const [ name ] of FISH_SHARED ) if ( u[ name ] ) f[ name ] = u[ name ];
	if ( fu ) for ( const [ name ] of FISH_LOCAL ) if ( fu[ name ] ) f[ name ] = fu[ name ];
	physical( mat );
	const role = opt.role || ( fu && fu.fIsGlass && fu.fIsGlass.value > 0.5 ? 'glass' : fu && fu.fIsEye && fu.fIsEye.value > 0.5 ? 'eye' : 'wc' );
	const cutSockets = !! opt.cutSockets;
	mat.fishKind = 'fish';
	mat.fishRole = role;
	mat.fishU = u;
	mat.fishFu = fu;
	mat.fishOpt = { cutSockets, role };
	mat.attributes = FISH_ATTRIBUTES;
	mat.varyings = FISH_VARYINGS;
	mat.lit = false;
	mat.lightingHooks = false;
	mat.receiveShadows = false;
	mat.underwaterLighting = 'none';
	mat.output = FISH_OUTPUT;
	mat.defines.FISH_SOCKET_CUT = cutSockets ? 1 : 0;
	mat.defines.FISH_CAST = 1;
	mat.defines.FISH_LOD = 0;
	mat.defines.NO_MURK = mat.defines.NO_MURK || 0;

	if ( role === 'glass' ) {
		mat.modules = [ fishVertModule ];
		mat.vertex = FISH_VERTEX;
		mat.surface = FISH_GLASS_SURFACE;
		setProg( mat, 'wc-fish-glass' );
		bindFishLean( mat, u );
	} else if ( role === 'eye' ) {
		mat.modules = [ fishEyeModule ];
		mat.vertex = FISH_VERTEX;
		mat.surface = FISH_EYE_SURFACE;
		setProg( mat, 'wc-fish-eye' );
		bindFishLean( mat, u );
	} else if ( role === 'ink' ) {
		mat.modules = [ fishVertModule ];
		mat.vertex = FISH_INK_VERTEX;
		mat.surface = FISH_INK_SURFACE;
		mat.side = 'back';
		mat.transparent = false;
		mat.blending = 'none';
		mat.depthWrite = true;
		setProg( mat, cutSockets ? 'wc-fish-ink-cut' : 'wc-fish-ink' );
		bindFishLean( mat, u );
	} else {
		mat.modules = [ fishModule ];
		mat.vertex = FISH_VERTEX;
		mat.surface = FISH_SURFACE;
		setProg( mat, cutSockets ? 'wc-fish-cut' : 'wc-fish' );
		bindFish( mat, u );
	}
	mat.needsUpdate = true;
	return mat;
}

// engine/shader.ts makeInkMaterial() — calligraphic dip-pen inverted-hull silhouette
export function configureFishInkMaterial( mat, u, opt = {} ) {
	const cutSockets = opt.cutSockets !== false;
	mat.three = { ...( mat.three || {} ), side: 1, transparent: false, depthWrite: true };
	return configureFishMaterial( mat, u, {}, { cutSockets, role: 'ink' } );
}

// engine/seahorse.ts patch()
export function configureHorseMaterial( mat, U, fu, o = {} ) {
	const f = swapBlock( mat, 'HorseParams', HORSE_SPECS );
	for ( const [ name ] of HORSE_SHARED ) if ( U && U[ name ] ) f[ name ] = U[ name ];
	for ( const [ name ] of HORSE_WC ) if ( fu && fu[ name ] ) f[ name ] = fu[ name ];
	f.hOpt.value = new Vector4( o.tip ? 1 : 0, o.leaf ? 1 : 0, o.dermal ?? 0, o.fin ?? 0 );
	f.hGlow.value = new Vector4( o.sss ?? 0, o.glow ?? 0, o.eye ? 1 : 0, 0 );
	f.hMaps.value = new Vector4( mat.map ? 1 : 0, 0, 0, mat.emissiveMap ? 1 : 0 );
	physical( mat );
	const isInk = !! o.ink;
	mat.fishKind = 'horse';
	mat.fishRole = isInk ? 'ink' : ( o.eye ? 'eye' : 'wc' );
	mat.horseU = U;
	mat.fishU = fu;
	mat.horseOpt = {
		tip: !! o.tip, leaf: !! o.leaf, dermal: o.dermal ?? 0,
		fin: o.fin ?? 0, sss: o.sss ?? 0, glow: o.glow ?? 0,
		eye: !! o.eye, ink: isInk,
	};
	mat.modules = [ filmModule ];
	mat.attributes = HORSE_ATTRIBUTES;
	mat.varyings = HORSE_VARYINGS;
	mat.lit = false;
	mat.lightingHooks = false;
	mat.receiveShadows = false;
	mat.underwaterLighting = 'none';
	mat.output = '';
	mat.defines.FISH_CAST = 1;
	mat.defines.NO_MURK = mat.defines.NO_MURK || 0;
	if ( isInk ) {
		mat.vertex = HORSE_INK_VERTEX;
		mat.surface = HORSE_INK_SURFACE;
		mat.side = 'back';
		mat.transparent = false;
		mat.blending = 'none';
		mat.depthWrite = true;
		bindHorseInk( mat );
		setProg( mat, 'wc-horse-ink' );
	} else {
		mat.vertex = HORSE_VERTEX;
		mat.surface = HORSE_SURFACE;
		bindHorse( mat, fu );
		setProg( mat, 'wc-horse' );
	}
	mat.needsUpdate = true;
	return mat;
}

export function configureHorseInkMaterial( mat, U, fu ) {
	mat.three = { ...( mat.three || {} ), side: 1, transparent: false, depthWrite: true };
	return configureHorseMaterial( mat, U, fu, { ink: true } );
}

// ---------------------------------------------------------------------------------- cloning individuals (zero GPU rebuild)
const copyValue = ( v ) => ( Array.isArray( v ) ? v.map( copyValue ) : v && typeof v === 'object' && v.clone && ! v.isFishTexture ? v.clone() : v );

export function cloneFishUniforms( u ) {
	const out = {};
	for ( const k in u ) out[ k ] = { value: copyValue( u[ k ].value ) };
	return out;
}

export function cloneFishMaterial( mat, u ) {
	const m = mat.clone();
	m.uniformBlock.structName = mat.uniformBlock.structName;
	m.programKey = mat.programKey;
	m.programId = mat.programId;
	m.lightingHooks = false;
	m.lit = false;
	m.fishKind = mat.fishKind;
	m.fishRole = mat.fishRole;
	m.fishFu = mat.fishFu;
	m.fishOpt = mat.fishOpt;
	m.fishU = u;
	for ( const [ name ] of FISH_SHARED ) if ( u[ name ] ) m.uniforms[ name ] = u[ name ];
	if ( mat.fishRole === 'eye' || mat.fishRole === 'glass' || mat.fishRole === 'ink' ) bindFishLean( m, u );
	else bindFish( m, u );
	return m;
}

export function cloneHorseMaterial( mat, U, fu ) {
	const m = mat.clone();
	m.uniformBlock.structName = mat.uniformBlock.structName;
	m.programKey = mat.programKey;
	m.programId = mat.programId;
	m.lightingHooks = false;
	m.lit = false;
	m.fishKind = 'horse';
	m.fishRole = mat.fishRole;
	m.horseU = U;
	m.fishU = fu;
	m.horseOpt = mat.horseOpt;
	for ( const [ name ] of HORSE_SHARED ) if ( U && U[ name ] ) m.uniforms[ name ] = U[ name ];
	for ( const [ name ] of HORSE_WC ) if ( fu && fu[ name ] ) m.uniforms[ name ] = fu[ name ];
	if ( m.uniforms.uMorph ) m.uniforms.uMorph = { value: 0 };
	if ( mat.fishRole === 'ink' ) {
		bindHorseInk( m );
	} else {
		bindHorse( m, fu );
	}
	return m;
}

export function cloneSchoolMaterial( mat, u, schoolTex, lodLevel = 0 ) {
	let m;
	if ( mat.fishKind === 'horse' ) {
		m = cloneHorseMaterial( mat, mat.horseU, u );
	} else if ( lodLevel > 0 ) {
		m = makeLodMaterial( mat, lodLevel );
		m.fishU = u;
		for ( const [ name ] of FISH_SHARED ) if ( u[ name ] ) m.uniforms[ name ] = u[ name ];
		if ( m.fishRole === 'eye' || m.fishRole === 'glass' || m.fishRole === 'ink' ) bindFishLean( m, u );
		else bindFish( m, u );
	} else {
		m = cloneFishMaterial( mat, u );
	}
	m.schoolTex = schoolTex;
	m.needsUpdate = true;
	return m;
}

// ---------------------------------------------------------------------------------- canonical vertex interleaving
const packed = new WeakSet();
export function markPacked( g ) { packed.add( g ); }

export function interleave( g ) {
	if ( packed.has( g ) ) return;
	packed.add( g );
	const morph = g.morphAttributes || {};
	if ( morph.position && morph.position[ 0 ] ) {
		g.setAttribute( 'aMorphP', morph.position[ 0 ] );
		if ( morph.normal && morph.normal[ 0 ] ) g.setAttribute( 'aMorphN', morph.normal[ 0 ] );
	}
	// Normalize attribute presence so ALL fish meshes share stride 144 and ALL seahorse meshes share stride 128
	// (eliminates vertex-layout pipeline fragmentation across all 103+ species and procedural specimens).
	const nv = g.attributes.position.count;
	const isHorse = !! g.attributes.aSway;
	const isFish = !! g.attributes.aPlastic;
	if ( ( isFish || isHorse ) && ! g.attributes.color ) {
		const c = new Float32Array( nv * 3 );
		c.fill( 1 );
		g.setAttribute( 'color', new BufferAttribute( c, 3 ) );
	}
	if ( isHorse ) {
		if ( ! g.attributes.uv ) g.setAttribute( 'uv', new BufferAttribute( new Float32Array( nv * 2 ), 2 ) );
		if ( ! g.attributes.aTip ) g.setAttribute( 'aTip', new BufferAttribute( new Float32Array( nv * 4 ), 4 ) );
		if ( ! g.attributes.aMorphP ) g.setAttribute( 'aMorphP', g.attributes.position );
		if ( ! g.attributes.aMorphN ) g.setAttribute( 'aMorphN', g.attributes.normal || new BufferAttribute( new Float32Array( nv * 3 ), 3 ) );
	}
	const names = Object.keys( g.attributes ).sort( ( a, b ) => {
		const ra = CANONICAL_RANK.has( a ) ? CANONICAL_RANK.get( a ) : 999;
		const rb = CANONICAL_RANK.has( b ) ? CANONICAL_RANK.get( b ) : 999;
		return ra - rb || ( a < b ? - 1 : a > b ? 1 : 0 );
	} );
	const n = g.attributes.position.count, offs = {};
	let stride = 0;
	for ( let i = 0; i < names.length; i ++ ) {
		const k = names[ i ];
		offs[ k ] = stride;
		stride += g.attributes[ k ].itemSize;
	}
	const arr = new Float32Array( n * stride );
	for ( let ki = 0; ki < names.length; ki ++ ) {
		const k = names[ ki ], a = g.attributes[ k ], s = a.itemSize, src = a.array, off = offs[ k ];
		const div = a.normalized ? ( src instanceof Uint8Array ? 255 : src instanceof Uint16Array ? 65535 : 1 ) : 1;
		const m = Math.min( n, a.count );
		if ( div === 1 ) {
			for ( let i = 0; i < m; i ++ ) {
				const dBase = i * stride + off, sBase = i * s;
				for ( let c = 0; c < s; c ++ ) arr[ dBase + c ] = src[ sBase + c ];
			}
		} else {
			const inv = 1 / div;
			for ( let i = 0; i < m; i ++ ) {
				const dBase = i * stride + off, sBase = i * s;
				for ( let c = 0; c < s; c ++ ) arr[ dBase + c ] = src[ sBase + c ] * inv;
			}
		}
	}
	const buffer = new InterleavedBuffer( arr, stride );
	buffer.sharedGPU = true;
	for ( let i = 0; i < names.length; i ++ ) {
		const k = names[ i ];
		g.setAttribute( k, new InterleavedBufferAttribute( buffer, g.attributes[ k ].itemSize, offs[ k ] ) );
	}
}

// LOD material for a farther detail set of the same individual (shares the exact same GPURenderPipeline as LOD 0
// for ink/eye/glass/mid-LOD by storing the LOD slot index in uniform pSheen.w!).
export function makeLodMaterial( mat, level ) {
	if ( mat.fishKind !== 'fish' ) return mat;
	const m = cloneFishMaterial( mat, mat.fishU );
	const sh = m.uniforms.pSheen.value;
	m.uniforms.pSheen = { value: new Vector4( sh.x, sh.y, sh.z, level ) };
	m.fishLodLevel = level;
	if ( level >= 2 && mat.fishRole === 'wc' ) {
		m.surface = FISH_SURFACE_LITE;
		m.defines.FISH_SOCKET_CUT = 0;
		m.defines.FISH_LOD = 2;
		setProg( m, 'wc-fish-lite' );
	}
	m.needsUpdate = true;
	return m;
}

export const materialsOf = ( mesh ) => ( Array.isArray( mesh.material ) ? mesh.material : [ mesh.material ] );

// Ensure calibrated guanine silver & structural thin-film iridescence reach skin shaders on both fresh builds
// and cached IndexedDB records baked before iridescence forwarding was added.
export function applySpeciesShine( group, sp ) {
	if ( ! group || ! sp || ! sp.color || sp.horse ) return;
	const iri = Math.max( 0, Math.min( 1, sp.color.iri ?? 0 ) );
	const metal = Math.max( 0, Math.min( 1, sp.color.metal ?? 0.08 ) );
	const wantSilver = Math.max( 0, Math.min( 1, metal * 1.55 + iri * 0.62 ) );
	if ( iri < 0.08 && wantSilver < 0.14 ) return;
	group.traverse( ( o ) => {
		if ( ! o.isMesh ) return;
		for ( const m of materialsOf( o ) ) {
			if ( m.fishKind !== 'fish' || m.fishRole !== 'wc' || ! m.uniforms ) continue;
			const isSkin = m.uniforms.fIsSkin && m.uniforms.fIsSkin.value > 0.5;
			if ( ! isSkin ) continue;
			if ( m.uniforms.sSilver && m.uniforms.sSilver.value < wantSilver ) {
				m.uniforms.sSilver = { value: wantSilver };
				if ( m.fishFu ) m.fishFu.sSilver = m.uniforms.sSilver;
			}
			if ( m.uniforms.pCoat && m.uniforms.pCoat.value && m.uniforms.pCoat.value.z < iri ) {
				m.uniforms.pCoat.value.z = iri;
			}
		}
	} );
}

const IMP_SPECS = [
	[ 'uImpDim', 'vec4f' ],   // (sx, sy, sz, fade)
	[ 'uImpWave', 'vec4f' ],  // (freq, waveNum, isRay, amp)
	[ 'uImpTop', 'vec3f' ],   // dorsal pigment (linear)
	[ 'uImpSide', 'vec3f' ],  // flank pigment (linear)
	[ 'uImpBelly', 'vec3f' ], // ventral pigment (linear)
	[ 'uImpShine', 'vec4f' ], // (silver, iridescence, 0, 0)
];

// Single-pipeline GPU-instanced streaming placeholder material (swaps cleanly to the real fish mesh once baked).
export function createImposterMaterial( {
