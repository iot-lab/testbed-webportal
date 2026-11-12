import 'bootstrap'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'font-awesome/css/font-awesome.min.css'
// the comboboxes of the forms of several pages, each loaded when visited
import 'vue-multiselect/dist/vue-multiselect.min.css'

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

/* eslint-disable no-new */
new Vue({
  router,
  render: h => h(App),
}).$mount('#app')
