// jQuery as window.jQuery, for the plugins of Bootstrap 5: Bootstrap adds
// them to it when it loads, so src/main.js imports this module before it.
// The components keep calling $(el).modal(), .tooltip(), .popover(), .tab()
import jQuery from 'jquery'

window.jQuery = jQuery

export default jQuery
