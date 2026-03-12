import Vue from 'vue'
import router from './router'
import App from './App'
import * as echarts from 'echarts'
import axios from 'axios'

// 挂载全局依赖
Vue.prototype.$echarts = echarts
Vue.prototype.$axios = axios

Vue.config.productionTip = false

new Vue({
  el: '#app',
  router,
  components: { App },
  template: '<App/>'
})