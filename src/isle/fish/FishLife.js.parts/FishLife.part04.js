			this.orbit.pos.copy( cam.position );
			this.setView( 'three', true );
			if ( typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock ) document.exitPointerLock();
		} else if ( was && this._saved ) {
			cam.fov = this._saved.fov; cam.near = this._saved.near;
			cam.updateProjectionMatrix();
			this._saved = null;
			if ( this.engine && this.engine.resize ) this.engine.resize();
		}
		this._changed();
	}
	// one of the fishes project's views: side, three, front, portrait, gills, tail, top, below
	setView( name, first = false ) {
		const f = this.focus, v = VIEWS[ name ];
		if ( ! f || ! v ) return;
		this.view = name;
		const o = this.orbit, cam = this.camera;
		// its direction is in the fish's frame; the camera orbits in the world's
		_d.set( v[ 0 ][ 0 ], v[ 0 ][ 1 ], v[ 0 ][ 2 ] ).normalize().applyQuaternion( f.holder.quaternion );
		o.thT = Math.atan2( _d.x, _d.z );
		o.polT = Math.acos( clamp( _d.y, - 1, 1 ) );
		const aspect = cam.aspect || 1.6;
		o.distT = f.radius / Math.tan( VIEW_FOV * Math.PI / 360 ) * v[ 1 ] * 1.06 / Math.min( 1, aspect * 0.92 );
		o.along = v[ 2 ];
 o.th = o.thT - wrapPi( o.thT - o.th ); // turn the short way round
		if ( first ) {
			// from where the diver's eye is now
			_v.subVectors( cam.position, f.holder.position );
			const d = _v.length() || 1;
			o.dist = d; o.th = Math.atan2( _v.x, _v.z ); o.pol = Math.acos( clamp( _v.y / d, - 1, 1 ) );
			o.th = o.thT - wrapPi( o.thT - o.th );
			o.aim.copy( f.holder.position );
		}
		this._changed();
	}
	// drag: turn the camera round the fish (pixels);  dolly: closer ( k < 1 ) or farther
	orbitBy( dx, dy ) {
		const o = this.orbit, h = ( typeof window !== 'undefined' && window.innerHeight ) || 800;
		o.thT -= dx * TAU / h;
		o.polT = clamp( o.polT - dy * TAU / h, 0.03, Math.PI - 0.03 );
	}
	dolly( k ) {
		const f = this.focus;
		if ( f ) this.orbit.distT = clamp( this.orbit.distT * k, f.radius * 0.13, f.radius * 13 );
	}
	// swimming, fins, eyes and breathing, on or off together (a still specimen)
	setMotion( on ) {
		const f = this.focus;
		if ( ! f ) return;
		f.anim.swim = f.anim.fins = f.anim.eyes = f.anim.breathe = !! on;
		this._changed();
	}
	setLamp( on ) {
		if ( this.focus ) this.focus.setLamp( !! on );
		this._changed();
	}
	// a feeding strike, now
	strike() {
		if ( this.focus ) this.focus.strikeT = 0;
	}
	// The inspection camera, in place of the diver's eye: orbits the held fish, stays under the waves and off the bed.
	driveCamera( dt, camera ) {
		const f = this.focus, o = this.orbit;
		if ( ! f ) return;
		const k = damp( 9, dt );
		o.th += ( o.thT - o.th ) * k;
		o.pol += ( o.polT - o.pol ) * k;
		o.dist += ( o.distT - o.dist ) * damp( 7, dt );
		// what it looks at: the middle, or along the body toward the snout / the tail
		_d.set( f.half.x * o.along, 0, 0 ).applyQuaternion( f.holder.quaternion ).add( f.holder.position );
		o.aim.lerp( _d, damp( 10, dt ) );
		const sp = Math.sin( o.pol );
		_v.set( o.aim.x + sp * Math.sin( o.th ) * o.dist, o.aim.y + Math.cos( o.pol ) * o.dist, o.aim.z + sp * Math.cos( o.th ) * o.dist );
		const s = this.water.surfaceAt( _v.x, _v.z, _S ), near = clamp( o.dist * 0.08, 0.004, 0.1 );
		let floor = s.level - s.depth;
		if ( this.marine && this.marine.floorHeightAt ) { const h = this.marine.floorHeightAt( _v.x, _v.z, _v.y + 0.5 ); if ( Number.isFinite( h ) && h > floor ) floor = h; }
		_v.y = Math.max( Math.min( _v.y, s.height - 0.14 - near * 2 ), Math.min( floor + 0.12, s.height - 0.2 ) );
		o.pos.copy( _v );
		camera.position.copy( o.pos );
		camera.lookAt( o.aim.x, o.aim.y, o.aim.z );
		if ( camera.fov !== VIEW_FOV || Math.abs( camera.near - near ) > near * 0.2 ) {
			camera.fov = VIEW_FOV; camera.near = near;
			camera.updateProjectionMatrix();
		}
	}
}
