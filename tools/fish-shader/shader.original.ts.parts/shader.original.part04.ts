    Object.assign(shader.uniforms, u, fu);
    const cut = opt.cutSockets ? '#define FISH_SOCKET_CUT\n' : '';
    shader.vertexShader = cut + VERT_HEAD + shader.vertexShader
      .replace('#include <beginnormal_vertex>', VERT_DEFORM)
      .replace('#include <begin_vertex>', 'vec3 transformed = fishP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFishWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = cut + FRAG_HEAD + shader.fragmentShader
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n' + FRAG_MAIN)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (fIsFin > 0.5) { normal = fishBump(-vViewPosition, normal, finH * 0.65); }')
      .replace('#include <lights_lambert_fragment>', '')
      .replace('#include <lights_fragment_begin>', '')
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <lights_fragment_end>', '')
      .replace('#include <aomap_fragment>', '')
      .replace('#include <envmap_fragment>', '')
      .replace('#include <opaque_fragment>', FRAG_WC_SHADE + '#include <opaque_fragment>');
  };
  target.customProgramCacheKey = () => opt.cutSockets ? 'wc-fish-socket-v3' : 'wc-fish-v3';
  return target;
}

/**
 * Ultra-lightweight calligraphic dip-pen silhouette hull (reuses bodyG directly — 0 ms geometry cost).
 * Follows exact swim, jaw, breathing & wing deformation while varying line weight organically like a hand-drawn ink nib.
 */
export function makeInkMaterial(u: FishUniforms, cutSockets = true): THREE.ShaderMaterial {
  const cut = cutSockets ? '#define FISH_SOCKET_CUT\n' : '';
  const extra = {
    fIsMouth: { value: 0 }, fIsCover: { value: 0 }, fIsGill: { value: 0 },
    eC: { value: new THREE.Vector3() }, eAx: { value: new THREE.Vector3(1, 0, 0) },
    eAy: { value: new THREE.Vector3(0, 1, 0) }, eAz: { value: new THREE.Vector3(0, 0, 1) },
    eRot: { value: new THREE.Vector3() },
    jKind: { value: 0 }, jP: { value: new THREE.Vector3() },
    jA: { value: new THREE.Vector3(0, 1, 0) }, jB: { value: new THREE.Vector3(1, 0, 0) },
    jAmp: { value: 0 }, jAmp2: { value: 0 }, jFreq: { value: 5 }, jPh: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, u, extra) as unknown as Record<string, THREE.IUniform>,
    side: THREE.BackSide,
    transparent: false,
    depthWrite: true,
    vertexShader: cut + VERT_HEAD + /* glsl */ `
      uniform vec4 uWcB;
      varying float vInkOn;
      void main() {
        ${VERT_DEFORM}
        vec4 mv = modelViewMatrix * vec4(fishP, 1.0);
        float dist = max(0.6, -mv.z);
        float nib = 0.76 + 0.24 * sin(fishP.x * 17.0 + fishP.y * 13.0) + 0.14 * cos(fishP.x * 41.0);
        float under = mix(0.76, 1.15, clamp(-objectNormal.y * 0.5 + 0.5, 0.0, 1.0));
        float w = 0.0014 * clamp(dist * 0.56, 0.52, 2.1) * nib * under * clamp(uWcB.x, 0.0, 1.3);
        vec3 extruded = fishP + normalize(objectNormal) * w;
        vFishWorld = (modelMatrix * vec4(extruded, 1.0)).xyz;
        vInkOn = uWcB.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: cut + /* glsl */ `
      #ifdef FISH_SOCKET_CUT
      varying vec3 vBindP;
      uniform vec4 uOrbitC[2], uOrbitN[2];
      uniform vec4 uOralC, uOralN;
      uniform float uL;
      #endif
      uniform vec3 uInkCol, uPaperCol;
      uniform float uStageDark;
      varying float vInkOn;
      varying vec3 vFishWorld;
      void main() {
        if (vInkOn < 0.04) discard;
        #ifdef FISH_SOCKET_CUT
        bool bilatCut = (uOrbitC[0].z * uOrbitC[1].z) < -1e-6;
        for (int k = 0; k < 2; k++) {
          if (bilatCut && vBindP.z * sign(uOrbitC[k].z) < 0.0012 * uL) continue;
          vec3 q = vBindP - uOrbitC[k].xyz;
          float h = dot(q, uOrbitN[k].xyz);
          vec3 d = q - h * uOrbitN[k].xyz;
          if (h > -uOrbitN[k].w && h < uOrbitC[k].w * 1.45 && dot(d,d) < uOrbitC[k].w * uOrbitC[k].w) discard;
        }
        if (uOralC.w > 0.0) {
          vec3 oq = vBindP - uOralC.xyz;
          float oh = dot(oq, uOralN.xyz);
          vec3 od = oq - oh * uOralN.xyz;
          if (oh > -uOralN.w && oh < uOralC.w * 1.2 && dot(od, od) < uOralC.w * uOralC.w) discard;
        }
        #endif
        vec3 base = mix(uInkCol, vec3(0.06, 0.10, 0.16), uStageDark * 0.55);
        vec3 col = mix(uPaperCol * 0.55, base, clamp(vInkOn, 0.25, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  mat.customProgramCacheKey = () => cutSockets ? 'wc-ink-socket-v3' : 'wc-ink-v3';
  return mat;
}
/** make sure a geometry carries the custom attributes */
export function ensureAttrs(g: THREE.BufferGeometry, jaw = 0, flap = 0, side = 0) {
  const n = g.getAttribute('position').count;
  if (!g.getAttribute('aJaw')) g.setAttribute('aJaw', new THREE.BufferAttribute(new Float32Array(n).fill(jaw), 1));
  if (!g.getAttribute('aFlap')) g.setAttribute('aFlap', new THREE.BufferAttribute(new Float32Array(n).fill(flap), 1));
  if (!g.getAttribute('aSide')) g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(n).fill(side), 1));
  if (!g.getAttribute('aGill')) g.setAttribute('aGill', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('aPlastic')) g.setAttribute('aPlastic', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aFin')) g.setAttribute('aFin', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aEye')) g.setAttribute('aEye', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAnc')) g.setAttribute('aAnc', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAncPl')) g.setAttribute('aAncPl', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAncW')) g.setAttribute('aAncW', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
