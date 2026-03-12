import Vue from 'vue';
import VueRouter from 'vue-router';
// 只引入前端页面组件（你的仪表盘页面）
import DyDashboard from '../views/DyDashboard.vue';

// 注册路由插件
Vue.use(VueRouter);

// 前端路由规则（只配置页面路径和对应的组件，不涉及任何后端文件）
const routes = [
  {
    path: '/', // 网站根路径
    name: '抖音数据分析仪表盘', // 路由名称（可选）
    component: DyDashboard // 对应渲染的前端页面组件
  }
  // 如果有其他页面，可以在这里添加路由规则，例如：
  // {
  //   path: '/detail',
  //   name: '详情页',
  //   component: () => import('../views/DetailPage.vue') // 懒加载组件
  // }
];

// 创建路由实例
const router = new VueRouter({
  mode: 'hash', // 哈希模式（避免部署时的服务器配置问题）
  routes // 应用路由规则
});

export default router;