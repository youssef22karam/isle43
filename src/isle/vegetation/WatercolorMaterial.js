// WatercolorMaterial.js — two lightweight shared materials for the entire island's vegetation:
//
//   1. kit.material     (WatercolorOpaque) — trunks, branches, roots, fronds, reeds, rocks, lily pads,
//                       compact inner canopy cores, and ALL dense velvety grass cover + wildflowers.
//                       Zero textures, zero alpha test, early-Z preserved, no fragment stage in shadows.
//   2. kit.leafMaterial (WatercolorLeaves) — ALL feathery watercolor leaf-dab canopies & hanging Spanish
//                       moss curtains across every tree & bush on the island, sharing ONE 512x512
//                       procedural mipmapped brushstroke atlas and sharing the trunk's instance buffer.
//
// Wind is pure analytical trig per vertex (no noise textures): travelling trade-wind gust fronts,
// cross-wind turbulence eddies, lively high-frequency blade/leaf flutter, catenary pendulum swing for
// hanging Spanish moss, and rolling sunlit wind-wave sheen across dense grass meadows.
//
// Instances are 12 floats: aPosScale ( root xyz, scaleY ), aQuat, aColorScale ( tint rgb, scaleXZ ).
// Each mesh draws a distance band of its instances via mesh.drawParams: [ lodIn, lodOut, outBand, inBand ].
import {
	Vector2, Vector3, InstancedBufferGeometry, Float32BufferAttribute, InstancedInterleavedBuffer, InterleavedBufferAttribute,
} from '../engine/index.js';
import { ShaderModule, UniformBlock, Material, commonModule } from '../engine/webgpu.js';
import { Texture } from '../engine/gpu/Texture.js';
import { generateMipmaps } from '../engine/gpu/Mipmaps.js';
import { G } from '../core/Globals.js';
import { getWatercolorAtlasTexture } from './WatercolorAtlas.js';

const TAU = Math.PI * 2;

const WC_WGSL = /* wgsl */`
fn wcQuatRotate( q: vec4f, v: vec3f ) -> vec3f {
	let t = 2.0 * cross( q.xyz, v );
	return v + q.w * t + cross( q.xyz, t );
}

// Evaluates travelling trade-wind gust (0..1) and 2D push vector for a plant root at world XZ.
// Returns vec3f( push.x, push.y, gust01 ).
fn wcWindField( wXZ: vec2f, phaseOff: f32, sway: f32, heightScale: f32, flutterGain: f32 ) -> vec3f {
	let wd = wcParams.windDir;
	let perp = vec2f( -wd.y, wd.x );
	// Rolling macro gust wave + meandering cross-wind eddy so meadows & canopies breathe in waves
	let waveA = dot( wXZ, wd ) * 0.044 - wcParams.gustPhase + sin( dot( wXZ, perp ) * 0.023 + wcParams.time * 0.18 ) * 1.85;
	let gust = 0.5 + 0.5 * sin( waveA );
	let gustSq = gust * gust;
	let eddy = sin( dot( wXZ, wd * 0.62 - perp * 0.78 ) * 0.092 - wcParams.gustPhase * 1.38 + phaseOff * 3.14159 );
	let ph = wcParams.time * ( 1.45 + wcParams.windAmt * 0.78 ) + dot( wXZ, vec2f( 0.19, 0.14 ) ) + phaseOff * 6.2831853;
	let flutter = sin( wcParams.time * ( 4.1 + wcParams.windAmt * 2.2 ) + phaseOff * 18.85 + dot( wXZ, vec2f( 0.53, 0.41 ) ) ) * flutterGain;
	// Always keeps a gentle living coastal breeze even at low wind speeds
	let strength = 0.30 + wcParams.windAmt * 1.05;
	let amp = strength * sway * heightScale;
	let along = 0.24 + gustSq * 0.92 + eddy * 0.20 + sin( ph ) * 0.28 + flutter * 0.16;
	let across = cos( ph * 0.87 ) * 0.24 + eddy * 0.18 + flutter * 0.12;
	let push = ( wd * along + perp * across ) * amp;
	return vec3f( push.x, push.y, gust );
}
`;

// ---------------------------------------------------------------------------------- 1. Opaque Watercolor (trunks, fronds, reeds, grass, wildflowers)
const WC_VERTEX = /* wgsl */`
	let wcRoot = v.aPosScale.xyz;
	let wcScale = vec3f( v.aColorScale.w, v.aPosScale.w, v.aColorScale.w );
	let wcRnd = fract( dot( v.aQuat, vec4f( 17.13, 31.71, 47.37, 61.93 ) ) + v.aColorScale.g * 91.17 + v.aColorScale.r * 53.9 );
	let wcDist = distance( wcParams.camPos.xz, wcRoot.xz ) * ( 0.955 + 0.09 * wcRnd );
	var wcGrow = 1.0;
	if ( draw.params.y > 0.0 ) {
		let k = clamp( ( wcDist - draw.params.y ) / max( draw.params2.x, 0.001 ), 0.0, 1.0 );
		wcGrow = k * k * ( 3.0 - 2.0 * k );
	}
	if ( draw.params.z > 0.0 ) {
		let k = clamp( ( draw.params.z - wcDist ) / max( draw.params.w, 0.001 ), 0.0, 1.0 );
		wcGrow *= k * k * ( 3.0 - 2.0 * k );
	}
	if ( wcGrow <= 0.002 ) {
		v.useWorld = true;
		v.worldPos = vec3f( wcRoot.x, -9999.0, wcRoot.z );
		v.worldNormal = vec3f( 0.0, 1.0, 0.0 );
		o.vAlb = vec3f( 0.0 );
		o.vMix = vec4f( 0.0 );
		return;
	}
	var wcP = wcRoot + wcQuatRotate( v.aQuat, v.position * wcScale * wcGrow );
	let wcN = normalize( wcQuatRotate( v.aQuat, v.normal / max( wcScale, vec3f( 0.0001 ) ) ) );
	let wcLeafCode = v.aWc.y;
	let wcTwoSided = step( 1.5, wcLeafCode );
	let wcLeaf = wcLeafCode - 2.0 * wcTwoSided;
	let wcIsGrass = step( 0.78, wcLeaf ) * ( 1.0 - step( 0.92, wcLeaf ) );
	var wcGust = 0.0;
	let wcSway = v.aWc.x;
	if ( wcSway > 0.0001 ) {
		let wXZ = wcRoot.xz + wcParams.worldOffset;
		let flt = smoothstep( 0.25, 0.85, wcLeaf ) * ( 0.65 + 0.55 * wcIsGrass );
		let wf = wcWindField( wXZ, v.aWc.w, wcSway, wcScale.y * wcGrow, flt );
		let push = wf.xy;
		wcGust = wf.z;
		// preserve blade / trunk arc length as it bends downwind
		wcP = vec3f( wcP.x + push.x, wcP.y - length( push ) * ( 0.22 + 0.10 * wcIsGrass ), wcP.z + push.y );
	}
	// slow organic watercolor wash drift across each plant (subtler on wildflowers to keep petals crisp)
	let wcWash = sin( dot( v.position, vec3f( 1.31, 0.87, 1.73 ) ) * 0.85 + wcRnd * 6.2831853 );
	let wcPetal = step( 0.92, wcLeaf );
	let washAmt = 1.0 - 0.65 * wcPetal;
	let instTint = mix( v.aColorScale.rgb, vec3f( 1.0 ), wcPetal );
	v.useWorld = true;
	v.worldPos = wcP;
	v.worldNormal = wcN;
	o.vAlb = v.color.rgb * instTint * vec3f( 1.0 + 0.065 * wcWash * washAmt, 1.0 + 0.02 * wcWash * washAmt, 1.0 - 0.08 * wcWash * washAmt );
	// vMix.w carries wind-wave gust sheen for grass (0..1), or subtle wash drift for other parts
	let wcWaveSheen = wcGust * sat( wcSway * 3.8 ) * ( 0.35 + 0.65 * wcParams.windAmt );
	o.vMix = vec4f( wcLeaf, v.aWc.z, wcTwoSided, select( wcWash, wcWaveSheen, wcIsGrass > 0.5 ) );
`;

const WC_OUTPUT = /* wgsl */`
#if !PASS_DEPTH
	let wcLeaf = in.vs.vMix.x;
	let wcAo = in.vs.vMix.y;
	let wcIsGrass = step( 0.78, wcLeaf ) * ( 1.0 - step( 0.92, wcLeaf ) );
	let wcIsPetal = step( 0.92, wcLeaf );
	let wcN0 = normalize( in.vs.normal );
	let wcN = select( wcN0, in.N, in.vs.vMix.z > 0.5 );
	let wcL = frame.sunDir;
	let wcBase = in.vs.vAlb;
	lightDPdx = dpdx( in.P );
	lightDPdy = dpdy( in.P );
	let wcWob = sin( in.P.x * 1.9 + sin( in.P.z * 1.3 + in.P.y * 0.7 ) * 1.6 ) * sin( in.P.y * 2.3 + in.P.z * 1.1 );
	let wcNdlRaw = dot( wcN, wcL );
	let wcNdl = wcNdlRaw + wcWob * select( 0.07, 0.035, wcIsGrass > 0.5 );
	var wcSun = frame.sunColor * hookDirectModulation( in.P, wcN );
#if MATERIAL_SUN_MODULATION
	wcSun *= materialSunModulation( in.P, wcN );
#endif
	var wcShadow = 1.0;
	if ( ( wcNdl > -0.25 || wcLeaf > 0.05 ) && any( wcSun > vec3f( 0.0 ) ) ) {
		// Grass samples shadow right at its surface so cast shadows from trees & hills drape smoothly over the meadow
		let biasStep = select( 0.06 + wcLeaf * wcParams.selfBias, 0.04, wcIsGrass > 0.5 );
		let wcPs = in.P + wcL * biasStep;
#if REFRACTION_CLIP
		wcShadow = sunShadowHard( hookShadowPosition( wcPs, wcN, in.pixel ) );
#else
		wcShadow = sunShadowPCF( hookShadowPosition( wcPs, wcN, in.pixel ), wcN, in.pixel );
#endif
	}
	// Soft velvety wrap lighting on dense grass (seamless terrain match like Ottosson's meadows!),
	// crisp three-wash gouache lighting on trunks, fronds, reeds & rocks.
	let grassWrap = smoothstep( -0.30, 0.65, wcNdlRaw );
	let wcK1 = mix( smoothstep( 0.01, 0.18, wcNdl ), grassWrap, wcIsGrass * 0.82 );
	let wcK2 = smoothstep( 0.54, 0.76, wcNdl );
	let wcLit = wcK1 * wcShadow;
	let wcHi = wcK2 * wcShadow;

	// Deeper moody cool-pine shadows when base foliage is dark wetland green; airy cool sky-shade elsewhere
	let baseLum = luminance( wcBase );
	let dreadCool = smoothstep( 0.14, 0.035, baseLum ) * sat( wcLeaf * 2.0 );
	let shadeTint = mix(
		mix( vec3f( 0.90, 0.95, 1.0 ), vec3f( 0.74, 0.90, 1.07 ), sat( wcLeaf * 2.2 ) ),
		vec3f( 0.62, 0.85, 0.96 ),
		dreadCool * 0.7
	);
	let wcShadeAlb = wcBase * shadeTint;
	let hiBoost = mix( vec3f( 1.28, 1.18, 0.74 ), vec3f( 1.16, 1.15, 1.05 ), wcIsPetal );
	let wcLightAlb = mix( wcBase, wcBase * hiBoost + vec3f( 0.01, 0.01, 0.0 ), wcHi );
	let wcNa = normalize( wcN + vec3f( 0.0, select( 0.7, 1.4, wcIsGrass > 0.5 ), 0.0 ) );
	let wcAmb = ( hookEnvDiffuse( wcNa ) * mix( 0.46, 1.0, wcAo ) + hookBounce( in.P, wcN ) ) * hookAmbientModulation( in.P, wcN );
	let wcDirect = wcSun * INV_PI;
	var wcCol = wcShadeAlb * wcAmb;
	wcCol += wcLightAlb * wcDirect * ( wcLit * 0.68 + wcHi * 0.28 ) * mix( 0.80, 1.0, wcAo );

	// Backlit translucent glow through thin fronds & silky grass blade tips
	let viewSun = pow( sat( dot( -in.V, wcL ) ), 2.6 );
	let sssTint = mix( vec3f( 1.26, 1.20, 0.48 ), vec3f( 0.88, 1.24, 0.62 ), dreadCool );
	let sssAmt = wcLeaf * ( ( 1.0 - wcK1 ) * 0.28 + wcIsGrass * ( 0.14 + 0.34 * viewSun ) * wcAo ) * wcShadow;
	wcCol += wcBase * sssTint * wcDirect * sssAmt;

	// Travelling golden-green wind-wave sheen sweeping across sunlit grass meadows!
	if ( wcIsGrass > 0.5 ) {
		let sheen = in.vs.vMix.w * wcShadow * smoothstep( 0.0, 0.4, wcL.y );
		wcCol += ( wcBase * vec3f( 0.38, 0.36, 0.16 ) + vec3f( 0.008, 0.010, 0.003 ) ) * wcDirect * sheen;
	} else {
		// Pooled pigment backrun along the drying wash boundary (keeps classic watercolor charm on trunks & fronds)
		wcCol *= 1.0 - 0.12 * ( 1.0 - abs( 2.0 * wcK1 - 1.0 ) ) * wcShadow * ( 1.0 - wcIsPetal * 0.7 );
	}
	( *r ).color = vec4f( wcCol, 1.0 );
#endif
`;

// ---------------------------------------------------------------------------------- 2. Watercolor Leaf-Dab & Spanish Moss Material
// View-aligned painterly brush-splatter cards (spherical for canopies, cylindrical Y-hanging for Spanish moss).
// Shares the exact same instance records & wind field as WatercolorOpaque.
const WC_LEAF_VERTEX = /* wgsl */`
	let wcRoot = v.aPosScale.xyz;
	let wcScale = vec3f( v.aColorScale.w, v.aPosScale.w, v.aColorScale.w );
	let wcRnd = fract( dot( v.aQuat, vec4f( 17.13, 31.71, 47.37, 61.93 ) ) + v.aColorScale.g * 91.17 + v.aColorScale.r * 53.9 );
	let wcDist = distance( wcParams.camPos.xz, wcRoot.xz ) * ( 0.955 + 0.09 * wcRnd );
	var wcGrow = 1.0;
	if ( draw.params.y > 0.0 ) {
		let k = clamp( ( wcDist - draw.params.y ) / max( draw.params2.x, 0.001 ), 0.0, 1.0 );
		wcGrow = k * k * ( 3.0 - 2.0 * k );
	}
	if ( draw.params.z > 0.0 ) {
		let k = clamp( ( draw.params.z - wcDist ) / max( draw.params.w, 0.001 ), 0.0, 1.0 );
		wcGrow *= k * k * ( 3.0 - 2.0 * k );
	}
	if ( wcGrow <= 0.002 ) {
		v.useWorld = true;
		v.worldPos = vec3f( wcRoot.x, -9999.0, wcRoot.z );
		v.worldNormal = vec3f( 0.0, 1.0, 0.0 );
		o.vAlb = vec3f( 0.0 );
		o.vMix = vec4f( 0.0 );
		return;
	}

	let wcModeCode = v.aWc.y;
	let isMoss = step( 1.5, wcModeCode );
	let wcLeaf = wcModeCode - 2.0 * isMoss;
	let wcAo = v.aWc.z;
	let wcPhase = v.aWc.w;
	let wcSway = v.aWc.x;

	// Anchor center in world space + smooth volumetric canopy normal
	var wcC = wcRoot + wcQuatRotate( v.aQuat, v.position * wcScale * wcGrow );
	let wcN = normalize( wcQuatRotate( v.aQuat, v.normal / max( wcScale, vec3f( 0.0001 ) ) ) );

	// Synchronized tree wind sway + individual dab flutter
	let wXZ = wcRoot.xz + wcParams.worldOffset;
	let wf = wcWindField( wXZ, wcPhase, wcSway, wcScale.y * wcGrow, 0.75 );
	let push = wf.xy;
	let gust = wf.z;
	if ( wcSway > 0.0001 ) {
		wcC = vec3f( wcC.x + push.x, wcC.y - length( push ) * 0.22, wcC.z + push.y );
	}

	// View camera basis (works automatically in main view, reflection views, AND sun shadow cascades!)
	let camR = normalize( frame.invView[ 0 ].xyz );
	let camU = normalize( frame.invView[ 1 ].xyz );
	let camF = normalize( frame.invView[ 2 ].xyz );

	let cX = v.aCard.x;
	let cY = v.aCard.y;
	let cRad = v.aCard.z;
	let cExtra = v.aCard.w; // spin rad for leaf dabs; hanging length for Spanish moss

	let avgScale = ( wcScale.x + wcScale.y ) * 0.5;
	var wcP = wcC;

	if ( isMoss > 0.5 ) {
		// Cylindrical Y-hanging Spanish moss curtain: top pinned to bough (cY = 0), bottom hangs & swings downwind!
		let hR = normalize( vec3f( camR.x, 0.0, camR.z ) + vec3f( 1e-5, 0.0, 0.0 ) );
		let hang = -cY; // 0 at top bough, 1 at trailing wispy tip
		let halfW = cRad * wcScale.x * wcGrow;
		let mossLen = cExtra * wcScale.y * wcGrow;
		// Eerie pendulum wind drape on the lower moss tendrils
		let wd = wcParams.windDir;
		let perp = vec2f( -wd.y, wd.x );
		let mPh = wcParams.time * ( 1.15 + wcParams.windAmt * 0.65 ) + wcPhase * 6.2831853 + dot( wXZ, vec2f( 0.14, 0.11 ) );
		let mAmp = ( 0.28 + wcParams.windAmt * 1.15 ) * mossLen * 0.34 * hang * hang;
		let mPush = ( wd * ( 0.35 + gust * 1.05 + sin( mPh ) * 0.36 ) + perp * ( cos( mPh * 0.78 ) * 0.30 ) ) * mAmp;
		wcP = wcC + hR * ( cX * halfW ) + vec3f( mPush.x, -hang * mossLen + length( mPush ) * 0.16, mPush.y );
	} else {
		// View-aligned painterly watercolor brush dab with lively individual rustle & spin flutter!
		let fltPh = wcParams.time * ( 2.3 + wcParams.windAmt * 1.5 ) + wcPhase * 6.2831853 + gust * 2.2 + dot( wXZ, vec2f( 0.25, 0.19 ) );
		let flutterSpin = sin( fltPh ) * ( 0.048 + 0.13 * wcParams.windAmt ) * ( 0.35 + 0.65 * wcAo );
		let ang = cExtra + flutterSpin;
		let ca = cos( ang );
		let sa = sin( ang );
		let rx = cX * ca - cY * sa;
		let ry = cX * sa + cY * ca;
		let breathe = 1.0 + 0.045 * cos( fltPh * 1.27 ) * ( 0.3 + wcParams.windAmt );
		let sz = cRad * avgScale * wcGrow * breathe;
		// subtle forward layering offset so sunlit outer shell dabs pop cleanly over darker core dabs
		let depthBias = sz * 0.24 * ( wcAo - 0.38 );
		wcP = wcC + camR * ( rx * sz ) + camU * ( ry * sz ) + camF * depthBias;
	}

	// Organic wet-on-wet pigment hue drift across each tree/bush
	let wcWash = sin( dot( v.position, vec3f( 1.23, 0.91, 1.57 ) ) * 0.8 + wcRnd * 6.2831853 + wcPhase * 3.1 );
	v.useWorld = true;
	v.worldPos = wcP;
	v.worldNormal = wcN;
	o.vAlb = v.color.rgb * v.aColorScale.rgb * vec3f( 1.0 + 0.075 * wcWash, 1.0 + 0.025 * wcWash, 1.0 - 0.085 * wcWash );
	o.vMix = vec4f( wcLeaf, wcAo, isMoss, wcDist );
`;

const WC_LEAF_SHADOW = /* wgsl */`
	let a = textureSample( wcAtlasTex, smpLinearClamp, in.uv ).a;
	return a >= 0.42;
`;

const WC_LEAF_OUTPUT = /* wgsl */`
#if !PASS_DEPTH
	let tex = textureSample( wcAtlasTex, smpLinearClamp, in.uv );
	lightDPdx = dpdx( in.P );
	lightDPdy = dpdy( in.P );
	let wcDist = in.vs.vMix.w;
	// Distance-preserving alpha cutout keeps feathery watercolor silhouettes crisp close up & lush far away
	let alphaCut = clamp( 0.43 - wcDist * 0.00052, 0.26, 0.43 );
	if ( tex.a < alphaCut ) { discard; }

	let wcLeaf = in.vs.vMix.x;
	let wcAo = in.vs.vMix.y;
	let isMoss = in.vs.vMix.z;
	let wash = tex.r; // watercolor brush granulation & leaf stroke value
	let pool = tex.g; // drying pigment backrun pooling at stroke margins
	let tip = tex.b;  // thin feathered outer leaf tips for sunlit backlit translucency

	// Smooth volumetric canopy normal (transferred from spherical crown volume!)
	let wcN = normalize( in.vs.normal );
	let wcL = frame.sunDir;
	// Modulate base pigment by cold-press paper wash & crisp brushstroke value variation
	var wcBase = in.vs.vAlb * mix( vec3f( 0.78, 0.84, 0.90 ), vec3f( 1.20, 1.18, 0.94 ), wash );
	// Brushstroke wash softly warps the light terminator so shadow edges look hand-painted!
	let wcWob = sin( in.P.x * 1.7 + sin( in.P.z * 1.4 + in.P.y * 0.8 ) * 1.5 ) * sin( in.P.y * 2.1 + in.P.z * 1.2 );
	let wcNdl = dot( wcN, wcL ) + ( wash - 0.5 ) * 0.32 + wcWob * 0.06;

	var wcSun = frame.sunColor * hookDirectModulation( in.P, wcN );
#if MATERIAL_SUN_MODULATION
	wcSun *= materialSunModulation( in.P, wcN );
#endif
	var wcShadow = 1.0;
	if ( any( wcSun > vec3f( 0.0 ) ) ) {
		// Offset shadow lookup toward sun along volumetric canopy so dappled self-shadowing looks painterly, never noisy
		let wcPs = in.P + wcL * ( 0.14 + wcLeaf * wcParams.selfBias * 0.9 );
#if REFRACTION_CLIP
		wcShadow = sunShadowHard( hookShadowPosition( wcPs, wcN, in.pixel ) );
#else
		wcShadow = sunShadowPCF( hookShadowPosition( wcPs, wcN, in.pixel ), wcN, in.pixel );
#endif
	}

	// Three soft painterly gouache washes: deep interior shadow, vibrant mid-body, glowing sunlit outer rim
	let wcK1 = smoothstep( -0.18, 0.24, wcNdl );
	let wcK2 = smoothstep( 0.42, 0.76, wcNdl + tip * 0.16 );
	let wcLit = wcK1 * wcShadow;
	let wcHi = wcK2 * wcShadow;

	// Brooding deep pine-emerald shadows for dread wetlands (never crushed black!); cool teal-emerald for bright bushes
	let baseLum = luminance( wcBase );
	let dreadAmt = smoothstep( 0.11, 0.025, baseLum ) * ( 1.0 - isMoss * 0.5 );
	let shadeShift = mix( vec3f( 0.64, 0.88, 1.08 ), vec3f( 0.60, 0.94, 0.92 ), dreadAmt );
	let wcShadeAlb = wcBase * shadeShift;

	// Sunlit highlight warms bright bushes into luminous chartreuse (Images 1 & 2!), dread canopies into mossy viridian
	let hiWarm = mix(
		mix( vec3f( 1.34, 1.26, 0.60 ), vec3f( 1.12, 1.28, 0.76 ), dreadAmt ),
		vec3f( 1.14, 1.16, 1.02 ),
		isMoss
	);
	let wcLightAlb = mix( wcBase, wcBase * hiWarm + vec3f( 0.012, 0.015, 0.003 ) * ( 1.0 - dreadAmt * 0.5 ), wcHi );

	// Volumetric depth gradient (AO): lush deep shadow heart while keeping dread dark-green brushstrokes readable!
	let aoDepth = mix( 0.40, 1.0, wcAo * wcAo * 0.30 + wcAo * 0.70 );
	let wcNa = normalize( wcN + vec3f( 0.0, 0.72, 0.0 ) );
	let wcAmb = ( hookEnvDiffuse( wcNa ) * aoDepth + hookBounce( in.P, wcN ) * ( 0.50 + 0.50 * wcAo ) ) * hookAmbientModulation( in.P, wcN );
	let wcDirect = wcSun * INV_PI;

	var wcCol = wcShadeAlb * wcAmb;
	wcCol += wcLightAlb * wcDirect * ( wcLit * 0.70 + wcHi * 0.34 ) * mix( 0.60, 1.0, wcAo );

	// Luminous backlit subsurface glow right through thin feathery watercolor leaf tips & hanging moss!
	let backSun = pow( sat( dot( -in.V, wcL ) ), 2.2 );
	let tipGlowTint = mix(
		mix( vec3f( 1.38, 1.34, 0.46 ), vec3f( 0.76, 1.32, 0.68 ), dreadAmt ),
		vec3f( 1.10, 1.18, 0.94 ),
		isMoss
	);
	let sss = wcLeaf * ( ( 1.0 - wcK1 ) * 0.28 + tip * ( 0.25 + 0.48 * backSun ) * ( 0.45 + 0.55 * wcAo ) ) * wcShadow;
	wcCol += wcBase * tipGlowTint * wcDirect * sss;

	// Authentic watercolor wet-on-wet pigment pooling (darkens drying stroke edges & overlapping leaf crevices!)
	let edgePool = pool * ( 0.20 + 0.14 * ( 1.0 - wcLit ) ) + 0.09 * ( 1.0 - abs( 2.0 * wcK1 - 1.0 ) ) * wcShadow;
	wcCol *= 1.0 - edgePool;

	( *r ).color = vec4f( wcCol, 1.0 );
#endif
`;

let _kit = null;

// The shared uniform block, shader module and both materials (one per terrain).
export function getWatercolorKit( terrainGPU ) {

	if ( _kit && _kit.terrainGPU === terrainGPU ) return _kit;

	const params = new UniformBlock( 'WatercolorParams', {
		camPos: [ 'vec3f', new Vector3() ],
		time: [ 'f32', 0 ],
		windDir: [ 'vec2f', new Vector2( 1, 0 ) ],
		worldOffset: [ 'vec2f', new Vector2() ],
		windAmt: [ 'f32', 0.4 ],
		gustPhase: [ 'f32', 0 ],
		selfBias: [ 'f32', 1.5 ],
		pad0: [ 'f32', 0 ],
	}, { label: 'watercolor' } );

	const module = new ShaderModule( {
		name: 'watercolorShared',
		deps: [ commonModule ],
		uniforms: params,
		uniformName: 'wcParams',
		code: WC_WGSL,
	} );

	const modules = [ module ];
	const sunMod = terrainGPU && terrainGPU.sunModulationModule;
	if ( sunMod ) modules.push( sunMod );

	const material = new Material( {
		name: 'WatercolorFlora',
		side: 'double',
		lit: false,
		vertexColors: true,
		modules,
		attributes: {
			aWc: 'vec4f',
			aPosScale: 'vec4f',
			aQuat: 'vec4f',
			aColorScale: 'vec4f',
		},
		varyings: {
			vAlb: 'vec3f',
			vMix: 'vec4f',
		},
		vertex: WC_VERTEX,
		output: WC_OUTPUT,
	} );
	if ( sunMod ) material.defines.MATERIAL_SUN_MODULATION = 1;

	const atlasTex = getWatercolorAtlasTexture( Texture, generateMipmaps );

	const leafMaterial = new Material( {
		name: 'WatercolorLeaves',
		side: 'double',
		lit: false,
		vertexColors: true,
		alphaTest: 0.40,
		modules,
		textures: { wcAtlasTex: atlasTex },
		attributes: {
			aWc: 'vec4f',
			aCard: 'vec4f',
			aPosScale: 'vec4f',
			aQuat: 'vec4f',
			aColorScale: 'vec4f',
		},
		varyings: {
			vAlb: 'vec3f',
			vMix: 'vec4f',
		},
		vertex: WC_LEAF_VERTEX,
		shadow: WC_LEAF_SHADOW,
		output: WC_LEAF_OUTPUT,
	} );
	if ( sunMod ) leafMaterial.defines.MATERIAL_SUN_MODULATION = 1;

	let gust = 0, lastTime = NaN;

	_kit = {
		terrainGPU, params, module, material, leafMaterial, atlasTex,
		// once per frame per caller (the flora and the grass both call it; the gust front advances once)
		update( dt, camera, data ) {

			const U = params.fields;
			U.camPos.value.copy( camera.position );
			U.worldOffset.value.set( data.offsetX, data.offsetZ );
			const now = G.time.value;
			if ( now === lastTime ) return;
			lastTime = now;
			const wd = G.windDir.value, ws = G.windSpeed.value;
			U.windDir.value.copy( wd );
			U.windAmt.value = Math.min( 1.5, Math.max( 0.16, ws / 11 ) );
			U.time.value = now;
			gust = ( gust + 0.044 * ( 0.72 * ws + 1.8 ) * Math.max( 0, dt ) ) % TAU;
			U.gustPhase.value = gust;

		},
	};
	return _kit;

}

// ---------------------------------------------------------------------------------- instancing
export const FLORA_RECORD = 12; // aPosScale (4), aQuat (4), aColorScale (4)

// Builds the instanced opaque geometry + shared instance buffer, plus an optional paired leaf-dab
// geometry sharing the EXACT SAME instance buffer (zero extra CPU memory or buffer uploads!).
export function createInstancedFlora( model, capacity ) {

	const data = new Float32Array( capacity * FLORA_RECORD );
	const buffer = new InstancedInterleavedBuffer( data, FLORA_RECORD );
	const attrPosScale = new InterleavedBufferAttribute( buffer, 4, 0 );
	const attrQuat = new InterleavedBufferAttribute( buffer, 4, 4 );
	const attrColorScale = new InterleavedBufferAttribute( buffer, 4, 8 );

	let geometry = null;
	if ( model.tris > 0 ) {

		geometry = new InstancedBufferGeometry();
		geometry.setAttribute( 'position', new Float32BufferAttribute( model.pos, 3 ) );
		geometry.setAttribute( 'normal', new Float32BufferAttribute( model.nor, 3 ) );
		geometry.setAttribute( 'color', new Float32BufferAttribute( model.col, 3 ) );
		geometry.setAttribute( 'aWc', new Float32BufferAttribute( model.wc, 4 ) );
		geometry.setIndex( model.idx );
		geometry.setAttribute( 'aPosScale', attrPosScale );
		geometry.setAttribute( 'aQuat', attrQuat );
		geometry.setAttribute( 'aColorScale', attrColorScale );
		geometry.instanceCount = 0;

	}

	let leafGeometry = null;
	if ( model.leaves && model.leaves.tris > 0 ) {

		const L = model.leaves;
		leafGeometry = new InstancedBufferGeometry();
		leafGeometry.setAttribute( 'position', new Float32BufferAttribute( L.pos, 3 ) );
		leafGeometry.setAttribute( 'normal', new Float32BufferAttribute( L.nor, 3 ) );
		leafGeometry.setAttribute( 'uv', new Float32BufferAttribute( L.uv, 2 ) );
		leafGeometry.setAttribute( 'color', new Float32BufferAttribute( L.col, 3 ) );
		leafGeometry.setAttribute( 'aWc', new Float32BufferAttribute( L.wc, 4 ) );
		leafGeometry.setAttribute( 'aCard', new Float32BufferAttribute( L.card, 4 ) );
		leafGeometry.setIndex( L.idx );
		leafGeometry.setAttribute( 'aPosScale', attrPosScale );
		leafGeometry.setAttribute( 'aQuat', attrQuat );
		leafGeometry.setAttribute( 'aColorScale', attrColorScale );
		leafGeometry.instanceCount = 0;

	}

	const tris = ( model.tris || 0 ) + ( model.leaves ? model.leaves.tris : 0 );
	return { geometry, leafGeometry, data, buffer, capacity, tris };

}
