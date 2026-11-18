import Vue from 'vue'
import Router from 'vue-router'
import {auth} from './auth'

// the pages are loaded when they are visited
const Page404 = () => import('@/404')
const Login = () => import('@/views/Login')
const ResetPassword = () => import('@/views/ResetPassword')
const Signup = () => import('@/views/Signup')
const ActivateAccount = () => import('@/views/ActivateAccount')
const UserAccount = () => import('@/views/UserAccount')
const AdminGroups = () => import('@/views/AdminGroups')
const AdminUsers = () => import('@/views/AdminUsers')
const AdminAddUser = () => import('@/views/AdminAddUser')
const AdminExperiments = () => import('@/views/AdminExperiments')
const AdminStatistics = () => import('@/views/AdminStatistics')
const Resources = () => import('@/views/Resources')
const Monitoring = () => import('@/views/Monitoring')
const MonitoringList = () => import('@/components/MonitoringList')
const Firmware = () => import('@/views/Firmware')
const FirmwareList = () => import('@/components/FirmwareList')
const NewExperiment = () => import('@/views/NewExperiment')
const ExperimentDetails = () => import('@/views/ExperimentDetails')
const Dashboard = () => import('@/views/Dashboard')
const Status = () => import('@/views/Status')

Vue.use(Router)

const router = new Router({
  base: import.meta.env.BASE_URL,
  mode: 'history',
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/drawgantt', name: 'drawgantt', component: Status, props: {showData: 'activity'} },
    { path: '/signup', name: 'signup', component: Signup },
    { path: '/reset', name: 'reset', component: ResetPassword },
    { path: '/login', name: 'login', component: Login },
    { path: '/activate', name: 'activate', component: ActivateAccount },
    { path: '/dashboard', name: 'dashboard', component: Dashboard, meta: { requiresAuth: true } },
    { path: '/status', name: 'status', component: Status, meta: { requiresAuth: true } },
    { path: '/status/activity', name: 'activity', component: Status, props: {showData: 'activity'} },
    { path: '/experiment', name: 'experiment', component: NewExperiment, meta: { requiresAuth: true } },
    { path: '/resources',
      name: 'resources',
      redirect: { name: 'listMonitoring' },
      component: Resources,
      meta: { requiresAuth: true },
      children: [
        { path: 'monitoring', name: 'listMonitoring', component: MonitoringList, meta: { requiresAuth: true } },
        { path: 'monitoring_new', name: 'newMonitoring', component: Monitoring, meta: { requiresAuth: true } },
        { path: 'monitoring/:name', name: 'monitoring', component: Monitoring, props: true, meta: { requiresAuth: true } },
        { path: 'firmware', name: 'listFirmware', component: FirmwareList, meta: { requiresAuth: true } },
        { path: 'firmware_new', name: 'newFirmware', component: Firmware, meta: { requiresAuth: true } },
        { path: 'firmware/:name', name: 'firmware', component: Firmware, props: true, meta: { requiresAuth: true } },
      ],
    },
    { path: '/account', name: 'account', component: UserAccount, meta: { requiresAuth: true } },
    { path: '/groups', name: 'groups', component: AdminGroups, meta: { requiresAdmin: true } },
    { path: '/users', name: 'users', component: AdminUsers, meta: { requiresAdmin: true } },
    { path: '/users/add', name: 'addUsers', component: AdminAddUser, meta: { requiresAdmin: true } },
    { path: '/users/:username/experiments', name: 'userExperiments', component: AdminExperiments, props: true, meta: { requiresAdmin: true } },
    { path: '/experiments', name: 'allExperiments', component: AdminExperiments, props: {username: ''}, meta: { requiresAdmin: true } },
    { path: '/statistics', name: 'statistics', component: AdminStatistics, meta: { requiresAdmin: true } },
    { path: '/experiments/:id', name: 'experimentDetails', component: ExperimentDetails, props: true, meta: { requiresAuth: true } },
    { path: '*', component: Page404 },
  ],
})

router.beforeEach((to, from, next) => {
  // redirect to login page when appropriate, then back to the page asked
  // with its query (the nodes of a new experiment)
  if (to.meta.requiresAuth && !auth.loggedIn) {
    next({name: 'login', query: { next: to.fullPath }})
  } else if (to.meta.requiresAdmin && !(auth.isAdmin && auth.loggedIn)) {
    next({name: 'login', query: { next: to.fullPath }})
  } else {
    next()
  }
})

export default router
