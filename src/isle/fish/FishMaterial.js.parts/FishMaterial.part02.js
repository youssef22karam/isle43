	schoolTex,
	dim = [ 1, 0.28, 0.14 ],
	wave = [ 6.5, 5.2, 0, 0.11 ],
	top = '#2a5a78',
	side = '#7cb2cc',
	belly = '#e2edf2',
	silver = 0.25,
	irid = 0.2,
	emissive = 0x000000,
} = {} ) {
	const mat = new Material( {
		name: 'wc-fish-imposter',
		color: 0xffffff,
		emissive: new Color( emissive ),
		side: 'front',
		transparent: false,
		depthWrite: true,
		vertexColors: true,
		lit: false,
		lightingHooks: false,
		defines: { FISH_CAST: 1, NO_MURK: 0 },
		underwaterLighting: 'none',
		receiveShadows: false,
	} );
	const f = swapBlock( mat, 'FishImpParams', IMP_SPECS );
	f.uImpDim.value = new Vector4( dim[ 0 ], dim[ 1 ], dim[ 2 ], 1.0 );
	f.uImpWave.value = new Vector4( wave[ 0 ], wave[ 1 ], wave[ 2 ], wave[ 3 ] );
	f.uImpTop.value = new Color( top );
	f.uImpSide.value = new Color( side );
	f.uImpBelly.value = new Color( belly );
	f.uImpShine.value = new Vector4( silver, irid, 0, 0 );
	mat.modules = [ filmModule ];
	mat.varyings = { vImpCov: 'f32' };
	mat.vertex = IMPOSTER_VERTEX;
	mat.surface = IMPOSTER_SURFACE;
	mat.schoolTex = schoolTex || null;
	mat.bindings = {
		uSchoolTex: { texture: () => gpuSchoolOf( mat.schoolTex ), sampleType: 'unfilterable-float' },
	};
	setProg( mat, 'wc-fish-imposter' );
	mat.needsUpdate = true;
	return mat;
}

// Prepare a built fish (FishBuild.group) for isle's WebGPU renderer.
export function finalizeFish( group, { uploadTextures = true } = {} ) {
	group.traverse( ( o ) => {
		if ( ! o.isMesh ) return;
		o.castShadow = false;
		const mats = materialsOf( o );
		if ( mats.some( ( m ) => m.transparent ) ) o.layers.set( LAYERS.TRANSPARENT );
		interleave( o.geometry );
		if ( uploadTextures && GPU.device ) {
			for ( let i = 0; i < mats.length; i ++ ) {
				const m = mats[ i ];
				if ( ! m.fishTextures ) continue;
				const txs = m.fishTextures();
				for ( let j = 0; j < txs.length; j ++ ) {
					const t = txs[ j ];
					if ( t && t.isFishTexture ) t.gpu();
				}
			}
		}
	} );
}

// ---------------------------------------------------------------------------------- async startup pipeline pre-warmer
// Warms every shared watercolor fish/ink/eye/glass/horse GPURenderPipeline and mipmap pipeline
// asynchronously during world load so even the VERY FIRST fish spawned underwater triggers ZERO hitch!
function makeDummyFishGeo( withColor ) {
	const g = new BufferGeometry();
	g.setAttribute( 'position', new BufferAttribute( new Float32Array( 9 ), 3 ) );
	g.setAttribute( 'normal', new BufferAttribute( new Float32Array( [ 0, 1, 0, 0, 1, 0, 0, 1, 0 ] ), 3 ) );
	g.setAttribute( 'uv', new BufferAttribute( new Float32Array( 6 ), 2 ) );
	if ( withColor ) g.setAttribute( 'color', new BufferAttribute( new Float32Array( [ 1, 1, 1, 1, 1, 1, 1, 1, 1 ] ), 3 ) );
	g.setAttribute( 'aJaw', new BufferAttribute( new Float32Array( 3 ), 1 ) );
	g.setAttribute( 'aFlap', new BufferAttribute( new Float32Array( 3 ), 1 ) );
	g.setAttribute( 'aSide', new BufferAttribute( new Float32Array( 3 ), 1 ) );
	g.setAttribute( 'aGill', new BufferAttribute( new Float32Array( 3 ), 1 ) );
	g.setAttribute( 'aPlastic', new BufferAttribute( new Float32Array( 12 ), 4 ) );
	g.setAttribute( 'aFin', new BufferAttribute( new Float32Array( 12 ), 4 ) );
	g.setAttribute( 'aEye', new BufferAttribute( new Float32Array( 12 ), 4 ) );
	g.setAttribute( 'aAnc', new BufferAttribute( new Float32Array( 12 ), 4 ) );
	g.setAttribute( 'aAncPl', new BufferAttribute( new Float32Array( 12 ), 4 ) );
	g.setAttribute( 'aAncW', new BufferAttribute( new Float32Array( 3 ), 1 ) );
	g.setIndex( new BufferAttribute( new Uint16Array( [ 0, 1, 2 ] ), 1 ) );
	interleave( g );
	return g;
}

function makeDummyHorseGeo( withColor, withMorph ) {
	const g = new BufferGeometry();
	g.setAttribute( 'position', new BufferAttribute( new Float32Array( 9 ), 3 ) );
	g.setAttribute( 'normal', new BufferAttribute( new Float32Array( [ 0, 1, 0, 0, 1, 0, 0, 1, 0 ] ), 3 ) );
	g.setAttribute( 'uv', new BufferAttribute( new Float32Array( 6 ), 2 ) );
	if ( withColor ) g.setAttribute( 'color', new BufferAttribute( new Float32Array( [ 1, 1, 1, 1, 1, 1, 1, 1, 1 ] ), 3 ) );
	g.setAttribute( 'aSway', new BufferAttribute( new Float32Array( 12 ), 4 ) );
	g.setAttribute( 'aFq', new BufferAttribute( new Float32Array( 3 ), 1 ) );
	g.setAttribute( 'aHead', new BufferAttribute( new Float32Array( 3 ), 1 ) );
	g.setAttribute( 'aGlow', new BufferAttribute( new Float32Array( 3 ), 1 ) );
	g.setAttribute( 'aFuv', new BufferAttribute( new Float32Array( 6 ), 2 ) );
	g.setAttribute( 'aTip', new BufferAttribute( new Float32Array( 12 ), 4 ) );
	if ( withMorph ) {
		g.setAttribute( 'aMorphP', new BufferAttribute( new Float32Array( 9 ), 3 ) );
		g.setAttribute( 'aMorphN', new BufferAttribute( new Float32Array( [ 0, 1, 0, 0, 1, 0, 0, 1, 0 ] ), 3 ) );
	}
	g.setIndex( new BufferAttribute( new Uint16Array( [ 0, 1, 2 ] ), 1 ) );
	interleave( g );
	return g;
}

export function prewarmFishPipelines( engine, paperTex, defaultU ) {
	if ( ! GPU.device || ! engine || ! engine.meshRenderer ) return;
	const mr = engine.meshRenderer;
	// 1. Pre-upload shared 1x1 white & 256x256 watercolor paper atlas + warm both mipmap pipelines (rgba8unorm & rgba8unorm-srgb)
	white();
	dummySchoolTex().getGPU();
	if ( paperTex && paperTex.isFishTexture ) paperTex.gpu();
	const srgbProbe = new DataTexture( new Uint8Array( 16 ).fill( 255 ), 2, 2 );
	srgbProbe.colorSpace = SRGBColorSpace;
	srgbProbe.minFilter = LinearMipmapLinearFilter;
	srgbProbe.generateMipmaps = true;
	srgbProbe.gpu();
	flushFishTextures();
	srgbProbe.dispose();

	// 2. Match SceneRenderer's exact main & late passKey format
	const mainPass = {
		kind: 'main', late: false, colorFormats: [ 'rgba16float' ], depthFormat: 'depth32float', depthCompare: 'greater-equal',
		passKey: 'main|0|rgba16float|depth32float|greater-equal||',
	};
	const latePass = {
		kind: 'main', late: true, colorFormats: [ 'rgba16float' ], depthFormat: 'depth32float', depthCompare: 'greater-equal',
		passKey: 'main|1|rgba16float|depth32float|greater-equal||',
	};
	// Discover live passKey convention if SceneRenderer exposes sceneRT formats
	const sr = engine.sceneRenderer;
	if ( sr && sr.sceneRT ) {
		const cfs = sr.sceneRT.formats || [ sr.sceneRT.format || 'rgba16float' ];
		const df = ( sr.sceneRT.depthTexture && sr.sceneRT.depthTexture.format ) || sr.sceneRT.depthFormat || 'depth32float';
		mainPass.colorFormats = cfs;
		mainPass.depthFormat = df;
		latePass.colorFormats = cfs;
		latePass.depthFormat = df;
	}
	// Exact passKey format from MeshRenderer.render()
	const passKeyOf = ( p ) => `${ p.kind }.${ p.late ? 1 : 0 }.${ p.colorFormats.join( ',' ) }.${ p.depthFormat }.${ p.depthCompare }.${ p.cullOverride || '' }.${ p.defines ? JSON.stringify( p.defines ) : '' }`;
	mainPass.passKey = passKeyOf( mainPass );
	latePass.passKey = passKeyOf( latePass );

	// One canonical fish geometry (stride 144) and one canonical seahorse geometry (stride 128)
	const gFish = makeDummyFishGeo( true );
	const gHorse = makeDummyHorseGeo( true, true );

	const dummyU = defaultU || { uPaperTex: { value: paperTex || null }, uPairMap: { value: null } };
	const dummyHU = { uT: { value: 0 }, uAct: { value: 1 }, uNod: { value: 0 }, uPivot: { value: new Vector2() }, uGlowK: { value: 1.5 } };
	const mats = [];
	const warm = ( geo, mat, pass ) => {
		mats.push( mat );
		const mesh = new IsleMesh( geo, mat );
		try {
			const vl = mr._cachedLayout( mesh, geo, mat );
			mr._pipeline( mat, vl, pass );
		} catch ( _e ) {}
	};

	// 100% of pipeline variants across all 103 atlas species + procedural fish + seahorses/seadragons:
	// 1. Body (socket cut, opaque) + far LOD 2
	const mBody = configureFishMaterial( new MeshLambertMaterial( { map: paperTex } ), dummyU, {}, { cutSockets: true, role: 'wc' } );
	warm( gFish, mBody, mainPass );
	warm( gFish, makeLodMaterial( mBody, 2 ), mainPass );
	// 2. Calligraphic ink hull (backside, socket cut — shared across all LODs via pSheen.w)
	warm( gFish, configureFishInkMaterial( new MeshLambertMaterial(), dummyU, { cutSockets: true } ), mainPass );
	// 3. Opaque front/double watercolor sub-parts (with and without vertexColors, plus polygonOffset lips/covers)
	const mFront = configureFishMaterial( new MeshLambertMaterial(), dummyU, {}, { cutSockets: false, role: 'wc' } );
	warm( gFish, mFront, mainPass );
	const mTint = configureFishMaterial( new MeshLambertMaterial( { vertexColors: true } ), dummyU, {}, { cutSockets: false, role: 'wc' } );
	warm( gFish, mTint, mainPass );
	warm( gFish, makeLodMaterial( mTint, 2 ), mainPass );
	const mTintOff2 = configureFishMaterial( new MeshLambertMaterial( { vertexColors: true, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } ), dummyU, {}, { cutSockets: false, role: 'wc' } );
	warm( gFish, mTintOff2, mainPass );
	warm( gFish, makeLodMaterial( mTintOff2, 2 ), mainPass );
	warm( gFish, configureFishMaterial( new MeshLambertMaterial( { vertexColors: true, polygonOffset: true, polygonOffsetFactor: - 1, polygonOffsetUnits: - 1 } ), dummyU, {}, { cutSockets: false, role: 'wc' } ), mainPass );
	const mDbl = configureFishMaterial( new MeshLambertMaterial( { side: 2 } ), dummyU, {}, { cutSockets: false, role: 'wc' } );
	warm( gFish, mDbl, mainPass );
	warm( gFish, makeLodMaterial( mDbl, 2 ), mainPass );
	const mDblVC = configureFishMaterial( new MeshLambertMaterial( { side: 2, vertexColors: true } ), dummyU, {}, { cutSockets: false, role: 'wc' } );
	warm( gFish, mDblVC, mainPass );
	warm( gFish, makeLodMaterial( mDblVC, 2 ), mainPass );
	// 4. Transparent front-sided double-shell fins (late pass) + far LOD 2
	const mFin = configureFishMaterial( new MeshLambertMaterial( { transparent: true, depthWrite: false } ), dummyU, {}, { cutSockets: false, role: 'wc' } );
	warm( gFish, mFin, latePass );
	warm( gFish, makeLodMaterial( mFin, 2 ), latePass );
	// 5. Dedicated jewel-like eye & premultiplied cornea catchlight (shared across LOD 0 & 1)
	warm( gFish, configureFishMaterial( new MeshPhysicalMaterial(), dummyU, { fIsEye: { value: 1 } }, { role: 'eye' } ), mainPass );
	warm( gFish, configureFishMaterial( new MeshPhysicalMaterial( { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } ), dummyU, { fIsGlass: { value: 1 } }, { role: 'glass' } ), latePass );
	// 6. Seahorses & seadragons (only 4 pipelines total across all species!)
	warm( gHorse, configureHorseMaterial( new MeshLambertMaterial(), dummyHU, dummyU, {} ), mainPass );
	warm( gHorse, configureHorseMaterial( new MeshLambertMaterial( { vertexColors: true } ), dummyHU, dummyU, {} ), mainPass );
	warm( gHorse, configureHorseMaterial( new MeshLambertMaterial( { vertexColors: true, side: 2, transparent: true, depthWrite: false } ), dummyHU, dummyU, { fin: 0.58 } ), latePass );
	warm( gHorse, configureHorseInkMaterial( new MeshLambertMaterial(), dummyHU, dummyU ), mainPass );
	// 7. Lightweight swimming silhouette imposter (1 pipeline across all streaming species)
	const gImp = new BufferGeometry();
	gImp.setAttribute( 'position', new BufferAttribute( new Float32Array( 9 ), 3 ) );
	gImp.setAttribute( 'normal', new BufferAttribute( new Float32Array( [ 0, 1, 0, 0, 1, 0, 0, 1, 0 ] ), 3 ) );
	gImp.setAttribute( 'color', new BufferAttribute( new Float32Array( [ 0, 1, 0, 0, 1, 0, 0, 1, 0 ] ), 3 ) );
	gImp.setIndex( new BufferAttribute( new Uint16Array( [ 0, 1, 2 ] ), 1 ) );
	interleave( gImp );
	warm( gImp, createImposterMaterial( { schoolTex: dummySchoolTex() } ), mainPass );
	gImp.dispose();

	// Clean up temporary material uniform buffers (compiled GPURenderPipelines remain cached in mr.pipelines!)
	for ( const m of mats ) m.dispose();
	gFish.dispose(); gHorse.dispose();
}
