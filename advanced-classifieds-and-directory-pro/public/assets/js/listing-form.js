'use strict';

(function( $ ) {	

	/**
     * Init reCaptcha.
	 */
	const initReCaptcha = () => {
		if ( document.querySelector( '#acadp-form-control-recaptcha' ) !== null ) {
			// reCAPTCHA v3 has no widget to render. The token is fetched on submit.
			if ( acadp.recaptcha_listing > 0 && acadp.recaptcha_type !== 'v3' ) {
				acadp.recaptchas['listing'] = grecaptcha.render( 'acadp-form-control-recaptcha', {
					'sitekey': acadp.recaptcha_site_key
				});
			}
		} else {
			acadp.recaptcha_listing = 0;
		}
	}

	/**
	 * Is reCAPTCHA v3 protecting this form? The reCAPTCHA container is printed on
	 * new listing forms only, which are also the only ones the server checks.
	 */
	const isReCaptchaV3 = () => {
		return acadp.recaptcha_listing > 0 && acadp.recaptcha_type === 'v3' && document.querySelector( '#acadp-form-control-recaptcha' ) !== null;
	}

	/**
	 * reCAPTCHA v3: the submit button that submitted the form.
	 *
	 * event.submitter where the browser supports it. Otherwise the submit button
	 * that was last clicked, and failing that the form's first submit button, which
	 * is the one browsers use when Enter is pressed in a field.
	 */
	const getReCaptchaSubmitter = ( event, formEl, clickedEl ) => {
		if ( event.submitter ) {
			return event.submitter;
		}

		if ( clickedEl ) {
			return clickedEl;
		}

		return formEl.querySelector( 'input[type="submit"], button[type="submit"], button:not([type])' );
	}

	/**
	 * Add a hidden field that carries a value the browser would otherwise post.
	 */
	const addReCaptchaHiddenField = ( formEl, name, value ) => {
		const inputEl = document.createElement( 'input' );

		inputEl.type = 'hidden';
		inputEl.className = 'acadp-recaptcha-hidden-field';
		inputEl.name = name;
		inputEl.value = value;

		formEl.appendChild( inputEl );
	}

	/**
	 * reCAPTCHA v3: get a token, then submit the form.
	 *
	 * The form is submitted from code, which does not post the clicked button. Its
	 * name and value are copied into a hidden field, so "Save Draft" still saves a
	 * draft. HTMLFormElement.prototype.submit is used because a field named "submit"
	 * would hide the form's own submit() method.
	 */
	const submitWithReCaptchaV3 = ( formEl, submitterEl, onFailure ) => {
		const $errorEl = $( '#acadp-form-error-recaptcha' );
		$errorEl.html( '' ).prop( 'hidden', true );

		ACADPGetReCaptchaToken( 'listing' ).then(( token ) => {
			// Fields from an earlier, failed attempt.
			formEl.querySelectorAll( '.acadp-recaptcha-hidden-field' ).forEach(( el ) => {
				el.remove();
			});

			addReCaptchaHiddenField( formEl, 'g-recaptcha-response', token );

			if ( submitterEl && submitterEl.name ) {
				addReCaptchaHiddenField( formEl, submitterEl.name, submitterEl.value );
			}

			HTMLFormElement.prototype.submit.call( formEl );
		}).catch(() => {
			$errorEl.html( acadp.i18n.recaptcha_failed ).prop( 'hidden', false );

			$( 'html, body' ).animate({
				scrollTop: $errorEl.offset().top - 50
			}, 500 );

			onFailure();
		});
	}

	/**
	 * Init Datetime Picker.
	 */
	const initDatetimePicker = ( el ) => {
		if ( typeof flatpickr === undefined ) {
			return false;
		}

		flatpickr.l10ns.default.rangeSeparator = ' ' + acadp.i18n.search_form_daterange_separator + ' ';

		let config = {
			allowInput: true
		}

		if ( el.classList.contains( 'acadp-has-daterange' ) ) {
			config.mode = 'range';
		}

		if ( el.classList.contains( 'acadp-form-control-datetime-picker' ) ) {
			config.enableTime    = true;				
			config.enableSeconds = true;
			config.time_24hr     = true;
		}

		flatpickr( el, config );
	}

	/**
	 * Init Range Slider.
	 */
	const initRangeSlider = ( el ) => {
		const rangeEl  = el.querySelector( '.acadp-range-input' );
		const bubbleEl = el.querySelector( '.acadp-range-value' );

		if ( rangeEl !== null && bubbleEl !== null ) {
			const min = parseInt( rangeEl.min );
			const max = parseInt( rangeEl.max );

			const updateRange = () => {
				let value = Number( ( rangeEl.value - min ) * 100 / ( max - min ) );
				let position = 10 - ( value * 0.2 );

				// Write the value as text, never as HTML. 3.5.4 security fix.
				const spanEl = document.createElement( 'span' );
				spanEl.textContent = rangeEl.value;

				bubbleEl.textContent = '';
				bubbleEl.appendChild( spanEl );
				bubbleEl.style.left = 'calc(' + value + '% + (' + position + 'px))';
			}

			rangeEl.addEventListener( 'input', updateRange );
			updateRange();
		}
	}

	/**
	 * Check if the user has permission to upload images.
     *
	 * @return {boolean} True if can upload images, false if not.
	 */
	const canUploadImage = () => {		
		const limit = maxImagesCount();
		const uploaded = numImagesUploaded();	
		
		if ( ( limit > 0 && uploaded >= limit ) || $( '#acadp-images-upload-status' ).hasClass( 'is-uploading' ) ) {
			return false;
		}
		
		return true;		
	}
	
	/**
	 * Get the maximum number of images the user can upload per listing.
     *
	 * @return {number} Number of images.
	 */
	const maxImagesCount = () => {		
		let limit = $( '#acadp-button-upload-image' ).data( 'limit' );

		if ( typeof limit !== undefined && limit !== false ) {
  			limit = parseInt( limit );
		} else {
			limit = parseInt( acadp.maximum_images_per_listing );
		}
		
		return limit;		
	}
	
	/**
	 * Get the number of images the user has uploaded to the current listing.
     *
	 *  @return {number} Number of images.
	 */
	const numImagesUploaded = () => {
		return document.querySelectorAll( '.acadp-image-field' ).length;		
	}
	
	/**
	 *  Enable or disable image upload button
	 */
	const toggleImageUploadBtn = () => {		
		$( '#acadp-button-upload-image' ).prop( 'disabled', ! canUploadImage() );			
	}	

	/**
	 *  Make images sortable.
	 */
	const sortImages = () => {		
		if ( ! $.fn.sortable ) {
			return false;
		}

		const $el = $( '#acadp-images tbody' );

		if ( $el.hasClass( 'ui-sortable' ) ) {
			$el.sortable( 'destroy' );
		}
		
		$el.sortable({ handle: '.acadp-handle' });		
		$el.disableSelection();
	}

	/**
	 *  Enable or disable submit button
	 */
	const disableSubmitBtn = ( bool ) => {	
		const formEl = document.querySelector( '#acadp-listing-form' );
		formEl.querySelectorAll( '.acadp-button-group .acadp-button' ).forEach(( el ) => {
			el.disabled = bool;
		});			
	}
	
	/**
	 * Called when the page has loaded.
	 */
	$(function() {		

		const formEl = document.querySelector( '#acadp-listing-form' );
		
		if ( formEl !== null ) {
			// ReCaptcha
			if ( window.isACADPReCaptchaLoaded ) {
				initReCaptcha();			
			} else {
				document.addEventListener( 'acadp.recaptcha.loaded', initReCaptcha );
			}		
			
			// Init Datetime picker		
			formEl.querySelectorAll( '.acadp-form-control-date-picker' ).forEach(( el ) => {
				initDatetimePicker( el );
			});

			formEl.querySelectorAll( '.acadp-form-control-datetime-picker' ).forEach(( el ) => {
				initDatetimePicker( el );
			});

			// Init Range slider	
			formEl.querySelectorAll( '.acadp-form-control-range-slider' ).forEach(( el ) => {
				initRangeSlider( el );
			});		
			
			// Init Map
			if ( acadp.map_service === 'osm' ) {
				ACADPLoadScript( acadp.plugin_url + 'public/assets/js/openstreetmap.js' );
			} else {
				ACADPLoadScript( acadp.plugin_url + 'public/assets/js/googlemap.js' );
			}

			// reCAPTCHA v3: remember the submit button that was clicked, for browsers without event.submitter.
			let clickedSubmitEl = null;

			formEl.addEventListener( 'click', ( event ) => {
				const el = event.target.closest( 'button, input' );
				if ( el !== null && el.type === 'submit' ) {
					clickedSubmitEl = el;
				}
			});

			// Form Validation
			let formSubmitted = false;

			ACADPLoadScript( acadp.plugin_url + 'public/assets/js/validate.js' ).then(() => {
				ACADPInitForm( '#acadp-listing-form' );

				// Handle form submit validation via JS instead.
				formEl.addEventListener( 'submit', ( event ) => {
					// A click belongs to this submit only. Forget it, so a later Enter press does not reuse it.
					const clickedEl = clickedSubmitEl;
					clickedSubmitEl = null;

					if ( formSubmitted ) {
						// reCAPTCHA v3: a token is still being fetched, so stop this extra submit.
						if ( isReCaptchaV3() ) {
							event.preventDefault();
						}

						return false;
					}

					formSubmitted = true;
			
					// The isFormValid boolean respresents all inputs that can
					// be validated with the Constraint Validation API.
					let isFormValid = ACADPCheckValidity( formEl );
			
					// Fields that cannot be validated with the Constraint Validation API need
					// to be validated manually.
					$( '#acadp-form-error-image' ).prop( 'hidden', true );

					if ( acadp.is_image_required > 0 ) {
						const count = numImagesUploaded();			
						if ( count == 0 ) {
							$( '#acadp-panel-images' ).addClass( 'is-invalid' );
							isFormValid = false;
						}
					}
				
					let recaptchaResponse = null;
					if ( acadp.recaptcha_listing > 0 && acadp.recaptcha_type !== 'v3' ) {
						recaptchaResponse = grecaptcha.getResponse( acadp.recaptchas['listing'] );
			
						if ( recaptchaResponse.length == 0 ) {
							$( '#acadp-form-control-recaptcha' ).addClass( 'is-invalid' );			
							$( '#acadp-form-error-recaptcha' ).html( acadp.i18n.invalid_recaptcha ).prop( 'hidden', false );
			
							grecaptcha.reset( acadp.recaptchas['listing'] );		
							isFormValid = false;
						} else {
							$( '#acadp-form-control-recaptcha' ).removeClass( 'is-invalid' );			
							$( '#acadp-form-error-recaptcha' ).html( '' ).prop( 'hidden', true );
						}			
					}
			
					// Prevent form submission if any of the validation checks fail.
					if ( ! isFormValid ) {
						event.preventDefault();
						formSubmitted = false;
					} else if ( isReCaptchaV3() ) {
						// reCAPTCHA v3: hold the submit until a token arrives.
						event.preventDefault();

						submitWithReCaptchaV3( formEl, getReCaptchaSubmitter( event, formEl, clickedEl ), () => {
							formSubmitted = false;
						});
					}

					// Set the focus to the first invalid input.
					const firstInvalidInputEl = formEl.querySelector( '.is-invalid' );
					if ( firstInvalidInputEl !== null ) {
						$( 'html, body' ).animate({
							scrollTop: $( firstInvalidInputEl ).offset().top - 50
						}, 500 );
					}
				});
			});
			
			// Load custom fields.
			const categoryEl = formEl.querySelector( '#acadp-form-control-category' );
			const customFieldsEl = formEl.querySelector( '#acadp-custom-fields-listings' );

			if ( categoryEl !== null && customFieldsEl !== null ) {
				let eventName = 'change';
				if ( categoryEl.tagName.toLowerCase() == 'acadp-dropdown-terms' ) {
					eventName = 'acadp.terms.change';
				}

				categoryEl.addEventListener( eventName, ( event ) => {					
					let fields = {};

					customFieldsEl.innerHTML = '<div class="acadp-spinner"></div>';
					disableSubmitBtn( true );

					// Build fields input from cache.
					let cached = customFieldsEl.getAttribute( 'data-cache' );

					if ( cached ) {
						cached = JSON.parse( cached );
					}

					for ( const key in cached ) {
						if ( cached.hasOwnProperty( key ) ) {
							fields[ key ] = cached[ key ];
						}
					}
				
					// Build fields input from current visible form fields.
					const current = $( formEl ).serializeArray();

					$.each( current, function() {
						if ( this.name.indexOf( 'acadp_fields' ) !== -1 ) {
							fields[ this.name ] = this.value;
						}
					});

					// Cache the new fields data.
					customFieldsEl.setAttribute( 'data-cache', JSON.stringify( fields ) );

					// Build query input from the fields object.
					let query = [];

					for ( const key in fields ) {
						if ( fields.hasOwnProperty( key ) ) {
							query.push( encodeURIComponent( key ) + '=' + encodeURIComponent( fields[ key ] ) );
						}
					}

					query = query.join( '&' );				
					
					let data = {
						'action': 'acadp_public_custom_fields_listings',
						'post_id': customFieldsEl.dataset.post_id,
						'terms': event.target.value,
						'cached_meta': query,
						'security': acadp.ajax_nonce
					}
					
					$.post( acadp.ajax_url, data, function( response ) {
						customFieldsEl.innerHTML = response;

						customFieldsEl.querySelectorAll( '.acadp-form-control-date-picker' ).forEach(( el ) => {
							initDatetimePicker( el );
						});

						customFieldsEl.querySelectorAll( '.acadp-form-control-datetime-picker' ).forEach(( el ) => {
							initDatetimePicker( el );
						});

						customFieldsEl.querySelectorAll( '.acadp-form-control-range-slider' ).forEach(( el ) => {
							initRangeSlider( el );
						});
						
						disableSubmitBtn( false );
					});			
				});	
			}

			// Trigger the file uploader when "Upload Image" button is clicked.
			$( '#acadp-button-upload-image' ).on( 'click', ( event ) => { 
				if ( ! canUploadImage() ) {
					return false;
				}

				$( '#acadp-form-control-image' ).trigger( 'click' );
			});
			
			// Upload image.
			$( '#acadp-form-control-image' ).on( 'change', ( event ) => {			
				const selected = event.target.files.length;
				if ( ! selected ) {
					return false;
				}			
				
				const limit = maxImagesCount();
				const uploaded = numImagesUploaded();
				const remaining = limit - uploaded;

				if ( limit > 0 && selected > remaining ) {
					alert( acadp.i18n.alert_upload_limit.replace( /%d/gi, remaining ) );
					return false;
				}

				const $imagesContainerEl = $( '#acadp-panel-images' );
				const $uploadButtonEl = $( '#acadp-button-upload-image' );
				const $errorEl = $( '#acadp-form-error-image' );				

				$errorEl.html( '' ).prop( 'hidden', true );
				$imagesContainerEl.removeClass( 'is-invalid' ).addClass( 'is-uploading' );
				$uploadButtonEl.prepend( '<div class="acadp-spinner"></div>' ).prop( 'disabled', true );				
				
				disableSubmitBtn( true );
								
				let options = {
					dataType: 'json',
					url: acadp.ajax_url,
					success: function( json, statusText, xhr, $form ) {
						// Do extra stuff after submit.
						$imagesContainerEl.removeClass( 'is-uploading' );
						$uploadButtonEl.find( '.acadp-spinner' ).remove();
						
						$.each( json, function( key, value ) {							
							if ( value['error'] ) {
								$errorEl.html( value['message'] ).prop( 'hidden', false );
							} else {
								let html = '<tr class="acadp-image-row acadp-border-0 acadp-border-b acadp-bg-white">' + 
									'<td class="acadp-handle acadp-border-0 acadp-cursor-pointer acadp-p-2 acadp-w-[20px] acadp-align-middle acadp-text-center md:acadp-p-3">' + 
										'<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" width="20px" height="20px" stroke-width="1.5" stroke="currentColor" class="acadp-inline-block acadp-flex-shrink-0">' + 
											'<path stroke-linecap="round" stroke-linejoin="round" d="M8.25 15L12 18.75 15.75 15m-7.5-6L12 5.25 15.75 9" />' + 
										'</svg>' +          	
									'</td>' + 
									'<td class="acadp-image acadp-border-0 acadp-p-2 acadp-w-[100px] acadp-align-middle acadp-text-center md:acadp-p-3">' + 
										'<img src="' + value['url'] + '" class="acadp-inline-block acadp-w-full" alt="" />' + 
										'<input type="hidden" name="images[]" class="acadp-image-field" value="' + value['id'] + '" />' + 
									'</td>' + 
									'<td class="acadp-border-0 acadp-p-2 acadp-align-middle md:acadp-p-3">' + 
										'<div class="acadp-image-url acadp-font-medium">' + value['url'].split(/[\\/]/).pop() + '</div>' + 
										'<a href="javascript:void(0);" class="acadp-delete-image acadp-underline" data-attachment_id="' + value['id'] + '">' + acadp.i18n.button_label_delete + '</a>' + 
									'</td>' +                 
								'</tr>';

								$( '#acadp-images' ).append( html );
							}				
						});

						sortImages();
						toggleImageUploadBtn();
						disableSubmitBtn( false );
					},
					error: function( data ) {
						$imagesContainerEl.removeClass( 'is-uploading' );
						$uploadButtonEl.find( '.acadp-spinner' ).remove();

						toggleImageUploadBtn();
						disableSubmitBtn( false );
					}
				}

				// Submit form using 'ajaxSubmit'.
				$( '#acadp-form-upload' ).ajaxSubmit( options );										 
			});	

			// Make images sortable.
			sortImages();
			
			// Delete the selected image.	
			$( formEl ).on( 'click', 'a.acadp-delete-image', ( event ) => {														 
				event.preventDefault();
									
				const el = event.target;
				const customFieldsEl = formEl.querySelector( '#acadp-custom-fields-listings' );
				
				let data = {
					'action': 'acadp_public_delete_attachment_listings',
					'attachment_id': el.getAttribute( 'data-attachment_id' ),
					'security': acadp.ajax_nonce
				};

				if ( customFieldsEl !== null ) {
					data.post_id = customFieldsEl.dataset.post_id;
				}
				
				$.post( acadp.ajax_url, data, function( response ) {
					el.closest( 'tr' ).remove();
					$( '#acadp-form-control-image' ).val( '' );

					toggleImageUploadBtn();
				});			
			});	
		}	

	});

})( jQuery );
