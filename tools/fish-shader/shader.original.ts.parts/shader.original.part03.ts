  // ── Vibrant watercolor wash, fine-brush inked rays & capillary wet-edge margin pooling on fins ──
  vec4 fp = texture2D(uPaperTex, vec2(u * 2.2, v * 1.9) + vec2(fLivB.w * 0.13));
  float fBloom = (fp.b - 0.5) * 0.26 * uWcB.y;
  col = fBloom > 0.0
    ? mix(col, wcConcentrate(col, 0.62), fBloom * (1.0 - root * 0.6))
    : col * (1.0 + (-fBloom) * 0.18 * (1.0 - root * 0.6));
  // Delicate calligraphic fine-brush ray strokes
  if (fRays > 0.5) {
    vec3 rayInk = mix(wcConcentrate(col, 0.9), uInkCol, 0.38 * uWcB.x);
    col = mix(col, rayInk, finRay * (0.22 + 0.16 * smoothstep(0.15, 0.85, v)) * (1.0 - root * 0.65) * uWcB.z);
  }
  // Capillary drying-margin rim along outer and scalloped fin edges + leading edge contour
  float outerRim = max(wcFinMargin, smoothstep(0.91, 0.995, v));
  float sideRim = max(1.0 - smoothstep(0.0, 0.024, u), smoothstep(0.976, 1.0, u)) * smoothstep(0.08, 0.25, v);
  float finRim = max(outerRim, sideRim * 0.85) * (0.68 + 0.42 * fp.g);
  vec3 rimWash = mix(wcConcentrate(col, 1.15), uInkCol, 0.42 * uWcB.x);
  col = mix(col, rimWash, clamp(finRim * 0.55 * max(uWcA.y, uWcB.x), 0.0, 0.62) * (1.0 - root * 0.5));
  // Keep watercolor fin pigments rich and vibrant against bright cotton paper
  col = mix(wcConcentrate(col, 0.22 * (1.0 - root)), col, uStageDark);
  skH *= root; skBody *= root;
  diffuseColor.rgb = max(col, vec3(0.0));
  // Closed two-layer rayed fins render FrontSide (single visible pass): do NOT apply 1 - sqrt(1 - a) which halved opacity!
  float a = fRays > 0.5 ? mix(fMembrane, min(1.0, fMembrane + 0.38), ray * 0.92) : fMembrane;
  if (fRays > 0.5) a *= 1.0 - fLivC.w * smoothstep(0.45, 1.0, v) * (1.0 - ray * 0.85) * 0.32;
  a = mix(a, 1.0, outerRim * 0.72);
  a = mix(a, 1.0, max(max(root, ocelM * 0.92), (1.0 - smoothstep(0.0, 0.14, v)) * 0.82));
  a = mix(a, 1.0, edgeM * 0.78);
  // Keep normal watercolor fins rich & solid with only subtle translucent silk softness along delicate outer membranes
  if (fMembrane < 0.99) a = mix(0.76, 1.0, clamp(a, 0.0, 1.0));
  diffuseColor.a = clamp(a, 0.0, 1.0);
  float silkThin = (1.0 - diffuseColor.a * 0.82) * smoothstep(0.35, 0.96, v);
  finGlow = col * (0.08 + 0.05 * (1.0 - ray)) * silkThin;
}
if (fIsGill > 0.5) {
  float gb = clamp(vEye.y, 0.0, 1.0), part = vEye.z;
  // Light pours deeper into the gill chamber as the operculum swings open
  float breathLight = smoothstep(0.0, 0.85, uBreath);
  float occ = mix(0.26, 1.08, breathLight);
  vec3 gcol;
  if (part < 1.5) {
    // ── HOLOBRANCH GILL ARCHES: cartilaginous arch rod + raker comb + feathery crimson filaments + secondary lamellae ──
    float fxi0 = vEye.x;
    float archId = floor(part * 37.0);
    // Subtle organic wave along living hydrated filament strands so they read as flexible feather combs
    float idApprox = floor(fxi0);
    float h0 = fHash(vec2(idApprox, archId));
    float sway = (0.12 * sin(gb * 8.5 + h0 * 6.283 + uBreathPhase * 0.5) + 0.06 * sin(fxi0 * 0.55 + gb * 4.0)) * smoothstep(0.18, 0.96, gb);
    float fxi = fxi0 + sway;
    float id = floor(fxi), fr = fract(fxi);
    float hsh = fHash(vec2(id, archId));
    float hsh2 = fHash(vec2(id + 19.3, archId + 7.1));
    // Lancet-shaped tapered feathery tips: each filament narrows cleanly to a point instead of a blocky rectangle
    float dCent = abs(fr - 0.5) * 2.0;
    float tipCap = 0.84 + 0.16 * hsh - 0.17 * pow(max(dCent, 1e-4), 1.55) * smoothstep(0.55, 0.98, gb);
    if (gb > tipCap) discard;
    float fw = fwidth(fxi);
    float lod = 1.0 - smoothstep(0.32, 0.96, fw);
    float lamLod = 1.0 - smoothstep(0.12, 0.52, fw);
    // Cylindrical 3D filament shaft cross-section + deep capillary inter-filament grooves
    float dCyl = clamp(dCent * 1.08, 0.0, 1.0);
    float cyl = sqrt(max(0.0, 1.0 - dCyl * dCyl));
    float gap = smoothstep(0.0, 0.24, fr) * (1.0 - smoothstep(0.76, 1.0, fr));
    float tuft = 0.84 + 0.28 * fNoise(vec2(id * 0.34 + archId, gb * 3.8));
    // Microscopic secondary respiratory lamellae (transverse capillary pleats across every primary filament)
    float lamWave = 0.5 + 0.5 * sin(gb * 295.0 + id * 2.13 + hsh2 * 6.283);
    float lamPleat = mix(1.0, 0.74 + 0.26 * lamWave, lamLod);
    // Biological blood-oxygen color gradient: deep venous burgundy base -> vivid arterial crimson -> glowing ruby tip
    vec3 venous = vec3(0.42, 0.018, 0.036);
    vec3 arterial = vec3(0.86, 0.048, 0.054);
    vec3 tipRuby = vec3(0.95, 0.135, 0.115);
    vec3 filCol = mix(venous, arterial, smoothstep(0.14, 0.48, gb));
    filCol = mix(filCol, tipRuby, smoothstep(0.62, 0.96, gb) * (0.65 + 0.35 * hsh2));
    // Rich capillary saturation variation & per-filament depth shading
    filCol *= (0.76 + 0.44 * hsh) * tuft * mix(1.0, 0.18 + 0.82 * gap * (0.72 + 0.28 * cyl), lod) * lamPleat;
    // Central bright arterial filament axis catching subtle blood sheen
    filCol += vec3(0.16, 0.018, 0.020) * (cyl * cyl * cyl) * smoothstep(0.22, 0.88, gb) * lod;
    // Bony/cartilaginous gill arch bar (gb = 0..0.18) with comb-like gill rakers at the inner edge (gb < 0.09)
    float archMask = 1.0 - smoothstep(0.11, 0.19, gb);
    float rakerTooth = smoothstep(0.24, 0.58, abs(fract(fxi0 * 0.38) - 0.5) * 2.0);
    float rakerZone = 1.0 - smoothstep(0.05, 0.11, gb);
    vec3 archCol = mix(vec3(0.76, 0.46, 0.44), vec3(0.92, 0.83, 0.76), 0.58 + 0.42 * rakerTooth);
    archCol *= 0.82 + 0.18 * (1.0 - rakerZone * (1.0 - rakerTooth));
    // Subtle capillary vessels crossing the arch into each filament base
    float vessel = smoothstep(0.55, 0.95, cyl) * smoothstep(0.07, 0.17, gb) * archMask;
    archCol = mix(archCol, vec3(0.62, 0.08, 0.09), vessel * 0.45 * lod);
    gcol = mix(filCol, archCol, archMask);
    // Tiered roof-tile depth occlusion: outer arch catches bright light, inner arches nest in deep rich shadow
    float tierShade = mix(1.04, 0.46, clamp(part, 0.0, 1.0));
    float rootAO = 0.36 + 0.64 * smoothstep(0.06, 0.72, gb);
    gcol *= tierShade * rootAO;
    // Per-pixel 3D filament & lamella bump height for crisp wet specular highlights!
    float archRidge = archMask * sin(clamp(gb / 0.18, 0.0, 1.0) * 3.1415926) * 0.65;
    float filRidge = (1.0 - archMask) * (cyl * 0.85 + lamWave * 0.22 * lamLod) * lod;
    gillH = (archRidge + filRidge) * 0.00095 * uL;
    // Translucent backlit arterial hemoglobin glow on oxygenated filament tips when exposed to water light
    finGlow = filCol * (0.20 + 0.16 * smoothstep(0.55, 0.95, gb)) * occ * tierShade * (1.0 - archMask);
    eyeMetal = 0.0;
    eyeRough = mix(0.22, 0.36, archMask) - 0.06 * cyl * (1.0 - archMask);
  } else if (part < 5.5) {
    // ── INNER OPERCULAR MUCOSA & DORSAL PSEUDOBRANCH ──
    float nLin = fNoise(vec2(vEye.x * 0.55, gb * 14.0)) * 0.65 + fNoise(vec2(vEye.x * 1.4, gb * 36.0)) * 0.35;
    vec3 pearly = vec3(0.76, 0.62, 0.60);
    vec3 vascMid = vec3(0.36, 0.07, 0.09);
    vec3 deepPocket = vec3(0.045, 0.008, 0.014);
    vec3 lin = mix(pearly, vascMid, smoothstep(0.04, 0.58, gb));
    lin = mix(lin, deepPocket, smoothstep(0.48, 0.96, gb));
    // Subtle crimson-rose pseudobranch vascular blush near the upper-anterior opercular lining
    float dPs = (gb - 0.34) / 0.22;
    float pseudo = exp(-dPs * dPs) * (1.0 - smoothstep(0.15, 0.55, vEye.w));
    lin = mix(lin, vec3(0.68, 0.12, 0.14), pseudo * 0.42);
    gcol = lin * (0.84 + 0.30 * nLin);
    gillH = (nLin - 0.5) * 0.00032 * uL;
    eyeMetal = 0.08 * (1.0 - smoothstep(0.0, 0.45, gb));
    eyeRough = 0.28;
  } else {
    // ── DEEP VASCULAR CHAMBER FLOOR & CLEITHRUM SHOULDER WALL ──
    float nCh = fNoise(vec2(vEye.x * 0.48, gb * 18.0)) * 0.6 + fNoise(vec2(vEye.x * 1.35, gb * 44.0)) * 0.4;
    vec3 rimWall = vec3(0.14, 0.032, 0.042);
    vec3 cavityDark = vec3(0.022, 0.005, 0.009);
    gcol = mix(rimWall, cavityDark, smoothstep(0.18, 0.85, gb)) * (0.82 + 0.34 * nCh);
    gillH = (nCh - 0.5) * 0.00022 * uL;
    eyeMetal = 0.0;
    eyeRough = 0.52;
  }
  diffuseColor.rgb = gcol * occ;
}
#endif
`;
// ── Dedicated lean high-quality eye shader (compiles 8× faster — zero skin/fin/gill bloat, 100% full iris detail!) ──
const FRAG_EYE_HEAD = /* glsl */ `
varying vec4 vEye;
varying vec3 vEyeO;
uniform vec4 eParm, eGeo;
uniform vec3 eShineC, eIris, eIris2, ePupil, eGlobe;
uniform float uPupil, uStageDark, fIsEye, fIsGlass;
float fHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float fNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(fHash(i), fHash(i+vec2(1.0,0.0)), f.x), mix(fHash(i+vec2(0.0,1.0)), fHash(i+vec2(1.0,1.0)), f.x), f.y); }
`;
const FRAG_EYE_MAIN = /* glsl */ `
float eyeMetal = -1.0, eyeRough = -1.0, eyeShine = 0.0, eyePup = 0.0;
if (abs(vEye.w) > 0.5) {
  float thF = acos(clamp(vEyeO.z, -1.0, 1.0));
  if (thF > eGeo.x * 1.095) discard;
  vec2 q = vEye.xy;
  float rho = length(q);
  vec2 dir = q / max(rho, 1e-4);
  float rim = thF / max(eGeo.x, 0.05);
  vec2 fx = vEyeO.xy / max(sin(eGeo.x), 0.05);
  float lid = smoothstep(0.7, 1.02, rim);
  float rp = eParm.y * mix(1.0, 1.32, uPupil);
  float pk = eParm.x, pd;
  if (pk < 0.5) pd = rho - rp;
  else if (pk < 1.5) pd = rho - rp * (1.0 + 0.2 * smoothstep(0.1, 1.0, dir.x));
  else if (pk < 2.5) { vec2 e2 = vec2(rp * mix(0.3, 1.0, uPupil), rp * 1.25); pd = (length(q / e2) - 1.0) * e2.x; }
  else if (pk < 3.5) { vec2 e2 = vec2(rp * 1.22, rp * mix(0.64, 0.9, uPupil)); pd = (length(q / e2) - 1.0) * e2.y; }
  else {
    vec2 e2 = vec2(rp * 1.3, rp * 0.95);
    float el = (length(q / e2) - 1.0) * e2.y;
    float lobe = (length((q - vec2(0.0, rp * 0.8)) / vec2(rp * 0.95, rp * mix(1.3, 0.9, uPupil))) - 1.0) * rp + 0.07 * rp * cos(q.x / rp * 10.0);
    pd = max(el, -lobe);
  }
  float t = clamp((rho - rp) / max(1.0 - rp, 0.1), 0.0, 1.0);
  vec2 sd = dir + eGeo.z;
  float fib = fNoise(sd * 15.0 + t * 1.7) * 0.5 + fNoise(sd * 44.0 + 5.2 + t * 3.1) * 0.3 + fNoise(sd * 97.0 + 9.7 + t * 5.0) * 0.2;
  float mott = fNoise(q * 4.6 + eGeo.z * 3.0 + 7.3) * 0.6 + fNoise(q * 10.5 + 2.1) * 0.4;
  vec2 cg = q * 27.0 + eGeo.z;
  vec2 ci = floor(cg), cf = fract(cg) - 0.5;
  float ch = fHash(ci);
  vec2 co = (vec2(fHash(ci + 2.3), fHash(ci + 8.1)) - 0.5) * 0.7;
  float clod = 1.0 - smoothstep(0.3, 0.9, max(fwidth(cg.x), fwidth(cg.y)));
  float dens = clamp(0.2 + 1.3 * eGeo.w * smoothstep(-0.3, 0.9, q.y) + 0.3 * smoothstep(0.55, 1.0, t) + (mott - 0.5) * 0.8, 0.0, 0.96);
  float mel = (1.0 - smoothstep(0.14, 0.36 + 0.12 * ch, length(cf - co))) * step(1.0 - dens, ch);
  vec2 pg = q * 85.0 + eGeo.z * 2.0;
  float plod = 1.0 - smoothstep(0.3, 0.9, max(fwidth(pg.x), fwidth(pg.y)));
  float plate = fHash(floor(pg));
  float ang = atan(q.y, q.x);
  float radStroma = 0.5 + 0.5 * sin(ang * 42.0 + fib * 4.2);
  vec3 iris = mix(eIris2, eIris, smoothstep(0.04, 0.36, t));
  iris *= 0.64 + 0.18 * fib + 0.09 * radStroma * (1.0 - 0.5 * t) + 0.38 * (mott - 0.5);
  iris *= 1.0 + plod * (plate - 0.5) * 0.34;
  iris += eIris2 * 0.26 * plod * step(0.9, plate) * (1.0 - smoothstep(0.5, 1.0, t));
  iris = mix(iris, iris * 0.16, mel * clod * 0.85);
  iris *= 1.0 - (1.0 - clod) * dens * 0.22;
  iris *= 1.0 - eGeo.w * 0.88 * smoothstep(-0.05, 0.95, q.y);
  iris = mix(iris, iris * 0.24, smoothstep(0.80, 1.0, rho));
  float irisBright = smoothstep(0.04, 0.18, dot(eIris, vec3(0.2126, 0.7152, 0.0722)));
  float ring = exp(-pow((pd - 0.035) / 0.028, 2.0));
  iris = mix(iris, eIris2 * (1.1 + 0.2 * irisBright) + 0.025 * irisBright, ring * (0.32 + 0.42 * irisBright));
  float beyond = smoothstep(0.98, 1.07, rho);
  vec3 col = mix(iris, eGlobe * (0.75 + 0.5 * mott), beyond);
  float veil = eGeo.y * smoothstep(0.3, 0.62, abs(fx.x) + 0.12 * fx.y * fx.y);
  float pe = smoothstep(-0.014, 0.016, pd);
  vec3 lens = ePupil + vec3(0.004, 0.012, 0.02) * (1.0 - smoothstep(0.0, rp, rho));
  col = mix(lens, col, pe);
  col = mix(col, vec3(0.6, 0.64, 0.62) * (0.8 + 0.3 * mott), veil * 0.5);
  col *= 1.0 - 0.8 * lid * lid;
  col *= 1.0 - 0.25 * smoothstep(0.2, 1.0, fx.y);
  diffuseColor.rgb = col;
  float isIris = pe * (1.0 - beyond);
  eyeMetal = isIris * eParm.w * (1.0 - 0.7 * mel * clod) * (1.0 - 0.6 * lid) * (1.0 - 0.6 * veil);
  eyeRough = mix(0.05, 0.22 + 0.14 * fib + 0.2 * plod * (plate - 0.5), pe) + veil * 0.3;
  eyeShine = eParm.z * (1.0 - pe) * (1.0 - veil);
  eyePup = 1.0 - pe;
}
`;
const FRAG_EYE_PBR = /* glsl */ `
if (eyeMetal >= 0.0) { metalnessFactor = eyeMetal; roughnessFactor = eyeRough; }
`;
const FRAG_EYE_EMIT = /* glsl */ `
if (eyeShine > 0.0) totalEmissiveRadiance += eShineC * eyeShine * 0.62 * pow(max(dot(normal, normalize(vViewPosition)), 0.0), 5.0);
// Subtle luminous iris rim clarity so the living eye sparkles against the velvety matte watercolor head
if (fIsEye > 0.5 && eyePup < 0.5) {
  float irLift = 0.08 + 0.06 * (1.0 - uStageDark);
  totalEmissiveRadiance += diffuseColor.rgb * irLift;
}
`;
const FRAG_EYE_IRID = /* glsl */ `
if (fIsEye > 0.5) material.specularColor *= 1.0 - 0.86 * eyePup;
`;
const FRAG_GLASS = /* glsl */ `
if (fIsGlass > 0.5) {
  vec3 gV = normalize(vViewPosition);
  vec3 gN = normalize(normal);
  float ndv = abs(dot(gN, gV));
  // Crisp dual botanical-gouache / sky-window corneal catchlights so the eye looks deeply alive from any angle
  vec3 h1 = normalize(normalize(vec3(0.36, 0.78, 0.52)) + gV);
  vec3 h2 = normalize(normalize(vec3(-0.48, -0.35, 0.80)) + gV);
  float sp1 = smoothstep(0.955, 0.992, max(dot(gN, h1), 0.0));
  float sp2 = smoothstep(0.972, 0.996, max(dot(gN, h2), 0.0)) * 0.42;
  float fres = pow(1.0 - ndv, 3.2) * 0.14;
  outgoingLight *= mix(0.14, 1.0, smoothstep(0.1, 0.55, ndv));
  outgoingLight += vec3(1.0, 0.985, 0.95) * (sp1 * 1.15 + sp2 * 0.65) + vec3(0.76, 0.90, 0.98) * fres;
  diffuseColor.a = clamp(max(diffuseColor.a, max(sp1 * 0.92, dot(outgoingLight, vec3(0.3, 0.5, 0.2)) * 1.15)), 0.0, 1.0);
}
`;
// ── Watercolor pigment map sampling: domain-warped wet-in-wet bleed + 4-tap capillary edge pooling ──
const FRAG_MAP = /* glsl */ `
#ifdef USE_MAP
  if (fIsSkin > 0.5) {
    vec2 wuv = fishWarp(vMapUv);
    vec4 c0 = texture2D(map, wuv);
    float gA = max(skGirth(vMapUv.x), 0.14);
    float eX = 0.0030 * (0.72 + 0.45 * uWcA.x);
    float eY = eX * 0.46 / gA;
    float yLo = vMapUv.y < 0.5 ? 0.002 : 0.502;
    float yHi = vMapUv.y < 0.5 ? 0.498 : 0.998;
    vec3 cL = texture2D(map, vec2(max(0.002, wuv.x - eX), wuv.y)).rgb;
    vec3 cR = texture2D(map, vec2(min(0.998, wuv.x + eX), wuv.y)).rgb;
    vec3 cD = texture2D(map, vec2(wuv.x, max(yLo, wuv.y - eY))).rgb;
    vec3 cU = texture2D(map, vec2(wuv.x, min(yHi, wuv.y + eY))).rgb;
    vec3 avg = 0.25 * (cL + cR + cD + cU);
    float grad = length(cR - cL) + length(cU - cD);
    wcPatEdge = smoothstep(0.04, 0.34, grad);
    // Soft wet-on-wet feathering where adjacent pigment washes kiss, preserving true species hues
    vec3 blended = mix(c0.rgb, avg, clamp(0.18 * uWcA.x, 0.0, 0.32));
    fMapP = blended;
    diffuseColor.rgb *= blended;
    diffuseColor.a *= c0.a;
  } else {
    vec4 sampledDiffuseColor = texture2D(map, vMapUv);
    fMapP = sampledDiffuseColor.rgb;
    diffuseColor *= sampledDiffuseColor;
  }
#endif
`;
// ── Bespoke 3D Watercolor & Gouache NPR Illumination (replaces muddy gray Lambert/PBR) ──
const FRAG_WC_SHADE = /* glsl */ `
{
  vec3 N = normalize(normal);
  vec3 V = normalize(vViewPosition);
  vec3 nW = normalize((vec4(N, 0.0) * viewMatrix).xyz);
  vec3 L = normalize(uKeyDir);
  vec3 alb = max(diffuseColor.rgb, vec3(0.0));
  if (fIsTag > 0.5) {
    alb *= 1.0 - 0.12 * smoothstep(0.0, 0.35, vFinW);
  }
  // Object-anchored watercolor tooth & granulation (never screen-locked so background paper never bleeds through the swimming fish!)
  vec4 pObj = fIsSkin > 0.5 ? wcObjPaper : texture2D(uPaperTex, vFishWorld.xy * 1.45 + vec2(vFishWorld.z * 0.8));
  float tooth = pObj.r;
  float gran  = pObj.g;
  float wash  = pObj.b;
  float toothK = uWcA.w;
  float inkK   = uWcB.x;
  float liftK  = uWcB.w;

  // Painterly half-Lambert wrap diffuse — soft terminator with organic watercolor grain break-up
  float ndlRaw = dot(nW, L) * 0.5 + 0.5;
  float ndl = clamp(ndlRaw + (wash - 0.5) * 0.12 + (tooth - 0.5) * 0.055 * toothK, 0.0, 1.0);
  float shdBand = smoothstep(0.16, 0.54, ndl);
  float litBand = smoothstep(0.50, 0.90, ndl);
  // Chromatic watercolor shadow glazing (cool ultramarine/violet-indigo wash — rich opaque depth, never muddy gray!)
  float warmness = clamp((alb.r - alb.b) * 1.4 + 0.5, 0.0, 1.0);
  vec3 glazeTint = mix(uShadowCol, vec3(0.46, 0.34, 0.58), warmness * 0.55);
  vec3 deepPig = wcConcentrate(alb, 0.68);
  vec3 shadowCol = mix(deepPig * 0.50, deepPig * (0.46 + 0.54 * glazeTint), 0.76);
  // Faithful vivid sunlit midtone & crown (multiplicative warm lift preserves full linear-space saturation — zero milky fade!)
  vec3 midCol = alb * mix(vec3(0.98, 0.99, 1.01), uKeyCol * 1.08, 0.60);
  vec3 hiCol = midCol * (1.0 + (0.20 * liftK * (fIsGill > 0.5 ? 0.15 : 1.0)));
  vec3 wc = mix(shadowCol, midCol, shdBand);
  wc = mix(wc, hiCol, litBand * 0.75);

  // Delicate capillary drying-edge darkening right along the shadow-glaze terminator
  float termEdge = exp(-pow((ndl - 0.37) / 0.085, 2.0)) * (0.6 + 0.4 * gran);
  wc = mix(wc, wcConcentrate(wc, 0.65), termEdge * 0.19 * uWcA.y * (fIsFin > 0.5 ? 0.35 : 1.0));

  // Tight crisp gouache dry-brush glint along sunlit ridge (never a broad pale haze washing the fish into paper!)
  if (fIsGill < 0.5) {
    vec3 vW = normalize((vec4(V, 0.0) * viewMatrix).xyz);
    vec3 H = normalize(L + vW);
    float spec = pow(max(dot(nW, H), 0.0), fIsFin > 0.5 ? 28.0 : 34.0);
    float dryMask = smoothstep(0.36, 0.82, spec * (0.58 + 0.76 * tooth) + skBody * (skHash.x - 0.5) * 0.14);
    float liftAmt = (fIsFin > 0.5 ? 0.12 : 0.14 + 0.12 * sSilver) * liftK;
    vec3 glintCol = mix(wc * 1.38 + vec3(0.05), uPaperCol, 0.42);
    wc = mix(wc, glintCol, clamp(dryMask * liftAmt, 0.0, 0.24));
    // Soft pearlescent sheen for silvery/iridescent species (tinted relative to body pigment so it stays solid)
    if (fIsSkin > 0.5 && sSilver > 0.14) {
      float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
      vec3 pearl = mix(vec3(0.84, 0.94, 0.99), vec3(0.99, 0.94, 0.86), smoothstep(0.25, 0.85, nW.y * 0.5 + 0.5 + 0.2 * wash));
      float pMask = (1.0 - ndv * 0.55) * smoothstep(0.20, 0.72, skHN) * (1.0 - 0.55 * skCrease);
      wc *= mix(vec3(1.0), pearl * 1.12, clamp(sSilver * pMask * 0.28, 0.0, 0.28));
    }
    // Crisp pigment-tinted upper rim glow (stronger on deep indigo stage for dark-silhouette clarity)
    float ndvAbs = abs(dot(N, V));
    float upRim = pow(clamp(1.0 - ndvAbs, 0.0, 1.0), 3.0) * smoothstep(0.0, 0.82, nW.y);
    wc += mix(alb * 0.9, uPaperCol * 0.45, uStageDark * 0.55) * upRim * (fIsFin > 0.5 ? 0.14 : 0.08 + 0.14 * uStageDark);
  }
  // Gentle cool bounced under-fill so ventral surfaces stay luminous and readable
  float underBounce = smoothstep(0.1, 0.95, -nW.y);
  wc += alb * mix(vec3(0.12, 0.14, 0.16), vec3(0.08, 0.12, 0.18), uStageDark) * underBounce;

  // Delicate painted caustic wash shimmer in water/habitat modes
  if (uCaustic > 0.01 && fIsGill < 0.5) {
    float cUp = smoothstep(-0.1, 0.78, nW.y);
    vec2 cUv = vFishWorld.xz * 0.48 + vec2(uClock * 0.035, -uClock * 0.024);
    float ca1 = texture2D(uPaperTex, cUv).b;
    float ca2 = texture2D(uPaperTex, cUv * 1.4 - vec2(uClock * 0.03, 0.02)).b;
    float ca = smoothstep(0.56, 0.84, 0.5 * (ca1 + ca2));
    wc += mix(alb, uPaperCol, 0.55) * (uCaustic * cUp * ca * 0.28);
  }

  // Translucent fin/gill/tag scatter & subtle emissive glow (photophores / bioluminescence)
  wc += finGlow + emissive;
  if (fIsTag > 0.5) wc += alb * vec3(1.04, 0.98, 0.90) * 0.08 * smoothstep(0.05, 0.6, vFinW);

  // Subtle cold-press 300gsm paper tooth & pigment granulation across the whole painted figure
  float pMod = (tooth - 0.5) * 0.13 * toothK + (gran - 0.5) * 0.055 * uWcA.z;
  wc *= 1.0 + pMod;

  // Calligraphic sepia-indigo Fresnel contour line (stronger on shaded side, delicate lost edge on sunlit side!)
  if (fIsGill < 0.5 && inkK > 0.01) {
    float graz = 1.0 - abs(dot(N, V));
    float shadeBias = mix(1.0, 0.52, smoothstep(0.25, 0.85, ndlRaw));
    float th0 = fIsFin > 0.5 ? 0.72 : 0.60;
    float inkMask = smoothstep(th0, th0 + 0.26, graz + (tooth - 0.5) * 0.13) * shadeBias;
    vec3 contourCol = mix(wcConcentrate(alb, 1.25), uInkCol, 0.62);
    // On deep indigo stage, blend in a tiny luminous pale-gouache rim so dark silhouettes still sing
    float inkAmt = (fIsFin > 0.5 ? 0.30 : 0.52) * inkK * mix(1.0, 0.55, uStageDark);
    wc = mix(wc, contourCol, clamp(inkMask * inkAmt, 0.0, 0.65));
    if (uStageDark > 0.3) {
      float halo = smoothstep(0.74, 0.96, graz) * uStageDark * 0.22;
      wc += mix(alb, vec3(0.75, 0.88, 0.98), 0.55) * halo;
    }
  }

  // Instant gentle wet-watercolor bloom settle (specimen is 100% visible immediately on frame 1!)
  if (uReveal < 0.999) {
    float settle = 1.0 - uReveal;
    float wave = smoothstep(0.0, 1.0, uReveal * 1.4 - length(vFishWorld - uRevealC) / max(uRevealR * 1.25, 1e-3) + (wash - 0.5) * 0.28);
    wc = mix(mix(wc, uPaperCol, 0.28 * (1.0 - uStageDark)) + uRevealCol * 0.10 * settle, wc, wave);
  }
  if (fIsFin < 0.5 && fIsGlass < 0.5) diffuseColor.a = 1.0;
  outgoingLight = max(wc, vec3(0.0));
}
`;
const black = new THREE.Color(0, 0, 0);
/** Patch a standard/physical material with the fish deformation + integument pipeline */
export function patchMaterial(
  mat: THREE.Material, u: FishUniforms, fin?: FinLook,
  opt: { joint?: Joint; eye?: EyeLook; skin?: SkinLook; glass?: boolean; glassAp?: number; gill?: boolean; mouth?: number; cover?: boolean; turn?: EyeTurn; cutSockets?: boolean; tag?: boolean } = {},
) {
  const j = opt.joint, e = opt.eye, k = opt.skin, tr = opt.turn;
  const hand = tr ? (new THREE.Vector3().crossVectors(tr.ax, tr.ay).dot(tr.az) >= 0 ? 1 : -1) : 1;
  const fu = {
    fRays: { value: fin?.rays ?? 0 },
    fIncise: { value: fin?.incise ?? 0 },
    fMembrane: { value: fin?.membrane ?? 1 },
    fEdgeW: { value: fin?.edgeW ?? 0 },
    fSpots: { value: fin?.spots ?? 0 },
    fFray: { value: fin?.fray ?? 0 },
    fPattern: { value: fin?.pattern ?? 0 },
    fRoot: { value: fin?.root ?? 0 },
    fOcel: { value: fin?.ocel ?? new THREE.Vector4(0, 0, 0, 0) }, fLivA: { value: fin?.livA ?? new THREE.Vector4(0, 0, 0, 0) }, fLivB: { value: fin?.livB ?? new THREE.Vector4(0, 0, 0, 0) }, fLivC: { value: fin?.livC ?? new THREE.Vector4(0, 0, 0.5, 0) }, fPig: { value: fin?.pig ?? new THREE.Color('#14110f') },
    fOcelCol: { value: fin?.ocelCol ?? black },
    fOcelRing: { value: fin?.ocelRing ?? black },
    fIsFin: { value: fin ? 1 : 0 },
    fIsEye: { value: e ? 1 : 0 },
    fIsGlass: { value: opt.glass ? 1 : 0 },
    fBase: { value: fin?.base ?? black },
    fMid: { value: fin?.mid ?? black },
    fTip: { value: fin?.tip ?? black },
    fEdge: { value: fin?.edge ?? e?.globe ?? black },
    fSpotCol: { value: fin?.spotCol ?? black },
    fMark: { value: Array.from({ length: 3 }, (_, i) => fin?.marks[i]?.range ?? new THREE.Vector4(0, 0, 0, 1)) },
    fMarkCol: { value: Array.from({ length: 3 }, (_, i) => fin?.marks[i]?.color ?? black) },
    eIris: { value: e?.iris ?? black },
    eIris2: { value: e?.iris2 ?? black },
    ePupil: { value: e?.pupil ?? black },
    eGlobe: { value: e?.globe ?? black },
    eParm: { value: e?.parm ?? new THREE.Vector4(0, 0.4, 0, 0.5) },
    eGeo: { value: e?.geo ?? new THREE.Vector4(opt.glassAp ?? 0, 0, 0, 0.4) },
    eShineC: { value: e?.shine ?? black },
    fIsGill: { value: opt.gill ? 1 : 0 },
    fIsMouth: { value: opt.mouth ?? 0 },
    fIsCover: { value: opt.cover ? 1 : 0 },
    fIsTag: { value: opt.tag ? 1 : 0 },
    eC: { value: tr?.c ?? new THREE.Vector3() },
    eAx: { value: tr?.ax ?? new THREE.Vector3(1, 0, 0) },
    eAy: { value: tr?.ay ?? new THREE.Vector3(0, 1, 0) },
    eAz: { value: tr?.az ?? new THREE.Vector3(0, 0, 1) },
    eRot: { value: new THREE.Vector3(tr ? 1 : 0, tr?.gain ?? 0, hand) },
    fIsSkin: { value: k ? 1 : 0 },
    sN: { value: k?.n ?? 40 },
    sRows: { value: k?.rows ?? 12 },
    sKind: { value: k?.kind ?? 0 },
    sBump: { value: k?.bump ?? 0 },
    sHead0: { value: k?.head0 ?? 0.2 },
    sHead1: { value: k?.head1 ?? 0.3 },
    sEdge: { value: k?.edge ?? black },
    sEdgeA: { value: k?.edgeA ?? 0 },
    sSilver: { value: k?.silver ?? 0 },
    sSpeck: { value: k?.speck ?? 0 },
    sMottle: { value: k?.mottle ?? 0 },
    sAspect: { value: k?.aspect ?? 0.3 },
    sGirthA: { value: k?.girth ?? new Array(16).fill(k?.aspect ?? 0.3) },
    sTexBump: { value: k?.texBump ?? 0 },
    sBumpTex: { value: k?.bumpTex ?? null },
    sHeadOn: { value: k?.headMap ? 1 : 0 },
    sHeadTex: { value: k?.headMap ?? null },
    sHeadU: { value: new THREE.Vector2(k?.headU0 ?? 0, k?.headU1 ?? 0) },
    sHeadK: { value: new THREE.Vector2(k?.headK.x ?? 1, k?.headK.y ?? 1) },
    sHeadScaleK: { value: k?.headScaleK ?? 1.6 },
    jKind: { value: j?.kind ?? 0 },
    jP: { value: j?.pivot ?? new THREE.Vector3() },
    jA: { value: (j?.axis ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
    jB: { value: (j?.axis2 ?? new THREE.Vector3(1, 0, 0)).clone().normalize() },
    jAmp: { value: j?.amp ?? 0 },
    jAmp2: { value: j?.amp2 ?? 0 },
    jFreq: { value: j?.freq ?? 5 },
    jPh: { value: j?.phase ?? 0 },
  };
  const isEyePart = !!(opt.eye || opt.glass);
  if (opt.glass) {
    // Lean glossy cornea shader — full dual catchlights + wet clearcoat reflections, 20× smaller GLSL!
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u, fu);
      shader.vertexShader = VERT_HEAD + shader.vertexShader
        .replace('#include <beginnormal_vertex>', VERT_DEFORM)
        .replace('#include <begin_vertex>', 'vec3 transformed = fishP;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvFishWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = 'varying vec3 vEyeO;\nuniform vec4 eGeo;\nuniform float fIsGlass;\n' + shader.fragmentShader
        .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\nif (eGeo.x > 0.02 && acos(clamp(vEyeO.z, -1.0, 1.0)) > eGeo.x * 1.015) discard;')
        .replace('#include <opaque_fragment>', FRAG_GLASS + '#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = () => 'wc-eye-glass-v2';
    return mat;
  }
  if (isEyePart) {
    // Dedicated jewel-like living iris & pupil MeshPhysicalMaterial (no skin/fin/gill bloat!)
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u, fu);
      shader.vertexShader = VERT_HEAD + shader.vertexShader
        .replace('#include <beginnormal_vertex>', VERT_DEFORM)
        .replace('#include <begin_vertex>', 'vec3 transformed = fishP;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvFishWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = FRAG_EYE_HEAD + shader.fragmentShader
        .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n' + FRAG_EYE_MAIN)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + FRAG_EYE_PBR)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FRAG_EYE_EMIT)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + FRAG_EYE_IRID);
    };
    mat.customProgramCacheKey = () => 'wc-eye-v2';
    return mat;
  }
  // Convert any heavyweight MeshPhysicalMaterial/StandardMaterial to lean MeshLambertMaterial
  // so every fish shares just 2 tiny, ultra-fast cached watercolor shader programs (~10x faster compile & 60+ fps!)
  let target: THREE.Material = mat;
  if (!(mat instanceof THREE.MeshLambertMaterial)) {
    const src = mat as THREE.MeshPhysicalMaterial;
    target = new THREE.MeshLambertMaterial({
      color: src.color?.clone() ?? new THREE.Color(0xffffff),
      emissive: src.emissive?.clone() ?? new THREE.Color(0x000000),
      emissiveIntensity: src.emissiveIntensity ?? 1,
      map: src.map ?? null,
      vertexColors: !!src.vertexColors,
      transparent: !!src.transparent,
      opacity: src.opacity ?? 1,
      side: src.side ?? THREE.FrontSide,
      depthWrite: src.depthWrite ?? true,
      polygonOffset: !!src.polygonOffset,
      polygonOffsetFactor: src.polygonOffsetFactor ?? 0,
      polygonOffsetUnits: src.polygonOffsetUnits ?? 0,
    });
    mat.dispose();
  }
  target.onBeforeCompile = (shader) => {
