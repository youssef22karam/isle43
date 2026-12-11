var rayMod: f32 = select((0.8 + 0.2 * smoothstep(0.0, 0.4, dRay)), 1.0, (mat.fPattern > 7.5 && mat.fPattern < 8.5));
col = mix(col, mat.fSpotCol, clamp(pat, 0.0, 1.0) * (0.68 + 0.22 * fNoise(vec2f(rx * 1.7, v * 21.0))) * rayMod);
}
col *= 1.0 + (fNoise(vec2f(u * 118.0, v * 155.0)) - 0.5) * 0.06;
var lsd: f32 = mat.fLivB.w;
{
var st1: f32 = fNoise(vec2f(u * mat.fRays * 0.9 + lsd, v * 2.6 + lsd * 1.7));
var st2: f32 = fNoise(vec2f(u * mat.fRays * 3.1 - lsd, v * 7.0 + lsd));
var cloud: f32 = fNoise(vec2f(u * 5.0 + lsd * 2.3, v * 3.2 - lsd));
col *= 1.0 + ((st1 - 0.5) * 0.55 + (st2 - 0.5) * 0.25 + (cloud - 0.5) * 0.5) * mat.fLivA.y * 0.85;
if (mat.fLivC.x > 0.5) {
var gid: f32 = floor(rx + 0.5);
var stag: f32 = (fHash(vec2f(gid, 7.0 + lsd)) - 0.5) * 0.36 + 0.12 * sin(u * 8.0 + lsd);
var bv: f32 = pow(v, 0.85) * mat.fLivC.x + stag;
var bw: f32 = 0.15 + 0.11 * fHash(vec2f(gid, floor(bv) + lsd));
var arc: f32 = (1.0 - smoothstep(bw - 0.07, bw + 0.06, abs(fract(bv) - 0.5))) * smoothstep(0.10, 0.24, v) * (1.0 - 0.6 * smoothstep(0.86, 1.0, v));
arc *= (0.45 + 0.55 * smoothstep(0.05, 0.5, dRay)) * (0.6 + 0.4 * fNoise(vec2f(rx * 2.0 + lsd, v * 34.0)));
arc *= step(0.12, fHash(vec2f(gid + 31.0, floor(bv) + lsd)));
col = mix(col, mat.fPig, clamp(arc * mat.fLivC.y, 0.0, 1.0));
}
if (isCaudal && mat.fLivA.w > 0.001) {
var sw: f32 = 0.085 + 0.03 * fNoise(vec2f(v * 6.0, lsd));
var stp: f32 = exp(-pow((u - mat.fLivC.z) / sw, 2.0)) * (1.0 - smoothstep(0.45, 0.98, v));
col = mix(col, mat.fPig, stp * mat.fLivA.w);
}
if (mat.fLivA.z > 0.001) {
var lobeU: f32 = select(1.0 - u, abs(u - 0.5) * 2.0, isCaudal);
var ew: f32 = 0.10 + 0.05 * fNoise(vec2f(v * 5.0 + lsd, 3.0));
var le: f32 = smoothstep(1.0 - ew * 2.2, 1.0 - ew * 0.4, lobeU) * smoothstep(0.08, 0.3, v);
col = mix(col, mat.fPig, le * mat.fLivA.z * 0.85);
}
if (mat.fLivB.x > 0.001) {
var vv: f32 = v + 0.05 * (fNoise(vec2f(u * mat.fRays * 0.6 + lsd, 1.0)) - 0.5);
var sub: f32 = smoothstep(0.66, 0.80, vv) * (1.0 - smoothstep(0.90, 0.965, vv));
col = mix(col, mat.fPig, sub * mat.fLivB.x * 0.8);
col = mix(col, col * 1.25 + 0.08, smoothstep(0.93, 0.985, vv) * mat.fLivB.x * 0.6);
}
if (mat.fLivB.y > 0.001) {
var bb: f32 = 1.0 - smoothstep(0.17, 0.36 + 0.06 * fNoise(vec2f(u * 7.0, lsd)), v);
col = mix(col, mat.fPig, bb * mat.fLivB.y * 0.75);
}
var rp: f32 = ray1 * (0.55 + 0.45 * fNoise(vec2f(rid + lsd, v * 9.0)));
col = select(mix(col, col * 1.28 + 0.05, rp * -mat.fLivA.x), mix(col, mat.fPig, rp * mat.fLivA.x * 0.7), mat.fLivA.x >= 0.0);
}
for (var i: i32 = 0; i < 3; i++) {
var m: vec4f = mat.fMark[i];
if (m.y > m.x) {
var zone: f32 = smoothstep(m.x - 0.016, m.x + 0.01, v) * (1.0 - smoothstep(m.y - 0.01, m.y + 0.016, v));
zone *= smoothstep(m.z - 0.025, m.z + 0.01, u) * (1.0 - smoothstep(m.w - 0.01, m.w + 0.025, u));
col = mix(col, mat.fMarkCol[i].rgb, zone * 0.94);
}
}
var groove: f32 = (1.0 - ray) * (0.5 - 0.5 * cos(6.2831853 * (rx - 0.5))) * rLod;
col *= 1.0 - groove * 0.085;
var rayTint: vec3f = mix(col * 1.10 + vec3f(0.024, 0.026, 0.022), col * 0.90, 1.0 - joints);
col = mix(col, rayTint, ray * mix(0.24, 0.44, rLod));
if (!isLead) {
var gapId: f32 = floor(rx + 0.5);
var jag: f32 = fHash(vec2f(gapId, 11.0));
var jag2: f32 = fHash(vec2f(gapId, 23.0));
var sgn: f32 = fract(rx) - 0.5;
var asym: f32 = select(dRay, clamp(dRay + 0.14 * sgn * (1.0 - dRay), 0.0, 1.0), mat.fIncise > 0.18);
var arch: f32 = pow(sin(clamp(asym, 0.0, 1.0) * 1.5707963), mix(1.55, 1.15, clamp(mat.fIncise, 0.0, 1.0)));
var baseScallop: f32 = select(0.022, 0.012, isCaudal);
var crownCut: f32 = select(0.0, pow(clamp((mat.fFray - 0.25) / 0.75, 0.0, 1.0), 1.15) * 0.26 * (1.0 - smoothstep(0.0, 0.22, 1.0 - dRay)), mat.fFray > 0.32);
var effInc: f32 = max(mat.fIncise * 0.84, baseScallop + mat.fFray * 0.10 + crownCut);
var notch: f32 = arch * (effInc * (0.80 + 0.30 * jag2) + mat.fFray * 0.09 * jag * jag);
if (v > 1.0 - notch) { discard; }
wcFinMargin = max(wcFinMargin, smoothstep(0.065, 0.0, (1.0 - notch) - v));
if (mat.fLivB.z > 0.001) {
if (fHash(vec2f(gapId, 41.0 + lsd)) < mat.fLivB.z * 0.4) {
var depth: f32 = (0.08 + 0.42 * fHash(vec2f(gapId, 57.0 + lsd))) * (0.4 + 0.6 * mat.fLivB.z);
var tt: f32 = (v - (1.0 - depth)) / depth;
if (tt > 0.0 && (1.0 - dRay) < 0.6 * pow(tt, 0.75)) { discard; }
}
var er: f32 = fNoise(vec2f(rx * 0.55 + lsd, lsd * 3.0));
var bite: f32 = smoothstep(0.6, 0.9, er) * 0.075 * mat.fLivB.z + 0.02 * mat.fLivB.z * fNoise(vec2f(rx * 2.3, lsd));
if (v > 1.0 - bite) { discard; }
}
}
} else {
var cera: f32 = fNoise(vec2f(u * 85.0, v * 210.0)) * 0.6 + (0.5 + 0.5 * sin(u * 260.0)) * 0.4;
col *= 0.96 + 0.055 * cera;
finH = (1.0 - root) * (cera - 0.5) * 0.00018 * mat.uL * smoothstep(0.1, 0.5, v);
var cv: f32 = v + 0.07 * (fNoise(vec2f(u * 6.0 + mat.fLivB.w, 2.0)) - 0.5);
col = mix(col, mat.fPig, smoothstep(0.6, 0.98, cv) * mat.fLivB.x * 0.7);
col *= 1.0 + (fNoise(vec2f(u * 4.0 + mat.fLivB.w, v * 3.0)) - 0.5) * 0.22 * mat.fLivA.y;
}
var edgeM: f32 = smoothstep(1.0 - mat.fEdgeW, 1.0 - mat.fEdgeW * 0.32, v) * step(0.001, mat.fEdgeW);
col = mix(col, mat.fEdge, edgeM);
col = mix(col, skin, root);
if (mat.fRays > 0.5) { col *= 1.0 - 0.17 * root * (1.0 - finRay) * smoothstep(0.03, 0.14, v); }
var ocelM: f32 = 0.0;
if (mat.fOcel.w > 0.5) {
var do2: vec2f = vec2f((u - mat.fOcel.x) * 1.45, v - mat.fOcel.y);
var od: f32 = length(do2) / max(mat.fOcel.z, 0.01);
var halo: f32 = (1.0 - smoothstep(0.86, 1.24, od)) * smoothstep(0.55, 0.82, od);
var core: f32 = 1.0 - smoothstep(0.68, 0.88, od);
col = mix(col, mat.fOcelRing, halo * 0.92);
col = mix(col, mat.fOcelCol * (1.0 - 0.14 * ray), core * 0.97);
ocelM = clamp(halo + core, 0.0, 1.0);
}
var fp: vec4f = textureSample(uPaperTex, smpLinearRepeat, vec2f(u * 2.2, v * 1.9) + vec2f(mat.fLivB.w * 0.13));
var fBloom: f32 = (fp.b - 0.5) * 0.26 * mat.uWcB.y;
col = select(col * (1.0 + (-fBloom) * 0.18 * (1.0 - root * 0.6)), mix(col, wcConcentrate(col, 0.62), fBloom * (1.0 - root * 0.6)), fBloom > 0.0);
if (mat.fRays > 0.5) {
var rayInk: vec3f = mix(wcConcentrate(col, 0.9), mat.uInkCol, 0.38 * mat.uWcB.x);
col = mix(col, rayInk, finRay * (0.22 + 0.16 * smoothstep(0.15, 0.85, v)) * (1.0 - root * 0.65) * mat.uWcB.z);
}
var outerRim: f32 = max(wcFinMargin, smoothstep(0.91, 0.995, v));
var sideRim: f32 = max(1.0 - smoothstep(0.0, 0.024, u), smoothstep(0.976, 1.0, u)) * smoothstep(0.08, 0.25, v);
var finRim: f32 = max(outerRim, sideRim * 0.85) * (0.68 + 0.42 * fp.g);
var rimWash: vec3f = mix(wcConcentrate(col, 1.15), mat.uInkCol, 0.42 * mat.uWcB.x);
col = mix(col, rimWash, clamp(finRim * 0.55 * max(mat.uWcA.y, mat.uWcB.x), 0.0, 0.62) * (1.0 - root * 0.5));
col = mix(wcConcentrate(col, 0.22 * (1.0 - root)), col, mat.uStageDark);
skH *= root;
skBody *= root;
{ let sw_ = max(col, vec3f(0.0)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
var a: f32 = select(mat.fMembrane, mix(mat.fMembrane, min(1.0, mat.fMembrane + 0.38), ray * 0.92), mat.fRays > 0.5);
if (mat.fRays > 0.5) { a *= 1.0 - mat.fLivC.w * smoothstep(0.45, 1.0, v) * (1.0 - ray * 0.85) * 0.32; }
a = mix(a, 1.0, outerRim * 0.72);
a = mix(a, 1.0, max(max(root, ocelM * 0.92), (1.0 - smoothstep(0.0, 0.14, v)) * 0.82));
a = mix(a, 1.0, edgeM * 0.78);
if (mat.fMembrane < 0.99) { a = mix(0.76, 1.0, clamp(a, 0.0, 1.0)); }
diffuseColor.a = clamp(a, 0.0, 1.0);
var silkThin: f32 = (1.0 - diffuseColor.a * 0.82) * smoothstep(0.35, 0.96, v);
finGlow = col * (0.08 + 0.05 * (1.0 - ray)) * silkThin;
}
if (mat.fIsGill > 0.5) {
var gb: f32 = clamp(vEye.y, 0.0, 1.0); var part: f32 = vEye.z;
var breathLight: f32 = smoothstep(0.0, 0.85, mat.uBreath);
var occ: f32 = mix(0.26, 1.08, breathLight);
var gcol: vec3f;
if (part < 1.5) {
var fxi0: f32 = vEye.x;
var archId: f32 = floor(part * 37.0);
var idApprox: f32 = floor(fxi0);
var h0: f32 = fHash(vec2f(idApprox, archId));
var sway: f32 = (0.12 * sin(gb * 8.5 + h0 * 6.283 + mat.uBreathPhase * 0.5) + 0.06 * sin(fxi0 * 0.55 + gb * 4.0)) * smoothstep(0.18, 0.96, gb);
var fxi: f32 = fxi0 + sway;
var id: f32 = floor(fxi); var fr: f32 = fract(fxi);
var hsh: f32 = fHash(vec2f(id, archId));
var hsh2: f32 = fHash(vec2f(id + 19.3, archId + 7.1));
var dCent: f32 = abs(fr - 0.5) * 2.0;
var tipCap: f32 = 0.84 + 0.16 * hsh - 0.17 * pow(max(dCent, 1e-4), 1.55) * smoothstep(0.55, 0.98, gb);
if (gb > tipCap) { discard; }
var fw: f32 = fwidth(fxi);
var lod: f32 = 1.0 - smoothstep(0.32, 0.96, fw);
var lamLod: f32 = 1.0 - smoothstep(0.12, 0.52, fw);
var dCyl: f32 = clamp(dCent * 1.08, 0.0, 1.0);
var cyl: f32 = sqrt(max(0.0, 1.0 - dCyl * dCyl));
var gap: f32 = smoothstep(0.0, 0.24, fr) * (1.0 - smoothstep(0.76, 1.0, fr));
var tuft: f32 = 0.84 + 0.28 * fNoise(vec2f(id * 0.34 + archId, gb * 3.8));
var lamWave: f32 = 0.5 + 0.5 * sin(gb * 295.0 + id * 2.13 + hsh2 * 6.283);
var lamPleat: f32 = mix(1.0, 0.74 + 0.26 * lamWave, lamLod);
var venous: vec3f = vec3f(0.42, 0.018, 0.036);
var arterial: vec3f = vec3f(0.86, 0.048, 0.054);
var tipRuby: vec3f = vec3f(0.95, 0.135, 0.115);
var filCol: vec3f = mix(venous, arterial, smoothstep(0.14, 0.48, gb));
filCol = mix(filCol, tipRuby, smoothstep(0.62, 0.96, gb) * (0.65 + 0.35 * hsh2));
filCol *= (0.76 + 0.44 * hsh) * tuft * mix(1.0, 0.18 + 0.82 * gap * (0.72 + 0.28 * cyl), lod) * lamPleat;
filCol += vec3f(0.16, 0.018, 0.020) * (cyl * cyl * cyl) * smoothstep(0.22, 0.88, gb) * lod;
var archMask: f32 = 1.0 - smoothstep(0.11, 0.19, gb);
var rakerTooth: f32 = smoothstep(0.24, 0.58, abs(fract(fxi0 * 0.38) - 0.5) * 2.0);
var rakerZone: f32 = 1.0 - smoothstep(0.05, 0.11, gb);
var archCol: vec3f = mix(vec3f(0.76, 0.46, 0.44), vec3f(0.92, 0.83, 0.76), 0.58 + 0.42 * rakerTooth);
archCol *= 0.82 + 0.18 * (1.0 - rakerZone * (1.0 - rakerTooth));
var vessel: f32 = smoothstep(0.55, 0.95, cyl) * smoothstep(0.07, 0.17, gb) * archMask;
archCol = mix(archCol, vec3f(0.62, 0.08, 0.09), vessel * 0.45 * lod);
gcol = mix(filCol, archCol, archMask);
var tierShade: f32 = mix(1.04, 0.46, clamp(part, 0.0, 1.0));
var rootAO: f32 = 0.36 + 0.64 * smoothstep(0.06, 0.72, gb);
gcol *= tierShade * rootAO;
var archRidge: f32 = archMask * sin(clamp(gb / 0.18, 0.0, 1.0) * 3.1415926) * 0.65;
var filRidge: f32 = (1.0 - archMask) * (cyl * 0.85 + lamWave * 0.22 * lamLod) * lod;
gillH = (archRidge + filRidge) * 0.00095 * mat.uL;
finGlow = filCol * (0.20 + 0.16 * smoothstep(0.55, 0.95, gb)) * occ * tierShade * (1.0 - archMask);
eyeMetal = 0.0;
eyeRough = mix(0.22, 0.36, archMask) - 0.06 * cyl * (1.0 - archMask);
} else if (part < 5.5) {
var nLin: f32 = fNoise(vec2f(vEye.x * 0.55, gb * 14.0)) * 0.65 + fNoise(vec2f(vEye.x * 1.4, gb * 36.0)) * 0.35;
var pearly: vec3f = vec3f(0.76, 0.62, 0.60);
var vascMid: vec3f = vec3f(0.36, 0.07, 0.09);
var deepPocket: vec3f = vec3f(0.045, 0.008, 0.014);
var lin: vec3f = mix(pearly, vascMid, smoothstep(0.04, 0.58, gb));
lin = mix(lin, deepPocket, smoothstep(0.48, 0.96, gb));
var dPs: f32 = (gb - 0.34) / 0.22;
var pseudo: f32 = exp(-dPs * dPs) * (1.0 - smoothstep(0.15, 0.55, vEye.w));
lin = mix(lin, vec3f(0.68, 0.12, 0.14), pseudo * 0.42);
gcol = lin * (0.84 + 0.30 * nLin);
gillH = (nLin - 0.5) * 0.00032 * mat.uL;
eyeMetal = 0.08 * (1.0 - smoothstep(0.0, 0.45, gb));
eyeRough = 0.28;
} else {
var nCh: f32 = fNoise(vec2f(vEye.x * 0.48, gb * 18.0)) * 0.6 + fNoise(vec2f(vEye.x * 1.35, gb * 44.0)) * 0.4;
var rimWall: vec3f = vec3f(0.14, 0.032, 0.042);
var cavityDark: vec3f = vec3f(0.022, 0.005, 0.009);
gcol = mix(rimWall, cavityDark, smoothstep(0.18, 0.85, gb)) * (0.82 + 0.34 * nCh);
gillH = (nCh - 0.5) * 0.00022 * mat.uL;
eyeMetal = 0.0;
eyeRough = 0.52;
}
{ let sw_ = gcol * occ; diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
}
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
		// Crystalline guanine mirror reflection & structural iridescence for shiny / silvery species
		if (mat.fIsSkin > 0.5 && (mat.sSilver > 0.06 || mat.pCoat.z > 0.08)) {
			let ndv = clamp(ndvAbs, 0.0, 1.0);
			let pearl = mix(vec3f(0.86, 0.95, 1.02), vec3f(1.02, 0.96, 0.88), smoothstep(0.25, 0.85, nW.y * 0.5 + 0.5 + 0.2 * wash));
			let pMask = (1.0 - ndv * 0.45) * smoothstep(0.14, 0.76, skHN) * (1.0 - 0.48 * skCrease);
			wc = mix(wc, pearl * (0.45 + 0.68 * wc), clamp(mat.sSilver * pMask * 0.52, 0.0, 0.52));
			let facet = clamp(skBody * (0.65 + 0.7 * skHash.x) * (1.0 - 0.55 * skCrease), 0.0, 1.4);
			wc += wcShinyGuanine(nW, vW, L, mat.sSilver, mat.pCoat.z, smoothstep(0.10, 0.68, skHN), facet, alb) * (1.0 - stDark * 0.38);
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

	// Scale reflected watercolor wash by world day/depth luminance, keep bioluminescent emissive crisp at night & in the deep!
	let bioDark = max(clamp(frame.night, 0.0, 1.0), smoothstep(42.0, 118.0, max(0.0, frame.seaLevel - in.P.y)));
	let bioGlow = mat.emissive * mix(1.1, 1.85, bioDark);
	if (mat.fIsFin < 0.5 && mat.fIsGlass < 0.5) { diffuseColor.a = 1.0; }
	(*s).albedo = max(wc * dayScale + bioGlow, vec3f(0.0));
	(*s).emissive = vec3f(0.0);
	(*s).alpha = diffuseColor.a;
	(*s).normal = nW;
}
`;
export const FISH_SURFACE_LITE = /* wgsl */`

if (!fishInstKeep(in.pixel, in.vs.vInstCov)) { discard; }
let lodMe = mat.pSheen.w;
let lodCov = select(select(mat.uLod.x, mat.uLod.y, lodMe > 0.5), mat.uLod.z, lodMe > 1.5);
if (lodCov < 0.9995) {
	let lodN = fract(52.9829189 * fract(dot(in.pixel, vec2f(0.06711056, 0.00583715))));
	let lodKeep = select((lodN < lodCov), (lodN >= 1.0 - lodCov), abs(mat.uLod.w - lodMe) < 0.5);
	if (lodCov <= 0.0005 || !lodKeep) { discard; }
}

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
if (mat.fIsSkin > 0.5 && (mat.sSilver > 0.06 || mat.pCoat.z > 0.08)) {
	let flankM = clamp(1.0 - abs(nW.y) * 0.78, 0.15, 1.0);
	wc += wcShinyGuanine(nW, vW, L, mat.sSilver, mat.pCoat.z, flankM, 0.65, alb) * (1.0 - tone.a * 0.38);
}
let graz = 1.0 - abs(dot(nW, vW));
wc = mix(wc, mat.uInkCol, smoothstep(0.68, 0.92, graz) * 0.28 * mat.uWcB.x);
let bioDark = max(clamp(frame.night, 0.0, 1.0), smoothstep(42.0, 118.0, max(0.0, frame.seaLevel - in.P.y)));
(*s).albedo = max(wc * dayScale + mat.emissive * mix(1.1, 1.85, bioDark), vec3f(0.0));
(*s).emissive = vec3f(0.0);
(*s).alpha = diffuseColor.a;
(*s).normal = nW;
`;
export const FISH_INK_SURFACE = /* wgsl */`

if (!fishInstKeep(in.pixel, in.vs.vInstCov)) { discard; }
let lodMe = mat.pSheen.w;
let lodCov = select(select(mat.uLod.x, mat.uLod.y, lodMe > 0.5), mat.uLod.z, lodMe > 1.5);
if (lodCov < 0.9995) {
	let lodN = fract(52.9829189 * fract(dot(in.pixel, vec2f(0.06711056, 0.00583715))));
	let lodKeep = select((lodN < lodCov), (lodN >= 1.0 - lodCov), abs(mat.uLod.w - lodMe) < 0.5);
	if (lodCov <= 0.0005 || !lodKeep) { discard; }
}

let vInkOn = in.vs.vFinA.w;
if (vInkOn < 0.04) { discard; }
#if FISH_SOCKET_CUT
let vBindP = in.vs.vBind.xyz;
var bilatCut: bool = (mat.uOrbitC[0].z * mat.uOrbitC[1].z) < -1e-6;
for (var k: i32 = 0; k < 2; k++) {
if (bilatCut && vBindP.z * sign(mat.uOrbitC[k].z) < 0.0012 * mat.uL) { continue; }
var q: vec3f = vBindP - mat.uOrbitC[k].xyz;
var h: f32 = dot(q, mat.uOrbitN[k].xyz);
var d: vec3f = q - h * mat.uOrbitN[k].xyz;
if (h > -mat.uOrbitN[k].w && h < mat.uOrbitC[k].w * 1.45 && dot(d,d) < mat.uOrbitC[k].w * mat.uOrbitC[k].w) { discard; }
}
if (mat.uOralC.w > 0.0) {
var oq: vec3f = vBindP - mat.uOralC.xyz;
var oh: f32 = dot(oq, mat.uOralN.xyz);
var od: vec3f = oq - oh * mat.uOralN.xyz;
if (oh > -mat.uOralN.w && dot(od, od) < mat.uOralC.w * mat.uOralC.w) { discard; }
}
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
export const FISH_EYE_SURFACE = /* wgsl */`

if (!fishInstKeep(in.pixel, in.vs.vInstCov)) { discard; }
let lodMe = mat.pSheen.w;
let lodCov = select(select(mat.uLod.x, mat.uLod.y, lodMe > 0.5), mat.uLod.z, lodMe > 1.5);
if (lodCov < 0.9995) {
	let lodN = fract(52.9829189 * fract(dot(in.pixel, vec2f(0.06711056, 0.00583715))));
	let lodKeep = select((lodN < lodCov), (lodN >= 1.0 - lodCov), abs(mat.uLod.w - lodMe) < 0.5);
	if (lodCov <= 0.0005 || !lodKeep) { discard; }
}

let vEye = in.vs.vEye;
let vEyeO = in.vs.vEyeO.xyz;
var diffuseColor = vec4f(mat.color, mat.opacity) * in.color;
var eyeMetal: f32 = -1.0; var eyeRough: f32 = -1.0; var eyeShine: f32 = 0.0; var eyePup: f32 = 0.0;
if (abs(vEye.w) > 0.5) {
var thF: f32 = acos(clamp(vEyeO.z, -1.0, 1.0));
if (thF > mat.eGeo.x * 1.095) { discard; }
var q: vec2f = vEye.xy;
var rho: f32 = length(q);
var dir: vec2f = q / max(rho, 1e-4);
var rim: f32 = thF / max(mat.eGeo.x, 0.05);
var fx: vec2f = vEyeO.xy / max(sin(mat.eGeo.x), 0.05);
var lid: f32 = smoothstep(0.7, 1.02, rim);
var rp: f32 = mat.eParm.y * mix(1.0, 1.32, mat.uPupil);
var pk: f32 = mat.eParm.x; var pd: f32;
if (pk < 0.5) { pd = rho - rp; } else if (pk < 1.5) { pd = rho - rp * (1.0 + 0.2 * smoothstep(0.1, 1.0, dir.x)); } else if (pk < 2.5) {
var e2: vec2f = vec2f(rp * mix(0.3, 1.0, mat.uPupil), rp * 1.25);
pd = (length(q / e2) - 1.0) * e2.x;
} else if (pk < 3.5) {
var e2: vec2f = vec2f(rp * 1.22, rp * mix(0.64, 0.9, mat.uPupil));
pd = (length(q / e2) - 1.0) * e2.y;
} else {
var e2: vec2f = vec2f(rp * 1.3, rp * 0.95);
var el: f32 = (length(q / e2) - 1.0) * e2.y;
var lobe: f32 = (length((q - vec2f(0.0, rp * 0.8)) / vec2f(rp * 0.95, rp * mix(1.3, 0.9, mat.uPupil))) - 1.0) * rp + 0.07 * rp * cos(q.x / rp * 10.0);
pd = max(el, -lobe);
}
var t: f32 = clamp((rho - rp) / max(1.0 - rp, 0.1), 0.0, 1.0);
var sd: vec2f = dir + mat.eGeo.z;
var fib: f32 = fNoise(sd * 15.0 + t * 1.7) * 0.5 + fNoise(sd * 44.0 + 5.2 + t * 3.1) * 0.3 + fNoise(sd * 97.0 + 9.7 + t * 5.0) * 0.2;
var mott: f32 = fNoise(q * 4.6 + mat.eGeo.z * 3.0 + 7.3) * 0.6 + fNoise(q * 10.5 + 2.1) * 0.4;
var cg: vec2f = q * 27.0 + mat.eGeo.z;
var ci: vec2f = floor(cg); var cf: vec2f = fract(cg) - 0.5;
var ch: f32 = fHash(ci);
var co: vec2f = (vec2f(fHash(ci + 2.3), fHash(ci + 8.1)) - 0.5) * 0.7;
var clod: f32 = 1.0 - smoothstep(0.3, 0.9, max(fwidth(cg.x), fwidth(cg.y)));
var dens: f32 = clamp(0.2 + 1.3 * mat.eGeo.w * smoothstep(-0.3, 0.9, q.y) + 0.3 * smoothstep(0.55, 1.0, t) + (mott - 0.5) * 0.8, 0.0, 0.96);
var mel: f32 = (1.0 - smoothstep(0.14, 0.36 + 0.12 * ch, length(cf - co))) * step(1.0 - dens, ch);
var pg: vec2f = q * 85.0 + mat.eGeo.z * 2.0;
var plod: f32 = 1.0 - smoothstep(0.3, 0.9, max(fwidth(pg.x), fwidth(pg.y)));
var plate: f32 = fHash(floor(pg));
var ang: f32 = atan2(q.y, q.x);
var radStroma: f32 = 0.5 + 0.5 * sin(ang * 42.0 + fib * 4.2);
var iris: vec3f = mix(mat.eIris2, mat.eIris, smoothstep(0.04, 0.36, t));
iris *= 0.64 + 0.18 * fib + 0.09 * radStroma * (1.0 - 0.5 * t) + 0.38 * (mott - 0.5);
iris *= 1.0 + plod * (plate - 0.5) * 0.34;
iris += mat.eIris2 * 0.26 * plod * step(0.9, plate) * (1.0 - smoothstep(0.5, 1.0, t));
iris = mix(iris, iris * 0.16, mel * clod * 0.85);
iris *= 1.0 - (1.0 - clod) * dens * 0.22;
iris *= 1.0 - mat.eGeo.w * 0.88 * smoothstep(-0.05, 0.95, q.y);
iris = mix(iris, iris * 0.24, smoothstep(0.80, 1.0, rho));
var irisBright: f32 = smoothstep(0.04, 0.18, dot(mat.eIris, vec3f(0.2126, 0.7152, 0.0722)));
var ring: f32 = exp(-pow((pd - 0.035) / 0.028, 2.0));
iris = mix(iris, mat.eIris2 * (1.1 + 0.2 * irisBright) + 0.025 * irisBright, ring * (0.32 + 0.42 * irisBright));
var beyond: f32 = smoothstep(0.98, 1.07, rho);
var col: vec3f = mix(iris, mat.eGlobe * (0.75 + 0.5 * mott), beyond);
var veil: f32 = mat.eGeo.y * smoothstep(0.3, 0.62, abs(fx.x) + 0.12 * fx.y * fx.y);
var pe: f32 = smoothstep(-0.014, 0.016, pd);
var lens: vec3f = mat.ePupil + vec3f(0.004, 0.012, 0.02) * (1.0 - smoothstep(0.0, rp, rho));
col = mix(lens, col, pe);
col = mix(col, vec3f(0.6, 0.64, 0.62) * (0.8 + 0.3 * mott), veil * 0.5);
col *= 1.0 - 0.8 * lid * lid;
col *= 1.0 - 0.25 * smoothstep(0.2, 1.0, fx.y);
{ let sw_ = col; diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
var isIris: f32 = pe * (1.0 - beyond);
eyeMetal = isIris * mat.eParm.w * (1.0 - 0.7 * mel * clod) * (1.0 - 0.6 * lid) * (1.0 - 0.6 * veil);
eyeRough = mix(0.05, 0.22 + 0.14 * fib + 0.2 * plod * (plate - 0.5), pe) + veil * 0.3;
eyeShine = mat.eParm.z * (1.0 - pe) * (1.0 - veil);
eyePup = 1.0 - pe;
}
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
export const FISH_GLASS_SURFACE = /* wgsl */`

if (!fishInstKeep(in.pixel, in.vs.vInstCov)) { discard; }
let lodMe = mat.pSheen.w;
let lodCov = select(select(mat.uLod.x, mat.uLod.y, lodMe > 0.5), mat.uLod.z, lodMe > 1.5);
if (lodCov < 0.9995) {
	let lodN = fract(52.9829189 * fract(dot(in.pixel, vec2f(0.06711056, 0.00583715))));
	let lodKeep = select((lodN < lodCov), (lodN >= 1.0 - lodCov), abs(mat.uLod.w - lodMe) < 0.5);
	if (lodCov <= 0.0005 || !lodKeep) { discard; }
}
