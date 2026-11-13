import './jquery-global'
import 'bootstrap'
import 'bootstrap/dist/css/bootstrap.min.css'
// Font Awesome 7, and its names of the icons of Font Awesome 4
import '@fortawesome/fontawesome-free/css/all.min.css'
import '@fortawesome/fontawesome-free/css/v4-shims.min.css'
// the comboboxes of the forms of several pages, each loaded when visited
import 'vue-multiselect/dist/vue-multiselect.min.css'
// dark mode of what Bootstrap does not adapt, after the styles it overrides
import '@/assets/color-modes.css'

import Vue from 'vue'
import VeeValidate from 'vee-validate'
import Notifications from 'vue-notification'
import velocity from 'velocity-animate'
import App from './App'
import router from './router'
import {iotlab} from './rest'
import './filters'
import './directives'

Vue.use(VeeValidate)
Vue.use(Notifications, {velocity})

Vue.config.productionTip = false

window.iotlab = iotlab

new Vue({
  router,
  render: h => h(App),
}).$mount('#app')
