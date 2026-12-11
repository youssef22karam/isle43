// The uniforms of the watercolor fish shader pipeline (fishes2 -> isle WebGPU), as isle's UniformBlock lays them
// out (WGSL `mat.*`). One table serves both the runtime (FishMaterial.js builds the block from it) and the
// GLSL -> WGSL transpiler (tools/fish-glsl2wgsl.mjs prefixes these names with `mat.`).
// Animation + live-tunable watercolor state shared by every material of one fish (engine/shader.ts FishUniforms).
// The handles ({ value }) are the fish's own, so one write per frame reaches all of its materials.
export const WATERCOLOR_SHARED = [
	[ 'uWcA', 'vec4f' ],      // (bleed, edgePool, granulation, paperTooth)
	[ 'uWcB', 'vec4f' ],      // (ink, bloom, scaleInk, paperLift)
	[ 'uStageDark', 'f32' ],  // 0 bright cotton wash .. 1 deep indigo / night
	[ 'uPaperCol', 'vec3f' ], // warm paper highlight tint (linear)
	[ 'uShadowCol', 'vec3f' ],// cool chromatic shadow glaze (linear)
	[ 'uInkCol', 'vec3f' ],   // species-harmonized calligraphic sepia-indigo ink (linear)
	[ 'uKeyDir', 'vec3f' ],   // world-space key light direction
	[ 'uKeyCol', 'vec3f' ],   // key light tint (linear)
];
export const FISH_SHARED = [
	[ 'uTime', 'f32' ], [ 'uReveal', 'f32' ], [ 'uRevealR', 'f32' ], [ 'uRevealC', 'vec3f' ], [ 'uRevealCol', 'vec3f' ],
	[ 'uClock', 'f32' ], [ 'uFinT', 'f32' ], [ 'uFinAct', 'f32' ], [ 'uGape', 'f32' ], [ 'uMaxGape', 'f32' ],
	[ 'uProtrude', 'f32' ], [ 'uGular', 'f32' ], [ 'uBreath', 'f32' ], [ 'uBreathIn', 'f32' ], [ 'uBreathPhase', 'f32' ],
	[ 'uGillAmp', 'f32' ], [ 'uGillE', 'vec3f' ], [ 'uCaustic', 'f32' ], [ 'uFwd', 'vec2f' ], [ 'uHinge', 'vec2f' ],
	[ 'uAmp', 'f32' ], [ 'uWave', 'f32' ], [ 'uFreq', 'f32' ], [ 'uA0', 'f32' ], [ 'uPow', 'f32' ], [ 'uL', 'f32' ], [ 'uX0', 'f32' ],
	[ 'uFlap', 'f32' ], [ 'uFlapF', 'f32' ], [ 'uFinWave', 'f32' ], [ 'uWing', 'f32' ], [ 'uWingF', 'f32' ], [ 'uSpan', 'f32' ],
	[ 'uGazeR', 'vec3f' ], [ 'uGazeL', 'vec3f' ], [ 'uPupil', 'f32' ],
	[ 'uOrbitC', 'vec4f[2]' ], [ 'uOrbitN', 'vec4f[2]' ], [ 'uOralC', 'vec4f' ], [ 'uOralN', 'vec4f' ],
	[ 'uPairRange', 'vec4f' ], [ 'uPairSize', 'vec3f' ],
	[ 'uLod', 'vec4f' ],  // FishLife's level of detail: coverage of near, mid and far sets (dithered cross-fades)
	[ 'uTurn', 'vec4f' ], // dynamic body kinematics: (lateral C-bend, dorsal/ventral arch, thrust/steer effort, harmonic wave richness)
	...WATERCOLOR_SHARED,
];
// Per-material uniforms (fin look, eye look, integument, joint): patchMaterial's `fu`.
export const FISH_LOCAL = [
	[ 'fRays', 'f32' ], [ 'fIncise', 'f32' ], [ 'fMembrane', 'f32' ], [ 'fEdgeW', 'f32' ], [ 'fSpots', 'f32' ], [ 'fFray', 'f32' ],
	[ 'fPattern', 'f32' ], [ 'fRoot', 'f32' ],
	[ 'fOcel', 'vec4f' ], [ 'fLivA', 'vec4f' ], [ 'fLivB', 'vec4f' ], [ 'fLivC', 'vec4f' ], [ 'fPig', 'vec3f' ],
	[ 'fOcelCol', 'vec3f' ], [ 'fOcelRing', 'vec3f' ],
	[ 'fIsFin', 'f32' ], [ 'fIsEye', 'f32' ], [ 'fIsGlass', 'f32' ],
	[ 'fBase', 'vec3f' ], [ 'fMid', 'vec3f' ], [ 'fTip', 'vec3f' ], [ 'fEdge', 'vec3f' ], [ 'fSpotCol', 'vec3f' ],
	[ 'fMark', 'vec4f[3]' ], [ 'fMarkCol', 'vec4f[3]' ],
	[ 'eIris', 'vec3f' ], [ 'eIris2', 'vec3f' ], [ 'ePupil', 'vec3f' ], [ 'eGlobe', 'vec3f' ],
	[ 'eParm', 'vec4f' ], [ 'eGeo', 'vec4f' ], [ 'eShineC', 'vec3f' ],
	[ 'fIsGill', 'f32' ], [ 'fIsMouth', 'f32' ], [ 'fIsCover', 'f32' ], [ 'fIsTag', 'f32' ],
	[ 'eC', 'vec3f' ], [ 'eAx', 'vec3f' ], [ 'eAy', 'vec3f' ], [ 'eAz', 'vec3f' ], [ 'eRot', 'vec3f' ],
	[ 'fIsSkin', 'f32' ], [ 'sN', 'f32' ], [ 'sRows', 'f32' ], [ 'sKind', 'f32' ], [ 'sBump', 'f32' ], [ 'sHead0', 'f32' ], [ 'sHead1', 'f32' ],
	[ 'sEdge', 'vec3f' ], [ 'sEdgeA', 'f32' ], [ 'sSilver', 'f32' ], [ 'sSpeck', 'f32' ], [ 'sMottle', 'f32' ], [ 'sAspect', 'f32' ],
	[ 'sGirthA', 'vec4f[4]' ], // 16 stations, four to a vector (uniform arrays must be 16-byte aligned)
	[ 'sTexBump', 'f32' ], [ 'sHeadOn', 'f32' ], [ 'sHeadU', 'vec2f' ], [ 'sHeadK', 'vec2f' ], [ 'sHeadScaleK', 'f32' ],
	[ 'jKind', 'f32' ], [ 'jP', 'vec3f' ], [ 'jA', 'vec3f' ], [ 'jB', 'vec3f' ],
	[ 'jAmp', 'f32' ], [ 'jAmp2', 'f32' ], [ 'jFreq', 'f32' ], [ 'jPh', 'f32' ],
];
// Extra per-material switches carried from three's material constructors.
//   pCoat: clearcoat, clearcoatRoughness, iridescence, iridescenceIOR
//   pFilm: iridescence thickness min, max (nm), specular intensity, has colour map (0/1)
//   pSheen: sheen colour x sheen, sheen roughness
export const PBR_EXTRA = [ [ 'pCoat', 'vec4f' ], [ 'pFilm', 'vec4f' ], [ 'pSheen', 'vec4f' ] ];
// Seahorses and seadragons (engine/seahorse.ts patch()).
//   hOpt: tip (dermal outgrowth), leaf, dermal amount, fin membrane opacity (0 = not a fin)
//   hGlow: sss, glow, isEye, 0
//   hMaps: has colour map, 0, 0, has emissive map
export const HORSE_SHARED = [ [ 'uT', 'f32' ], [ 'uAct', 'f32' ], [ 'uNod', 'f32' ], [ 'uPivot', 'vec2f' ], [ 'uGlowK', 'f32' ] ];
export const HORSE_WC = [ [ 'uClock', 'f32' ], [ 'uCaustic', 'f32' ], ...WATERCOLOR_SHARED ];
export const HORSE_LOCAL = [ [ 'hOpt', 'vec4f' ], [ 'hGlow', 'vec4f' ], [ 'hMaps', 'vec4f' ], [ 'uMorph', 'f32' ] ];
export const FISH_NAMES = [ ...FISH_SHARED, ...FISH_LOCAL ].map( ( f ) => f[ 0 ] );
