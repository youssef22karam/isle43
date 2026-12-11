// `three`, as the fish watercolor engine (engine/*.ts, gen/*.ts, data/*.ts) imports it:
// the isle engine's three-compatible math, scene graph and geometry, plus the materials and textures of
// FishMaterial.js. No three.js is bundled; three.d.ts beside this file only lends the sources their types.
export * from '../engine/index.js';
export { Material } from '../engine/render/Material.js';
import { Mesh as IsleMesh } from '../engine/scene/Mesh.js';
export {
	MeshPhysicalMaterial, MeshStandardMaterial, MeshLambertMaterial, MeshBasicMaterial, ShaderMaterial,
	Texture, DataTexture, CanvasTexture,
	NearestFilter, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping, RGBAFormat,
	NormalBlending, AdditiveBlending, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor,
} from './FishMaterial.js';
// three's Mesh with one morph target (the seahorse's second posture): the influence reaches the shader as the
// material's uMorph uniform, read from the mesh just before it is drawn.
export class Mesh extends IsleMesh {
	constructor( geometry, material ) {
		super( geometry, material );
		const morph = geometry && geometry.morphAttributes && geometry.morphAttributes.position;
		if ( morph && morph.length ) {
			this.morphTargetInfluences = [ 0 ];
			this.onBeforeRender = () => {
				const w = this.morphTargetInfluences[ 0 ];
				const mats = Array.isArray( this.material ) ? this.material : [ this.material ];
				for ( let i = 0; i < mats.length; i ++ ) {
					const m = mats[ i ];
					if ( m && m.uniforms && m.uniforms.uMorph ) m.uniforms.uMorph.value = w;
				}
			};
		}
	}
}
