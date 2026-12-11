import * as THREE from 'three';
import { getPaperTexture, WATERCOLOR_PRESETS, type WatercolorStyle } from './paper';
/** Uniforms shared by every material of one fish (animation + watercolor style state). */
export interface FishUniforms {
  uTime: { value: number };
  uReveal: { value: number };
  uRevealR: { value: number };
  uRevealC: { value: THREE.Vector3 };
  uRevealCol: { value: THREE.Color };
  uClock: { value: number };
  uFinT: { value: number };
  uFinAct: { value: number };
  uGape: { value: number };
  uMaxGape: { value: number };
  uProtrude: { value: number };
  uGular: { value: number };
  uBreath: { value: number };
  uBreathIn: { value: number };
  uBreathPhase: { value: number };
  uGillAmp: { value: number };
  uGillE: { value: THREE.Vector3 };
  uCaustic: { value: number };
  uFwd: { value: THREE.Vector2 };
  uHinge: { value: THREE.Vector2 };
  uAmp: { value: number };
  uWave: { value: number };
  uFreq: { value: number };
  uA0: { value: number };
  uPow: { value: number };
  uL: { value: number };
  uX0: { value: number };
  uFlap: { value: number };
  uFlapF: { value: number };
  uFinWave: { value: number };
  uWing: { value: number };
  uWingF: { value: number };
  uSpan: { value: number };
  uGazeR: { value: THREE.Vector3 };
  uGazeL: { value: THREE.Vector3 };
  uPupil: { value: number };
  uOrbitC: { value: THREE.Vector4[] };
  uOrbitN: { value: THREE.Vector4[] };
  /** buccal funnel of a sucker-disc mouth: xyz centre + w radius, xyz axis (outward) + w depth of the opening in the skin */
  uOralC: { value: THREE.Vector4 };
  uOralN: { value: THREE.Vector4 };
  uPairMap: { value: THREE.DataTexture | null };
  uPairRange: { value: THREE.Vector4 };
  uPairSize: { value: THREE.Vector3 };
  // ── Watercolor illustration uniforms (live-tunable at zero rebuild cost) ──
  uPaperTex: { value: THREE.DataTexture };
  /** x: bleed, y: edgePool, z: granulation, w: paperTooth */
  uWcA: { value: THREE.Vector4 };
  /** x: ink, y: bloom, z: scaleInk, w: paperLift */
  uWcB: { value: THREE.Vector4 };
  /** 0 = bright cotton paper stage, 0.5 = painted habitat wash, 1 = deep indigo ink stage */
  uStageDark: { value: number };
  /** Warm paper substrate tint (linear) */
  uPaperCol: { value: THREE.Color };
  /** Chromatic shadow glaze tint (cool ultramarine/indigo wash) */
  uShadowCol: { value: THREE.Color };
  /** Calligraphic dip-pen ink tint (species-harmonized sepia/indigo) */
  uInkCol: { value: THREE.Color };
  /** World-space key light direction */
  uKeyDir: { value: THREE.Vector3 };
  /** Key light color tint */
  uKeyCol: { value: THREE.Color };
}
export function applyWatercolorStyle(u: FishUniforms, style: WatercolorStyle, inkScale = 1) {
  u.uWcA.value.set(style.bleed, style.edgePool, style.granulation, style.paperTooth);
  u.uWcB.value.set(style.ink * inkScale, style.bloom, style.scaleInk, style.paperLift);
}
export function makeUniforms(): FishUniforms {
  const st = WATERCOLOR_PRESETS.botanical;
  return {
    uTime: { value: 0 },
    uReveal: { value: 1 },
    uRevealR: { value: 1 },
    uRevealC: { value: new THREE.Vector3() },
    uRevealCol: { value: new THREE.Color('#8fe3d6') },
    uClock: { value: 0 },
    uFinT: { value: 0 },
    uFinAct: { value: 1 },
    uGape: { value: 0 },
    uMaxGape: { value: 0.5 },
    uProtrude: { value: 0 },
    uGular: { value: 0 },
    uBreath: { value: 0 },
    uBreathIn: { value: 0 },
    uBreathPhase: { value: 0 },
    uGillAmp: { value: 0 },
    uGillE: { value: new THREE.Vector3(0, 1, 1) },
    uCaustic: { value: 0.5 },
    uFwd: { value: new THREE.Vector2(1, 0) },
    uHinge: { value: new THREE.Vector2() },
    uAmp: { value: 0 },
    uWave: { value: 7 },
    uFreq: { value: 6 },
    uA0: { value: 0.15 },
    uPow: { value: 2 },
    uL: { value: 2 },
    uX0: { value: 1 },
    uFlap: { value: 0 },
    uFlapF: { value: 4 },
    uFinWave: { value: 0 },
    uWing: { value: 0 },
    uWingF: { value: 1.5 },
    uSpan: { value: 1 },
    uGazeR: { value: new THREE.Vector3(0.25, 0, 0.97).normalize() },
    uGazeL: { value: new THREE.Vector3(0.25, 0, 0.97).normalize() },
    uPupil: { value: 0 },
    uOrbitC: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
    uOrbitN: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uOralC: { value: new THREE.Vector4(0, 0, 0, 0) },
    uOralN: { value: new THREE.Vector4(0, 0, 1, 0) },
    uPairMap: { value: null },
    uPairRange: { value: new THREE.Vector4() },
    uPairSize: { value: new THREE.Vector3() },
    uPaperTex: { value: getPaperTexture() },
    uWcA: { value: new THREE.Vector4(st.bleed, st.edgePool, st.granulation, st.paperTooth) },
    uWcB: { value: new THREE.Vector4(st.ink, st.bloom, st.scaleInk, st.paperLift) },
    uStageDark: { value: 0 },
    uPaperCol: { value: new THREE.Color('#fbf6ec') },
    uShadowCol: { value: new THREE.Color('#5a6b96') },
    uInkCol: { value: new THREE.Color('#232736') },
    uKeyDir: { value: new THREE.Vector3(0.32, 0.80, 0.51).normalize() },
    uKeyCol: { value: new THREE.Color('#fff9ed') },
  };
}
/** Articulation of one fin (per-material uniforms). kind: 1 median ribbon, 2 paired ball-joint, 3 caudal */
export interface Joint {
  kind: number;
  pivot?: THREE.Vector3;
  axis?: THREE.Vector3; // rowing axis (fin base line)
  axis2?: THREE.Vector3; // feathering axis (leading ray / span)
  amp?: number;
  amp2?: number;
  freq?: number;
  phase?: number;
}
const VERT_HEAD = /* glsl */ `
attribute float aJaw;
attribute float aFlap;
attribute float aSide;
attribute float aGill; // gill-cover weight: 0 fixed … 1 free opercular margin
attribute vec4 aPlastic;
attribute vec4 aFin;
attribute vec4 aEye;
attribute vec4 aAnc;   // xyz: anchor point on the skin, w: anchor jaw weight
attribute vec4 aAncPl; // plasticity weights at the anchor
attribute float aAncW; // 0 = own deformation … 1 = rigidly follows the anchor
uniform float uTime, uFinT, uFinAct, uGape, uMaxGape, uProtrude, uGular, uAmp, uWave, uFreq, uA0, uPow, uL, uX0, uFlap, uFlapF, uFinWave, uWing, uWingF, uSpan, uBreath, uBreathIn, uBreathPhase, uGillAmp;
uniform float fIsMouth, fIsCover, fIsGill;
uniform vec2 uHinge, uFwd;
uniform vec3 uGillE;            // y of the head axis, 1/H², 1/W²  (outward direction of the gill covers)
uniform vec3 uGazeR, uGazeL;
uniform vec3 eC, eAx, eAy, eAz; // globe centre and orbit frame (forward, up, optical axis)
uniform vec3 eRot;              // x: 1 = this mesh turns with the globe, y: angular gain, z: handedness of the frame
uniform vec3 jP, jA, jB;
uniform float jKind, jAmp, jAmp2, jFreq, jPh;
uniform sampler2D uPairMap;
uniform vec4 uPairRange;
uniform vec3 uPairSize;
#ifdef FISH_SOCKET_CUT
varying vec3 vBindP;
#endif
varying vec3 vFin;
varying float vFinW;
varying float vJaw;
varying float vOpenF;
varying vec4 vEye;
varying vec3 vEyeO;
varying vec2 vFishUv;
varying vec3 vFishWorld;
vec3 fishRot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
// lower-jaw rotation about the quadrate hinge + fleshy head plasticity & elastic tissue stretch (shared by skin, lips, eyes)
vec3 fishSoft(vec3 p, float jw, vec4 pl, inout vec3 nrm, float openF) {
  if (jw > 0.0) {
    float ca = cos(uGape), sa = -sin(uGape);
    vec2 d = p.xy - uHinge;
    // A single rigid transform for the dentary, then blend into static tissue.
    p.xy += jw * (vec2(ca*d.x - sa*d.y, sa*d.x + ca*d.y) - d);
    nrm.xy = mix(nrm.xy, vec2(ca*nrm.x - sa*nrm.y, sa*nrm.x + ca*nrm.y), jw);
  }
  float respPump = uBreathIn * 0.14;
  float effOpen = max(openF, respPump);
  if (effOpen > 0.001) {
    vec2 dUp = vec2(-uFwd.y, uFwd.x);
    // Premaxillary telescoping protrusion (arched slightly downward into a suction tube)
    float proCurve = smoothstep(0.0, 0.88, openF) + respPump * 0.65 * (1.0 - openF);
    if (pl.x > 0.0) {
      float proAmt = proCurve * uProtrude * pl.x * uL;
      p.xy += (uFwd - dUp * (0.20 + 0.12 * openF)) * proAmt;
    }
    // Lateral suspensorium / cheek abduction during buccal expansion
    if (pl.y > 0.0) {
      float cheekExp = (openF + respPump * 0.45 * (1.0 - openF)) * uGular * 0.62 * pl.y * uL;
      p.z += (p.z >= 0.0 ? 1.0 : -1.0) * cheekExp;
    }
    // Hyoid / gular floor depression during inhalation and suction strikes
    if (pl.z > 0.0) {
      float hyoid = (openF + respPump * 0.55 * (1.0 - openF)) * uGular * pl.z * uL;
      p.xy -= dUp * hyoid;
    }
    // Elastic labial-fold tension & O-ring suction rounding: corners pull slightly inward into a circular funnel
    // while fleshy lip cushions subtly roll forward and tauten like living soft tissue
    if (pl.w > 0.0) {
      float tens = smoothstep(0.02, 0.92, openF);
      p.z *= 1.0 - 0.068 * tens * pl.w;
      p.xy += uFwd * (0.0032 * tens * pl.w * uL);
    }
  }
  return p;
}
`;
const VERT_DEFORM = /* glsl */ `
vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
vec3 objectTangent = vec3( tangent.xyz );
#endif
vec3 fishP = position;
vFin = aFin.yzw;
vFinW = aFin.x;
vJaw = aJaw;
vEye = aEye;
vFishUv = uv;
#ifdef FISH_SOCKET_CUT
vBindP = position;
#endif
float openF = clamp(uGape / max(uMaxGape, 0.05), 0.0, 1.0);
vOpenF = openF;
// 0. the eyeball really turns in its socket: globe, iris, lens and cornea rotate about the globe centre.
// vEyeO keeps the direction in the FIXED orbit frame (lid shadow, adipose eyelid).
vEyeO = vec3(0.0, 0.0, 1.0);
if (eRot.x > 0.5) {
  vec3 gz = aEye.w > 0.0 ? uGazeR : uGazeL;
  float yaw = atan(gz.x, max(gz.z, 1e-3)) * eRot.y;
  float pit = asin(clamp(gz.y, -1.0, 1.0)) * eRot.y;
  vec3 kY = eAy * eRot.z, kX = eAx * eRot.z;
  vec3 dE = fishRot(fishRot(fishP - eC, kY, yaw), kX, -pit);
  objectNormal = fishRot(fishRot(objectNormal, kY, yaw), kX, -pit);
  fishP = eC + dE;
  vec3 dn = normalize(dE);
  vEyeO = vec3(dot(dn, eAx), dot(dn, eAy), dot(dn, eAz));
}
// Fin articulation and clearance are measured in bind space, before soft tissue and swim.
if (jKind > 0.5 && aFin.w > 0.5) {
  float w = aFin.x * uFinAct;
  float fu = aFin.y, fv = aFin.z;
  if (jKind < 1.5) {
    // Travelling muscular ray wave along median fins, with flexible distal tip lag
    float ph = uFinT * jFreq + jPh - (uX0 - fishP.x) / uL * 10.5 - fv * 0.85;
    float dz = jAmp * uL * w * (sin(ph) + 0.3 * pow(fv, 1.6) * sin(uFinT * 2.6 + fu * 11.0 - fv * 3.0));
    fishP.z += dz;
    objectNormal = normalize(vec3(objectNormal.x, objectNormal.y, objectNormal.z + dz * 0.45));
  } else if (jKind < 2.5) {
    vec3 P = jP, A = jA, B = jB;
    if (aSide < 0.0) { P.z = -P.z; A = vec3(-A.x, -A.y, A.z); B = vec3(-B.x, -B.y, B.z); }
    // Travelling wave from leading edge (fu=0) to trailing edge (fu=1) and base to tip (fv)
    float ph = uFinT * jFreq + jPh - 1.05 * fu - 0.92 * fv;
    float row = jAmp * w * (sin(ph) * 0.78 + 0.16);
    float fea = jAmp2 * w * pow(fv, 0.85) * cos(ph - 0.25);
    fishP = P + fishRot(fishRot(fishP - P, B, fea), A, row);
    objectNormal = fishRot(fishRot(objectNormal, B, fea), A, row);
    if (fv > 0.02 && uPairSize.z > 0.0) {
      vec2 uvP = vec2(((uX0 - fishP.x) / uL - uPairRange.x) * uPairRange.y, (fishP.y - uPairRange.z) * uPairRange.w);
      if (all(greaterThan(uvP, vec2(0.0))) && all(lessThan(uvP, vec2(1.0)))) {
        uvP = (uvP * (uPairSize.xy - 1.0) + 0.5) / uPairSize.xy;
        float skinZ = dot(texture2D(uPairMap, uvP).rg, vec2(1.0, 1.0 / 255.0)) * uPairSize.z;
        if (skinZ > 0.0002 * uL) {
          float sideZ = fishP.z * aSide;
          float pad = 0.0019 * uL;
          float d = skinZ + pad - sideZ;
          float h = max(pad - abs(d), 0.0) / pad;
          fishP.z += aSide * (max(0.0, d) + h*h*pad*0.25) * smoothstep(0.02, 0.18, fv);
        }
      }
    }
  } else {
    // Caudal hydrofoil articulation: stiffer leading struts, flexible trailing centre web, subtle dorso-ventral cupping
    float ph = uWave - uTime * uFreq;
    float lobe = pow(abs(fu - 0.5) * 2.0, 1.85);
    float flexLag = mix(1.55, 0.95, lobe) * fv;
    fishP.z += jAmp * uL * w * (0.62 * lobe * sin(ph + 0.85 - 0.55 * fv) - 0.52 * sin(ph - flexLag));
    // silk billow: a slow secondary ripple travels across the margin of long veil and halfmoon tails
    fishP.z += jAmp * uL * w * 0.34 * pow(fv, 1.8) * sin(uFinT * 3.3 - fv * 4.5 + fu * 8.0);
    fishP.y += jAmp * uL * w * 0.12 * pow(fv, 2.0) * sin(uFinT * 2.1 + fu * 5.0 + 0.7);
    fishP.y = jP.y + (fishP.y - jP.y) * (1.0 + 0.032 * w * sin(2.0 * ph - 0.6 * fv));
  }
}
// 1+2. lower jaw rotation, fleshy head plasticity, and elastic labial-membrane unfolding.
if (aAncW > 0.0) {
  vec3 nA = vec3(0.0, 1.0, 0.0);
  vec3 own = fishSoft(fishP, aJaw, aPlastic, objectNormal, openF);
  vec3 anc = fishSoft(aAnc.xyz, aAnc.w, aAncPl, nA, openF) - aAnc.xyz;
  fishP = mix(own, fishP + anc, aAncW);
} else {
  fishP = fishSoft(fishP, aJaw, aPlastic, objectNormal, openF);
}
// Elastic lip eversion & stretchy labial-web/premaxillary-fold unfolding (fIsMouth: 1 lips, 2 stretchy webs)
if (fIsMouth > 0.5 && fIsMouth < 1.5 && openF > 0.002) {
  // Fleshy lips roll slightly outward (evert) and plump forward along their crest as the mouth opens into a suction ring
  float crest = sin(clamp(aEye.y, 0.0, 1.0) * 3.1415926);
  float cornerTaper = 1.0 - smoothstep(0.62, 0.98, aEye.x);
  float fleshyAmt = 0.45 + 0.55 * aEye.z;
  float ev = openF * crest * cornerTaper * fleshyAmt;
  fishP += objectNormal * (0.0014 * ev * uL);
  fishP.xy += uFwd * (0.0024 * ev * uL);
} else if (fIsMouth > 1.5 && fIsMouth < 2.5) {
  // Stretchy labial gusset / premaxillary fold: tucks cleanly inside along the inward normal when closed,
  // pulls taut into a sleek concave elastic membrane as the jaws separate
  float midSpan = sin(clamp(aEye.y, 0.0, 1.0) * 3.1415926);
  float unfold = smoothstep(0.03, 0.55, openF);
  float tuckIn = (1.0 - unfold) * aEye.w * uL;
  float tautBow = unfold * midSpan * (1.0 - aEye.x) * 0.0022 * uL;
  fishP -= objectNormal * (tuckIn + tautBow * 0.45);
  fishP.xy += uFwd * (tautBow * 0.75 * unfold);
}
// 2b. hydrodynamic opercular pump & gill-arch fanning: hinged abduction, ventral-to-dorsal wave,
//     inhalation suction seal on the soft posterior membrane, shark sequential slit wave, and filament flutter
if (aGill > 0.0) {
  vec2 gd = vec2((fishP.y - uGillE.x) * uGillE.y, fishP.z * uGillE.z);
  gd /= max(length(gd), 1e-5);
  float localBreath = uBreath;
  if (fIsCover > 0.5) {
    // Ventral-to-dorsal branchiostegal lead + sequential shark-slit wave (aEye.z)
    float waveLag = aEye.z * 1.15 - aEye.x * 0.34;
    float waveMod = 1.0 + 0.14 * sin(uBreathPhase - waveLag);
    // Thin posterior opercular sealing membrane (aEye.w) seals gently inward on inhalation, trails fluidly on exhalation
    float sealTuck = -0.16 * aEye.w * uBreathIn * (1.0 - smoothstep(0.25, 0.75, uBreath));
    float trailLag = 0.15 * aEye.w * smoothstep(0.08, 0.9, uBreath) * (0.5 + 0.5 * sin(uBreathPhase - 0.85 - aEye.x * 1.6));
    localBreath = max(-0.18 * aEye.w, uBreath * waveMod + sealTuck + trailLag);
  } else if (fIsGill > 0.5 && aEye.z < 1.5) {
    // Gill arches fan out smoothly; distal feathery filament tips ripple gently in the exhaled water jet
    float slitLag = aEye.w * 1.15;
    float tipFlex = pow(max(clamp(aEye.y, 0.0, 1.0), 1e-4), 1.6);
    float jetRipple = 0.09 * tipFlex * smoothstep(0.15, 0.95, uBreath) * sin(uBreathPhase * 2.0 - slitLag - aEye.x * 0.45);
    localBreath = uBreath * (1.0 + 0.08 * sin(uBreathPhase - slitLag)) + jetRipple;
  }
  float gOpen = aGill * localBreath * uGillAmp * uL;
  fishP.y += gd.x * gOpen * 0.82;
  fishP.z += gd.y * gOpen;
  // True anterior-hinge swing pulls the free edge slightly forward-inward in arc conservation while soft tips trail aft
  float trailX = (fIsCover > 0.5) ? (0.16 - 0.24 * aEye.w) : 0.20;
  fishP.x -= trailX * gOpen;
  // Subtle outward normal tilt as the opercular cover swings open so specular light rolls naturally across the cheek
  if (fIsCover > 0.5) {
    float tilt = clamp(aGill * localBreath * 0.28, -0.08, 0.36);
    objectNormal = normalize(objectNormal + vec3(-0.35 * tilt, gd.x * tilt * 0.2, gd.y * tilt * 0.15));
  }
}
// 4. flexible appendages without joints (barbels, fronds, finlets)
if (aFlap > 0.0 && aFin.w < 0.5) {
  float pf = uFinT*uFlapF - aFlap*2.35;
  float flex = pow(aFlap, 1.35) * uFinAct;
  fishP.z += aSide * flex * uFlap * uL * sin(pf);
  fishP.y += abs(aSide) * flex * uFlap * uL * 0.42 * cos(pf);
  fishP.z += (1.0-abs(aSide)) * flex * uFinWave * uL * sin(uFinT*7.0 + fishP.x*14.0/uL);
}
// 4b. dermal outgrowths (cirri, flaps, filaments)
if (aFin.w > 0.2 && aFin.w < 0.4) {
  float tw = aFin.x * uFinAct;
  float tph = uFinT * (1.05 + 0.55 * fract(aFin.y * 7.31)) + aFin.y * 6.2832;
  float ta = aFin.z * uL;
  fishP.z += tw * ta * (0.30 * sin(tph) + 0.09 * sin(tph * 2.3 + 1.7));
  fishP.y += tw * ta * 0.17 * cos(tph * 0.8 + 0.6);
  fishP.x -= tw * ta * (0.15 + 0.07 * sin(tph * 0.6));
}
// 5. batoid wings: soaring mobuliform flight (low uWingF) vs rajiform margin undulation (higher uWingF)
if (uWing > 0.0) {
  float az = clamp(abs(fishP.z) / max(uSpan, 1e-3), 0.0, 1.0);
  float sw = (uX0 - fishP.x) / uL;
  bool soaring = uWingF < 1.8;
  float waveK = soaring ? 2.4 : 6.8;
  float spanPow = soaring ? 1.58 : 1.85;
  float wp = uTime * uWingF - sw * waveK - (soaring ? az * 0.55 : 0.0);
  float lift = uWing * pow(az, spanPow) * sin(wp) * uSpan;
  fishP.y += lift;
  if (soaring) {
    // Subtle wingtip spanwise inward-arc conservation during deep soaring strokes
    fishP.z *= 1.0 - 0.065 * pow(lift / max(uSpan, 1e-3), 2.0);
  }
  float dy = uWing * spanPow * pow(max(az, 1e-3), spanPow - 1.0) * sin(wp);
  float dx = uWing * pow(az, spanPow) * cos(wp) * (waveK * uSpan / uL);
  objectNormal = normalize(vec3(objectNormal.x - dx * objectNormal.y, objectNormal.y, objectNormal.z - dy * sign(fishP.z) * objectNormal.y));
}
// 6. axial undulation – travelling wave continued smoothly onto integrated rostra and caudal rays
{
  float sRaw = (uX0 - fishP.x)/uL;
  float s = clamp(sRaw, 0.0, 1.0);
  float ext = clamp(sRaw - 1.0, 0.0, 1.2);
  float A = uAmp * (uA0 + (1.0-uA0)*pow(s, uPow));
  float dA = uAmp*(1.0-uA0)*uPow*pow(max(s,1e-3), uPow-1.0);
  A += dA * ext * 0.55;
  float ph = uWave*(s + ext) - uTime*uFreq;
  float slope;
  if (sRaw < 0.0) {
    float ph0 = -uTime*uFreq;
    float A0 = uAmp*uA0;
    slope = A0*uWave*cos(ph0) + dA*sin(ph0);
    fishP.z += (A0*sin(ph0) + slope*sRaw)*uL;
  } else {
    fishP.z += A*sin(ph)*uL;
    slope = (ext > 0.0 ? dA * 0.55 : dA) * sin(ph) + A*uWave*cos(ph);
  }
  float th = atan(-slope);
  float c = cos(th), sn = sin(th);
  objectNormal.xz = vec2(c*objectNormal.x - sn*objectNormal.z, sn*objectNormal.x + c*objectNormal.z);
}
`;
export interface FinLook {
  rays: number;
  incise: number;
  membrane: number;
  base: THREE.Color;
  mid: THREE.Color;
  tip: THREE.Color;
  edge: THREE.Color;
  edgeW: number;
  spots: number;
  spotCol: THREE.Color;
  pattern: number; // 0 none 1 spots 2 leopard 3 bands 4 reticulate 5 rayspots
  fray: number;
  root: number; // v-extent of the body-skin blend at the fin base
  marks: { range: THREE.Vector4; color: THREE.Color }[]; // membrane pigment bands (up to three)
  ocel?: THREE.Vector4; // (u, v, r, active)
  ocelCol?: THREE.Color; ocelRing?: THREE.Color; /** living livery (engine/tailgen.ts): A = ray pigment, streaks, leading-edge dusk, central stripe · * B = submarginal band, basal crescent, wear, seed · C = spot rows, their strength, stripe position, hyaline clearing */
  livA?: THREE.Vector4; livB?: THREE.Vector4; livC?: THREE.Vector4; pig?: THREE.Color; // melanin of the livery layers
  }
export interface EyeLook {
  iris: THREE.Color;
  iris2: THREE.Color;
  pupil: THREE.Color;
  globe: THREE.Color;
  /** pupil kind (0 round, 1 pear, 2 vertical slit, 3 horizontal oval, 4 crescent), pupil radius / iris radius, eyeshine, argentea metalness */
  parm: THREE.Vector4;
  /** lid aperture half-angle (rad), adipose eyelid, pattern seed, dorsal pigment cap */
  geo: THREE.Vector4;
  shine: THREE.Color;
}
/** rigid rotation of an eye part about the globe centre (per-eye uniforms) */
export interface EyeTurn { c: THREE.Vector3; ax: THREE.Vector3; ay: THREE.Vector3; az: THREE.Vector3; gain: number }
/** Integument: scale lattice, relief and optical character of the skin (evaluated per pixel) */
export interface SkinLook {
  n: number; // scales along the body
  rows: number; // scale rows dorsal → ventral
  aspect: number; // mean half girth (SL) – makes skin detail isotropic
  girth?: number[]; // half girth / span at 16 stations along u – local isotropy
  kind: number; // 0 naked, 1 cycloid, 2 ctenoid, 3 ganoid, 4 placoid, 5 warty / bony
  bump: number;
  head0: number; // scales fade in between these stations
  head1: number;
  edge: THREE.Color; // pigmented scale margins
  edgeA: number;
  silver: number;
  speck: number; // melanophore stippling
  mottle: number;
  texBump: number; // amplitude (SL) of the painted relief map
  bumpTex: THREE.Texture | null;
  headMap: THREE.Texture | null; // cranial map (headmap.ts): relief slopes RG, cavity tone B, integument class A
  headU0: number; headU1: number; // texture-u range the head map covers
  headK: THREE.Vector2; // world slope scale of the head map
  headScaleK: number; // density of head scales relative to trunk scales
}
const FRAG_HEAD = /* glsl */ `
#ifdef FISH_SOCKET_CUT
varying vec3 vBindP;
uniform vec4 uOrbitC[2], uOrbitN[2];
uniform vec4 uOralC, uOralN;
#endif
varying vec3 vFin;
varying float vFinW;
varying float vJaw;
varying float vOpenF;
varying vec4 vEye;
varying vec3 vEyeO;
varying vec2 vFishUv;
varying vec3 vFishWorld;
uniform float fIsGill, fIsMouth, fIsCover, uBreath, uBreathIn, uBreathPhase, uWing, fIsTag;
uniform vec4 eParm, eGeo;
uniform vec3 eShineC;
uniform float fRays, fIncise, fMembrane, fEdgeW, fSpots, fIsFin, fFray, fPattern, fRoot, fIsEye, fIsGlass;
uniform vec3 fBase, fTip, fMid, fEdge, fSpotCol, fOcelCol, fOcelRing;
uniform vec4 fMark[3];
uniform vec3 fMarkCol[3];
uniform vec4 fOcel;
uniform vec4 fLivA, fLivB, fLivC;
uniform vec3 fPig;
uniform vec3 eIris, eIris2, ePupil, eGlobe;
uniform vec3 uGazeR, uGazeL;
uniform float uPupil, uClock, uCaustic, uL;
uniform float uReveal, uRevealR;
uniform vec3 uRevealC, uRevealCol;
uniform float fIsSkin, sN, sRows, sKind, sBump, sHead0, sHead1, sEdgeA, sSilver, sSpeck, sMottle, sAspect, sTexBump;
uniform vec3 sEdge;
uniform sampler2D sBumpTex;
uniform float sHeadOn, sHeadScaleK;
uniform vec2 sHeadU, sHeadK;
uniform sampler2D sHeadTex;
uniform sampler2D uPaperTex;
uniform vec4 uWcA, uWcB;
uniform float uStageDark;
uniform vec3 uPaperCol, uShadowCol, uInkCol, uKeyDir, uKeyCol;
uniform float sGirthA[16];
float skGirth(float u) { float x = clamp(u, 0.0, 1.0) * 15.0; float i = min(floor(x), 14.0); int k = int(i); return max(mix(sGirthA[k], sGirthA[k + 1], x - i), 0.004); }
float fHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float fNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(fHash(i), fHash(i+vec2(1.0,0.0)), f.x), mix(fHash(i+vec2(0.0,1.0)), fHash(i+vec2(1.0,1.0)), f.x), f.y); }
// Worley cells (used only for polygonal boxfish/frogfish armor plates)
vec3 skCell(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 r = o + vec2(fHash(i + o), fHash(i + o + 7.3)) * 0.86 + 0.07 - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = fHash(i + o + 3.9); } else if (d < d2) { d2 = d; }
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
vec3 fMapP = vec3(1.0);
float wcPatEdge = 0.0;
float wcFinMargin = 0.0;
vec4 wcObjPaper = vec4(0.5);
vec2 fScaleC = vec2(0.0);
vec2 fScaleQ = vec2(0.0);
vec2 fishWarp(vec2 uv) {
  float hN = 1.0 - abs(uv.y * 2.0 - 1.0);
  float gA = skGirth(uv.x);
  float flankOff = uv.y < 0.5 ? 0.0 : 0.37;
  vec2 iso = vec2(uv.x, hN * gA + flankOff);
  // Hardware-filtered wet-in-wet turbulence from shared seamless watercolor atlas (zero ALU noise cost!)
  vec4 pLo = texture2D(uPaperTex, iso * 2.6);
  vec4 pHi = texture2D(uPaperTex, iso * 6.8 + vec2(0.31, 0.73));
  wcObjPaper = vec4(pHi.r, pHi.g, pLo.b, pLo.a);
  float bleed = uWcA.x;
  vec2 d = (vec2(pLo.b, texture2D(uPaperTex, iso * 2.6 + vec2(0.47, 0.19)).b) - 0.5) * (0.0115 * bleed)
         + (vec2(pHi.r, pHi.g) - 0.5) * (0.0042 * bleed);
  d *= smoothstep(0.0, 0.055, hN) * (1.0 - smoothstep(0.945, 1.0, hN));
  float vy = uv.y + (uv.y < 0.5 ? 0.5 : -0.5) * d.y / max(gA, 0.07);
  vy = uv.y < 0.5 ? clamp(vy, 0.001, 0.499) : clamp(vy, 0.501, 0.999);
  return vec2(clamp(uv.x + d.x, 0.001, 0.999), vy);
}
// Imbricated teleost & ganoid scales. Each scale is an overlapping curved-posterior shingle tilted slightly
// upward toward its free posterior margin, eliminating gaps between circles and forming true diagonal parastichies.
vec4 fishScales(vec2 g, float kind) {
  float H = 0.0, R = 1.0; vec2 hs = vec2(0.5);
  float row0 = floor(g.y);
  for (int j = -1; j <= 1; j++) {
    float row = row0 + float(j);
    float off = 0.5 * mod(row, 2.0);
    float col0 = floor(g.x - off + 0.5);
    for (int i = -1; i <= 1; i++) {
      vec2 c = vec2(col0 + float(i) + off, row + 0.5);
      vec2 q = g - c;
      float rho;
      float h;
      if (kind > 2.5) {
        // Ganoid scales: interlocking rhomboid enameloid armor plates with crisp bevelled edges
        vec2 gr = vec2(q.x + 0.22 * q.y, q.y * 0.96);
        rho = max(abs(gr.x) * 1.12, abs(gr.y) * 1.16);
        h = (1.0 - smoothstep(0.76, 1.03, rho)) * (0.88 + 0.12 * smoothstep(-0.6, 0.6, q.x));
      } else {
        // Cycloid & ctenoid shingles: broader anterior pocket tucked under preceding row, arched posterior fan margin
        float fanW = mix(1.18, 0.92, smoothstep(-0.55, 0.72, q.x));
        vec2 qs = vec2((q.x - 0.05) / 1.14, q.y / fanW);
        rho = length(qs);
        h = (1.0 - smoothstep(0.76, 1.05, rho)) * (0.79 + 0.21 * smoothstep(-0.75, 0.72, q.x));
      }
      if (h > H) { H = h; R = rho; hs = vec2(fHash(c), fHash(c + 17.3)); fScaleC = c; fScaleQ = q; }
    }
  }
  return vec4(H, R, hs);
}
vec3 fishBump(vec3 pos, vec3 N, float h) {
  vec3 dpdx = dFdx(pos), dpdy = dFdy(pos);
  float dhdx = dFdx(h), dhdy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  if (abs(det) < 1e-14) return N;
  vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * N - grad);
}
// Subtle chromatic saturation lift preserving luminance (transparent watercolor pigments stay luminous & clean)
vec3 wcConcentrate(vec3 c, float amount) {
  vec3 cc = max(c, vec3(0.0008));
  vec3 deeper = pow(cc, vec3(1.0 + 0.42 * amount)) * (1.0 - 0.24 * amount);
  float lum = dot(deeper, vec3(0.2126, 0.7152, 0.0722));
  return max(mix(vec3(lum), deeper, 1.0 + 0.28 * amount), vec3(0.0));
}
`;
const FRAG_MAIN = /* glsl */ `
#ifdef FISH_SOCKET_CUT
bool bilatCut = (uOrbitC[0].z * uOrbitC[1].z) < -1e-6;
for (int k = 0; k < 2; k++) {
  if (bilatCut && vBindP.z * sign(uOrbitC[k].z) < 0.0012 * uL) continue;
  vec3 q = vBindP - uOrbitC[k].xyz;
  float h = dot(q, uOrbitN[k].xyz);
  vec3 d = q - h * uOrbitN[k].xyz;
  if (h > -uOrbitN[k].w && h < uOrbitC[k].w * 1.45 && dot(d,d) < uOrbitC[k].w * uOrbitC[k].w) discard;
}
// sucker-disc mouths: the head skin is open over the buccal funnel (near side only – the skull roof behind stays closed)
if (uOralC.w > 0.0) {
  vec3 oq = vBindP - uOralC.xyz;
  float oh = dot(oq, uOralN.xyz);
  vec3 od = oq - oh * uOralN.xyz;
  if (oh > -uOralN.w && dot(od, od) < uOralC.w * uOralC.w) discard;
}
#endif
float eyeMetal = -1.0, eyeRough = -1.0, eyeShine = 0.0, eyePup = 0.0;
vec3 finGlow = vec3(0.0);
float skH = 0.0, finH = 0.0, finRay = 0.0, skBody = 0.0, skCrease = 0.0, skHN = 0.5, skMot = 0.5;
float mouthH = 0.0, gillH = 0.0, mouthFlesh = 0.0, coverMem = 0.0;
vec2 skHash = vec2(0.5);
if (fIsSkin > 0.5) {
  float s = vFishUv.x;
  float hN = 1.0 - abs(vFishUv.y * 2.0 - 1.0);
  skHN = hN;
  vec3 alb = diffuseColor.rgb;
  float flankOff = vFishUv.y < 0.5 ? 0.0 : 0.41;
  vec2 iso = vec2(s, hN * skGirth(s) + flankOff);

  // ── 1. Wet-in-wet watercolor wash blooms, subtle cauliflower backruns & warm/cool glazing ──
  vec4 pWash = texture2D(uPaperTex, iso * 1.65 + vec2(0.17, 0.61));
  vec4 pMid  = texture2D(uPaperTex, iso * 4.2 + vec2(0.53, 0.13));
  float bloom = pWash.b;
