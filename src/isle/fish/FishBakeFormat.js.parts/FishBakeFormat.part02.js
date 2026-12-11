
	const disposables = [ ...textures ];

	// Restore shared fish uniforms (starting from makeUniforms so any new fields like uTurn always exist)
	const u = makeUniforms();
	if ( meta.u ) {
		for ( const k in meta.u ) {
			u[ k ] = { value: deserVal( meta.u[ k ], textures ) };
		}
	}
	if ( ! u.uTurn ) u.uTurn = { value: new Vector4( 0, 0, 0, 0 ) };

	const isHorse = meta.kind === 'horse';
	let horseU = null;
	if ( isHorse ) {
		horseU = {
			uT: { value: 0 },
			uAct: { value: 1 },
			uNod: { value: 0 },
			uPivot: { value: new Vector2( 0, 0 ) },
			uGlowK: { value: 1 },
		};
		if ( meta.hu ) {
			for ( const k in meta.hu ) horseU[ k ] = { value: deserVal( meta.hu[ k ], textures ) };
		}
	}

	// Restore materials
	const materials = meta.materials.map( ( mm ) => {
		const params = {};
		if ( mm.three ) {
			for ( const k in mm.three ) params[ k ] = deserVal( mm.three[ k ], textures );
		}
		const mat = new MeshPhysicalMaterial( params );
		if ( mm.kind === 'horse' && horseU ) {
			configureHorseMaterial( mat, horseU, mm.opt || {} );
		} else if ( mm.kind === 'fish' ) {
			const fu = {};
			if ( mm.fu ) {
				for ( const k in mm.fu ) fu[ k ] = { value: deserVal( mm.fu[ k ], textures ) };
			}
			if ( ! fu.sBumpTex ) fu.sBumpTex = { value: null };
			if ( ! fu.sHeadTex ) fu.sHeadTex = { value: null };
			configureFishMaterial( mat, u, fu, mm.opt || {} );
		}
		disposables.push( mat );
		return mat;
	} );

	// Restore geometries + pre-baked LOD 1 & LOD 2
	const lodGeo = isHorse ? null : [ null, new Map(), new Map() ];
	const geos = meta.geometries.map( ( gm ) => {
		const { g0, g1, g2 } = unpackGeometry( gm, geoU8 );
		disposables.push( g0 );
		if ( lodGeo ) {
			if ( g1 ) lodGeo[ 1 ].set( g0, g1 );
			if ( g2 ) lodGeo[ 2 ].set( g0, g2 );
		}
		return g0;
	} );

	// Restore mesh hierarchy
	const group = new Group();
	if ( meta.gq ) group.quaternion.set( meta.gq[ 0 ], meta.gq[ 1 ], meta.gq[ 2 ], meta.gq[ 3 ] );
	const morphed = [];
	const eyeMeshes = [];
	let headMesh = null;

	for ( const mm of meta.meshes ) {
		const g = geos[ mm.g ];
		const mat = Array.isArray( mm.m ) ? mm.m.map( ( i ) => materials[ i ] ) : materials[ mm.m ];
		const mesh = new Mesh( g, mat );
		mesh.name = mm.name || '';
		mesh.renderOrder = mm.ord || 0;
		mesh.frustumCulled = false;
		mesh.castShadow = false;
		if ( mesh.layers ) mesh.layers.mask = mm.lay;
		mesh.position.set( mm.p[ 0 ], mm.p[ 1 ], mm.p[ 2 ] );
		mesh.quaternion.set( mm.q[ 0 ], mm.q[ 1 ], mm.q[ 2 ], mm.q[ 3 ] );
		mesh.scale.set( mm.s[ 0 ], mm.s[ 1 ], mm.s[ 2 ] );
		group.add( mesh );
		if ( isHorse ) {
			if ( mesh.name === 'head' ) headMesh = mesh;
			else if ( mesh.name === 'eye' ) eyeMeshes.push( mesh );
			else if ( mesh.morphTargetInfluences ) morphed.push( mesh );
		}
	}

	const box = new Box3(
		new Vector3( meta.box[ 0 ], meta.box[ 1 ], meta.box[ 2 ] ),
		new Vector3( meta.box[ 3 ], meta.box[ 4 ], meta.box[ 5 ] ),
	);

	const build = {
		group,
		model: { sp: meta.sp, bent: !! meta.bent },
		uniforms: u,
		swim: meta.swim,
		wing: meta.wing || 0,
		radius: meta.radius,
		baked: true,
		dispose: () => {
			for ( const d of disposables ) {
				try { d.dispose(); } catch ( _e ) {}
			}
		},
	};
	if ( isHorse && horseU ) {
		build.tick = makeHorseTick( group, horseU, morphed, headMesh, eyeMeshes );
	}

	return { build, box, lodGeo, meta, sole: isHorse };
}

// --------------------------------------------------------------------------- .islefish pack framing

export function makePackHeader() {
	const buf = new ArrayBuffer( 16 );
	const u8 = new Uint8Array( buf );
	u8.set( encUtf8.encode( PACK_MAGIC ), 0 );
	const dv = new DataView( buf );
	dv.setUint32( 8, PACK_VERSION, true );
	dv.setUint32( 12, 0, true );
	return u8;
}

export function makePackFooter( tocOffset, tocLength, entryCount ) {
	const buf = new ArrayBuffer( 24 );
	const dv = new DataView( buf );
	dv.setFloat64( 0, tocOffset, true );
	dv.setUint32( 8, tocLength, true );
	dv.setUint32( 12, entryCount, true );
	new Uint8Array( buf ).set( encUtf8.encode( PACK_END_MAGIC ), 16 );
	return new Uint8Array( buf );
}

export async function readPackToc( file ) {
	if ( file.size < 40 ) throw new Error( 'File is too small to be a valid .islefish pack' );
	const headBuf = await file.slice( 0, 16 ).arrayBuffer();
	const headMagic = decUtf8.decode( new Uint8Array( headBuf, 0, 8 ) );
	if ( headMagic !== PACK_MAGIC ) throw new Error( 'Not a valid .islefish pack (bad header)' );
	const headDv = new DataView( headBuf );
	const ver = headDv.getUint32( 8, true );
	if ( ver !== PACK_VERSION ) throw new Error( `Unsupported .islefish version ${ ver }` );

	const footBuf = await file.slice( file.size - 24, file.size ).arrayBuffer();
	const endMagic = decUtf8.decode( new Uint8Array( footBuf, 16, 8 ) );
	if ( endMagic !== PACK_END_MAGIC ) throw new Error( 'Corrupted or incomplete .islefish pack (bad footer)' );
	const footDv = new DataView( footBuf );
	const tocOffset = footDv.getFloat64( 0, true );
	const tocLength = footDv.getUint32( 8, true );
	if ( tocOffset < 16 || tocOffset + tocLength > file.size - 24 ) {
		throw new Error( 'Corrupted .islefish table of contents bounds' );
	}
	const tocBuf = await file.slice( tocOffset, tocOffset + tocLength ).arrayBuffer();
	const toc = JSON.parse( decUtf8.decode( new Uint8Array( tocBuf ) ) );
	if ( ! toc || ! Array.isArray( toc.entries ) ) throw new Error( 'Invalid .islefish manifest' );
	return toc;
}
