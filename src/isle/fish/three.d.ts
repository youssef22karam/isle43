// Self-contained types for the isle WebGPU engine's three-compatible fish shim (no external three package).
export type ColorRepresentation = string | number | Color;
export type Side = number;
export type Blending = number;
export type Wrapping = number;
export type TextureFilter = number;
export interface IUniform<T = any> { value: T; }

export class Vector2 {
	x: number; y: number;
	constructor(x?: number, y?: number);
	set(x: number, y: number): this;
	copy(v: Vector2): this;
	clone(): Vector2;
	add(v: Vector2): this;
	sub(v: Vector2): this;
	multiplyScalar(s: number): this;
	length(): number;
	normalize(): this;
	[key: string]: any;
}

export class Vector3 {
	x: number; y: number; z: number;
	constructor(x?: number, y?: number, z?: number);
	set(x: number, y: number, z: number): this;
	setScalar(s: number): this;
	copy(v: Vector3): this;
	clone(): Vector3;
	add(v: Vector3): this;
	addScaledVector(v: Vector3, s: number): this;
	sub(v: Vector3): this;
	subVectors(a: Vector3, b: Vector3): this;
	addVectors(a: Vector3, b: Vector3): this;
	multiplyScalar(s: number): this;
	divideScalar(s: number): this;
	dot(v: Vector3): number;
	cross(v: Vector3): this;
	crossVectors(a: Vector3, b: Vector3): this;
	length(): number;
	lengthSq(): number;
	distanceTo(v: Vector3): number;
	normalize(): this;
	lerp(v: Vector3, alpha: number): this;
	lerpVectors(v1: Vector3, v2: Vector3, alpha: number): this;
	applyAxisAngle(axis: Vector3, angle: number): this;
	applyMatrix4(m: Matrix4): this;
	applyQuaternion(q: Quaternion): this;
	fromBufferAttribute(attr: BufferAttribute, index: number): this;
	[key: string]: any;
}

export class Vector4 {
	x: number; y: number; z: number; w: number;
	constructor(x?: number, y?: number, z?: number, w?: number);
	set(x: number, y: number, z: number, w: number): this;
	copy(v: Vector4): this;
	clone(): Vector4;
	[key: string]: any;
}

export class Quaternion {
	x: number; y: number; z: number; w: number;
	constructor(x?: number, y?: number, z?: number, w?: number);
	set(x: number, y: number, z: number, w: number): this;
	copy(q: Quaternion): this;
	clone(): Quaternion;
	setFromAxisAngle(axis: Vector3, angle: number): this;
	setFromUnitVectors(vFrom: Vector3, vTo: Vector3): this;
	setFromEuler(euler: Euler): this;
	multiply(q: Quaternion): this;
	premultiply(q: Quaternion): this;
	slerp(qb: Quaternion, t: number): this;
	normalize(): this;
	[key: string]: any;
}

export class Euler {
	x: number; y: number; z: number; order: string;
	constructor(x?: number, y?: number, z?: number, order?: string);
	set(x: number, y: number, z: number, order?: string): this;
	[key: string]: any;
}

export class Matrix3 {
	elements: number[];
	constructor();
	[key: string]: any;
}

export class Matrix4 {
	elements: number[];
	constructor();
	identity(): this;
	copy(m: Matrix4): this;
	clone(): Matrix4;
	makeRotationFromQuaternion(q: Quaternion): this;
	makeTranslation(x: number, y: number, z: number): this;
	makeScale(x: number, y: number, z: number): this;
	compose(position: Vector3, quaternion: Quaternion, scale: Vector3): this;
	multiply(m: Matrix4): this;
	premultiply(m: Matrix4): this;
	invert(): this;
	[key: string]: any;
}

export class Color {
	r: number; g: number; b: number;
	constructor(r?: ColorRepresentation, g?: number, b?: number);
	set(color: ColorRepresentation): this;
	setRGB(r: number, g: number, b: number, colorSpace?: string): this;
	setHSL(h: number, s: number, l: number, colorSpace?: string): this;
	copy(c: Color): this;
	clone(): Color;
	lerp(c: Color, alpha: number): this;
	multiplyScalar(s: number): this;
	getHexString(colorSpace?: string): string;
	[key: string]: any;
}

export class Box3 {
	min: Vector3; max: Vector3;
	constructor(min?: Vector3, max?: Vector3);
	setFromObject(object: Object3D): this;
	getSize(target: Vector3): Vector3;
	getCenter(target: Vector3): Vector3;
	expandByPoint(point: Vector3): this;
	[key: string]: any;
}

export class Sphere {
	center: Vector3; radius: number;
	constructor(center?: Vector3, radius?: number);
	[key: string]: any;
}

export class CatmullRomCurve3 {
	constructor(points?: Vector3[], closed?: boolean, curveType?: string, tension?: number);
	getPoint(t: number, optionalTarget?: Vector3): Vector3;
	getPointAt(u: number, optionalTarget?: Vector3): Vector3;
	getTangent(t: number, optionalTarget?: Vector3): Vector3;
	[key: string]: any;
}

export class BufferAttribute {
	array: ArrayLike<number> & { [index: number]: number };
	itemSize: number;
	count: number;
	normalized: boolean;
	needsUpdate: boolean;
	constructor(array: ArrayLike<number>, itemSize: number, normalized?: boolean);
	getX(index: number): number;
	getY(index: number): number;
	getZ(index: number): number;
	getW(index: number): number;
	setX(index: number, x: number): this;
	setY(index: number, y: number): this;
	setZ(index: number, z: number): this;
	setW(index: number, w: number): this;
	setXY(index: number, x: number, y: number): this;
	setXYZ(index: number, x: number, y: number, z: number): this;
	setXYZW(index: number, x: number, y: number, z: number, w: number): this;
	clone(): BufferAttribute;
	[key: string]: any;
}
export class Float32BufferAttribute extends BufferAttribute {
	constructor(array: ArrayLike<number> | number, itemSize: number, normalized?: boolean);
}
export class Uint16BufferAttribute extends BufferAttribute {
	constructor(array: ArrayLike<number> | number, itemSize: number, normalized?: boolean);
}
export class Uint32BufferAttribute extends BufferAttribute {
	constructor(array: ArrayLike<number> | number, itemSize: number, normalized?: boolean);
}

export class BufferGeometry {
	attributes: Record<string, BufferAttribute>;
	morphAttributes: { position?: BufferAttribute[]; normal?: BufferAttribute[]; [key: string]: BufferAttribute[] | undefined };
	index: BufferAttribute | null;
	boundingSphere: Sphere | null;
	boundingBox: Box3 | null;
	userData: Record<string, any>;
	constructor();
	setAttribute(name: string, attribute: BufferAttribute): this;
	getAttribute(name: string): BufferAttribute;
	deleteAttribute(name: string): this;
	setIndex(index: BufferAttribute | number[] | null): this;
	getIndex(): BufferAttribute | null;
	computeVertexNormals(): void;
	computeBoundingBox(): void;
	computeBoundingSphere(): void;
	translate(x: number, y: number, z: number): this;
	rotateX(angle: number): this;
	rotateY(angle: number): this;
	rotateZ(angle: number): this;
	scale(x: number, y: number, z: number): this;
	applyMatrix4(matrix: Matrix4): this;
	clone(): BufferGeometry;
	dispose(): void;
	[key: string]: any;
}
export class SphereGeometry extends BufferGeometry {
	constructor(radius?: number, widthSegments?: number, heightSegments?: number, phiStart?: number, phiLength?: number, thetaStart?: number, thetaLength?: number);
}
export class CylinderGeometry extends BufferGeometry {
	constructor(radiusTop?: number, radiusBottom?: number, height?: number, radialSegments?: number, heightSegments?: number, openEnded?: boolean);
}
export class PlaneGeometry extends BufferGeometry {
	constructor(width?: number, height?: number, widthSegments?: number, heightSegments?: number);
}
export class TubeGeometry extends BufferGeometry {
	constructor(path?: any, tubularSegments?: number, radius?: number, radialSegments?: number, closed?: boolean);
}
export class IcosahedronGeometry extends BufferGeometry {
	constructor(radius?: number, detail?: number);
}
export class ConeGeometry extends BufferGeometry {
	constructor(radius?: number, height?: number, radialSegments?: number, heightSegments?: number, openEnded?: boolean, thetaStart?: number, thetaLength?: number);
}
export class BoxGeometry extends BufferGeometry {
	constructor(width?: number, height?: number, depth?: number, widthSegments?: number, heightSegments?: number, depthSegments?: number);
}

export class Texture {
	image: any;
	colorSpace: string;
	wrapS: number;
	wrapT: number;
	magFilter: number;
	minFilter: number;
	generateMipmaps: boolean;
	anisotropy: number;
	flipY: boolean;
	needsUpdate: boolean;
	shared?: boolean;
	sharedId?: string;
	constructor(image?: any);
	dispose(): void;
	[key: string]: any;
}
export class DataTexture extends Texture {
	constructor(data?: any, width?: number, height?: number, format?: number, type?: number);
}
export class CanvasTexture extends Texture {
	constructor(canvas?: any);
}

export interface MaterialParameters { [key: string]: any; }
export interface MeshPhysicalMaterialParameters extends MaterialParameters {}
export interface MeshStandardMaterialParameters extends MaterialParameters {}
export interface MeshLambertMaterialParameters extends MaterialParameters {}
export interface MeshBasicMaterialParameters extends MaterialParameters {}

export class Material {
	id: number;
	name: string;
	side: any;
	transparent: boolean;
	opacity: number;
	depthWrite: boolean;
	depthTest: boolean;
	alphaTest: number;
	vertexColors: boolean;
	polygonOffset: boolean;
	polygonOffsetFactor: number;
	polygonOffsetUnits: number;
	blending: any;
	needsUpdate: boolean;
	userData: Record<string, any>;
	uniforms: Record<string, any>;
	defines: Record<string, any>;
	constructor(params?: MaterialParameters);
	dispose(): void;
	clone(): this;
	[key: string]: any;
}
export class MeshPhysicalMaterial extends Material {
	color: Color;
	map: Texture | null;
	emissive: Color;
	emissiveMap: Texture | null;
	emissiveIntensity: number;
	roughness: number;
	metalness: number;
	constructor(params?: MeshPhysicalMaterialParameters);
}
export class MeshStandardMaterial extends MeshPhysicalMaterial {
	constructor(params?: MeshStandardMaterialParameters);
}
export class MeshLambertMaterial extends MeshPhysicalMaterial {
	constructor(params?: MeshLambertMaterialParameters);
}
export class MeshBasicMaterial extends MeshPhysicalMaterial {
	constructor(params?: MeshBasicMaterialParameters);
}
export class ShaderMaterial extends Material {
	constructor(params?: MaterialParameters);
}

export class Object3D {
	name: string;
	position: Vector3;
	rotation: Euler;
	quaternion: Quaternion;
	scale: Vector3;
	matrix: Matrix4;
	matrixWorld: Matrix4;
	children: Object3D[];
	parent: Object3D | null;
	visible: boolean;
	renderOrder: number;
	frustumCulled: boolean;
	castShadow: boolean;
	receiveShadow: boolean;
	userData: Record<string, any>;
	layers: any;
	constructor();
	add(...object: Object3D[]): this;
	remove(...object: Object3D[]): this;
	traverse(callback: (object: any) => void): void;
	updateMatrix(): void;
	updateMatrixWorld(force?: boolean): void;
	lookAt(x: number | Vector3, y?: number, z?: number): void;
	[key: string]: any;
}
export class Group extends Object3D {
	isGroup: boolean;
}
export class Mesh extends Object3D {
	isMesh: boolean;
	geometry: BufferGeometry;
	material: Material | Material[];
	morphTargetInfluences?: number[];
	instanceCount?: number;
	constructor(geometry?: BufferGeometry, material?: Material | Material[]);
}

export const FrontSide: number;
export const BackSide: number;
export const DoubleSide: number;
export const SRGBColorSpace: string;
export const LinearSRGBColorSpace: string;
export const NoColorSpace: string;
export const NearestFilter: number;
export const LinearFilter: number;
export const LinearMipmapLinearFilter: number;
export const RepeatWrapping: number;
export const ClampToEdgeWrapping: number;
export const RGBAFormat: number;
export const NormalBlending: number;
export const AdditiveBlending: number;
export const CustomBlending: number;
export const AddEquation: number;
export const OneFactor: number;
export const OneMinusSrcAlphaFactor: number;
export const MathUtils: {
	clamp(value: number, min: number, max: number): number;
	lerp(x: number, y: number, t: number): number;
	smoothstep(x: number, min: number, max: number): number;
	degToRad(degrees: number): number;
	radToDeg(radians: number): number;
	[key: string]: any;
};
export function mergeGeometries(geometries: BufferGeometry[], useGroups?: boolean): BufferGeometry;
