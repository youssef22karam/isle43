	var localBreath: f32 = sBreath;
	if (mat.fIsCover > 0.5) {
		var waveLag: f32 = aEye.z * 1.15 - aEye.x * 0.34;
		var waveMod: f32 = 1.0 + 0.14 * sin(sBreathPh - waveLag);
		var sealTuck: f32 = -0.16 * aEye.w * mat.uBreathIn * (1.0 - smoothstep(0.25, 0.75, sBreath));
		var trailLag: f32 = 0.15 * aEye.w * smoothstep(0.08, 0.9, sBreath) * (0.5 + 0.5 * sin(sBreathPh - 0.85 - aEye.x * 1.6));
		localBreath = max(-0.18 * aEye.w, sBreath * waveMod + sealTuck + trailLag);
	} else if (mat.fIsGill > 0.5 && aEye.z < 1.5) {
		var slitLag: f32 = aEye.w * 1.15;
		var tipFlex: f32 = pow(max(clamp(aEye.y, 0.0, 1.0), 1e-4), 1.6);
		var jetRipple: f32 = 0.09 * tipFlex * smoothstep(0.15, 0.95, sBreath) * sin(sBreathPh * 2.0 - slitLag - aEye.x * 0.45);
		localBreath = sBreath * (1.0 + 0.08 * sin(sBreathPh - slitLag)) + jetRipple;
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
	var pf: f32 = sFinT * mat.uFlapF - aFlap * 2.35;
	var flex: f32 = pow(aFlap, 1.35) * mat.uFinAct;
	fishP.z += aSide * flex * mat.uFlap * mat.uL * sin(pf);
	fishP.y += abs(aSide) * flex * mat.uFlap * mat.uL * 0.42 * cos(pf);
	fishP.z += (1.0 - abs(aSide)) * flex * mat.uFinWave * mat.uL * sin(sFinT * 7.0 + fishP.x * 14.0 / mat.uL);
}
if (aFin.w > 0.2 && aFin.w < 0.4) {
	var tw: f32 = aFin.x * mat.uFinAct;
	var tph: f32 = sFinT * (1.05 + 0.55 * fract(aFin.y * 7.31)) + aFin.y * 6.2832;
	var ta: f32 = aFin.z * mat.uL;
	fishP.z += tw * ta * (0.30 * sin(tph) + 0.09 * sin(tph * 2.3 + 1.7));
	fishP.y += tw * ta * 0.17 * cos(tph * 0.8 + 0.6);
	fishP.x -= tw * ta * (0.15 + 0.07 * sin(tph * 0.6));
}
if (sWing > 0.0) {
	var az: f32 = clamp(abs(fishP.z) / max(mat.uSpan, 1e-3), 0.0, 1.0);
	var sw: f32 = (mat.uX0 - fishP.x) / mat.uL;
	var soaring: bool = mat.uWingF < 1.8;
	var waveK: f32 = select(6.8, 2.4, soaring);
	var spanPow: f32 = select(1.85, 1.58, soaring);
	var wingSide: f32 = sign(fishP.z);
	var wingTurn: f32 = clamp(sTurn.x * 1.4, -0.38, 0.38) * wingSide;
	var wingGain: f32 = 1.0 + wingTurn * 0.45;
	var wp: f32 = sTime * mat.uWingF - sw * waveK - (select(0.0, az * 0.55, soaring)) + wingTurn * 0.35;
	var wingCup: f32 = wingTurn * 0.14 * az * az * mat.uSpan;
	var lift: f32 = (sWing * wingGain * pow(az, spanPow) * sin(wp) + 0.04 * sWing * pow(az, 2.2) * sin(2.0 * wp - 0.8)) * mat.uSpan + wingCup;
	fishP.y += lift;
	if (soaring) {
		fishP.z *= 1.0 - 0.065 * pow(lift / max(mat.uSpan, 1e-3), 2.0);
	}
	var dy: f32 = sWing * wingGain * spanPow * pow(max(az, 1e-3), spanPow - 1.0) * sin(wp) + wingTurn * 0.28 * az;
	var dx: f32 = sWing * wingGain * pow(az, spanPow) * cos(wp) * (waveK * mat.uSpan / mat.uL);
	objectNormal = normalize(vec3f(objectNormal.x - dx * objectNormal.y, objectNormal.y, objectNormal.z - dy * wingSide * objectNormal.y));
}
{
	var sRaw: f32 = (mat.uX0 - fishP.x) / mat.uL;
	var s: f32 = clamp(sRaw, 0.0, 1.0);
	var ext: f32 = clamp(sRaw - 1.0, 0.0, 1.2);
	var A: f32 = sAmp * (mat.uA0 + (1.0 - mat.uA0) * pow(s, mat.uPow));
	var dA: f32 = sAmp * (1.0 - mat.uA0) * mat.uPow * pow(max(s, 1e-3), mat.uPow - 1.0);
	A += dA * ext * 0.55;
	var ph: f32 = mat.uWave * (s + ext) - sTime * mat.uFreq;
	var harmK: f32 = sTurn.w * s * s;
	var slope: f32;
	if (sRaw < 0.0) {
		var ph0: f32 = -sTime * mat.uFreq;
		var A0: f32 = sAmp * mat.uA0;
		slope = A0 * mat.uWave * cos(ph0) + dA * sin(ph0);
		fishP.z += (A0 * sin(ph0) + slope * sRaw) * mat.uL;
	} else {
		var waveVal: f32 = sin(ph) + harmK * sin(2.0 * ph - 0.65);
		var waveDer: f32 = cos(ph) + 2.0 * harmK * cos(2.0 * ph - 0.65);
		fishP.z += A * waveVal * mat.uL;
		slope = (select(dA, dA * 0.55, ext > 0.0)) * waveVal + A * mat.uWave * waveDer;
	}
	// Dynamic lateral C-bend into turns (pivoted around center of mass s = 0.36)
	var bendZ: f32 = sTurn.x;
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
	var archY: f32 = sTurn.y;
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

var inkWorld = ((*v).model * vec4f(fishP, 1.0)).xyz;
var inkScale = max(length((*v).model[0].xyz), 1e-6);
var qUnit = vec4f(0.0, 0.0, 0.0, 1.0);
var instCov: f32 = 1.0;
if (isSchool) {
	let qLen = length(sT1);
	qUnit = sT1 / max(qLen, 1e-5);
	instCov = fishDecodeInstCov(qLen);
	let pB0 = ((*v).model * vec4f(fishP, 1.0)).xyz;
	inkWorld = sT0.xyz + fishQRot(qUnit, pB0 * sT0.w);
	inkScale = max(sT0.w * inkScale, 1e-6);
}
let normDist = max(0.35, length(frame.cameraPos - inkWorld) / inkScale);
let nib = 0.76 + 0.24 * sin(fishP.x * 17.0 + fishP.y * 13.0) + 0.14 * cos(fishP.x * 41.0);
let under = mix(0.76, 1.15, clamp(-objectNormal.y * 0.5 + 0.5, 0.0, 1.0));
let farFade = 1.0 - smoothstep(14.0, 48.0, normDist);
let inkW = 0.00145 * clamp(normDist * 0.52, 0.50, 2.35) * nib * under * clamp(mat.uWcB.x, 0.0, 1.3) * farFade;
let nLen = max(length(objectNormal), 1e-5);
let outFishP = fishP + (objectNormal / nLen) * inkW;
(*v).position = outFishP;
(*v).normal = objectNormal;
if (isSchool) {
	let pB = ((*v).model * vec4f(outFishP, 1.0)).xyz;
	let nB = normalize(cofactor3((*v).model) * objectNormal);
	(*v).worldPos = sT0.xyz + fishQRot(qUnit, pB * sT0.w);
	(*v).worldNormal = fishQRot(qUnit, nB);
	(*v).useWorld = true;
}
(*o).vFinA = vec4f(0.0, 0.0, 0.0, mat.uWcB.x * farFade);
(*o).vEye = vec4f(0.0);
(*o).vEyeO = vec4f(0.0, 0.0, 1.0, 0.0);
(*o).vBind = vec4f(bindP, aJaw);
(*o).vInstCov = instCov;
`;
export const FISH_SURFACE = /* wgsl */`

if (!fishInstKeep(in.pixel, in.vs.vInstCov)) { discard; }
let lodMe = mat.pSheen.w;
let lodCov = select(select(mat.uLod.x, mat.uLod.y, lodMe > 0.5), mat.uLod.z, lodMe > 1.5);
if (lodCov < 0.9995) {
	let lodN = fract(52.9829189 * fract(dot(in.pixel, vec2f(0.06711056, 0.00583715))));
	let lodKeep = select((lodN < lodCov), (lodN >= 1.0 - lodCov), abs(mat.uLod.w - lodMe) < 0.5);
	if (lodCov <= 0.0005 || !lodKeep) { discard; }
}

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
if (mat.fIsSkin > 0.5) {
var wuv: vec2f = fishWarp(vMapUv);
var c0: vec4f = textureSample(map, fishSmp, wuv);
var gA: f32 = max(skGirth(vMapUv.x), 0.14);
var eX: f32 = 0.0030 * (0.72 + 0.45 * mat.uWcA.x);
var eY: f32 = eX * 0.46 / gA;
var yLo: f32 = select(0.502, 0.002, vMapUv.y < 0.5);
var yHi: f32 = select(0.998, 0.498, vMapUv.y < 0.5);
var cL: vec3f = textureSample(map, fishSmp, vec2f(max(0.002, wuv.x - eX), wuv.y)).rgb;
var cR: vec3f = textureSample(map, fishSmp, vec2f(min(0.998, wuv.x + eX), wuv.y)).rgb;
var cD: vec3f = textureSample(map, fishSmp, vec2f(wuv.x, max(yLo, wuv.y - eY))).rgb;
var cU: vec3f = textureSample(map, fishSmp, vec2f(wuv.x, min(yHi, wuv.y + eY))).rgb;
var avg: vec3f = 0.25 * (cL + cR + cD + cU);
var grad: f32 = length(cR - cL) + length(cU - cD);
wcPatEdge = smoothstep(0.04, 0.34, grad);
var blended: vec3f = mix(c0.rgb, avg, clamp(0.18 * mat.uWcA.x, 0.0, 0.32));
fMapP = blended;
{ let sw_ = (diffuseColor.rgb) * (blended); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
diffuseColor.a *= c0.a;
} else {
var sampledDiffuseColor: vec4f = textureSample(map, fishSmp, vMapUv);
fMapP = sampledDiffuseColor.rgb;
diffuseColor *= sampledDiffuseColor;
}
	}
}
diffuseColor *= in.color;
#if FISH_SOCKET_CUT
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
var eyeMetal: f32 = -1.0; var eyeRough: f32 = -1.0; var eyeShine: f32 = 0.0; var eyePup: f32 = 0.0;
var finGlow: vec3f = vec3f(0.0);
var skH: f32 = 0.0; var finH: f32 = 0.0; var finRay: f32 = 0.0; var skBody: f32 = 0.0; var skCrease: f32 = 0.0; var skHN: f32 = 0.5; var skMot: f32 = 0.5;
var mouthH: f32 = 0.0; var gillH: f32 = 0.0; var mouthFlesh: f32 = 0.0; var coverMem: f32 = 0.0;
var skHash: vec2f = vec2f(0.5);
if (mat.fIsSkin > 0.5) {
var s: f32 = vFishUv.x;
var hN: f32 = 1.0 - abs(vFishUv.y * 2.0 - 1.0);
skHN = hN;
var alb: vec3f = diffuseColor.rgb;
var flankOff: f32 = select(0.41, 0.0, vFishUv.y < 0.5);
var iso: vec2f = vec2f(s, hN * skGirth(s) + flankOff);
var pWash: vec4f = textureSample(uPaperTex, smpLinearRepeat, iso * 1.65 + vec2f(0.17, 0.61));
var pMid: vec4f = textureSample(uPaperTex, smpLinearRepeat, iso * 4.2 + vec2f(0.53, 0.13));
var bloom: f32 = pWash.b;
var brush: f32 = pWash.a;
var gran: f32 = pMid.g;
var tooth: f32 = pMid.r;
skMot = bloom;
var bloomK: f32 = mat.uWcB.y;
var granK: f32 = mat.uWcA.z;
var pool: f32 = clamp((bloom - 0.48) * 1.9 + (brush - 0.5) * 0.45, -1.0, 1.0);
var thinAmt: f32 = max(0.0, -pool) * (0.12 + 0.08 * mat.sMottle) * bloomK;
var richAmt: f32 = max(0.0,  pool) * (0.22 + 0.18 * mat.sMottle) * bloomK;
alb *= 1.0 + thinAmt * 0.18;
alb = mix(alb, wcConcentrate(alb, 0.62), richAmt);
var backrun: f32 = exp(-pow((bloom - 0.54) / 0.042, 2.0)) * (0.55 + 0.45 * tooth);
alb = mix(alb, wcConcentrate(alb, 0.85), backrun * 0.14 * bloomK * mat.uWcA.y);
var wcShift: f32 = (textureSample(uPaperTex, smpLinearRepeat, iso * 1.15 + vec2f(0.71, 0.29)).b - 0.5) * 0.16 * bloomK;
alb *= vec3f(1.0 + wcShift, 1.0 + wcShift * 0.22, 1.0 - wcShift * 0.95);
if (wcPatEdge > 0.001) {
var edgeRing: f32 = wcPatEdge * (0.62 + 0.58 * gran) * mat.uWcA.y;
var rimCol: vec3f = mix(wcConcentrate(alb, 1.05), mat.uInkCol, 0.22 * mat.uWcB.x);
alb = mix(alb, rimCol, clamp(edgeRing * 0.48, 0.0, 0.52));
}
var lumA: f32 = dot(alb, vec3f(0.2126, 0.7152, 0.0722));
var satA: f32 = max(alb.r, max(alb.g, alb.b)) - min(alb.r, min(alb.g, alb.b));
var settleMask: f32 = (0.35 + 0.65 * (1.0 - smoothstep(0.12, 0.82, lumA)) + 0.35 * satA);
var valley: f32 = (1.0 - tooth) * 0.55 + (1.0 - gran) * 0.45;
alb = mix(alb, wcConcentrate(alb, 0.68), clamp((valley - 0.44) * 0.75 * settleMask * granK, 0.0, 0.28));
var dorsW: f32 = 1.0 - smoothstep(0.10, 0.66, hN);
var speck: f32 = smoothstep(0.68, 0.90, gran) * (0.35 + 0.65 * dorsW) * mat.sSpeck;
alb = mix(alb, wcConcentrate(alb, 0.9), speck * 0.26 * granK);
var head: f32 = (1.0 - smoothstep(mat.sHead0, mat.sHead1, s)) * (1.0 - mat.fIsFin);
if (mat.sKind > 0.5 && mat.sKind < 3.5) {
var g: vec2f = vec2f(s * mat.sN, hN * mat.sRows);
if (mat.fIsFin > 0.5) { g += vec2f(vFin.x * 3.0, vFin.y * 7.0); }
g += (vec2f(pMid.b, pMid.r) - 0.5) * 0.14;
var gfw: f32 = max(fwidth(g.x), fwidth(g.y));
var lod: f32 = 1.0 - smoothstep(0.32, 0.92, gfw);
var sm: f32 = smoothstep(mat.sHead0, mat.sHead1, s) * (1.0 - smoothstep(0.985, 0.999, s));
var lostFound: f32 = mix(0.28, 1.0, (0.38 + 0.62 * (1.0 - smoothstep(0.35, 0.88, hN))) * (0.68 + 0.32 * smoothstep(0.22, 0.78, bloom)));
var sc: vec4f = fishScales(g, mat.sKind);
var body: f32 = sm * lod * lostFound * mat.uWcB.z;
if (hasMapFlag > 0.5) {
{
var hc: f32 = clamp(fScaleC.y / mat.sRows, 0.0, 1.0);
var cuv: vec2f = vec2f(fScaleC.x / mat.sN,select(1.0 - hc * 0.5, hc * 0.5, vFishUv.y < 0.5));
var mapC: vec3f = textureSample(map, fishSmp, clamp(cuv, vec2f(0.002), vec2f(0.998))).rgb;
var kLock: f32 = body * 0.30 * smoothstep(6.0, 14.0, mat.sRows) * (1.0 - mat.fIsFin) * smoothstep(0.2, 0.7, sc.x);
alb = mix(alb, alb / max(fMapP, vec3f(0.04)) * mapC, kLock);
}
}
var crease: f32 = 1.0 - smoothstep(0.0, 0.42, sc.x);
var inkArc: f32 = (1.0 - smoothstep(0.02, 0.24, sc.x)) * smoothstep(-0.2, 0.45, fScaleQ.x);
var scPool: vec3f = mix(wcConcentrate(alb, 0.95), mat.uInkCol, 0.32 * mat.uWcB.x);
alb = mix(alb, scPool, body * (crease * (0.14 + 0.14 * dorsW) + inkArc * (0.14 + 0.16 * dorsW) * mat.uWcB.x));
alb = mix(alb, mat.sEdge, sm * lod * mat.sEdgeA * (1.0 - smoothstep(0.05, 0.38, sc.x)));
alb *= 1.0 + body * (sc.z - 0.5) * 0.18;
alb *= 1.0 + body * (vec3f(sc.w, 0.5, 1.0 - sc.w) - 0.5) * 0.09;
var crown: f32 = smoothstep(0.54, 0.95, sc.x) * smoothstep(-0.2, 0.5, fScaleQ.x);
var guanRim: f32 = smoothstep(0.55, 0.78, sc.y) * (1.0 - smoothstep(0.80, 0.97, sc.y)) * smoothstep(-0.1, 0.55, fScaleQ.x);
alb *= 1.0 + body * (crown * 0.11 + guanRim * (0.08 + 0.16 * mat.sSilver));
alb += body * guanRim * mat.sSilver * vec3f(0.032, 0.038, 0.042);
if (mat.fIsFin < 0.5 && s > mat.sHead0 && s < 0.985) {
var tLat: f32 = clamp((s - mat.sHead0) / max(0.985 - mat.sHead0, 0.1), 0.0, 1.0);
var hLat: f32 = mix(0.34, 0.50, pow(tLat, 1.18));
var dLat: f32 = abs(hN - hLat) * mat.sRows;
if (dLat < 0.55) {
var inRow: f32 = 1.0 - smoothstep(0.22, 0.52, dLat);
var dash: f32 = exp(-pow(fScaleQ.y * 5.0, 2.0)) * smoothstep(-0.25, 0.1, fScaleQ.x) * (1.0 - smoothstep(0.25, 0.55, fScaleQ.x));
alb = mix(alb, mat.uInkCol, body * inRow * dash * 0.22 * mat.uWcB.x);
}
}
skBody = body;
skCrease = crease;
skHash = sc.zw;
} else if (mat.sKind > 4.5) {
var warty: f32 = step(0.2, mat.sMottle); var bony: f32 = 1.0 - warty;
var cfq: f32 = select(86.0, 42.0, bony > 0.5);
var cg: vec2f = iso * cfq + (vec2f(pMid.b, pMid.r) - 0.5) * (select(0.85, 0.32, bony > 0.5));
var cl: f32 = (1.0 - smoothstep(0.32, 0.88, max(fwidth(cg.x), fwidth(cg.y)))) * (1.0 - 0.5 * head) * mat.uWcB.z;
if (cl > 0.001) {
var ce: vec3f = skCell(cg);
var seam: f32 = 1.0 - smoothstep(0.02,select(0.28, 0.14, bony > 0.5), ce.y - ce.x);
var dome: f32 = 1.0 - smoothstep(0.0, 0.58, ce.x);
alb = mix(alb, mix(wcConcentrate(alb, 0.9), mat.uInkCol, 0.28 * mat.uWcB.x), cl * seam * (select(0.22, 0.30, bony > 0.5)));
alb *= 1.0 + cl * (ce.z - 0.5) * 0.14;
alb *= 1.0 + cl * dome * (select(0.16, 0.14, bony > 0.5));
skBody = cl * 0.65;
skCrease = seam;
skHash = vec2f(ce.z, fract(ce.z * 7.31));
}
} else {
var stroke: f32 = (pMid.a - 0.5) * 0.075 * granK;
alb *= 1.0 + stroke;
}
if (mat.uWing > 0.0 && mat.fIsFin < 0.5) {
var wEnv: f32 = smoothstep(0.28, 0.62, hN) * (1.0 - smoothstep(0.96, 1.0, hN))
               * smoothstep(0.03, 0.12, s) * (1.0 - smoothstep(0.52, 0.68, s));
if (wEnv > 0.001) {
var radCoord: f32 = (s * 64.0 - hN * 14.0);
var radLod: f32 = 1.0 - smoothstep(0.25, 0.85, fwidth(radCoord));
var radWave: f32 = 0.5 + 0.5 * cos(radCoord * 6.2831853);
alb *= 1.0 + wEnv * radLod * (radWave - 0.5) * 0.055;
}
}
if (mat.fIsMouth > 0.5 && mat.fIsMouth < 1.5) {
mouthFlesh = smoothstep(0.06, 0.54, vEye.y);
skBody *= 1.0 - 0.95 * mouthFlesh;
}
if (mat.fIsCover > 0.5) {
coverMem = clamp(vEye.w, 0.0, 1.0);
var plateMid: f32 = sin(clamp(vEye.x, 0.0, 1.0) * 3.1415926) * sin(clamp(vEye.y, 0.0, 1.0) * 3.1415926);
var opLuster: f32 = plateMid * (0.07 + 0.14 * mat.sSilver) * (1.0 - 0.65 * coverMem);
alb = mix(alb, mix(alb, vec3f(0.92, 0.96, 0.97), 0.7), clamp(opLuster * 1.4, 0.0, 0.32));
var skinLum: f32 = dot(alb, vec3f(0.2126, 0.7152, 0.0722));
var memEdge: f32 = smoothstep(0.28, 0.96, coverMem);
var memBlush: vec3f = mix(vec3f(0.36, 0.11, 0.14), vec3f(0.78, 0.34, 0.32), smoothstep(0.05, 0.55, skinLum));
alb = mix(alb, mix(alb * 0.88, memBlush, 0.30 * (0.28 + 0.72 * skinLum)), memEdge * 0.62);
var rimLine: f32 = smoothstep(0.76, 0.99, coverMem) * (0.7 + 0.3 * tooth);
alb = mix(alb, mix(wcConcentrate(alb, 1.1), mat.uInkCol, 0.65), rimLine * 0.46 * mat.uWcB.x);
skBody *= 1.0 - 0.9 * memEdge;
}
{ let sw_ = max(alb, vec3f(0.0)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
}
#if !FISH_SOCKET_CUT
if (mat.fIsMouth > 0.5) {
var stretch: f32 = smoothstep(0.04, 0.82, vOpenF);
var baseLum: f32 = dot(diffuseColor.rgb, vec3f(0.2126, 0.7152, 0.0722));
var darkFish: f32 = 1.0 - smoothstep(0.04, 0.24, baseLum);
if (mat.fIsMouth < 1.5) {
var uArc: f32 = vEye.x;
var eCross: f32 = clamp(vEye.y, 0.0, 1.0);
var fleshy: f32 = clamp(vEye.z, 0.0, 1.0);
var pad: f32 = smoothstep(0.08, 0.52, eCross);
var rollCrest: f32 = sin(clamp((eCross - 0.08) / 0.86, 0.0, 1.0) * 3.1415926);
var innerRoll: f32 = smoothstep(0.56, 0.98, eCross);
var relax: f32 = 1.0 - 0.74 * stretch;
var lCoord: vec2f = vec2f(uArc * (46.0 + 34.0 * fleshy), eCross * 10.5);
var wLod: f32 = 1.0 - smoothstep(0.28, 0.92, max(fwidth(lCoord.x), fwidth(lCoord.y)));
var n1: f32 = fNoise(lCoord + vec2f(0.0, vEye.w * 3.1));
var n2: f32 = fNoise(lCoord * 2.45 + vec2f(7.3, 4.1));
var creaseWave: f32 = 0.5 + 0.5 * sin(uArc * (82.0 + 48.0 * fleshy) + n1 * 4.4);
var microGrain: f32 = fNoise(vec2f(uArc * 165.0, eCross * 36.0)) * 0.6 + fNoise(vec2f(uArc * 320.0, eCross * 72.0)) * 0.4;
var dSulc: f32 = (eCross - 0.13) / 0.095;
var sulcus: f32 = exp(-dSulc * dSulc) * (1.0 - 0.45 * stretch) * (1.0 - 0.65 * smoothstep(0.7, 1.0, uArc));
var papilla: f32 = smoothstep(0.35, 0.9, fleshy) * (n2 - 0.5) * rollCrest;
mouthH = (
      (creaseWave - 0.5) * 0.00058 * relax * rollCrest * (0.45 + 0.75 * fleshy)
      + (microGrain - 0.5) * 0.00024 * pad
      + papilla * 0.00048
      - sulcus * 0.00062 * (0.4 + 0.6 * fleshy)
    ) * wLod * mat.uL;
var warmVasc: vec3f = mix(vec3f(0.76, 0.36, 0.35), vec3f(0.24, 0.10, 0.12), darkFish);
{ let sw_ = (diffuseColor.rgb) * (1.0 - sulcus * (0.14 + 0.14 * fleshy)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
{ let sw_ = (diffuseColor.rgb) * (1.0 - (1.0 - creaseWave) * 0.08 * relax * rollCrest * wLod * (0.4 + 0.6 * fleshy)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
{ let sw_ = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 0.92, warmVasc, 0.46), innerRoll * (0.35 + 0.45 * fleshy)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
{ let sw_ = (diffuseColor.rgb) * (1.0 + vec3f(0.05, -0.015, -0.018) * stretch * rollCrest * (1.0 - 0.7 * darkFish)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
finGlow += mix(diffuseColor.rgb, warmVasc, 0.55) * rollCrest * (0.032 + 0.055 * stretch) * (1.0 - 0.72 * darkFish);
} else if (mat.fIsMouth < 2.5) {
var uW: f32 = vEye.x; var vW: f32 = vEye.y; var fleshy: f32 = clamp(vEye.z, 0.0, 1.0);
var mid: f32 = sin(clamp(vW, 0.0, 1.0) * 3.1415926);
var pleatRelax: f32 = 1.0 - 0.68 * stretch;
var foldWave: f32 = 0.5 + 0.5 * sin(vW * 34.0 + fNoise(vec2f(uW * 18.0, vW * 12.0)) * 3.2);
var fiber: f32 = fNoise(vec2f(uW * 26.0, vW * 95.0)) * 0.65 + fNoise(vec2f(uW * 64.0, vW * 190.0)) * 0.35;
var wLod: f32 = 1.0 - smoothstep(0.25, 0.9, max(fwidth(uW * 30.0), fwidth(vW * 45.0)));
mouthH = ((foldWave - 0.5) * 0.00065 * pleatRelax * mid + (fiber - 0.5) * 0.00026) * wLod * mat.uL;
var bloodTint: vec3f = mix(vec3f(0.72, 0.22, 0.24), vec3f(0.18, 0.05, 0.07), darkFish);
var edgeAO: f32 = 0.55 + 0.45 * smoothstep(0.0, 0.65, 1.0 - uW);
{ let sw_ = (diffuseColor.rgb) * (edgeAO * (0.86 + 0.18 * fiber - 0.14 * (1.0 - foldWave) * pleatRelax)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
{ let sw_ = mix(diffuseColor.rgb, bloodTint, (0.24 + 0.28 * stretch) * mid * (0.4 + 0.6 * fleshy)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
var thin: f32 = mid * (0.28 + 0.72 * stretch) * (1.0 - 0.72 * darkFish);
finGlow += mix(diffuseColor.rgb, bloodTint * 1.25, 0.65) * thin * 0.13;
} else {
var uO: f32 = vEye.x; var vO: f32 = vEye.y; var isTongue: f32 = vEye.z;
var muc: f32 = fNoise(vec2f(uO * 56.0, vO * 68.0)) * 0.58 + fNoise(vec2f(uO * 145.0, vO * 165.0)) * 0.42;
var rugae: f32 = 0.5 + 0.5 * sin((select(uO * 36.0, vO * 52.0, isTongue > 0.5)) + muc * 3.0);
var oLod: f32 = 1.0 - smoothstep(0.3, 0.95, max(fwidth(uO * 45.0), fwidth(vO * 45.0)));
mouthH = ((muc - 0.5) * 0.00038 + (rugae - 0.5) * (select(0.00028, 0.00042, isTongue > 0.5))) * oLod * mat.uL;
{ let sw_ = (diffuseColor.rgb) * (0.88 + 0.20 * muc - 0.07 * (1.0 - rugae) * oLod); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
if (isTongue > 0.5) {
var tongueGlow: vec3f = mix(vec3f(0.66, 0.24, 0.26), vec3f(0.14, 0.04, 0.06), darkFish);
finGlow += tongueGlow * 0.035 * (1.0 - vO) * (0.25 + 0.75 * stretch);
}
}
}
if (mat.fIsFin > 0.5) {
var u: f32 = vFin.x;
var v: f32 = clamp(vFin.y, 0.0, 1.0);
var finKind: f32 = vFin.z;
var skin: vec3f = diffuseColor.rgb;
var col: vec3f = select(mix(mat.fMid, mat.fTip, smoothstep(0.5, 1.0, v)), mix(mat.fBase, mat.fMid, smoothstep(0.0, 0.5, v)), v < 0.5);
var rx: f32 = u * mat.fRays;
var rid: f32 = floor(rx);
var ray: f32 = 0.0;
var root: f32 = select(0.0, 1.0 - smoothstep(0.0, mat.fRoot, v), mat.fRoot > 0.001);
root = pow(root, 0.85);
if (mat.fRays > 0.5) {
var dRay: f32 = abs(fract(rx) - 0.5) * 2.0;
var rLod: f32 = 1.0 - smoothstep(0.32, 1.15, fwidth(rx));
var isCaudal: bool = finKind > 2.5;
var isLead: bool = (rid < 0.5) || (isCaudal && rid > mat.fRays - 1.5);
var canBranch: bool = !isLead && (mat.fIncise < 0.36) && (mat.fRays > 3.5);
var stemFade: f32 = select((1.0 - 0.25 * smoothstep(0.65, 1.0, v)), (1.0 - 0.72 * smoothstep(0.38, 0.68, v)), canBranch);
var w1: f32 = select(mix(0.16, 0.075, smoothstep(0.0, 0.75, v)), 0.22, isLead);
var ray1: f32 = (1.0 - smoothstep(0.0, w1, dRay * dRay)) * stemFade;
var rayB: f32 = 0.0;
if (canBranch) {
var split1: f32 = 0.28 * smoothstep(0.32, 0.76, v);
var db1: f32 = dRay - split1;
var br1: f32 = (1.0 - smoothstep(0.0, 0.036, db1 * db1)) * smoothstep(0.30, 0.50, v) * (1.0 - 0.52 * smoothstep(0.68, 0.90, v));
var split2: f32 = 0.135 * smoothstep(0.60, 0.96, v);
var db2: f32 = abs(db1) - split2;
var br2: f32 = (1.0 - smoothstep(0.0, 0.015, db2 * db2)) * smoothstep(0.58, 0.78, v);
var split3: f32 = 0.068 * smoothstep(0.76, 1.0, v);
var db3: f32 = abs(db2) - split3;
var br3: f32 = select(0.0, (1.0 - smoothstep(0.0, 0.006, db3 * db3)) * smoothstep(0.74, 0.92, v) * 0.62, mat.fRays > 24.0);
rayB = max(max(br1 * 0.88, br2 * 0.74), br3);
}
var actino: f32 = select(0.0, (0.5 + 0.5 * cos(rx * 6.2831853 * 4.0)) * smoothstep(0.74, 0.96, v) * rLod * 0.30, (!isLead && mat.fIncise < 0.3));
ray = clamp(max(ray1, rayB) + actino * (1.0 - ray1), 0.0, 1.0);
finRay = ray * rLod;
var segFreq: f32 = select(50.0, 58.0, isCaudal);
var segWave: f32 = 0.5 + 0.5 * cos(v * segFreq + fHash(vec2f(rid, 3.0)) * 6.2831);
var segMask: f32 = select(smoothstep(0.18, 0.36, v), 0.15, (isLead || mat.fIncise > 0.42));
var joints: f32 = 1.0 - 0.13 * segMask * (1.0 - smoothstep(0.08, 0.38, segWave)) * rLod;
var catenary: f32 = 0.5 + 0.5 * cos(6.2831853 * (rx - 0.5));
var rayRelief: f32 = (ray1 * 1.0 + rayB * 0.62 + catenary * 0.24) * smoothstep(0.02, 0.14, v) * (1.0 - 0.32 * smoothstep(0.85, 1.0, v));
finH = rLod * (1.0 - root * 0.5) * (rayRelief * joints) * (0.0012 * mat.uL / max(sqrt(mat.fRays * 0.08), 0.65));
if (mat.fPattern > 0.5) {
var pat: f32 = 0.0;
var sdP: f32 = mat.fLivB.w;
if (mat.fPattern < 2.5) {
var g: vec2f = vec2f(u * mat.fSpots * 2.2, v * mat.fSpots);
g += (vec2f(fNoise(g * 0.8), fNoise(g * 0.8 + 13.7)) - 0.5) * 0.22;
var id: vec2f = floor(g);
var f: vec2f = fract(g) - 0.5;
var h: f32 = fHash(id);
var o: vec2f = (vec2f(fHash(id + 3.1), fHash(id + 7.7)) - 0.5) * 0.55;
var dd: f32 = length(f + o) * (0.94 + 0.12 * fNoise(g * 4.0));
var rr: f32 = 0.12 + 0.16 * h;
pat = (1.0 - smoothstep(rr - 0.05, rr + 0.03, dd)) * step(0.28, h);
if (mat.fPattern > 1.5) { pat *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, rr * 0.45, dd)); }
} else if (mat.fPattern < 3.5) {
var gidB: f32 = floor(rx + 0.5);
var band: f32 = pow(v, 0.9) * mat.fSpots + 0.05 * sin(u * 9.0 + sdP) + 0.09 * (fNoise(vec2f(u * 11.0, v * 8.0)) - 0.5) + (fHash(vec2f(gidB, 5.0 + sdP)) - 0.5) * 0.30;
var bwB: f32 = 0.13 + 0.09 * fHash(vec2f(gidB, floor(band) + 2.0));
pat = (1.0 - smoothstep(bwB - 0.06, bwB + 0.06, abs(fract(band) - 0.5))) * (0.55 + 0.45 * smoothstep(0.0, 0.45, dRay)) * (0.7 + 0.3 * fNoise(vec2f(rx * 2.0, v * 30.0)));
} else if (mat.fPattern < 4.5) {
var g: vec2f = vec2f(u * mat.fSpots * 2.0, v * mat.fSpots);
var id: vec2f = floor(g);
var f: vec2f = fract(g);
var f1: f32 = 9.0; var f2: f32 = 9.0;
for (var yy: i32 = -1; yy <= 1; yy++) { for (var xx: i32 = -1; xx <= 1; xx++) {
var o: vec2f = vec2f(f32(xx), f32(yy));
var dd: f32 = length(o + vec2f(fHash(id + o), fHash(id + o + 5.3)) * 0.85 - f);
if (dd < f1) {
f2 = f1;
f1 = dd;
} else if (dd < f2) {
f2 = dd;
}
} }
pat = 1.0 - smoothstep(0.04, 0.12, f2 - f1);
} else if (mat.fPattern < 5.5) {
var along: f32 = fract(v * mat.fSpots + fHash(vec2f(rid, 1.0)));
pat = (1.0 - smoothstep(0.14, 0.28, abs(along - 0.5))) * (1.0 - smoothstep(0.12, 0.52, dRay));
} else if (mat.fPattern < 6.5) {
var gp: vec2f = vec2f(u * max(6.0, mat.fSpots * 0.62) + sdP, pow(v, 0.85) * max(4.0, mat.fSpots * 0.36));
var wp: vec2f = gp + (vec2f(fNoise(gp * 1.4), fNoise(gp * 1.4 + 9.2)) - 0.5) * 0.85;
var m1: f32 = fNoise(wp * 2.2) * 0.62 + fNoise(wp * 4.8 + 4.3) * 0.38;
var blot: f32 = smoothstep(0.46, 0.60, m1) * smoothstep(0.12, 0.32, v);
var rim: f32 = smoothstep(0.42, 0.49, m1) * (1.0 - smoothstep(0.55, 0.64, m1));
col = mix(col, mat.fTip * 1.12, blot * 0.45);
pat = clamp(blot * 0.78 + rim * 0.95, 0.0, 1.0);
} else if (mat.fPattern < 7.5) {
var mp: vec2f = vec2f(u * 4.8 + sdP, v * 3.6 - sdP * 0.7);
var qm: vec2f = vec2f(fNoise(mp), fNoise(mp + vec2f(5.2, 1.3)));
var swirl: f32 = fNoise(mp * 1.9 + qm * 2.6) * 0.68 + fNoise(mp * 4.2 - qm * 1.8) * 0.32;
pat = smoothstep(0.45, 0.62, swirl) * (0.72 + 0.28 * smoothstep(0.15, 0.85, v));
} else if (mat.fPattern < 8.5) {
var rayStreak: f32 = (ray1 * 0.95 + rayB * 0.75) * (1.0 - 0.25 * smoothstep(0.68, 1.0, v));
var burst: f32 = smoothstep(0.04, 0.28, v) * (1.0 - 0.48 * smoothstep(0.55, 0.98, v + 0.16 * (fNoise(vec2f(rx * 0.8 + sdP, 2.0)) - 0.5)));
var gleam: f32 = 0.65 + 0.35 * fNoise(vec2f(rid * 1.7 + sdP, v * 8.0));
col = mix(col, mat.fSpotCol * 1.15, clamp(rayStreak * (0.48 + 0.52 * burst) * gleam, 0.0, 1.0));
pat = clamp(rayStreak * burst * 0.88, 0.0, 1.0);
} else if (mat.fPattern < 9.5) {
var waveV: f32 = v + 0.055 * (fNoise(vec2f(u * max(8.0, mat.fRays * 0.55) + sdP, v * 5.0)) - 0.5) + 0.025 * sin(rx * 3.14159);
var innerBand: f32 = smoothstep(0.32, 0.44, waveV) * (1.0 - smoothstep(0.62, 0.72, waveV));
var outerRing: f32 = smoothstep(0.68, 0.77, waveV) * (1.0 - smoothstep(0.84, 0.91, waveV));
col = mix(col, mat.fMid, innerBand * 0.78);
pat = clamp(outerRing * 0.95 + innerBand * 0.25 * (1.0 - dRay), 0.0, 1.0);
} else {
var lp: vec2f = vec2f(u * max(14.0, mat.fSpots * 1.15) + sdP, v * max(8.0, mat.fSpots * 0.65));
var nL: f32 = fNoise(lp * 1.35) * 0.6 + fNoise(lp * 2.9 + 5.1) * 0.4;
var iso: f32 = 1.0 - smoothstep(0.025, 0.095, abs(nL - 0.5));
var crossL: f32 = 1.0 - smoothstep(0.03, 0.11, abs(fract(v * max(6.0, mat.fSpots * 0.45) + 0.35 * sin(rx * 1.8 + sdP)) - 0.5));
pat = clamp(max(iso * 0.92, crossL * 0.55 * (0.4 + 0.6 * dRay)), 0.0, 1.0);
}
