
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
export const FISH_OUTPUT = /* wgsl */``;
export const HORSE_VERTEX = /* wgsl */`
let isSchool = textureDimensions(uSchoolTex).y > 1u;
var sT0 = vec4f(0.0, 0.0, 0.0, 1.0);
var sT1 = vec4f(0.0, 0.0, 0.0, 1.0);
var hTime: f32 = mat.uT;
var hAct: f32 = mat.uAct;
var hNod: f32 = mat.uNod;
var w: f32 = mat.uMorph;
if (isSchool) {
	let ii = i32((*v).instance);
	sT0 = textureLoad(uSchoolTex, vec2i(ii, 0), 0);
	sT1 = textureLoad(uSchoolTex, vec2i(ii, 1), 0);
	let sT2 = textureLoad(uSchoolTex, vec2i(ii, 2), 0);
	hTime = sT2.x;
	hAct = mat.uAct * sT2.z;
	hNod = mat.uNod + 0.08 * sin(sT2.w);
}
let aSway = (*v).aSway;
let aFq = (*v).aFq;
let hn = (*v).aHead * hNod;
let hc = cos(hn); let hs = sin(hn);
var objectNormal = (*v).normal * (1.0 - w) + (*v).aMorphN * w;
objectNormal = vec3f(hc * objectNormal.x - hs * objectNormal.y, hs * objectNormal.x + hc * objectNormal.y, objectNormal.z);
var transformed = (*v).position * (1.0 - w) + (*v).aMorphP * w;
transformed += aSway.xyz * hAct * (sin(hTime * aFq + aSway.w) + 0.35 * sin(hTime * aFq * 2.3 + aSway.w * 1.7));
let hd = transformed.xy - mat.uPivot;
transformed = vec3f(mat.uPivot + vec2f(hc * hd.x - hs * hd.y, hs * hd.x + hc * hd.y), transformed.z);
(*v).position = transformed;
(*v).normal = objectNormal;
var instCov: f32 = clamp(1.0 - mat.hGlow.w, 0.0, 1.0);
if (isSchool) {
	let qLen = length(sT1);
	let qUnit = sT1 / max(qLen, 1e-5);
	instCov = fishDecodeInstCov(qLen);
	let pB = ((*v).model * vec4f(transformed, 1.0)).xyz;
	let nB = normalize(cofactor3((*v).model) * objectNormal);
	(*v).worldPos = sT0.xyz + fishQRot(qUnit, pB * sT0.w);
	(*v).worldNormal = fishQRot(qUnit, nB);
	(*v).useWorld = true;
}
(*o).vHorse = vec4f((*v).aFuv, (*v).aGlow, 0.0);
(*o).vTip = (*v).aTip;
(*o).vHLocal = vec4f(transformed, instCov);
`;
export const HORSE_INK_VERTEX = /* wgsl */`
let isSchool = textureDimensions(uSchoolTex).y > 1u;
var sT0 = vec4f(0.0, 0.0, 0.0, 1.0);
var sT1 = vec4f(0.0, 0.0, 0.0, 1.0);
var hNod: f32 = mat.uNod;
if (isSchool) {
	let ii = i32((*v).instance);
	sT0 = textureLoad(uSchoolTex, vec2i(ii, 0), 0);
	sT1 = textureLoad(uSchoolTex, vec2i(ii, 1), 0);
	let sT2 = textureLoad(uSchoolTex, vec2i(ii, 2), 0);
	hNod = mat.uNod + 0.08 * sin(sT2.w);
}
let hn = (*v).aHead * hNod;
let hc = cos(hn); let hs = sin(hn);
let w = mat.uMorph;
var objectNormal = (*v).normal * (1.0 - w) + (*v).aMorphN * w;
objectNormal = vec3f(hc * objectNormal.x - hs * objectNormal.y, hs * objectNormal.x + hc * objectNormal.y, objectNormal.z);
var transformed = (*v).position * (1.0 - w) + (*v).aMorphP * w;
let hd = transformed.xy - mat.uPivot;
transformed = vec3f(mat.uPivot + vec2f(hc * hd.x - hs * hd.y, hs * hd.x + hc * hd.y), transformed.z);
var inkWorld = ((*v).model * vec4f(transformed, 1.0)).xyz;
var inkScale = max(length((*v).model[0].xyz), 1e-6);
var qUnit = vec4f(0.0, 0.0, 0.0, 1.0);
var instCov: f32 = clamp(1.0 - mat.hGlow.w, 0.0, 1.0);
if (isSchool) {
	let qLen = length(sT1);
	qUnit = sT1 / max(qLen, 1e-5);
	instCov = fishDecodeInstCov(qLen);
	let pB0 = ((*v).model * vec4f(transformed, 1.0)).xyz;
	inkWorld = sT0.xyz + fishQRot(qUnit, pB0 * sT0.w);
	inkScale = max(sT0.w * inkScale, 1e-6);
}
let normDist = max(0.35, length(frame.cameraPos - inkWorld) / inkScale);
let nib = 0.78 + 0.22 * sin(transformed.y * 21.0 + transformed.x * 15.0);
let farFade = 1.0 - smoothstep(14.0, 46.0, normDist);
let inkW = 0.00135 * clamp(normDist * 0.52, 0.50, 2.2) * nib * clamp(mat.uWcB.x, 0.0, 1.3) * farFade;
let nLen = max(length(objectNormal), 1e-5);
let outH = transformed + (objectNormal / nLen) * inkW;
(*v).position = outH;
(*v).normal = objectNormal;
if (isSchool) {
	let pB = ((*v).model * vec4f(outH, 1.0)).xyz;
	let nB = normalize(cofactor3((*v).model) * objectNormal);
	(*v).worldPos = sT0.xyz + fishQRot(qUnit, pB * sT0.w);
	(*v).worldNormal = fishQRot(qUnit, nB);
	(*v).useWorld = true;
}
(*o).vHorse = vec4f(0.0, 0.0, 0.0, mat.uWcB.x * farFade);
(*o).vTip = vec4f(0.0);
(*o).vHLocal = vec4f(transformed, instCov);
`;
export const HORSE_SURFACE = /* wgsl */`
if (!fishInstKeep(in.pixel, in.vs.vHLocal.w)) { discard; }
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
export const HORSE_INK_SURFACE = /* wgsl */`
if (!fishInstKeep(in.pixel, in.vs.vHLocal.w)) { discard; }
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
export const IMPOSTER_VERTEX = /* wgsl */`
let ii = i32((*v).instance);
let sT0 = textureLoad(uSchoolTex, vec2i(ii, 0), 0);
let sT1 = textureLoad(uSchoolTex, vec2i(ii, 1), 0);
let sT2 = textureLoad(uSchoolTex, vec2i(ii, 2), 0);
let sT3 = textureLoad(uSchoolTex, vec2i(ii, 3), 0);
let qLen = length(sT1);
let qUnit = sT1 / max(qLen, 1e-5);
var p = (*v).position;
var n = (*v).normal;
// x in [-1 (tail), +1 (snout)]: travelling swimming wave + turn C-bend (or wing wave for rays when uImpStyle.z > 0.5)
let sBack = clamp((0.85 - p.x) * 0.55, 0.0, 1.0);
let ph = sT2.x * mat.uImpWave.x - sBack * mat.uImpWave.y;
if (mat.uImpWave.z > 0.5) {
	let span = abs(p.z);
	p.y += sin(ph - span * 2.2) * span * span * 0.22 * sT2.z;
} else {
	let amp = mat.uImpWave.w * sT2.z * (0.14 + 0.86 * sBack * sBack);
	let bend = -sT3.x * sBack * sBack * 0.7;
	p.z += sin(ph) * amp + bend;
	p.y += sT3.y * sBack * sBack * 0.45;
}
p *= mat.uImpDim.xyz;
(*v).worldPos = sT0.xyz + fishQRot(qUnit, p * sT0.w);
(*v).worldNormal = normalize(fishQRot(qUnit, n / max(mat.uImpDim.xyz, vec3f(0.05))));
(*v).useWorld = true;
(*o).vImpCov = fishDecodeInstCov(qLen) * mat.uImpDim.w;
`;
export const IMPOSTER_SURFACE = /* wgsl */`
if (!fishInstKeep(in.pixel, in.vs.vImpCov)) { discard; }
let nW = normalize(in.N);
let vW = normalize(in.V);
let L = wcKeyDir(vec3f(0.35, 0.86, 0.36));
let tone = wcWorldTone(in.P.y, vec3f(1.0, 0.98, 0.93), 0.22);
let dayScale = max(dot(tone.rgb, vec3f(0.2126, 0.7152, 0.0722)), 0.25);
let ndl = dot(nW, L) * 0.5 + 0.5;
// Countershading gradient from vertex color weights (r=top, g=side, b=belly)
let alb = max(mat.uImpTop * in.color.r + mat.uImpSide * in.color.g + mat.uImpBelly * in.color.b, vec3f(0.0));
let deep = wcConc(alb, 0.6) * vec3f(0.56, 0.66, 0.76);
let lit = alb * (tone.rgb / dayScale) * 1.05;
var wc = mix(deep, lit, smoothstep(0.18, 0.60, ndl));
let silver = mat.uImpShine.x;
let irid = mat.uImpShine.y;
if (silver > 0.06 || irid > 0.08) {
	let flankM = clamp(1.0 - abs(nW.y) * 0.76, 0.15, 1.0);
	wc += wcShinyGuanine(nW, vW, L, silver, irid, flankM, 0.55, alb) * (1.0 - tone.a * 0.38);
}
(*s).albedo = max(wc * dayScale + mat.emissive, vec3f(0.0));
(*s).emissive = vec3f(0.0);
(*s).alpha = 1.0;
(*s).normal = nW;
`;
