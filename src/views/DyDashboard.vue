<template>
  <div class="dashboard-container">
    <!-- 侧边栏 -->
    <aside class="sidebar">
      <div class="sidebar-header">
        <h2>抖音数据分析</h2>
      </div>
      <div class="sidebar-menu">
        <div 
          class="menu-item" 
          :class="{ active: selectedChart === 'category-popularity' }"
          @click="selectChart('category-popularity')"
        >
          分类热度分析
        </div>
        <div 
          class="menu-item" 
          :class="{ active: selectedChart === 'like-relay' }"
          @click="selectChart('like-relay')"
        >
          点赞转发统计
        </div>
        <div 
          class="menu-item" 
          :class="{ active: selectedChart === 'daily-activity' }"
          @click="selectChart('daily-activity')"
        >
          每日活跃度趋势
        </div>
        <div 
          class="menu-item" 
          :class="{ active: selectedChart === 'user-behavior' }"
          @click="selectChart('user-behavior')"
        >
          用户行为分析
        </div>
        
        <div class="filter-section">
          <h3>按分类筛选</h3>
          <select v-model="selectedCategory" @change="handleCategoryChange">
            <option value="">选择分类</option>
            <option v-for="category in categories" :key="category" :value="category">
              {{ category }}
            </option>
          </select>
        </div>
      </div>
    </aside>
    
    <!-- 主内容区 -->
    <main class="main-content">
      <div class="content-header">
        <h1>{{ getChartTitle() }}</h1>
        <div class="actions">
          <button @click="refreshData">刷新数据</button>
          <button @click="exportChart">导出图表</button>
        </div>
      </div>
      
      <div class="chart-container">
        <div ref="chart" class="chart"></div>
      </div>
      
      <div class="data-table" v-if="showTable">
        <h3>详细数据</h3>
        <table>
          <thead>
            <tr>
              <th v-for="(col, index) in tableColumns" :key="index">{{ col }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in tableData" :key="index">
              <td v-for="(col, colIndex) in Object.values(item)" :key="colIndex">
                {{ col }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 推荐内容区 -->
      <div class="recommendations-section">
        <div class="recommendations-header">
          <h2>视频分类推荐</h2>
          <div class="recommendation-tabs">
            <button 
              :class="{ active: currentRecommendationType === 'popular' }"
              @click="switchRecommendation('popular')"
            >
              热门推荐
            </button>
            <button 
              :class="{ active: currentRecommendationType === 'similar' && selectedCategory }"
              @click="selectedCategory && loadSimilarRecommendations(selectedCategory)"
              :disabled="!selectedCategory"
            >
              相似分类
            </button>
            <button 
              :class="{ active: currentRecommendationType === 'user' }"
              @click="switchRecommendation('user')"
            >
              个性化推荐
            </button>
          </div>
        </div>
        
        <!-- 用户选择器（用于个性化推荐） -->
        <div class="user-selector" v-if="currentRecommendationType === 'user'">
          <label>选择用户：</label>
          <select v-model="selectedUserId" @change="handleUserChange">
            <option v-for="user in activeUsers" :key="user.user_id" :value="user.user_id">
              {{ user.user_id }} (观看{{ user.view_count }}次)
            </option>
          </select>
        </div>
        
        <!-- 推荐列表 -->
        <div class="recommendations-list">
          <div 
            class="recommendation-card" 
            v-for="(item, index) in getRecommendationData()" 
            :key="index"
            @click="viewCategoryDetail(item.video_topic)"
          >
            <div class="category-name">{{ item.video_topic }}</div>
            <div class="category-metrics">
              <span>观看：{{ item.view_count }}次</span>
              <span v-if="item.like_count">点赞：{{ item.like_count }}次</span>
              <span v-if="item.interaction_rate">互动率：{{ (item.interaction_rate * 100).toFixed(1) }}%</span>
            </div>
            <div class="view-detail">查看详情 →</div>
          </div>
          <div class="no-data" v-if="getRecommendationData().length === 0">
            暂无推荐数据
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script>
export default {
  name: 'DyDashboard',
  data() {
    return {
      selectedChart: 'category-popularity',
      chartInstance: null,
      chartData: null,
      categories: [],
      selectedCategory: '',
      tableData: [],
      tableColumns: [],
      // 推荐相关数据
      popularRecommendations: [],
      similarRecommendations: [],
      userRecommendations: [],
      activeUsers: [],
      selectedUserId: '',
      currentRecommendationType: 'popular'
    }
  },
  computed: {
    showTable() {
      return this.tableData && this.tableData.length > 0;
    },
    getRecommendationData() {
      return () => {
        switch (this.currentRecommendationType) {
          case 'popular':
            return this.popularRecommendations;
          case 'similar':
            return this.similarRecommendations;
          case 'user':
            return this.userRecommendations;
          default:
            return [];
        }
      };
    }
  },
  mounted() {
    // 初始化图表实例
    this.chartInstance = this.$echarts.init(this.$refs.chart);
    
    // 窗口大小变化时重绘图表
    window.addEventListener('resize', () => {
      this.chartInstance && this.chartInstance.resize();
    });
    
    // 加载初始数据
    this.loadCategories();
    this.loadChartData();
    this.loadPopularRecommendations();
    this.loadActiveUsers();
  },
  methods: {
    // 选择图表类型（添加：切换时先清空图表）
    selectChart(chartType) {
      this.selectedChart = chartType;
      this.selectedCategory = '';
      // 关键：切换图表前清空旧图表
      this.chartInstance && this.chartInstance.clear();
      this.loadChartData();
    },
    
    // 处理分类筛选变化（添加：筛选时先清空图表）
    handleCategoryChange() {
      // 关键：筛选分类前清空旧图表
      this.chartInstance && this.chartInstance.clear();
      if (this.selectedCategory) {
        this.loadCategoryData();
      } else {
        this.loadChartData();
      }
    },
    
    // 获取图表标题
    getChartTitle() {
      if (this.selectedCategory) {
        return `${this.selectedCategory} 分类数据分析`;
      }
      
      const titles = {
        'category-popularity': '分类热度分析',
        'like-relay': '点赞与转发统计',
        'daily-activity': '每日活跃度趋势',
        'user-behavior': '用户行为分析'
      };
      return titles[this.selectedChart] || '数据分析';
    },
    
    // 加载所有分类
    async loadCategories() {
      try {
        const response = await this.$axios.get('http://localhost:3001/api/data/categories');
        this.categories = response.data;
      } catch (error) {
        console.error('加载分类失败:', error);
      }
    },
    
    // 加载图表数据
    async loadChartData() {
      try {
        let response;
        switch (this.selectedChart) {
          case 'category-popularity':
            response = await this.$axios.get('http://localhost:3001/api/data/category-popularity');
            this.renderCategoryPopularity(response.data);
            break;
          case 'like-relay':
            response = await this.$axios.get('http://localhost:3001/api/data/like-relay');
            this.renderLikeRelay(response.data);
            break;
          case 'daily-activity':
            response = await this.$axios.get('http://localhost:3001/api/data/daily-activity');
            this.renderDailyActivity(response.data);
            break;
          case 'user-behavior':
            response = await this.$axios.get('http://localhost:3001/api/data/user-behavior');
            this.renderUserBehavior(response.data);
            break;
          default:
            break;
        }
      } catch (error) {
        console.error('加载图表数据失败:', error);
      }
    },
    
    // 加载特定分类数据
    async loadCategoryData() {
      try {
        const response = await this.$axios.get(
          `http://localhost:3001/api/data/by-category?category=${this.selectedCategory}`
        );
        this.renderCategoryDetail(response.data);
      } catch (error) {
        console.error('加载分类详情失败:', error);
      }
    },
    
    // 渲染分类热度图表（添加：渲染前清空）
    renderCategoryPopularity(data) {
      this.chartData = data;
      this.tableData = data;
      this.tableColumns = ['分类', '观看次数'];
      
      // 关键：清空旧图表
      this.chartInstance.clear();
      this.chartInstance.setOption({
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'value', name: '观看次数' },
        yAxis: { 
          type: 'category', 
          data: data.map(item => item.video_topic),
          axisLabel: { rotate: 30, interval: 0 }
        },
        series: [{
          data: data.map(item => item.view_count),
          type: 'bar',
          label: { show: true, position: 'right' },
          itemStyle: {
            color: new this.$echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: '#83a6ed' },
              { offset: 1, color: '#4575b4' }
            ])
          }
        }]
      });
    },
    
    // 渲染点赞转发图表（添加：渲染前清空）
    renderLikeRelay(data) {
      this.chartData = data;
      this.tableData = data;
      this.tableColumns = ['分类', '点赞数', '转发数'];
      
      // 关键：清空旧图表
      this.chartInstance.clear();
      this.chartInstance.setOption({
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { data: ['点赞数', '转发数'], top: 0 },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true, top: '15%' },
        xAxis: { 
          type: 'category', 
          data: data.map(item => item.video_topic),
          axisLabel: { rotate: 30, interval: 0 }
        },
        yAxis: { type: 'value', name: '数量' },
        series: [
          { name: '点赞数', data: data.map(item => item.like_count), type: 'bar', itemStyle: { color: '#2ecc71' } },
          { name: '转发数', data: data.map(item => item.relay_count), type: 'bar', itemStyle: { color: '#3498db' } }
        ]
      });
    },
    
    // 渲染每日活跃度图表（添加：渲染前清空）
    renderDailyActivity(data) {
      this.chartData = data;
      this.tableData = data;
      this.tableColumns = ['日期', '活跃用户数', '总观看量'];
      
      // 关键：清空旧图表
      this.chartInstance.clear();
      this.chartInstance.setOption({
        tooltip: { trigger: 'axis' },
        legend: { data: ['活跃用户数', '总观看量'], top: 0 },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true, top: '15%' },
        xAxis: { type: 'category', boundaryGap: false, data: data.map(item => item.date) },
        yAxis: [
          { type: 'value', name: '用户数', min: 0 },
          { type: 'value', name: '观看量', min: 0, position: 'right', axisLine: { lineStyle: { color: '#e74c3c' } } }
        ],
        series: [
          { name: '活跃用户数', data: data.map(item => item.active_users), type: 'line', smooth: true, itemStyle: { color: '#3498db' }, lineStyle: { width: 3 } },
          { name: '总观看量', data: data.map(item => item.total_views), type: 'line', smooth: true, itemStyle: { color: '#e74c3c' }, lineStyle: { width: 3 }, yAxisIndex: 1 }
        ]
      });
    },
    
    // 渲染用户行为图表（添加：渲染前清空）
    renderUserBehavior(data) {
      this.chartData = data;
      // 修复：确保like_rate是数字后再调用toFixed
      this.tableData = data.map(item => ({
        ...item,
        like_rate: (Number(item.like_rate) || 0).toFixed(2) + '%'
      }));
      this.tableColumns = ['用户ID', '总观看量', '点赞数', '转发数', '点赞率(%)'];
      
      // 关键：清空旧图表
      this.chartInstance.clear();
      this.chartInstance.setOption({
        tooltip: { trigger: 'item' },
        legend: { orient: 'vertical', left: 10, data: ['总观看量', '点赞数', '转发数'] },
        series: [
          {
            name: '用户行为',
            type: 'pie',
            radius: ['40%', '70%'],
            avoidLabelOverlap: false,
            itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
            label: { show: false, position: 'center' },
            emphasis: { label: { show: true, fontSize: 16, fontWeight: 'bold' } },
            labelLine: { show: false },
            data: [
              { value: data.reduce((sum, item) => sum + item.total_views, 0), name: '总观看量' },
              { value: data.reduce((sum, item) => sum + item.like_count, 0), name: '点赞数' },
              { value: data.reduce((sum, item) => sum + item.relay_count, 0), name: '转发数' }
            ]
          }
        ]
      });
    },
    
    // 渲染特定分类详情（添加：渲染前清空）
    renderCategoryDetail(data) {
      this.chartData = data;
      this.tableData = data;
      this.tableColumns = ['日期', '观看量', '点赞数', '转发数'];
      
      // 关键：清空旧图表
      this.chartInstance.clear();
      this.chartInstance.setOption({
        tooltip: { trigger: 'axis' },
        legend: { data: ['观看量', '点赞数', '转发数'], top: 0 },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true, top: '15%' },
        xAxis: { type: 'category', boundaryGap: false, data: data.map(item => item.date) },
        yAxis: { type: 'value', name: '数量' },
        series: [
          { name: '观看量', data: data.map(item => item.views), type: 'line', stack: 'Total', smooth: true, itemStyle: { color: '#3498db' } },
          { name: '点赞数', data: data.map(item => item.likes), type: 'line', stack: 'Total', smooth: true, itemStyle: { color: '#2ecc71' } },
          { name: '转发数', data: data.map(item => item.relays), type: 'line', stack: 'Total', smooth: true, itemStyle: { color: '#e74c3c' } }
        ]
      });
    },
    
    // 刷新数据（添加：刷新前清空图表）
    refreshData() {
      // 关键：刷新数据前清空旧图表
      this.chartInstance && this.chartInstance.clear();
      if (this.selectedCategory) {
        this.loadCategoryData();
      } else {
        this.loadChartData();
      }
    },
    
    // 导出图表
    exportChart() {
      if (!this.chartInstance) return;
      
      const imgBase64 = this.chartInstance.getDataURL({
        type: 'png',
        pixelRatio: 2,
        backgroundColor: '#fff'
      });
      
      const link = document.createElement('a');
      link.download = `${this.getChartTitle()}.png`;
      link.href = imgBase64;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },

    // 推荐功能相关方法
    loadPopularRecommendations() {
      try {
        this.$axios.get('http://localhost:3001/api/data/recommendations/popular')
          .then(response => {
            this.popularRecommendations = response.data;
          });
      } catch (error) {
        console.error('加载热门推荐失败:', error);
      }
    },
    
    loadActiveUsers() {
      try {
        this.$axios.get('http://localhost:3001/api/data/active-users')
          .then(response => {
            this.activeUsers = response.data;
            if (response.data.length > 0) {
              this.selectedUserId = response.data[0].user_id;
              this.loadUserRecommendations();
            }
          });
      } catch (error) {
        console.error('加载活跃用户失败:', error);
      }
    },
    
    loadSimilarRecommendations(category) {
      try {
        this.$axios.get(
          `http://localhost:3001/api/data/recommendations/similar?category=${category}`
        ).then(response => {
          this.similarRecommendations = response.data;
          this.currentRecommendationType = 'similar';
        });
      } catch (error) {
        console.error('加载相似分类推荐失败:', error);
      }
    },
    
    loadUserRecommendations() {
      if (!this.selectedUserId) return;
      
      try {
        this.$axios.get(
          `http://localhost:3001/api/data/recommendations/user?userId=${this.selectedUserId}`
        ).then(response => {
          this.userRecommendations = response.data;
          this.currentRecommendationType = 'user';
        });
      } catch (error) {
        console.error('加载用户个性化推荐失败:', error);
      }
    },
    
    switchRecommendation(type) {
      this.currentRecommendationType = type;
      if (type === 'popular') {
        this.loadPopularRecommendations();
      } else if (type === 'user' && this.selectedUserId) {
        this.loadUserRecommendations();
      }
    },
    
    handleUserChange() {
      this.loadUserRecommendations();
    },
    
    viewCategoryDetail(category) {
      this.selectedCategory = category;
      // 关键：跳转分类详情前清空旧图表
      this.chartInstance && this.chartInstance.clear();
      this.loadCategoryData();
    }
  }
}
</script>

<style scoped>
.dashboard-container {
  display: flex;
  height: 100%;
  width: 100%;
}

.sidebar {
  width: 250px;
  background-color: #2c3e50;
  color: white;
  padding: 20px 0;
  box-shadow: 2px 0 5px rgba(0,0,0,0.1);
}

.sidebar-header {
  padding: 0 20px 20px;
  border-bottom: 1px solid rgba(255,255,255,0.1);
}

.sidebar-menu {
  padding-top: 20px;
}

.menu-item {
  padding: 12px 20px;
  cursor: pointer;
  transition: all 0.3s;
}

.menu-item:hover {
  background-color: #34495e;
}

.menu-item.active {
  background-color: #3498db;
  border-left: 4px solid #2980b9;
}

.filter-section {
  margin: 30px 20px 0;
  padding-top: 20px;
  border-top: 1px solid rgba(255,255,255,0.1);
}

.filter-section h3 {
  margin-bottom: 10px;
  font-size: 14px;
  color: #bdc3c7;
}

.filter-section select {
  width: 100%;
  padding: 8px;
  border-radius: 4px;
  border: none;
  background-color: #34495e;
  color: white;
}

.main-content {
  flex: 1;
  padding: 20px;
  background-color: #ecf0f1;
  overflow-y: auto;
}

.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.actions button {
  margin-left: 10px;
  padding: 8px 16px;
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.3s;
}

.actions button:hover {
  background-color: #2980b9;
}

.chart-container {
  background-color: white;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
  padding: 20px;
  margin-bottom: 20px;
}

.chart {
  width: 100%;
  height: 500px;
}

.data-table {
  background-color: white;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
  padding: 20px;
  overflow-x: auto;
  margin-bottom: 20px;
}

.data-table h3 {
  margin-bottom: 15px;
  color: #34495e;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th, td {
  padding: 12px 15px;
  text-align: left;
  border-bottom: 1px solid #ddd;
}

th {
  background-color: #f8f9fa;
  font-weight: bold;
}

tr:hover {
  background-color: #f5f5f5;
}

/* 推荐区域样式 */
.recommendations-section {
  background-color: white;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
  padding: 20px;
  margin-top: 20px;
}

.recommendations-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 1px solid #eee;
}

.recommendation-tabs {
  display: flex;
  gap: 10px;
}

.recommendation-tabs button {
  padding: 6px 12px;
  background-color: #f1f5f9;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s;
}

.recommendation-tabs button.active {
  background-color: #3498db;
  color: white;
}

.recommendation-tabs button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.user-selector {
  margin-bottom: 15px;
  padding: 10px;
  background-color: #f8fafc;
  border-radius: 4px;
}

.user-selector select {
  margin-left: 10px;
  padding: 5px;
  border-radius: 4px;
  border: 1px solid #ddd;
}

.recommendations-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 15px;
}

.recommendation-card {
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 15px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.recommendation-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

.category-name {
  font-weight: bold;
  margin-bottom: 10px;
  color: #2c3e50;
  font-size: 15px;
}

.category-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 13px;
  color: #64748b;
  margin-bottom: 10px;
}

.view-detail {
  font-size: 12px;
  color: #3498db;
  text-align: right;
  margin-top: 5px;
}

.no-data {
  grid-column: 1 / -1;
  text-align: center;
  padding: 30px;
  color: #94a3b8;
  background-color: #f8fafc;
  border-radius: 6px;
}
</style>