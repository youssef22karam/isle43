	wc = mix(wc, hiCol, litBand * 0.76);

	// Delicate capillary drying-edge darkening along the shadow-glaze terminator
	let termEdge = exp(-pow((ndl - 0.37) / 0.085, 2.0)) * (0.6 + 0.4 * gran);
	wc = mix(wc, wcConcentrate(wc, 0.65), termEdge * 0.19 * mat.uWcA.y * select(1.0, 0.35, mat.fIsFin > 0.5));

	let ndvAbs = abs(dot(nW, vW));
	if (mat.fIsGill < 0.5) {
		// Tight crisp gouache dry-brush glint along sunlit dorsal ridge
		let H = normalize(L + vW);
		let spec = pow(max(dot(nW, H), 0.0), select(34.0, 28.0, mat.fIsFin > 0.5));
		let dryMask = smoothstep(0.36, 0.82, spec * (0.58 + 0.76 * tooth) + skBody * (skHash.x - 0.5) * 0.14);
		let liftAmt = select(0.14 + 0.12 * mat.sSilver, 0.12, mat.fIsFin > 0.5) * liftK;
		let glintCol = mix(wc * 1.38 + vec3f(0.05), mat.uPaperCol, 0.42);
		wc = mix(wc, glintCol, clamp(dryMask * liftAmt, 0.0, 0.24));
		// Soft pearlescent sheen for silvery / iridescent species
		if (mat.fIsSkin > 0.5 && mat.sSilver > 0.14) {
			let ndv = clamp(ndvAbs, 0.0, 1.0);
			let pearl = mix(vec3f(0.84, 0.94, 0.99), vec3f(0.99, 0.94, 0.86), smoothstep(0.25, 0.85, nW.y * 0.5 + 0.5 + 0.2 * wash));
			let pMask = (1.0 - ndv * 0.55) * smoothstep(0.20, 0.72, skHN) * (1.0 - 0.55 * skCrease);
			wc *= mix(vec3f(1.0), pearl * 1.14, clamp(mat.sSilver * pMask * 0.30, 0.0, 0.30));
		}
		// Crisp pigment-tinted upper rim glow for silhouette clarity in deep water
		let upRim = pow(clamp(1.0 - ndvAbs, 0.0, 1.0), 3.0) * smoothstep(0.0, 0.82, nW.y);
		wc += mix(alb * 0.9, mat.uPaperCol * 0.50, stDark * 0.55) * upRim * select(0.09 + 0.16 * stDark, 0.15, mat.fIsFin > 0.5);
	}
	// Cool water-bounced ventral under-fill so bellies stay luminous and readable
	let underBounce = smoothstep(0.1, 0.95, -nW.y);
	wc += alb * mix(vec3f(0.13, 0.16, 0.19), vec3f(0.09, 0.14, 0.21), stDark) * underBounce;

	// Delicate painted underwater caustic shimmer moving across the dorsal back as the fish swims
#if !NO_MURK && !STUDIO_LIGHTING
	if (mat.uCaustic > 0.01 && mat.fIsGill < 0.5) {
		let cUp = smoothstep(-0.08, 0.78, nW.y);
		let cUv = in.P.xz * 0.42 + vec2f(frame.time * 0.045, -frame.time * 0.032);
		let ca1 = textureSample(uPaperTex, smpLinearRepeat, cUv).b;
		let ca2 = textureSample(uPaperTex, smpLinearRepeat, cUv * 1.42 - vec2f(frame.time * 0.038, 0.025)).b;
		let ca = smoothstep(0.54, 0.84, 0.5 * (ca1 + ca2));
		let depthFade = exp(-max(0.0, frame.seaLevel - in.P.y) * 0.055) * (1.0 - clamp(frame.night, 0.0, 1.0));
		wc += mix(alb, mat.uPaperCol * vec3f(0.86, 0.98, 1.0), 0.58) * (mat.uCaustic * cUp * ca * depthFade * 0.34);
	}
#endif

	// Translucent fin/gill/tag scatter
	wc += finGlow;
	if (mat.fIsTag > 0.5) {
		wc += alb * vec3f(1.04, 0.98, 0.90) * 0.08 * smoothstep(0.05, 0.6, vFinW);
	}

	// Subtle cold-press 300gsm paper tooth & mineral granulation across the painted figure
	let pMod = (tooth - 0.5) * 0.13 * toothK + (gran - 0.5) * 0.055 * mat.uWcA.z;
	wc *= 1.0 + pMod;

	// Calligraphic sepia-indigo Fresnel contour (stronger on shaded side, delicate lost edge on sunlit side)
	if (mat.fIsGill < 0.5 && inkK > 0.01) {
		let graz = 1.0 - ndvAbs;
		let shadeBias = mix(1.0, 0.52, smoothstep(0.25, 0.85, ndlRaw));
		let th0 = select(0.60, 0.72, mat.fIsFin > 0.5);
		let inkMask = smoothstep(th0, th0 + 0.26, graz + (tooth - 0.5) * 0.13) * shadeBias;
		let contourCol = mix(wcConcentrate(alb, 1.25), mat.uInkCol, 0.62);
		let inkAmt = select(0.52, 0.30, mat.fIsFin > 0.5) * inkK * mix(1.0, 0.58, stDark);
		wc = mix(wc, contourCol, clamp(inkMask * inkAmt, 0.0, 0.65));
		if (stDark > 0.28) {
			let halo = smoothstep(0.74, 0.96, graz) * stDark * 0.22;
			wc += mix(alb, vec3f(0.74, 0.89, 0.98), 0.55) * halo;
		}
	}

	// Gentle wet-watercolor bloom settle on spawn (fish is 100% visible immediately on frame 1!)
	if (mat.uReveal < 0.999) {
		let settle = 1.0 - mat.uReveal;
		let rq = (in.P - mat.uRevealC) / fishScale;
		let wave = smoothstep(0.0, 1.0, mat.uReveal * 1.45 - length(rq) / max(mat.uRevealR * 1.25, 1e-3) + (wash - 0.5) * 0.28);
		wc = mix(mix(wc, mat.uPaperCol, 0.24 * (1.0 - stDark)) + mat.uRevealCol * 0.14 * settle, wc, wave);
	}

	// Scale reflected watercolor wash by world day/depth luminance, keep bioluminescent emissive crisp at night!
	let bioGlow = mat.emissive * mix(1.1, 1.65, clamp(frame.night, 0.0, 1.0));
	if (mat.fIsFin < 0.5 && mat.fIsGlass < 0.5) { diffuseColor.a = 1.0; }
	(*s).albedo = max(wc * dayScale + bioGlow, vec3f(0.0));
	(*s).emissive = vec3f(0.0);
	(*s).alpha = diffuseColor.a;
	(*s).normal = nW;
}
`;

// Ultra-lightweight far LOD 2 watercolor silhouette (single texture tap + chromatic half-Lambert glaze)
const FISH_SURFACE_LITE = `
${ LOD_GATE }
var diffuseColor = vec4f(mat.color, mat.opacity);
if (mat.pFilm.w > 0.5) {
	diffuseColor *= textureSample(map, fishSmp, in.uv);
}
diffuseColor *= in.color;
if (mat.fIsFin > 0.5) {
	let v = clamp(in.vs.vFinA.y, 0.0, 1.0);
	let col = mix(mix(mat.fBase, mat.fMid, smoothstep(0.0, 0.55, v)), mat.fTip, smoothstep(0.45, 1.0, v));
	let root = select(0.0, 1.0 - smoothstep(0.0, max(mat.fRoot, 0.01), v), mat.fRoot > 0.001);
	diffuseColor = vec4f(mix(col, diffuseColor.rgb, root), mix(clamp(mat.fMembrane + 0.25, 0.65, 1.0), 1.0, root));
} else if (mat.fIsGlass < 0.5) {
	diffuseColor.a = 1.0;
}
let nW = normalize(in.N);
let vW = normalize(in.V);
let L = wcKeyDir(normalize(mat.uKeyDir));
let tone = wcWorldTone(in.P.y, mat.uKeyCol, mat.uStageDark);
let dayScale = max(dot(tone.rgb, vec3f(0.2126, 0.7152, 0.0722)), 0.25);
let ndl = dot(nW, L) * 0.5 + 0.5;
let alb = max(diffuseColor.rgb, vec3f(0.0));
let deep = wcConc(alb, 0.65) * (0.48 + 0.52 * mat.uShadowCol);
let lit = alb * (tone.rgb / dayScale) * 1.06;
var wc = mix(deep, lit, smoothstep(0.16, 0.56, ndl));
let graz = 1.0 - abs(dot(nW, vW));
wc = mix(wc, mat.uInkCol, smoothstep(0.68, 0.92, graz) * 0.28 * mat.uWcB.x);
(*s).albedo = max(wc * dayScale + mat.emissive, vec3f(0.0));
(*s).emissive = vec3f(0.0);
(*s).alpha = diffuseColor.a;
(*s).normal = nW;
`;

// Calligraphic dip-pen silhouette hull fragment shader
const FISH_INK_SURFACE = `
${ LOD_GATE }
let vInkOn = in.vs.vFinA.w;
if (vInkOn < 0.04) { discard; }
#if FISH_SOCKET_CUT
let vBindP = in.vs.vBind.xyz;
${ socketWgsl }
#endif
let tone = wcWorldTone(in.P.y, mat.uKeyCol, mat.uStageDark);
let dayScale = max(dot(tone.rgb, vec3f(0.2126, 0.7152, 0.0722)), 0.25);
let stDark = tone.a;
let base = mix(mat.uInkCol, vec3f(0.05, 0.09, 0.16), stDark * 0.55);
let col = mix(mat.uPaperCol * 0.45, base, clamp(vInkOn, 0.25, 1.0));
(*s).albedo = col * mix(0.75, 1.05, clamp(dayScale * 0.7, 0.0, 1.0));
(*s).emissive = vec3f(0.0);
(*s).alpha = 1.0;
(*s).normal = in.N;
`;

// ---------------------------------------------------------------------------------- dedicated jewel-like eye & cornea
const eyeHeadWgsl = uniforms( declarations( glsl( 'FRAG_EYE_HEAD' ) ) );
const FISH_EYE_FUNCS = `
// ---- generated by tools/fish-glsl2wgsl.mjs from fishes2 FRAG_EYE_HEAD
${ eyeHeadWgsl }
`;
const eyeMainWgsl = uniforms( statements( glsl( 'FRAG_EYE_MAIN' ) ) );
const FISH_EYE_SURFACE = `
${ LOD_GATE }
let vEye = in.vs.vEye;
let vEyeO = in.vs.vEyeO.xyz;
var diffuseColor = vec4f(mat.color, mat.opacity) * in.color;
${ eyeMainWgsl }
let nW = normalize(in.N);
let vW = normalize(in.V);
let L = wcKeyDir(normalize(mat.uKeyDir));
let tone = wcWorldTone(in.P.y, mat.uKeyCol, mat.uStageDark);
let dayScale = max(dot(tone.rgb, vec3f(0.2126, 0.7152, 0.0722)), 0.28);
let stDark = tone.a;
let ndl = dot(nW, L) * 0.5 + 0.5;
let ndv = max(dot(nW, vW), 0.0);
let alb = max(diffuseColor.rgb, vec3f(0.0));
let metal = max(eyeMetal, 0.0);
let rough = clamp(select(0.22, eyeRough, eyeRough >= 0.0), 0.05, 0.9);
let specPow = mix(96.0, 14.0, rough);
let H1 = normalize(L + vW);
let spec1 = pow(max(dot(nW, H1), 0.0), specPow) * (1.0 - 0.86 * eyePup);
// Metallic argentea shimmer on the iris, deep velvet black on the pupil
var col = alb * mix(0.48, 1.16, smoothstep(0.12, 0.86, ndl));
let rimSheen = pow(1.0 - ndv, 2.4) * (1.0 - eyePup);
col += mix(vec3f(0.95, 0.98, 1.0), alb * 1.4, metal) * (spec1 * (0.35 + 0.55 * metal) + rimSheen * metal * 0.25);
if (eyePup < 0.5) {
	col += alb * (0.10 + 0.07 * (1.0 - stDark));
}
var emit = vec3f(0.0);
if (eyeShine > 0.0) {
	emit += mat.eShineC * eyeShine * 0.72 * pow(ndv, 5.0);
}
(*s).albedo = max(col * dayScale + emit, vec3f(0.0));
(*s).emissive = vec3f(0.0);
(*s).alpha = 1.0;
(*s).normal = nW;
`;

// Crisp dual botanical-gouache / sky-window corneal catchlights (premultiplied blend over eye globe)
const FISH_GLASS_SURFACE = `
${ LOD_GATE }
let vEyeO = in.vs.vEyeO.xyz;
if (mat.eGeo.x > 0.02 && acos(clamp(vEyeO.z, -1.0, 1.0)) > mat.eGeo.x * 1.015) { discard; }
let gN = normalize(in.N);
let gV = normalize(in.V);
let ndv = abs(dot(gN, gV));
// Camera-relative upper-right and lower-left sky-window catchlights so every fish eye sparkles from any angle!
let camRight = normalize(frame.invView[0].xyz);
let camUp = normalize(frame.invView[1].xyz);
let l1 = normalize(camRight * 0.36 + camUp * 0.78 + gV * 0.52);
let l2 = normalize(-camRight * 0.48 - camUp * 0.35 + gV * 0.80);
let h1 = normalize(l1 + gV);
let h2 = normalize(l2 + gV);
let sp1 = smoothstep(0.955, 0.992, max(dot(gN, h1), 0.0));
let sp2 = smoothstep(0.972, 0.996, max(dot(gN, h2), 0.0)) * 0.42;
let fres = pow(1.0 - ndv, 3.2) * 0.16;
let tone = wcWorldTone(in.P.y, mat.uKeyCol, mat.uStageDark);
let dayScale = clamp(dot(tone.rgb, vec3f(0.2126, 0.7152, 0.0722)), 0.55, 1.45);
let outRgb = (vec3f(1.0, 0.985, 0.95) * (sp1 * 1.18 + sp2 * 0.65) + vec3f(0.76, 0.90, 0.98) * fres) * dayScale;
let alpha = clamp(max(sp1 * 0.90, (sp1 * 0.85 + sp2 * 0.45 + fres * 0.75)), 0.0, 1.0);
(*s).albedo = outRgb;
(*s).emissive = vec3f(0.0);
(*s).alpha = alpha;
(*s).normal = gN;
`;

const FISH_OUTPUT = ``;

// ---------------------------------------------------------------------------------- seahorses & seadragons
const HORSE_VERTEX = `
let aSway = (*v).aSway;
let aFq = (*v).aFq;
let hn = (*v).aHead * mat.uNod;
let hc = cos(hn); let hs = sin(hn);
let w = mat.uMorph;
var objectNormal = (*v).normal * (1.0 - w) + (*v).aMorphN * w;
objectNormal = vec3f(hc * objectNormal.x - hs * objectNormal.y, hs * objectNormal.x + hc * objectNormal.y, objectNormal.z);
var transformed = (*v).position * (1.0 - w) + (*v).aMorphP * w;
transformed += aSway.xyz * mat.uAct * (sin(mat.uT * aFq + aSway.w) + 0.35 * sin(mat.uT * aFq * 2.3 + aSway.w * 1.7));
let hd = transformed.xy - mat.uPivot;
transformed = vec3f(mat.uPivot + vec2f(hc * hd.x - hs * hd.y, hs * hd.x + hc * hd.y), transformed.z);
(*v).position = transformed;
(*v).normal = objectNormal;
(*o).vHorse = vec4f((*v).aFuv, (*v).aGlow, 0.0);
(*o).vTip = (*v).aTip;
(*o).vHLocal = vec4f((*v).position, 1.0);
`;

const HORSE_INK_VERTEX = `
let hn = (*v).aHead * mat.uNod;
let hc = cos(hn); let hs = sin(hn);
let w = mat.uMorph;
var objectNormal = (*v).normal * (1.0 - w) + (*v).aMorphN * w;
objectNormal = vec3f(hc * objectNormal.x - hs * objectNormal.y, hs * objectNormal.x + hc * objectNormal.y, objectNormal.z);
var transformed = (*v).position * (1.0 - w) + (*v).aMorphP * w;
let hd = transformed.xy - mat.uPivot;
transformed = vec3f(mat.uPivot + vec2f(hc * hd.x - hs * hd.y, hs * hd.x + hc * hd.y), transformed.z);
let inkWorld = ((*v).model * vec4f(transformed, 1.0)).xyz;
let inkScale = max(length((*v).model[0].xyz), 1e-6);
let normDist = max(0.35, length(frame.cameraPos - inkWorld) / inkScale);
let nib = 0.78 + 0.22 * sin(transformed.y * 21.0 + transformed.x * 15.0);
let farFade = 1.0 - smoothstep(14.0, 46.0, normDist);
let inkW = 0.00135 * clamp(normDist * 0.52, 0.50, 2.2) * nib * clamp(mat.uWcB.x, 0.0, 1.3) * farFade;
let nLen = max(length(objectNormal), 1e-5);
(*v).position = transformed + (objectNormal / nLen) * inkW;
(*v).normal = objectNormal;
(*o).vHorse = vec4f(0.0, 0.0, 0.0, mat.uWcB.x * farFade);
(*o).vTip = vec4f(0.0);
(*o).vHLocal = vec4f(transformed, 1.0);
`;

const HORSE_SURFACE = `
let vFuv = in.vs.vHorse.xy;
let vGlow = in.vs.vHorse.z;
let vTip = in.vs.vTip;
let vLoc = in.vs.vHLocal.xyz;
let nW = normalize(in.N);
let vW = normalize(in.V);
let tone = wcWorldTone(in.P.y, mat.uKeyCol, mat.uStageDark);
let dayScale = max(dot(tone.rgb, vec3f(0.2126, 0.7152, 0.0722)), 0.25);
let keyHue = tone.rgb / dayScale;
let stDark = tone.a;
let L = wcKeyDir(normalize(mat.uKeyDir));
var diffuseColor = vec4f(mat.color, mat.opacity);
var hEdge = 0.0;
if (mat.hMaps.x > 0.5) {
	let hp = textureSample(uPaperTex, smpLinearRepeat, in.uv * vec2f(3.5, 2.2));
	let wuv = vec2f(clamp(in.uv.x + (hp.b - 0.5) * 0.011 * mat.uWcA.x, 0.002, 0.998), fract(in.uv.y + (hp.r - 0.5) * 0.014 * mat.uWcA.x));
	let c0 = textureSample(map, fishSmp, wuv);
	let ex = 0.0042; let ey = 0.0085;
	let cL = textureSample(map, fishSmp, vec2f(max(0.002, wuv.x - ex), wuv.y)).rgb;
	let cR = textureSample(map, fishSmp, vec2f(min(0.998, wuv.x + ex), wuv.y)).rgb;
	let cD = textureSample(map, fishSmp, vec2f(wuv.x, fract(wuv.y - ey))).rgb;
	let cU = textureSample(map, fishSmp, vec2f(wuv.x, fract(wuv.y + ey))).rgb;
	hEdge = smoothstep(0.045, 0.34, length(cR - cL) + length(cU - cD));
	diffuseColor = vec4f(diffuseColor.rgb * mix(c0.rgb, 0.25 * (cL + cR + cD + cU), clamp(0.18 * mat.uWcA.x, 0.0, 0.30)), diffuseColor.a * c0.a);
}
diffuseColor *= in.color;
// Glossy jewel-like seahorse turret eyes
if (mat.hGlow.z > 0.5) {
	let ndl = dot(nW, L) * 0.5 + 0.5;
	let camRight = normalize(frame.invView[0].xyz);
	let camUp = normalize(frame.invView[1].xyz);
	let h1 = normalize(normalize(camRight * 0.36 + camUp * 0.78 + vW * 0.52) + vW);
	let h2 = normalize(normalize(-camRight * 0.45 - camUp * 0.35 + vW * 0.82) + vW);
	let sp1 = smoothstep(0.955, 0.992, max(dot(nW, h1), 0.0));
	let sp2 = smoothstep(0.974, 0.996, max(dot(nW, h2), 0.0)) * 0.4;
	let ec = diffuseColor.rgb * mix(0.45, 1.15, ndl) + vec3f(1.0, 0.985, 0.95) * (sp1 * 0.95 + sp2 * 0.5);
	(*s).albedo = max(ec * dayScale, vec3f(0.0));
	(*s).emissive = vec3f(0.0);
	(*s).alpha = 1.0;
	(*s).normal = nW;
	return;
}
var hRay = 0.0;
var hBacklit = 0.0;
if (mat.hOpt.x > 0.5) {
	let ta = clamp(vTip.a, 0.0, 1.0);
	var c = mix(diffuseColor.rgb, vTip.rgb, ta);
	if (mat.hOpt.y > 0.5) {
		let edgeT = pow(clamp(vFuv.y, 0.0, 1.0), 1.6) * smoothstep(0.08, 0.45, vFuv.x);
		let vein = exp(-pow(vFuv.y / 0.14, 2.0)) * (1.0 - 0.55 * vFuv.x);
		let sideVein = pow(0.5 + 0.5 * sin(vFuv.x * 34.0 - vFuv.y * 15.0), 6.0) * smoothstep(0.12, 0.85, vFuv.y) * (1.0 - 0.4 * vFuv.x);
		c = mix(c, mix(wcConc(c, 0.9), mat.uInkCol, 0.45), (vein * 0.28 + sideVein * 0.18 + smoothstep(0.82, 1.0, vFuv.y) * 0.32) * mat.uWcB.x);
		hBacklit = edgeT * 0.55 + ta * 0.18;
	} else {
		let fiber = 0.5 + 0.5 * sin(vFuv.x * 38.0 + vFuv.y * 12.0);
		c *= 1.0 + (fiber - 0.5) * 0.08 * ta * mat.hOpt.z;
		hBacklit = pow(clamp(vFuv.y, 0.0, 1.0), 1.8) * ta * mat.hOpt.z * 0.32;
	}
	diffuseColor = vec4f(c, diffuseColor.a);
}
if (mat.hOpt.w > 0.0) {
	let fv = clamp(vFuv.y, 0.0, 1.0);
	let dR = abs(fract(vFuv.x + 0.5) - 0.5);
	let w0 = mix(0.11, 0.05, fv);
	var ray = (1.0 - smoothstep(w0 * 0.4, w0, dR)) * (1.0 - 0.55 * smoothstep(0.5, 0.78, fv));
	let br = abs(dR - 0.12 * smoothstep(0.45, 0.95, fv));
	ray = max(ray, (1.0 - smoothstep(w0 * 0.25, w0 * 0.7, br)) * smoothstep(0.42, 0.62, fv));
	hRay = ray;
	let rayInk = mix(wcConc(diffuseColor.rgb, 0.9), mat.uInkCol, 0.42 * mat.uWcB.x);
	var fc = mix(diffuseColor.rgb, rayInk, ray * 0.32 * mat.uWcB.z);
	let fRim = smoothstep(0.86, 0.99, fv);
	fc = mix(fc, rayInk, fRim * 0.48 * mat.uWcA.y);
	fc = mix(wcConc(fc, 0.28), fc, stDark);
	let al = mix(max(0.76, mat.hOpt.w), 0.98, ray) * (1.0 - 0.12 * smoothstep(0.90, 1.0, fv));
	diffuseColor = vec4f(fc, mix(al, 1.0, 1.0 - smoothstep(0.0, 0.14, fv)));
} else {
	diffuseColor.a = 1.0;
}
var alb = max(diffuseColor.rgb, vec3f(0.0));
let pObj = textureSample(uPaperTex, smpLinearRepeat, vLoc.xy * 1.55 + vec2f(vLoc.z * 0.85));
let tooth = pObj.r; let gran = pObj.g; let bloom = pObj.b;
let pool = (bloom - 0.49) * 1.7 * mat.uWcB.y;
if (pool > 0.0) {
	alb = mix(alb, wcConc(alb, 0.62), clamp(pool * 0.24, 0.0, 0.24));
} else {
	alb *= 1.0 + clamp(-pool * 0.16, 0.0, 0.16);
}
if (hEdge > 0.001) {
	let eCol = mix(wcConc(alb, 1.05), mat.uInkCol, 0.28 * mat.uWcB.x);
	alb = mix(alb, eCol, clamp(hEdge * (0.62 + 0.55 * gran) * 0.44 * mat.uWcA.y, 0.0, 0.50));
}
let ndlRaw = dot(nW, L) * 0.5 + 0.5;
let ndl = clamp(ndlRaw + (bloom - 0.5) * 0.12 + (tooth - 0.5) * 0.055 * mat.uWcA.w, 0.0, 1.0);
let shdBand = smoothstep(0.16, 0.54, ndl);
let litBand = smoothstep(0.50, 0.90, ndl);
let warmness = clamp((alb.r - alb.b) * 1.4 + 0.5, 0.0, 1.0);
let glaze = mix(mat.uShadowCol, vec3f(0.46, 0.34, 0.58), warmness * 0.55);
let deep = wcConc(alb, 0.68);
var wc = mix(mix(deep * 0.48, deep * (0.45 + 0.55 * glaze), 0.76), alb * mix(vec3f(0.98, 0.99, 1.01), keyHue * 1.08, 0.62), shdBand);
wc = mix(wc, wc * (1.0 + 0.21 * mat.uWcB.w), litBand * 0.75);
// Tight gouache dry-brush glint along sunlit bony rings
let spec = pow(max(dot(nW, normalize(L + vW)), 0.0), 32.0);
let dry = smoothstep(0.36, 0.82, spec * (0.58 + 0.76 * tooth));
wc = mix(wc, mix(wc * 1.38 + vec3f(0.05), mat.uPaperCol, 0.40), clamp(dry * 0.18 * mat.uWcB.w, 0.0, 0.24));
let graz = 1.0 - abs(dot(nW, vW));
let gTerm = vGlow * mat.uGlowK * select(1.0, 0.3 + 0.7 * hRay, mat.hOpt.w > 0.0);
wc += alb * (mat.hGlow.y + (mat.hGlow.x * 0.45 + hBacklit * 0.32) * pow(graz, 2.6) + hBacklit * 0.12);
// Delicate underwater caustic wash
#if !NO_MURK && !STUDIO_LIGHTING
if (mat.uCaustic > 0.01) {
	let cUp = smoothstep(-0.08, 0.78, nW.y);
	let cUv = in.P.xz * 0.42 + vec2f(frame.time * 0.045, -frame.time * 0.032);
	let ca = smoothstep(0.55, 0.85, textureSample(uPaperTex, smpLinearRepeat, cUv).b);
	let depthFade = exp(-max(0.0, frame.seaLevel - in.P.y) * 0.055) * (1.0 - clamp(frame.night, 0.0, 1.0));
	wc += mix(alb, mat.uPaperCol * vec3f(0.86, 0.98, 1.0), 0.55) * (mat.uCaustic * cUp * ca * depthFade * 0.28);
}
#endif
wc *= 1.0 + (tooth - 0.5) * 0.12 * mat.uWcA.w + (gran - 0.5) * 0.055 * mat.uWcA.z;
let shadeBias = mix(1.0, 0.55, smoothstep(0.25, 0.85, ndlRaw));
let thA = select(0.58, 0.72, mat.hOpt.w > 0.0);
let thB = select(0.84, 0.94, mat.hOpt.w > 0.0);
let inkMask = smoothstep(thA, thB, graz + (tooth - 0.5) * 0.11) * shadeBias;
wc = mix(wc, mix(wcConc(alb, 1.25), mat.uInkCol, 0.64), clamp(inkMask * 0.54 * mat.uWcB.x * mix(1.0, 0.55, stDark), 0.0, 0.65));
if (stDark > 0.28) {
	wc += mix(alb, vec3f(0.75, 0.88, 0.98), 0.5) * smoothstep(0.74, 0.96, graz) * stDark * 0.22;
}
var emit = mat.emissive;
if (mat.hMaps.w > 0.5) { emit *= textureSample(emissiveMap, fishSmp, in.uv).rgb; }
let bio = (emit * 0.65 + alb * gTerm * 0.65) * mix(1.05, 1.75, clamp(frame.night, 0.0, 1.0));
(*s).albedo = max(wc * dayScale + bio, vec3f(0.0));
(*s).emissive = vec3f(0.0);
(*s).alpha = diffuseColor.a;
(*s).normal = nW;
`;

const HORSE_INK_SURFACE = `
let vInkOn = in.vs.vHorse.w;
if (vInkOn < 0.04) { discard; }
let tone = wcWorldTone(in.P.y, mat.uKeyCol, mat.uStageDark);
let dayScale = max(dot(tone.rgb, vec3f(0.2126, 0.7152, 0.0722)), 0.25);
let stDark = tone.a;
let base = mix(mat.uInkCol, vec3f(0.05, 0.09, 0.16), stDark * 0.55);
let col = mix(mat.uPaperCol * 0.45, base, clamp(vInkOn, 0.25, 1.0));
(*s).albedo = col * mix(0.75, 1.05, clamp(dayScale * 0.7, 0.0, 1.0));
(*s).emissive = vec3f(0.0);
(*s).alpha = 1.0;
(*s).normal = in.N;
`;

const js = ( name, text ) => `export const ${ name } = /* wgsl */\`${ text.replace( /\\/g, '\\\\' ).replace( /`/g, '\\`' ).replace( /\$\{/g, '\\${' ) }\`;\n`;
const outPath = join( root, 'src/isle/fish/FishWGSL.js' );
writeFileSync(
	outPath,
	'// GENERATED by tools/fish-glsl2wgsl.mjs from tools/fish-shader/shader.original.ts (fishes2 watercolor GLSL).\n'
	+ js( 'FILM_FUNCS', FILM_FUNCS )
	+ js( 'FISH_VERT_FUNCS', FISH_VERT_FUNCS )
	+ js( 'FISH_FUNCS', FISH_FUNCS )
	+ js( 'FISH_EYE_FUNCS', FISH_EYE_FUNCS )
	+ js( 'FISH_VERTEX', FISH_VERTEX )
	+ js( 'FISH_INK_VERTEX', FISH_INK_VERTEX )
	+ js( 'FISH_SURFACE', FISH_SURFACE )
	+ js( 'FISH_SURFACE_LITE', FISH_SURFACE_LITE )
	+ js( 'FISH_INK_SURFACE', FISH_INK_SURFACE )
	+ js( 'FISH_EYE_SURFACE', FISH_EYE_SURFACE )
	+ js( 'FISH_GLASS_SURFACE', FISH_GLASS_SURFACE )
	+ js( 'FISH_OUTPUT', FISH_OUTPUT )
	+ js( 'HORSE_VERTEX', HORSE_VERTEX )
	+ js( 'HORSE_INK_VERTEX', HORSE_INK_VERTEX )
	+ js( 'HORSE_SURFACE', HORSE_SURFACE )
	+ js( 'HORSE_INK_SURFACE', HORSE_INK_SURFACE ),
);
console.log( 'Wrote', outPath );
