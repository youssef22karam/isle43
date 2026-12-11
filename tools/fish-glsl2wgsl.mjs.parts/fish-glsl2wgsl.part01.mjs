// Translates the fishes2 watercolor shader pipeline (tools/fish-shader/shader.original.ts) into
// native WebGPU WGSL hooks for isle's Material system (src/isle/fish/FishWGSL.js), preserving
// isle's dynamic uTurn body kinematics (lateral C-bend, dorsal/ventral arch, steering fins, 2nd
// harmonic muscular wave) and uLod dithered screen-door cross-fades.
//
//   node tools/fish-glsl2wgsl.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FISH_NAMES } from '../src/isle/fish/fishUniforms.js';

const root = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const original = readFileSync( join( root, 'tools/fish-shader/shader.original.ts' ), 'utf8' );
const glsl = ( name ) => {
	const m = new RegExp( 'const ' + name + ' = /\\* glsl \\*/ `([\\s\\S]*?)`;' ).exec( original );
	if ( ! m ) throw new Error( 'no GLSL block ' + name );
	return m[ 1 ].replace( /\/\*[\s\S]*?\*\//g, '' ).replace( /\/\/[^\n]*/g, '' );
};

// ---------------------------------------------------------------------------------- expressions
const T = { float: 'f32', int: 'i32', bool: 'bool', vec2: 'vec2f', vec3: 'vec3f', vec4: 'vec4f', mat2: 'mat2x2f', mat3: 'mat3x3f' };
const CLOSE = { '(': ')', '[': ']', '{': '}' };
function matchClose( s, i ) {
	const open = s[ i ], close = CLOSE[ open ];
	let d = 0;
	for ( let j = i; j < s.length; j ++ ) {
		if ( s[ j ] === open ) d ++;
		else if ( s[ j ] === close && -- d === 0 ) return j;
	}
	throw new Error( 'unbalanced: ' + s.slice( i, i + 80 ) );
}
function splitTop( s, sep ) {
	const out = [];
	let d = 0, last = 0;
	for ( let i = 0; i < s.length; i ++ ) {
		const c = s[ i ];
		if ( c === '(' || c === '[' ) d ++;
		else if ( c === ')' || c === ']' ) d --;
		else if ( c === sep && d === 0 ) { out.push( s.slice( last, i ) ); last = i + 1; }
	}
	out.push( s.slice( last ) );
	return out;
}
function tern( s ) {
	let out = '';
	for ( let i = 0; i < s.length; ) {
		const c = s[ i ];
		if ( c === '(' || c === '[' ) {
			const j = matchClose( s, i );
			out += c + splitTop( s.slice( i + 1, j ), ',' ).map( tern ).join( ',' ) + s[ j ];
			i = j + 1;
		} else { out += c; i ++; }
	}
	let d = 0, q = - 1;
	for ( let i = 0; i < out.length; i ++ ) {
		const c = out[ i ];
		if ( c === '(' || c === '[' ) d ++;
		else if ( c === ')' || c === ']' ) d --;
		else if ( c === '?' && d === 0 ) { q = i; break; }
	}
	if ( q < 0 ) return out;
	let n = 0, col = - 1;
	d = 0;
	for ( let i = q + 1; i < out.length; i ++ ) {
		const c = out[ i ];
		if ( c === '(' || c === '[' ) d ++;
		else if ( c === ')' || c === ']' ) d --;
		else if ( d === 0 && c === '?' ) n ++;
		else if ( d === 0 && c === ':' ) { if ( n === 0 ) { col = i; break; } n --; }
	}
	if ( col < 0 ) throw new Error( 'ternary without a colon: ' + out );
	return `select(${ tern( out.slice( col + 1 ).trim() ) }, ${ tern( out.slice( q + 1, col ).trim() ) }, ${ out.slice( 0, q ).trim() })`;
}
function expr( e ) {
	e = tern( e );
	e = e.replace( /\bvec([234])\s*\(/g, 'vec$1f(' ).replace( /\bmat([234])\s*\(/g, 'mat$1x$1f(' )
		.replace( /\bfloat\s*\(/g, 'f32(' ).replace( /\bint\s*\(/g, 'i32(' )
		.replace( /\bmod\s*\(/g, 'fmod(' ).replace( /\bdFdx\s*\(/g, 'dpdx(' ).replace( /\bdFdy\s*\(/g, 'dpdy(' )
		.replace( /\binversesqrt\s*\(/g, 'inverseSqrt(' )
		.replace( /\btexture2D\s*\(\s*uPaperTex\s*,/g, 'textureSample(uPaperTex, smpLinearRepeat,' )
		.replace( /\btexture2D\s*\(\s*(\w+)\s*,/g, 'textureSample($1, fishSmp,' )
		.replace( /\btextureGrad\s*\(\s*(\w+)\s*,/g, 'textureSampleGrad($1, fishSmp,' );
	e = e.replace( /\batan\s*\(/g, ( m, off, str ) => splitTop( str.slice( off + m.length, matchClose( str, off + m.length - 1 ) ), ',' ).length === 2 ? 'atan2(' : 'atan(' );
	return e.trim();
}

// ---------------------------------------------------------------------------------- statements
function findAssign( s ) {
	let d = 0;
	for ( let i = 0; i < s.length; i ++ ) {
		const c = s[ i ];
		if ( c === '(' || c === '[' ) d ++;
		else if ( c === ')' || c === ']' ) d --;
		else if ( c === '=' && d === 0 ) {
			const p = s[ i - 1 ], n = s[ i + 1 ];
			if ( n === '=' ) { i ++; continue; }
			if ( '<>!='.includes( p ) ) continue;
			if ( '+-*/'.includes( p ) ) return { i: i - 1, op: p + '=' };
			return { i, op: '=' };
		}
	}
	return null;
}
const DECL = /^(?:const\s+)?(float|int|bool|vec[234]|mat[23])\s+([\s\S]+)$/;
function simple( st ) {
	st = st.trim();
	if ( ! st ) return '';
	if ( /^(discard|continue|break|return)$/.test( st ) ) return st + ';';
	let m;
	if ( ( m = /^return\s+([\s\S]+)$/.exec( st ) ) ) return 'return ' + expr( m[ 1 ] ) + ';';
	if ( ( m = DECL.exec( st ) ) ) {
		return splitTop( m[ 2 ], ',' ).map( ( d ) => {
			const k = d.indexOf( '=' );
			const name = ( k < 0 ? d : d.slice( 0, k ) ).trim();
			return k < 0 ? `var ${ name }: ${ T[ m[ 1 ] ] };` : `var ${ name }: ${ T[ m[ 1 ] ] } = ${ expr( d.slice( k + 1 ) ) };`;
		} ).join( ' ' );
	}
	const a = findAssign( st );
	if ( a ) {
		const lhs = st.slice( 0, a.i ).trim(), rhs = expr( st.slice( a.i + a.op.length ) );
		const sw = /^(.*)\.([xyzw]{2,4}|[rgba]{2,4})$/.exec( lhs );
		if ( sw ) {
			const val = a.op === '=' ? rhs : `(${ lhs }) ${ a.op[ 0 ] } (${ rhs })`;
			return `{ let sw_ = ${ val }; ${ sw[ 2 ].split( '' ).map( ( c, i ) => `${ sw[ 1 ] }.${ c } = sw_.${ 'xyzw'[ i ] };` ).join( ' ' ) } }`;
		}
		return `${ expr( lhs ) } ${ a.op } ${ rhs };`;
	}
	return expr( st ) + ';';
}
function statements( s ) {
	let i = 0;
	const out = [];
	const ws = () => { while ( i < s.length && /\s/.test( s[ i ] ) ) i ++; };
	const braced = ( t ) => ( t && t.startsWith( '{' ) ? t : '{ ' + ( t || '' ) + ' }' );
	function one() {
		ws();
		if ( i >= s.length ) return null;
		if ( s[ i ] === '{' ) {
			const j = matchClose( s, i ), inner = statements( s.slice( i + 1, j ) );
			i = j + 1;
			return '{\n' + inner + '\n}';
		}
		const rest = s.slice( i );
		let m;
		if ( ( m = /^if\s*\(/.exec( rest ) ) ) {
			const p = i + m[ 0 ].length - 1, j = matchClose( s, p ), cond = expr( s.slice( p + 1, j ) );
			i = j + 1;
			let r = `if (${ cond }) ${ braced( one() ) }`;
			ws();
			if ( /^else\b/.test( s.slice( i ) ) ) {
				i += 4;
				ws();
				const chained = /^if\s*\(/.test( s.slice( i ) ), e = one();
				r += ' else ' + ( chained ? e : braced( e ) );
			}
			return r;
		}
		if ( ( m = /^for\s*\(/.exec( rest ) ) ) {
			const p = i + m[ 0 ].length - 1, j = matchClose( s, p ), [ a, b, c ] = s.slice( p + 1, j ).split( ';' );
			i = j + 1;
			return `for (${ simple( a ).replace( /;$/, '' ) }; ${ expr( b ) }; ${ c.trim() }) ${ braced( one() ) }`;
		}
		let d = 0, j = i;
		for ( ; j < s.length; j ++ ) {
			const c = s[ j ];
			if ( c === '(' || c === '[' ) d ++;
			else if ( c === ')' || c === ']' ) d --;
			else if ( c === ';' && d === 0 ) break;
		}
		const st = s.slice( i, j );
		i = j + 1;
		return simple( st );
	}
	let t;
	while ( ( t = one() ) !== null ) if ( t ) out.push( t );
	return out.join( '\n' );
}
function declarations( s ) {
	let i = 0;
	const out = [];
	for ( ;; ) {
		while ( i < s.length && /\s/.test( s[ i ] ) ) i ++;
		if ( i >= s.length ) break;
		const rest = s.slice( i );
		let m;
		if ( ( m = /^(uniform|varying|attribute)\b[^;]*;/.exec( rest ) ) || ( m = /^#[^\n]*/.exec( rest ) ) ) { i += m[ 0 ].length; continue; }
		if ( ( m = /^(float|int|bool|vec[234]|mat[23]|void)\s+(\w+)\s*\(/.exec( rest ) ) ) {
			const p = i + m[ 0 ].length - 1, j = matchClose( s, p );
			const params = s.slice( p + 1, j ).trim() ? s.slice( p + 1, j ).split( ',' ).map( ( x ) => x.trim().split( /\s+/ ) ) : [];
			let k = j + 1;
			while ( /\s/.test( s[ k ] ) ) k ++;
			const e = matchClose( s, k );
			let body = statements( s.slice( k + 1, e ) );
			i = e + 1;
			const sig = [], copies = [];
			for ( const prm of params ) {
				if ( prm.length === 3 ) {
					sig.push( `${ prm[ 2 ] }: ptr<function, ${ T[ prm[ 1 ] ] }>` );
					body = body.replace( new RegExp( '\\b' + prm[ 2 ] + '\\b', 'g' ), `(*${ prm[ 2 ] })` );
				} else {
					sig.push( `${ prm[ 1 ] }_: ${ T[ prm[ 0 ] ] }` );
					copies.push( `var ${ prm[ 1 ] } = ${ prm[ 1 ] }_;` );
				}
			}
			out.push( `fn ${ m[ 2 ] }(${ sig.join( ', ' ) })${ m[ 1 ] === 'void' ? '' : ' -> ' + T[ m[ 1 ] ] } {\n${ copies.join( ' ' ) }\n${ body }\n}` );
			continue;
		}
		const j = s.indexOf( ';', i );
		out.push( simple( s.slice( i, j ) ).replace( /\bvar (\w+)/g, 'var<private> $1' ) );
		i = j + 1;
	}
	return out.join( '\n' );
}
const UNI = new RegExp( '(?<![\\w.])(' + FISH_NAMES.join( '|' ) + ')\\b', 'g' );
const uniforms = ( s ) => s.replace( UNI, 'mat.$1' );
const between = ( s, a, b ) => {
	const i = s.indexOf( a );
	const j = b ? s.indexOf( b, i ) : s.length;
	if ( i < 0 || j < 0 ) throw new Error( 'marker not found: ' + ( i < 0 ? a : b ) );
	return [ s.slice( 0, i ), s.slice( i, j ), s.slice( j ) ];
};
const must = ( s, a, b ) => {
	if ( ! s.includes( a ) ) throw new Error( 'expected to find: ' + a );
	return s.split( a ).join( b );
};

// ---------------------------------------------------------------------------------- shared helpers
const FILM_FUNCS = `
fn fmod(a: f32, b: f32) -> f32 { return a - b * floor(a / b); }
// Subtle chromatic pigment concentration preserving clean luminous watercolor hues (no muddy gray!)
fn wcConc(c: vec3f, amount: f32) -> vec3f {
	let cc = max(c, vec3f(0.0008));
	let deeper = pow(cc, vec3f(1.0 + 0.42 * amount)) * (1.0 - 0.24 * amount);
	let lum = dot(deeper, vec3f(0.2126, 0.7152, 0.0722));
	return max(mix(vec3f(lum), deeper, 1.0 + 0.28 * amount), vec3f(0.0));
}
// Refracted underwater sun direction blended with warm botanical overhead sculpting
fn wcKeyDir(fallbackDir: vec3f) -> vec3f {
	let s = frame.sunDir;
	let refr = vec3f(s.x * 0.72, max(0.32, sqrt(max(1.0 - 0.52 * (1.0 - s.y * s.y), 0.0))), s.z * 0.72);
	let w = select(0.55, 0.72, s.y > 0.08);
	return normalize(mix(fallbackDir, normalize(refr), w));
}
// Harmonizes live world sun tint & day/night/depth luminance for ACES filmic presentation
// while keeping watercolor pigments luminous and vivid underwater (never crushed dark).
fn wcWorldTone(worldY: f32, keyCol: vec3f, stageBase: f32) -> vec4f {
#if NO_MURK || STUDIO_LIGHTING
	return vec4f(keyCol * 1.42, 0.14);
#else
	let sunLum = max(dot(frame.sunColor, vec3f(0.2126, 0.7152, 0.0722)), 0.12);
	let sunHue = clamp(frame.sunColor / sunLum, vec3f(0.68, 0.68, 0.65), vec3f(1.32, 1.24, 1.25));
	let nightK = clamp(frame.night, 0.0, 1.0);
	let tint = mix(keyCol, keyCol * sunHue, 0.42 * (1.0 - nightK));
	let depth = max(0.0, frame.seaLevel - worldY);
	// Counteracts UnderwaterPresent's depth gain smoothly so deep fish stay vivid without clipping
	let depthK = mix(1.0, 0.70, clamp(depth / 26.0, 0.0, 1.0));
	let dayK = mix(1.38, 0.46, nightK) * depthK;
	let stDark = clamp(max(stageBase, 0.24 * frame.cameraUnderwater + clamp(depth / 34.0, 0.0, 0.42) + 0.68 * nightK), 0.0, 1.0);
	return vec4f(tint * dayK, stDark);
#endif
}
`;

// ---------------------------------------------------------------------------------- vertex stage
// Keep isle's enhanced dynamic swimming kinematics (uTurn C-bend, dorsal/ventral arch, asymmetric
// pectoral steering, ray wing cupping, 2nd harmonic muscular wave) on top of fishes2's exact VERT_HEAD.
let vertFns = uniforms( declarations( glsl( 'VERT_HEAD' ) ) );
const FISH_VERT_FUNCS = `
// ---- generated by tools/fish-glsl2wgsl.mjs from fishes2 shader.ts
${ vertFns }
`;

const FISH_DEFORM_BODY = `
let aJaw = (*v).aJaw; let aFlap = (*v).aFlap; let aSide = (*v).aSide; let aGill = (*v).aGill;
let aPlastic = (*v).aPlastic; let aFin = (*v).aFin; let aEye = (*v).aEye;
let aAnc = (*v).aAnc; let aAncPl = (*v).aAncPl; let aAncW = (*v).aAncW;
let bindP = (*v).position;
var objectNormal = (*v).normal;
var fishP = (*v).position;
var vEyeO = vec3f(0.0, 0.0, 1.0);
var vOpenF = 0.0;
var openF: f32 = clamp(mat.uGape / max(mat.uMaxGape, 0.05), 0.0, 1.0);
vOpenF = openF;
if (mat.eRot.x > 0.5) {
	var gz: vec3f = select(mat.uGazeL, mat.uGazeR, aEye.w > 0.0);
	var yaw: f32 = atan2(gz.x, max(gz.z, 1e-3)) * mat.eRot.y;
	var pit: f32 = asin(clamp(gz.y, -1.0, 1.0)) * mat.eRot.y;
	var kY: vec3f = mat.eAy * mat.eRot.z; var kX: vec3f = mat.eAx * mat.eRot.z;
	var dE: vec3f = fishRot(fishRot(fishP - mat.eC, kY, yaw), kX, -pit);
	objectNormal = fishRot(fishRot(objectNormal, kY, yaw), kX, -pit);
	fishP = mat.eC + dE;
	var dn: vec3f = normalize(dE);
	vEyeO = vec3f(dot(dn, mat.eAx), dot(dn, mat.eAy), dot(dn, mat.eAz));
}
if (mat.jKind > 0.5 && aFin.w > 0.5) {
	var w: f32 = aFin.x * mat.uFinAct;
	var fu: f32 = aFin.y; var fv: f32 = aFin.z;
	if (mat.jKind < 1.5) {
		var ph: f32 = mat.uFinT * mat.jFreq + mat.jPh - (mat.uX0 - fishP.x) / mat.uL * 10.5 - fv * 0.85;
		var dz: f32 = mat.jAmp * mat.uL * w * (sin(ph) + 0.3 * pow(fv, 1.6) * sin(mat.uFinT * 2.6 + fu * 11.0 - fv * 3.0));
		fishP.z += dz;
		objectNormal = normalize(vec3f(objectNormal.x, objectNormal.y, objectNormal.z + dz * 0.45));
	} else if (mat.jKind < 2.5) {
		var P: vec3f = mat.jP; var A: vec3f = mat.jA; var B: vec3f = mat.jB;
		if (aSide < 0.0) {
			P.z = -P.z;
			A = vec3f(-A.x, -A.y, A.z);
			B = vec3f(-B.x, -B.y, B.z);
		}
		var turnSteer: f32 = clamp(mat.uTurn.x * 2.4, -0.65, 0.65) * aSide;
		var finBoost: f32 = 1.0 + clamp(mat.uTurn.z, -0.25, 0.8) * 0.35 + max(turnSteer, 0.0) * 0.38;
		var brakeFlare: f32 = max(-turnSteer, 0.0) * 0.36 * mat.jAmp * w;
		var ph: f32 = mat.uFinT * mat.jFreq + mat.jPh - 1.05 * fu - 0.92 * fv + turnSteer * 0.45;
		var row: f32 = mat.jAmp * w * finBoost * (sin(ph) * 0.78 + 0.16) + brakeFlare;
		var fea: f32 = mat.jAmp2 * w * pow(fv, 0.85) * cos(ph - 0.25) * (1.0 + 0.25 * abs(turnSteer));
		fishP = P + fishRot(fishRot(fishP - P, B, fea), A, row);
		objectNormal = fishRot(fishRot(objectNormal, B, fea), A, row);
		if (fv > 0.02 && mat.uPairSize.z > 0.0) {
			var uvP: vec2f = vec2f(((mat.uX0 - fishP.x) / mat.uL - mat.uPairRange.x) * mat.uPairRange.y, (fishP.y - mat.uPairRange.z) * mat.uPairRange.w);
			if (all(uvP > vec2f(0.0)) && all(uvP < vec2f(1.0))) {
				uvP = (uvP * (mat.uPairSize.xy - 1.0) + 0.5) / mat.uPairSize.xy;
				var skinZ: f32 = dot(textureSampleLevel(uPairMap, fishSmp, uvP, 0.0).rg, vec2f(1.0, 1.0 / 255.0)) * mat.uPairSize.z;
				if (skinZ > 0.0002 * mat.uL) {
					var sideZ: f32 = fishP.z * aSide;
					var pad: f32 = 0.0019 * mat.uL;
					var d: f32 = skinZ + pad - sideZ;
					var h: f32 = max(pad - abs(d), 0.0) / pad;
					fishP.z += aSide * (max(0.0, d) + h * h * pad * 0.25) * smoothstep(0.02, 0.18, fv);
				}
			}
		}
	} else {
		var ph: f32 = mat.uWave - mat.uTime * mat.uFreq;
		var lobe: f32 = pow(abs(fu - 0.5) * 2.0, 1.85);
		var flexLag: f32 = mix(1.55, 0.95, lobe) * fv;
		var tailKick: f32 = 1.0 + clamp(mat.uTurn.z, 0.0, 1.0) * 0.32;
		fishP.z += mat.jAmp * mat.uL * w * tailKick * (0.62 * lobe * sin(ph + 0.85 - 0.55 * fv) - 0.52 * sin(ph - flexLag));
		fishP.z += mat.jAmp * mat.uL * w * 0.34 * pow(fv, 1.8) * sin(mat.uFinT * 3.3 - fv * 4.5 + fu * 8.0);
		fishP.z -= clamp(mat.uTurn.x, -0.55, 0.55) * 0.085 * mat.uL * w * pow(fv, 1.35);
		fishP.y += mat.jAmp * mat.uL * w * 0.12 * pow(fv, 2.0) * sin(mat.uFinT * 2.1 + fu * 5.0 + 0.7);
		fishP.y = mat.jP.y + (fishP.y - mat.jP.y) * (1.0 + 0.036 * tailKick * w * sin(2.0 * ph - 0.6 * fv));
	}
}
if (aAncW > 0.0) {
	var nA: vec3f = vec3f(0.0, 1.0, 0.0);
	var own: vec3f = fishSoft(fishP, aJaw, aPlastic, &objectNormal, openF);
	var anc: vec3f = fishSoft(aAnc.xyz, aAnc.w, aAncPl, &nA, openF) - aAnc.xyz;
	fishP = mix(own, fishP + anc, aAncW);
} else {
	fishP = fishSoft(fishP, aJaw, aPlastic, &objectNormal, openF);
}
if (mat.fIsMouth > 0.5 && mat.fIsMouth < 1.5 && openF > 0.002) {
	var crest: f32 = sin(clamp(aEye.y, 0.0, 1.0) * 3.1415926);
	var cornerTaper: f32 = 1.0 - smoothstep(0.62, 0.98, aEye.x);
	var fleshyAmt: f32 = 0.45 + 0.55 * aEye.z;
	var ev: f32 = openF * crest * cornerTaper * fleshyAmt;
	fishP += objectNormal * (0.0014 * ev * mat.uL);
	{ let sw_ = (fishP.xy) + (mat.uFwd * (0.0024 * ev * mat.uL)); fishP.x = sw_.x; fishP.y = sw_.y; }
} else if (mat.fIsMouth > 1.5 && mat.fIsMouth < 2.5) {
	var midSpan: f32 = sin(clamp(aEye.y, 0.0, 1.0) * 3.1415926);
	var unfold: f32 = smoothstep(0.03, 0.55, openF);
	var tuckIn: f32 = (1.0 - unfold) * aEye.w * mat.uL;
	var tautBow: f32 = unfold * midSpan * (1.0 - aEye.x) * 0.0022 * mat.uL;
	fishP -= objectNormal * (tuckIn + tautBow * 0.45);
	{ let sw_ = (fishP.xy) + (mat.uFwd * (tautBow * 0.75 * unfold)); fishP.x = sw_.x; fishP.y = sw_.y; }
}
if (aGill > 0.0) {
	var gd: vec2f = vec2f((fishP.y - mat.uGillE.x) * mat.uGillE.y, fishP.z * mat.uGillE.z);
	gd /= max(length(gd), 1e-5);
	var localBreath: f32 = mat.uBreath;
	if (mat.fIsCover > 0.5) {
		var waveLag: f32 = aEye.z * 1.15 - aEye.x * 0.34;
		var waveMod: f32 = 1.0 + 0.14 * sin(mat.uBreathPhase - waveLag);
		var sealTuck: f32 = -0.16 * aEye.w * mat.uBreathIn * (1.0 - smoothstep(0.25, 0.75, mat.uBreath));
		var trailLag: f32 = 0.15 * aEye.w * smoothstep(0.08, 0.9, mat.uBreath) * (0.5 + 0.5 * sin(mat.uBreathPhase - 0.85 - aEye.x * 1.6));
		localBreath = max(-0.18 * aEye.w, mat.uBreath * waveMod + sealTuck + trailLag);
	} else if (mat.fIsGill > 0.5 && aEye.z < 1.5) {
		var slitLag: f32 = aEye.w * 1.15;
		var tipFlex: f32 = pow(max(clamp(aEye.y, 0.0, 1.0), 1e-4), 1.6);
		var jetRipple: f32 = 0.09 * tipFlex * smoothstep(0.15, 0.95, mat.uBreath) * sin(mat.uBreathPhase * 2.0 - slitLag - aEye.x * 0.45);
		localBreath = mat.uBreath * (1.0 + 0.08 * sin(mat.uBreathPhase - slitLag)) + jetRipple;
	}
	var gOpen: f32 = aGill * localBreath * mat.uGillAmp * mat.uL;
	fishP.y += gd.x * gOpen * 0.82;
	fishP.z += gd.y * gOpen;
	var trailX: f32 = select(0.20, (0.16 - 0.24 * aEye.w), (mat.fIsCover > 0.5));
	fishP.x -= trailX * gOpen;
	if (mat.fIsCover > 0.5) {
		var tilt: f32 = clamp(aGill * localBreath * 0.28, -0.08, 0.36);
		objectNormal = normalize(objectNormal + vec3f(-0.35 * tilt, gd.x * tilt * 0.2, gd.y * tilt * 0.15));
	}
}
if (aFlap > 0.0 && aFin.w < 0.5) {
	var pf: f32 = mat.uFinT * mat.uFlapF - aFlap * 2.35;
	var flex: f32 = pow(aFlap, 1.35) * mat.uFinAct;
	fishP.z += aSide * flex * mat.uFlap * mat.uL * sin(pf);
	fishP.y += abs(aSide) * flex * mat.uFlap * mat.uL * 0.42 * cos(pf);
	fishP.z += (1.0 - abs(aSide)) * flex * mat.uFinWave * mat.uL * sin(mat.uFinT * 7.0 + fishP.x * 14.0 / mat.uL);
}
if (aFin.w > 0.2 && aFin.w < 0.4) {
	var tw: f32 = aFin.x * mat.uFinAct;
	var tph: f32 = mat.uFinT * (1.05 + 0.55 * fract(aFin.y * 7.31)) + aFin.y * 6.2832;
	var ta: f32 = aFin.z * mat.uL;
	fishP.z += tw * ta * (0.30 * sin(tph) + 0.09 * sin(tph * 2.3 + 1.7));
	fishP.y += tw * ta * 0.17 * cos(tph * 0.8 + 0.6);
	fishP.x -= tw * ta * (0.15 + 0.07 * sin(tph * 0.6));
}
if (mat.uWing > 0.0) {
	var az: f32 = clamp(abs(fishP.z) / max(mat.uSpan, 1e-3), 0.0, 1.0);
	var sw: f32 = (mat.uX0 - fishP.x) / mat.uL;
	var soaring: bool = mat.uWingF < 1.8;
	var waveK: f32 = select(6.8, 2.4, soaring);
	var spanPow: f32 = select(1.85, 1.58, soaring);
	var wingSide: f32 = sign(fishP.z);
	var wingTurn: f32 = clamp(mat.uTurn.x * 1.4, -0.38, 0.38) * wingSide;
	var wingGain: f32 = 1.0 + wingTurn * 0.45;
	var wp: f32 = mat.uTime * mat.uWingF - sw * waveK - (select(0.0, az * 0.55, soaring)) + wingTurn * 0.35;
	var wingCup: f32 = wingTurn * 0.14 * az * az * mat.uSpan;
	var lift: f32 = (mat.uWing * wingGain * pow(az, spanPow) * sin(wp) + 0.04 * mat.uWing * pow(az, 2.2) * sin(2.0 * wp - 0.8)) * mat.uSpan + wingCup;
	fishP.y += lift;
	if (soaring) {
		fishP.z *= 1.0 - 0.065 * pow(lift / max(mat.uSpan, 1e-3), 2.0);
	}
	var dy: f32 = mat.uWing * wingGain * spanPow * pow(max(az, 1e-3), spanPow - 1.0) * sin(wp) + wingTurn * 0.28 * az;
	var dx: f32 = mat.uWing * wingGain * pow(az, spanPow) * cos(wp) * (waveK * mat.uSpan / mat.uL);
	objectNormal = normalize(vec3f(objectNormal.x - dx * objectNormal.y, objectNormal.y, objectNormal.z - dy * wingSide * objectNormal.y));
}
{
	var sRaw: f32 = (mat.uX0 - fishP.x) / mat.uL;
	var s: f32 = clamp(sRaw, 0.0, 1.0);
	var ext: f32 = clamp(sRaw - 1.0, 0.0, 1.2);
	var A: f32 = mat.uAmp * (mat.uA0 + (1.0 - mat.uA0) * pow(s, mat.uPow));
	var dA: f32 = mat.uAmp * (1.0 - mat.uA0) * mat.uPow * pow(max(s, 1e-3), mat.uPow - 1.0);
	A += dA * ext * 0.55;
	var ph: f32 = mat.uWave * (s + ext) - mat.uTime * mat.uFreq;
	var harmK: f32 = mat.uTurn.w * s * s;
	var slope: f32;
	if (sRaw < 0.0) {
		var ph0: f32 = -mat.uTime * mat.uFreq;
		var A0: f32 = mat.uAmp * mat.uA0;
		slope = A0 * mat.uWave * cos(ph0) + dA * sin(ph0);
		fishP.z += (A0 * sin(ph0) + slope * sRaw) * mat.uL;
	} else {
		var waveVal: f32 = sin(ph) + harmK * sin(2.0 * ph - 0.65);
		var waveDer: f32 = cos(ph) + 2.0 * harmK * cos(2.0 * ph - 0.65);
		fishP.z += A * waveVal * mat.uL;
		slope = (select(dA, dA * 0.55, ext > 0.0)) * waveVal + A * mat.uWave * waveDer;
	}
	// Dynamic lateral C-bend into turns (pivoted around center of mass s = 0.36)
	var bendZ: f32 = mat.uTurn.x;
	if (abs(bendZ) > 1e-4) {
		var uB: f32 = clamp(sRaw, -0.35, 1.45) - 0.36;
		var headStiff: f32 = select(0.42, 1.0, uB >= 0.0);
		var kB: f32 = bendZ * headStiff;
		fishP.z += (-kB * uB * uB) * mat.uL;
		fishP.x += (kB * kB * uB * uB * uB * 0.52) * mat.uL;
		slope += -2.0 * kB * uB;
	}
	var th: f32 = atan(-slope);
	var c: f32 = cos(th); var sn: f32 = sin(th);
	{ let sw_ = vec2f(c * objectNormal.x - sn * objectNormal.z, sn * objectNormal.x + c * objectNormal.z); objectNormal.x = sw_.x; objectNormal.z = sw_.y; }
	// Dynamic dorsal/ventral spine arch when climbing, diving, or turning as a flatfish
	var archY: f32 = mat.uTurn.y;
	if (abs(archY) > 1e-4) {
		var uA: f32 = clamp(sRaw, -0.35, 1.45) - 0.38;
		var kA: f32 = archY * select(0.5, 1.0, uA >= 0.0);
		fishP.y += (kA * uA * uA) * mat.uL;
		var slopeY: f32 = -2.0 * kA * uA;
		var thY: f32 = atan(slopeY);
		var cY: f32 = cos(thY); var sY: f32 = sin(thY);
		{ let swY = vec2f(cY * objectNormal.x - sY * objectNormal.y, sY * objectNormal.x + cY * objectNormal.y); objectNormal.x = swY.x; objectNormal.y = swY.y; }
	}
}
`;

const FISH_VERTEX = `${ FISH_DEFORM_BODY }
(*v).position = fishP;
(*v).normal = objectNormal;
(*o).vFinA = vec4f(aFin.yzw, aFin.x);
(*o).vEye = aEye;
(*o).vEyeO = vec4f(vEyeO, vOpenF);
(*o).vBind = vec4f(bindP, aJaw);
`;

// Calligraphic hand-drawn dip-pen inverted-hull silhouette reusing bodyG directly (0 ms geometry cost).
const FISH_INK_VERTEX = `${ FISH_DEFORM_BODY }
let inkWorld = ((*v).model * vec4f(fishP, 1.0)).xyz;
let inkScale = max(length((*v).model[0].xyz), 1e-6);
let normDist = max(0.35, length(frame.cameraPos - inkWorld) / inkScale);
let nib = 0.76 + 0.24 * sin(fishP.x * 17.0 + fishP.y * 13.0) + 0.14 * cos(fishP.x * 41.0);
let under = mix(0.76, 1.15, clamp(-objectNormal.y * 0.5 + 0.5, 0.0, 1.0));
let farFade = 1.0 - smoothstep(14.0, 48.0, normDist);
let inkW = 0.00145 * clamp(normDist * 0.52, 0.50, 2.35) * nib * under * clamp(mat.uWcB.x, 0.0, 1.3) * farFade;
let nLen = max(length(objectNormal), 1e-5);
(*v).position = fishP + (objectNormal / nLen) * inkW;
(*v).normal = objectNormal;
(*o).vFinA = vec4f(0.0, 0.0, 0.0, mat.uWcB.x * farFade);
(*o).vEye = vec4f(0.0);
(*o).vEyeO = vec4f(0.0, 0.0, 1.0, 0.0);
(*o).vBind = vec4f(bindP, aJaw);
`;

// ---------------------------------------------------------------------------------- watercolor fragment stage
let head = glsl( 'FRAG_HEAD' );
head = head.replace( /float skGirth\(float u\)[^\n]*\n/, '' );
head = head.replace( /\bdpdx\b/g, 'dPx' ).replace( /\bdpdy\b/g, 'dPy' );
const fragFns = uniforms( declarations( head ) );

const FISH_FUNCS = `
// ---- generated by tools/fish-glsl2wgsl.mjs from fishes2 watercolor FRAG_HEAD
fn skGirth(u: f32) -> f32 {
	let x = clamp(u, 0.0, 1.0) * 15.0;
	let i = min(floor(x), 14.0);
	let k = i32(i);
	return max(mix(mat.sGirthA[k / 4][k % 4], mat.sGirthA[(k + 1) / 4][(k + 1) % 4], x - i), 0.004);
}
${ fragFns }
`;

// Split FRAG_MAIN into socket cut (#ifdef FISH_SOCKET_CUT), skin section, and non-body parts (#ifndef FISH_SOCKET_CUT)
let rawMain = glsl( 'FRAG_MAIN' );
let socketSrc;
{
	const [ a, b, c ] = between( rawMain, '#ifdef FISH_SOCKET_CUT', '#endif' );
	socketSrc = b.replace( '#ifdef FISH_SOCKET_CUT', '' );
	rawMain = a + c.replace( '#endif', '' );
}
let skinSrc, partsSrc;
{
	const idx = rawMain.indexOf( '#ifndef FISH_SOCKET_CUT' );
	if ( idx < 0 ) throw new Error( 'missing #ifndef FISH_SOCKET_CUT in FRAG_MAIN' );
	const endIdx = rawMain.lastIndexOf( '#endif' );
	skinSrc = rawMain.slice( 0, idx );
	partsSrc = rawMain.slice( idx + '#ifndef FISH_SOCKET_CUT'.length, endIdx );
}
// Guard #ifdef USE_MAP inside skinSrc with mat.pFilm.w > 0.5
skinSrc = skinSrc
	.replace( '#ifdef USE_MAP', 'if (hasMapFlag > 0.5) {' )
	.replace( '#endif', '}' )
	.replace( /\bsat\b/g, 'satC' );
partsSrc = must( partsSrc, 'fMarkCol[i]', 'fMarkCol[i].rgb' ).replace( /\bsat\b/g, 'satC' );

const socketWgsl = uniforms( statements( socketSrc ) );
const skinWgsl = uniforms( statements( skinSrc ) );
const partsWgsl = uniforms( statements( partsSrc ) );

// FRAG_MAP: wet-in-wet domain-warped UV bleed + 4-tap capillary drying-edge pooling
let mapSrc = glsl( 'FRAG_MAP' ).replace( /^\s*#(ifdef USE_MAP|endif)\s*$/gm, '' );
const mapWgsl = uniforms( statements( mapSrc ) );

// Per-material LOD slot lives in mat.pSheen.w (0 = near, 1 = mid, 2 = far) so LOD 0/1/2 share ONE compiled pipeline!
const LOD_GATE = `
let lodMe = mat.pSheen.w;
let lodCov = select(select(mat.uLod.x, mat.uLod.y, lodMe > 0.5), mat.uLod.z, lodMe > 1.5);
if (lodCov < 0.9995) {
	let lodN = fract(52.9829189 * fract(dot(in.pixel, vec2f(0.06711056, 0.00583715))));
	let lodKeep = select((lodN < lodCov), (lodN >= 1.0 - lodCov), abs(mat.uLod.w - lodMe) < 0.5);
	if (lodCov <= 0.0005 || !lodKeep) { discard; }
}
`;

const FISH_SURFACE = `
${ LOD_GATE }
let vFin = in.vs.vFinA.xyz; let vFinW = in.vs.vFinA.w;
let vEye = in.vs.vEye; let vEyeO = in.vs.vEyeO.xyz; let vOpenF = in.vs.vEyeO.w;
let vBindP = in.vs.vBind.xyz; let vJaw = in.vs.vBind.w;
let vFishUv = in.uv; let vMapUv = in.uv; let vFishWorld = in.P;
let fishScale = max(length(draw.model[0].xyz), 1e-6);
let hasMapFlag = mat.pFilm.w;
fMapP = vec3f(1.0);
wcPatEdge = 0.0;
wcFinMargin = 0.0;
wcObjPaper = vec4f(0.5);
var diffuseColor = vec4f(mat.color, mat.opacity);
if (hasMapFlag > 0.5) {
	if (lodMe > 0.5) {
		var muv = vMapUv;
		if (mat.fIsSkin > 0.5) { muv = fishWarp(vMapUv); }
		let cMid = textureSample(map, fishSmp, muv);
		fMapP = cMid.rgb;
		diffuseColor *= cMid;
	} else {
${ mapWgsl }
	}
}
diffuseColor *= in.color;
#if FISH_SOCKET_CUT
${ socketWgsl }
#endif
${ skinWgsl }
#if !FISH_SOCKET_CUT
${ partsWgsl }
#endif
var normal = in.N;
#if !FISH_SOCKET_CUT
if (lodMe < 0.5 && mat.fIsFin > 0.5) {
	normal = fishBump(in.P, normal, finH * 0.65 * fishScale);
}
#endif
// ── Bespoke 3D Watercolor & Gouache NPR Illumination (fishes2, harmonized with isle's world sun & water) ──
{
	let nW = normalize(normal);
	let vW = normalize(in.V);
	let L = wcKeyDir(normalize(mat.uKeyDir));
	let tone = wcWorldTone(in.P.y, mat.uKeyCol, mat.uStageDark);
	let keyTint = tone.rgb;
	let stDark = tone.a;
	let dayScale = max(dot(keyTint, vec3f(0.2126, 0.7152, 0.0722)), 0.25);
	let keyHue = keyTint / dayScale;
	var alb = max(diffuseColor.rgb, vec3f(0.0));
	if (mat.fIsTag > 0.5) {
		alb *= 1.0 - 0.12 * smoothstep(0.0, 0.35, vFinW);
	}
	// Model-anchored watercolor paper tooth & granulation so pigment grain stays locked onto swimming fish!
	var pObj = wcObjPaper;
	if (mat.fIsSkin < 0.5 || hasMapFlag < 0.5) {
		pObj = textureSample(uPaperTex, smpLinearRepeat, vBindP.xy * 1.45 + vec2f(vBindP.z * 0.8));
	}
	let tooth = pObj.r;
	let gran = pObj.g;
	let wash = pObj.b;
	let toothK = mat.uWcA.w;
	let inkK = mat.uWcB.x;
	let liftK = mat.uWcB.w;

	// Painterly half-Lambert wrap diffuse — soft terminator broken up by organic paper grain
	let ndlRaw = dot(nW, L) * 0.5 + 0.5;
	let ndl = clamp(ndlRaw + (wash - 0.5) * 0.12 + (tooth - 0.5) * 0.055 * toothK, 0.0, 1.0);
	let shdBand = smoothstep(0.16, 0.54, ndl);
	let litBand = smoothstep(0.50, 0.90, ndl);
	// Chromatic watercolor shadow glazing (cool ultramarine / violet-indigo wash, never muddy gray)
	let warmness = clamp((alb.r - alb.b) * 1.4 + 0.5, 0.0, 1.0);
	let glazeTint = mix(mat.uShadowCol, vec3f(0.46, 0.34, 0.58), warmness * 0.55);
	let deepPig = wcConcentrate(alb, 0.68);
	let shadowCol = mix(deepPig * 0.50, deepPig * (0.46 + 0.54 * glazeTint), 0.76);
	let midCol = alb * mix(vec3f(0.98, 0.99, 1.01), keyHue * 1.08, 0.62);
	let hiCol = midCol * (1.0 + 0.22 * liftK * select(1.0, 0.15, mat.fIsGill > 0.5));
	var wc = mix(shadowCol, midCol, shdBand);
