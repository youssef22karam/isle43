					else if ( this.player.mode === 'boat' ) this.input.addWheel( ( pinchD - nd ) * 0.02 );

				}
				pinchD = nd;
				return;

			}
			if ( e.pointerType === 'touch' ) {

				if ( this.mode === 'look' ) this.lookCam.orbit( dx, dy );
				else this.input.addLook( dx * 1.6, dy * 1.6 ); // touch drag look (Player scales by 0.0022/px)

			}

		} );
		const end = ( e ) => { pointers.delete( e.pointerId ); };
		canvas.addEventListener( 'pointerup', end );
		canvas.addEventListener( 'pointercancel', end );
		canvas.addEventListener( 'wheel', ( e ) => {

			if ( this.mode === 'look' ) this.lookCam.zoom( 1 + Math.sign( e.deltaY ) * 0.09 );

		}, { passive: true } );

	}

	bindKeys() {

		window.addEventListener( 'keydown', ( e ) => {

			if ( e.code === 'Digit1' ) this.setMode( 'look' );
			else if ( e.code === 'Digit2' ) this.setMode( 'walk' );
			else if ( e.code === 'Digit3' ) this.setMode( 'boat' );
			else if ( e.code === 'KeyH' ) this.hud.toggle();
			// the game's own time key (App.js: T toggles the running day)
			else if ( e.code === 'KeyT' && this.envControls ) {

				this.envControls.setAdvance( ! this.envControls.state.advance );
				this.hud.refreshEnv();

			}

		} );

	}

	// ------------------------------------------------------------ the floating origin
	addHorizon( desc ) {

		if ( this.horizons.has( desc.key ) ) return;
		const grid = this.data.gridFor( desc );
		if ( grid ) this.horizons.set( desc.key, new HorizonTerrain( {
			scene: this.scene, data: this.data, grid,
			gridSize: this.qualityName === 'light' ? 24 : 32,
		} ) );

	}

	// When the player strays past SHIFT_AT, translate the whole local world
	// back by a multiple of SHIFT_STEP and refill the terrain window at the
	// new virtual offset. Virtual positions (local + offset) never change,
	// so the terrain underfoot is identical before and after.
	async maybeShift( destination = null ) {

		if ( this.shifting ) return;
		const p = destination ? { x: destination.vx - this.data.offsetX, z: destination.vz - this.data.offsetZ } : this.player.position;
		if ( Math.abs( p.x ) < SHIFT_AT && Math.abs( p.z ) < SHIFT_AT ) return;
		const dx = Math.round( p.x / SHIFT_STEP ) * SHIFT_STEP;
		const dz = Math.round( p.z / SHIFT_STEP ) * SHIFT_STEP;
		if ( dx === 0 && dz === 0 ) return;
		this.shifting = true;
		try {

			const data = this.data;
			// Discover/generate the next window before moving the live one. In
			// particular a long map teleport must not render the old heightmap
			// underneath the new camera while the generator yields frames.
			const oldX = data.offsetX, oldZ = data.offsetZ;
			data.setOffset( oldX + dx, oldZ + dz );
			const missing = data.missingIslands();
			data.setOffset( oldX, oldZ );
			if ( missing.length ) {

				showLoader( 'Raising new islands…' );
				await nextFrame();
				for ( const desc of missing ) await data.generateIslandAsync( desc, ( p ) => { if ( p.label ) showLoader( p.label + '…' ); } );

			}
			data.setOffset( oldX + dx, oldZ + dz );
			data.refill();
			this.refreshTerrainGPU();
			for ( const desc of missing ) this.addHorizon( desc );
			for ( const horizon of this.horizons.values() ) horizon.rebase();

			// translate every local-space state by -delta
			const sub = ( v ) => { v.x -= dx; v.z -= dz; };
			sub( this.player.position );
			sub( this.camera.position );
			sub( this.boatCtl.position );
			sub( this.boatCtl.mooring.anchor );
			if ( this.boatCtl.bowWorld ) sub( this.boatCtl.bowWorld );
			if ( this.boatCtl.sternWorld ) sub( this.boatCtl.sternWorld );
			sub( this.lookCam.target );
 sub( this.lookCam.pos );
 if ( this.fish ) { try { this.fish.shift( dx, dz ); } catch ( _e ) {} }
			this.boatCtl.apply(); // re-sync the model group to the shifted physics state
			hideLoader();

		} finally {

			this.shifting = false;

		}

	}

	// push the refilled window into the EXISTING TerrainGPU textures (the
	// terrain mesh, water and shore shaders all sample these — no material
	// or mesh rebuild needed; Terrain's CDLOD bounds read the provider live)
	refreshTerrainGPU() {

		const tg = this.terrainGPU, data = this.data;
		tg.heightTexture.upload( packHeightsInland( data ) );
		if ( this.water ) this.water.rebuild(); // the lakes', rivers' and marshes' sheets follow the refilled window
		const maps = bakeTerrainMaps( data );
		tg.normalTexture.upload( maps.normal );
		generateMipmaps( tg.normalTexture );
		tg.splatTexture.upload( maps.splat );
		generateMipmaps( tg.splatTexture );
		const sh = buildShadowHeights( data, 4 );
		sh.levels.forEach( ( l, i ) => tg.shadowHeightTexture.upload( l.data, { mip: i, width: l.width, height: l.height } ) );
		tg.shadowTexel = sh.texel;
		tg.maxHeight = sh.maxHeight;
		const shoreField = prepareShoreField( computeShoreField( data, { res: 512, swellDir: [ WORLD.swellDir.x, WORLD.swellDir.y ] } ) );
		tg.setShoreField( shoreField );
		if ( this.water ) this.water.setShoreField( shoreField ); // the surf's clock takes up the new field: no skip at the eye's shore

	}

	// ------------------------------------------------------------ sun (the game's own wiring, from App.js)
	updateSun() {

		const s = this.settings;
		const dir = sunDirectionFromTime( s.timeOfDay ).applyAxisAngle( _up, MathUtils.degToRad( s.sunAzimuth || 0 ) );
		this.atmosphere.sunDir.value.copy( dir );
		const night = MathUtils.smoothstep( - dir.y, 0.02, 0.18 );
		G.night.value = night;
		this.sky.starIntensity.value = night;
		const moon = new Vector3( - dir.x, Math.abs( dir.y ) * 0.8 + 0.25, - dir.z ).normalize();
		this.sky.moonDir.value.copy( moon );
		const light = dir.y > - 0.07 ? dir : moon;
		G.sunDir.value.copy( light );

	}

	applyAtmosphereReadback() {

		const a = this.atmosphere;
		if ( ! a.sunTransmittance ) return;
		const sunTrue = a.sunDir.value;
		const sunUp = sunTrue.y > - 0.07;
		const T = a.sunTransmittance;
		const horizonFade = MathUtils.smoothstep( sunTrue.y, - 0.03, 0.02 );
		let c;
		if ( sunUp ) c = new Color( T[ 0 ], T[ 1 ], T[ 2 ] ).multiplyScalar( SUN_ILLUMINANCE * horizonFade );
		else c = new Color( 0.62, 0.72, 1.0 ).multiplyScalar( 0.42 * G.night.value );
		G.sunColor.value.copy( c );
		const irr = a.skyIrradiance;
		// Moonlit night: the island, boat and surface fish stay readable above water instead of going black.
		const nightAmb = 0.065 * G.night.value;
		G.skyIrradiance.value.setRGB( irr[ 0 ] + nightAmb * 0.6, irr[ 1 ] + nightAmb * 0.7, irr[ 2 ] + nightAmb );
		G.horizonColor.value.setRGB(
			a.horizon[ 0 ] + nightAmb * 0.55,
			a.horizon[ 1 ] + nightAmb * 0.65,
			a.horizon[ 2 ] + nightAmb * 0.95,
		);

	}

	// ------------------------------------------------------------ frame (order follows App._frame)
	frame( dt ) {

		const { engine, camera } = this;
		// dynamic resolution judges the real time between frames (not while the world loads or is being refilled),
		// and changes the render height here, before anything of this frame is set up
		const frameT = performance.now();
		if ( this.dynRes && this._frameT ) this.dynRes.update( frameT - this._frameT, this.shifting || ! this.ready );
		this._frameT = frameT;
		GPU.beginFrame();
		FrameUniforms.fields.frameIndex.value = GPU.frame;
		G.dt.value = dt;
		G.time.value += dt;
		this.envControls.advanceTime( dt ); // the day/night cycle (wraps at 24 h)

		// boat physics first so the cameras follow this frame's pose (App.js)
 this.boatCtl.update( dt );
 // marine life swims before the cameras, so the eye sees this frame's fishes; a fish held for a closer look
 // has the camera (fish/FishLife.js driveCamera) and the swimmer waits where they are
 if ( this.fish ) {
			try { this.fish.update( dt, camera ); }
			catch ( e ) {
				// Keep the world rendering: a fish fault disables marine life, it does not black the island.
				console.error( 'FishLife stopped:', e );
				try { this.fish.hideAll(); } catch ( _e ) {}
				this.fish = null;
				this.marine.drawAmbientFauna = true;
			}
		}
 if ( this.fish && this.fish.inspecting ) {

 this.fish.driveCamera( dt, camera );

 } else if ( this.mode === 'look' ) {

			const target = this.player.mode === 'boat' || this.player.mode === 'deck' ? this.boat.group.position : this.player.position;
			this.lookCam.update( dt, target, camera, ( x, z ) => this.data.heightAt( x, z ) );

		} else {

			this.player.update( dt );
			this.applyStickSpeedCap();

		}
		this.input.endFrame();

		this.updateSun();
		this.atmosphere.update( dt, camera.position.y );
		this.applyAtmosphereReadback();

		// the water: its waves run on (a few uniforms), the sea sheet follows the eye, and whose water is over the
		// eye — the sea's, or a lake's, river's or marsh's — and whether the eye is under it is worked out. That
		// is the switch for the underwater murk in every shader and for the view from inside the water.
		const eye = this.water.update( dt, camera );
		this.waterLight.update( dt );
		this.query.setCamera( camera.position.x, camera.position.z );
		this.boatCtl.queueQueries();
		this.query.update();
		const h0 = this.query.cpuValid ? this.query.cpu[ 0 ] : NaN;
		this.camWaterH = eye.wet ? eye.surface : Number.isFinite( h0 ) ? h0 : this.camWaterH;
		G.cameraWaterHeight.value = this.camWaterH;
		G.cameraUnderwater.value = eye.under ? 1 : 0;
		// a diver in fresh water sees the bed through the murk only: the terrain's LOD follows it
		// (world/Terrain.js setFreshDive). In the open sea the bed is the marine world's, not this.
		this.terrain.setFreshDive( eye.under && eye.w > 0.5 ? { level: eye.surface, murkEnd: this.water.murkEnd } : null );
		this.freshwater.update( dt, camera, this.shifting );
		if ( this.flora ) {

			// Deep under the open sea, land flora is unseen through Snell's window + murk: skip it until ascending
			this.flora.setHidden( eye.under && eye.w < 0.5 && eye.depth > 10 );
			this.flora.update( dt, camera, this.shifting );

		}
		if ( this.grass ) this.grass.update( dt, camera, this.shifting );
		if ( this.marine ) this.marine.update( dt, camera, this.shifting, eye.under && eye.w > 0.85 );
		if ( this.airMotes ) this.airMotes.update( dt, camera, this.camWaterH );
		if ( this.clouds ) {

			// Under water only the small Snell's-window cone evaluates the volumetric sky; 2 steps there is
			// plenty and bounds the cost to that cone. In the air the tier's own step count is used.
			this.clouds.viewSteps.value = eye.under ? 2 : this.qualityName === 'light' ? 2 : this.qualityName === 'balanced' ? 3 : 4;
			this.clouds.update( dt, camera );

		}
		if ( this.environment && ( ! eye.under || ! this.environment.primed ) ) this.environment.update( dt );
		this.terrain.update( camera );
		for ( const horizon of this.horizons.values() ) horizon.update( camera );
		this.boat.update( dt );

		// HUD state + the endless world
		const uiMode = this.mode === 'look' ? 'look' : this.player.mode;
		this.hud.setState( uiMode, this.mode === 'look' ? null : this.player.prompt, {
			kn: this.boatCtl.velocity.length() * 1.94384,
			throttle: this.boatCtl.throttle,
		} );
		this.hud.setEnvTime( this.settings.timeOfDay );
		this._shiftCheckT -= dt;
		if ( this._shiftCheckT <= 0 ) { this._shiftCheckT = 0.5; this.maybeShift(); }

		setFrameCamera( camera, engine.width, engine.height );
		this.shadows.render( this.scene, engine.meshRenderer, this.shadows.update( camera, G.sunDir.value ) );
		if ( this.marine ) this.marine.prepareRender( GPU.getEncoder(), camera );
		this.sceneRenderer.render();
		if ( this.hud && this.hud.isOpen() ) {

			const s = this.renderer.stats;
			const marineTris = this.marine && this.marine.frameTris ? this.marine.frameTris : 0;
			const marineDraws = this.marine && this.marine.drawCalls ? this.marine.drawCalls : 0;
			this.hud.setStats( { triangles: s.triangles + marineTris, draws: s.draws + marineDraws } );

		}

		// triangle panel: refresh ~3x/s, and only while it is open (its cost is a few
		// dozen DOM text updates; closed it costs one timer check per frame)
		this._triT = ( this._triT || 0 ) - dt;
		if ( this.hud && this._triT <= 0 ) {

			this._triT = 0.3;
			if ( this.hud.triOpen() ) this.hud.setTriPanel( buildTriSnapshot( this ) );

		}
		const view = GPU.context.getCurrentTexture().createView();
		this.present.update( dt, this.water.eye, camera, engine.width, engine.height );
		this.present.render( view );
		GPU.submit();

		const now = performance.now();
		this._fpsFrames ++;
		if ( this._fpsLastT === 0 ) this._fpsLastT = now;
		const elapsed = now - this._fpsLastT;
		if ( elapsed >= 250 ) {

			const fps = ( this._fpsFrames * 1000 ) / elapsed;
			const ms = elapsed / this._fpsFrames;
			if ( this.hud ) this.hud.setFPS( fps, ms );
			this._fpsLastT = now;
			this._fpsFrames = 0;

		}

	}

	// island29's analog rule — speed follows the push. tidewater's Player
	// reads boolean keys, so after its update we cap the walker's horizontal
	// speed at the stick's fraction of the mode's full speed (direction and
	// physics are untouched; desktop keys never trigger this).
	applyStickSpeedCap() {

		const f = this.input;
		if ( ! f.stickActive || f.stickMag >= 0.97 ) return;
		const p = this.player;
		if ( p.mode !== 'walk' && p.mode !== 'swim' ) return;
		const run = f.down( 'ShiftLeft' ) || f.down( 'ShiftRight' );
		const full = p.mode === 'swim' ? 2.9 : run ? 6.2 : 3.0; // Player's own speed constants
		const cap = full * f.stickMag;
		const hs = Math.hypot( p.velocity.x, p.velocity.z );
		if ( hs > cap && hs > 1e-4 ) {

			const s = cap / hs;
			p.velocity.x *= s;
			p.velocity.z *= s;

		}

	}

}

// ---------------------------------------------------------------- boot helpers
function nextFrame() {

	return new Promise( ( r ) => requestAnimationFrame( r ) );

}
function showLoader( msg ) {

	const l = document.getElementById( 'loader' );
	if ( l ) { l.style.display = ''; document.getElementById( 'loader-text' ).textContent = msg; }

}
function hideLoader() {

	const l = document.getElementById( 'loader' );
	if ( l ) l.style.display = 'none';

}

let _booted = false;
export function startIslands() {

	if ( _booted ) return window.__islands;
	_booted = true;
	showLoader( 'Starting…' );
	const loaderText = document.getElementById( 'loader-text' );
	const app = new IslandsApp( document.getElementById( 'app' ) );
	window.__islands = app;
	installExplore( app, { showLoader, hideLoader, nextFrame } );
	app.init( ( msg ) => { if ( loaderText ) loaderText.textContent = msg; } ).then( () => {

		hideLoader();
		app.ready = true;
		window.dispatchEvent( new CustomEvent( 'isle:ready' ) );

	} ).catch( ( err ) => {

		console.error( err );
		app.failed = err && err.message ? err.message : String( err );
		window.dispatchEvent( new CustomEvent( 'isle:failed' ) );
		if ( loaderText ) {

			const msg = err && err.message ? err.message : String( err );
			const gpuFailure = ! navigator.gpu || /webgpu|adapter/i.test( msg );
			loaderText.innerHTML = 'Could not start.<br>' + msg +
				( gpuFailure ? '<br><br>This experience needs WebGPU (a recent Chrome/Edge, or Safari 26+).' : '' );
			loaderText.style.color = '#ffb4a2';

		}

	} );
	return app;

}
