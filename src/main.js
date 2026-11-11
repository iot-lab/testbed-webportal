import 'bootstrap'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'font-awesome/css/font-awesome.min.css'

import Vue from 'vue'
import VeeValidate from 'vee-validate'
import Notifications from 'vue-notification'
import velocity from 'velocity-animate'
import App from './App'
import router from './router'
import {iotlab} from './rest'
import './filters'
import './directives'

import { map3d } from '@/assets/map3d/map3d'

Vue.use(VeeValidate)
Vue.use(Notifications, {velocity})

Vue.config.productionTip = false

window.iotlab = iotlab
window.map3d = map3d

/* eslint-disable no-new */
new Vue({
  router,
  render: h => h(App),
}).$mount('#app')
