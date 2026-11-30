'use strict';

window.isACADPReCaptchaLoaded = false;

if ( ! window.ACADPLoadScript ) { 
	// Load script files.
	var ACADPLoadScript = ( url, type = null ) => {
		return new Promise(( resolve, reject ) => { 
			const filename = url.substring( url.lastIndexOf( '/' ) + 1, url.lastIndexOf( '.' ) );
			const id = 'acadp-script-' + filename;

			if ( document.querySelector( '#' + id ) !== null ) {
				resolve();
				return false;
			}

			const script = document.createElement( 'script' );

			script.id    = id;
			script.src   = url + '?ver=' + acadp.plugin_version;
			script.defer = true;

			if ( type !== null ) {
				script.type = type;	
			}		

			script.onload  = () => resolve();
			script.onerror = () => reject();

			document.body.appendChild( script );
		});
	}
}

(function( $ ) {	
	
	/**
	 * Called when the page has loaded.
	 */
	$(function() {

		// Load the required script files. Only the plugin's own entry scripts can
		// be requested through data-script. 3.5.4 security fix.
		const allowedScripts = [
			'checkout',
			'forgot-password',
			'listing-form',
			'login-form',
			'map',
			'password-reset',
			'register-form',
			'search-form',
			'single-listing',
			'user-account'
		];

		document.querySelectorAll( '.acadp-require-js' ).forEach(( el ) => {
			const script = el.dataset.script;			
			if ( allowedScripts.indexOf( script ) === -1 ) {
				return;
			}

			ACADPLoadScript( acadp.plugin_url + 'public/assets/js/' + script + '.js' );			
		});
		
		if ( document.querySelector( 'acadp-dropdown-terms' ) !== null ) {
			ACADPLoadScript( acadp.plugin_url + 'public/assets/js/select.js', 'module' );
		}

		if ( typeof acadp_blocks !== 'undefined' ) { // Is a block editor?
			ACADPLoadScript( acadp.plugin_url + 'public/assets/js/map.js' );
		}

		// Cookie Consent.
		if ( acadp.show_cookie_consent ) {
			document.querySelectorAll( '.acadp-button-cookie-consent' ).forEach(( buttonEl ) => {
				buttonEl.addEventListener( 'click', ( event ) => {					
					$( buttonEl ).find( 'svg' ).addClass( 'acadp-animate-spin' );
					buttonEl.disabled = true;
					
					let data = {
						'action': 'acadp_set_cookie',
						'security': acadp.ajax_nonce
					}
		
					$.post( 
						acadp.ajax_url, 
						data, 
						function( response ) {
							if ( ! response.success ) {
								return false;
							}

							acadp.show_cookie_consent = false;

							document.querySelectorAll( '.acadp-cookie-consent' ).forEach(( cookieEl ) => {
								cookieEl.remove();
							});

							document.dispatchEvent( new CustomEvent( 'acadp.cookie.consent' ) );	
						}
					);
				});
			});
		}

		// Modal
		document.querySelectorAll( '.acadp-button-modal' ).forEach(( buttonEl ) => {
			const modal = buttonEl.getAttribute( 'data-target' );

			let backdropEl = document.createElement( 'div' );
			backdropEl.id = 'acadp-backdrop';
			backdropEl.className = 'acadp';
			backdropEl.innerHTML = '<div class="acadp-modal-backdrop"></div>';

			buttonEl.addEventListener( 'click', () => {		
				// find() treats data-target only as a selector; $() would parse an
				// HTML string. A value that is not a valid selector, or matches no
				// modal, opens nothing. 3.5.4 security fix.
				let $modalEl;

				try {
					$modalEl = $( document ).find( modal );
				} catch ( error ) {
					return;
				}

				if ( ! $modalEl.length ) {
					return;
				}

				document.body.appendChild( backdropEl );
				$modalEl.addClass( 'open' );
			});
		});

		document.querySelectorAll( '.acadp-modal .acadp-button-close' ).forEach(( buttonEl ) => {
			buttonEl.addEventListener( 'click', () => {	
				$( '#acadp-backdrop' ).remove();
				$( '.acadp-modal.open' ).removeClass( 'open' );
			});
		});

	});

})( jQuery );

// Load reCAPTCHA explicitly.
function acadp_on_recaptcha_load() {
	if ( ! acadp.recaptcha_site_key ) {	
		return false;
	}
	
	window.isACADPReCaptchaLoaded = true;
	document.dispatchEvent( new CustomEvent( 'acadp.recaptcha.loaded' ) );
}

/**
 * Get a reCAPTCHA v3 token for a form, at the moment it is submitted.
 *
 * Tokens expire after two minutes and can be verified only once, so request a
 * new one for every submission. The action is "acadp_" + the form name, which
 * is what the server expects.
 *
 * Resolves with the token. Rejects when the reCAPTCHA script is not loaded,
 * when Google cannot issue a token (for example, a v2 key used as a v3 key),
 * or when no answer arrives within 15 seconds.
 */
function ACADPGetReCaptchaToken( form ) {
	return new Promise(( resolve, reject ) => {
		if ( ! acadp.recaptcha_site_key || typeof grecaptcha === 'undefined' || typeof grecaptcha.execute !== 'function' ) {
			reject( new Error( 'reCAPTCHA is not loaded.' ) );
			return;
		}

		const timer = setTimeout(() => {
			reject( new Error( 'reCAPTCHA did not respond.' ) );
		}, 15000 );

		const done = ( callback, value ) => {
			clearTimeout( timer );
			callback( value );
		};

		grecaptcha.ready(() => {
			try {
				grecaptcha.execute( acadp.recaptcha_site_key, { action: 'acadp_' + form } ).then(( token ) => {
					if ( token ) {
						done( resolve, token );
					} else {
						done( reject, new Error( 'reCAPTCHA returned an empty token.' ) );
					}
				}, ( error ) => {
					done( reject, error );
				});
			} catch ( error ) {
				done( reject, error );
			}
		});
	});
}
