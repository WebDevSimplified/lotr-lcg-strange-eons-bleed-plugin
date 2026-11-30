// Paints card art portraits. With mirrored edges, image edges that stop just
// short of the clip region are extended to it by mirroring the image across
// them.
//
// Ported from the Arkham Horror LCG plug-in's faces/PortraitArt.js
// (github.com/strange-eons/strange-eons-arkham-horror-lcg-plugin). Here the
// frames carry their own 12pt bleed, so the clip regions already reach the
// bleed edge.

// Source pixels to add on each side of an image whose scaled bounds
// (x, y, w, h) stop short of the clip region by no more than the bleed
// margin (within a pixel), or null if no edge qualifies.
function bleedPadding( x , y , w , h , clip , bleed , sx , sy ){
	var reach = bleed + 1 ;
	var pad = { left : 0 , top : 0 , right : 0 , bottom : 0 } ;
	var left = x - clip.x ;
	var top = y - clip.y ;
	var right = clip.x + clip.width - ( x + w ) ;
	var bottom = clip.y + clip.height - ( y + h ) ;

	if( left > 0 && left <= reach ) pad.left = Math.ceil( left / sx ) ;
	if( top > 0 && top <= reach ) pad.top = Math.ceil( top / sy ) ;
	if( right > 0 && right <= reach ) pad.right = Math.ceil( right / sx ) ;
	if( bottom > 0 && bottom <= reach ) pad.bottom = Math.ceil( bottom / sy ) ;

	if( pad.left + pad.top + pad.right + pad.bottom === 0 ) return null ;
	return pad ;
}

// a copy of image extended outward by pad pixels on each side, mirroring
// the image across its edges
function mirrorEdges( image , pad ){
	var w = image.getWidth() ;
	var h = image.getHeight() ;
	var result = ImageUtils.create(
		w + pad.left + pad.right ,
		h + pad.top + pad.bottom ,
		true
	) ;
	var g = result.createGraphics() ;
	try{
		let l = pad.left , t = pad.top , r = l + w , b = t + h ;
		let R = result.getWidth() , B = result.getHeight() ;

		// source span next to each edge: as much image as the mirror
		// fills, up to all of it
		let sl = Math.min( l , w ) ;
		let sr = Math.min( R - r , w ) ;
		let st = Math.min( t , h ) ;
		let sb = Math.min( B - b , h ) ;

		g.drawImage( image , l , t , null ) ;
		// edges; reversed source coordinates flip the image
		g.drawImage( image , 0 , t , l , b , sl , 0 , 0 , h , null ) ;
		g.drawImage( image , r , t , R , b , w , 0 , w - sr , h , null ) ;
		g.drawImage( image , l , 0 , r , t , 0 , st , w , 0 , null ) ;
		g.drawImage( image , l , b , r , B , 0 , h , w , h - sb , null ) ;
		// corners
		g.drawImage( image , 0 , 0 , l , t , sl , st , 0 , 0 , null ) ;
		g.drawImage( image , r , 0 , R , t , w , st , w - sr , 0 , null ) ;
		g.drawImage( image , 0 , b , l , B , sl , h , 0 , h - sb , null ) ;
		g.drawImage( image , r , b , R , B , w , h , w - sr , h - sb , null ) ;
	}finally{
		g.dispose() ;
	}
	return result ;
}

// The portrait's <key>-MirrorEdges: Enable, Disable, or Default for the
// Mirror edges portrait bleed preference. Art that shares another portrait's
// toggle (the hero's promo art) passes that portrait as owner.
function mirrorsEdges( diy , portrait , owner ){
	var mode = String(
		diy.settings.get( ( owner || portrait ).getBaseKey() + '-MirrorEdges' , 'Default' )
	) ;
	if( mode === 'Enable' ) return true ;
	if( mode === 'Disable' ) return false ;
	return String(
		Settings.getUser().get( 'LRL-Bleed-PortraitBleed' , 'None' )
	) === 'MirrorEdges' ;
}

// the frame's bleed margin in template pixels
function bleedPixels( sheet ){
	return Math.round( sheet.getBleedMargin() / 72 * sheet.getTemplateResolution() ) ;
}

// Paints image (the portrait's own, or a tinted copy of it) with its edges
// mirrored into the bleed. Returns false, painting nothing, when there is
// nothing to mirror: mirroring is off, the art is rotated, or no edge stops
// short of the clip region by a bleed or less. owner: as for mirrorsEdges.
function paintMirroredPortraitArt( g , diy , sheet , portrait , image , owner ){
	var bleed = bleedPixels( sheet ) ;
	if( !mirrorsEdges( diy , portrait , owner ) || bleed === 0 || image == null || portrait.getRotation() ){
		return false ;
	}

	var clip = diy.settings.getRegion( portrait.getBaseKey() + '-portrait-clip-region' ) ;
	var scale = portrait.getScale() ;

	// image bounds as DefaultPortrait paints them
	var w = Math.floor( image.getWidth() * scale + 0.5 ) ;
	var h = Math.floor( image.getHeight() * scale + 0.5 ) ;
	var x = Math.floor(
		clip.getCenterX() - ( image.getWidth() * scale ) / 2 + portrait.getPanX()
	) ;
	var y = Math.floor(
		clip.getCenterY() - ( image.getHeight() * scale ) / 2 + portrait.getPanY()
	) ;
	var sx = w / image.getWidth() ;
	var sy = h / image.getHeight() ;

	var pad = bleedPadding( x , y , w , h , clip , bleed , sx , sy ) ;
	if( pad == null ) return false ;

	var extended = mirrorEdges( image , pad ) ;
	var oldClip = g.getClip() ;
	if( portrait.getClipping() ) g.clip( clip ) ;
	if( portrait.isBackgroundFilled() ){
		g.setPaint( java.awt.Color.WHITE ) ;
		g.fillRect( clip.x , clip.y , clip.width , clip.height ) ;
	}
	var transform = java.awt.geom.AffineTransform.getTranslateInstance(
		x - pad.left * sx ,
		y - pad.top * sy
	) ;
	transform.scale( sx , sy ) ;
	g.drawImage( extended , transform , null ) ;
	g.setClip( oldClip ) ;
	return true ;
}

// Paints a card art portrait, mirroring its edges into the bleed when they
// stop just short of it. owner: as for mirrorsEdges.
function paintPortraitArt( g , diy , sheet , portrait , owner ){
	if( !paintMirroredPortraitArt( g , diy , sheet , portrait , portrait.getImage() , owner ) ){
		portrait.paint( g , sheet.getRenderTarget() ) ;
	}
}

// Default, Enable and Disable buttons bound to the portrait's
// <key>-MirrorEdges, for the faces that show the portrait. Art without the
// setting gets Default. The buttons have their own bindings, as some cards
// lay out their tabs before creating theirs.
function MirrorEdgesControl( diy , editor , index , faces ){
	var key = PortraitList[ index ].getBaseKey() + '-MirrorEdges' ;
	if( diy.settings.get( key , null ) == null ) diy.settings.set( key , 'Default' ) ;
	var values = [ 'Default' , 'Enable' , 'Disable' ] ;
	var buttons = values.map( function( value ){
		return new radioButton( @( 'LRL-Bleed-MirrorEdges-' + value ) , false , null ) ;
	} ) ;
	var group = new buttonGroup( buttons , values ) ;
	var bindings = new Bindings( editor , diy ) ;
	bindings.add( key , group , faces ) ;
	bindings.bind() ;
	var panel = new Grid( 'insets 0' ) ;
	buttons.forEach( function( button ){ panel.place( button , '' ) ; } ) ;
	return panel ;
}
