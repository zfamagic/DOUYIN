const mysql = require('mysql2/promise');

// ########## 请替换为你的MySQL配置 ##########
const dbConfig = {
  host: 'localhost',
  user: 'root',                // 你的MySQL用户名（默认root）
  password: '123456',    // 你重置后的MySQL密码（必填）
  database: 'douyin_analytics',// 数据库名（已创建）
  waitForConnections: true,
  connectionLimit: 10,         // 最大连接数
  queueLimit: 0,
  connectTimeout: 10000,       // 连接超时10秒
  charset: 'utf8mb4'           // 支持特殊字符（如分类中的空格）
};

const pool = mysql.createPool(dbConfig);

// 启动时测试数据库连接（失败直接退出，避免接口报错）
async function testDbConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ 数据库连接成功！');
    connection.release(); // 释放连接回连接池
  } catch (err) {
    console.error('❌ 数据库连接失败：', err.message);
    process.exit(1); // 连接失败退出后端
  }
}

// 初始化时执行连接测试
testDbConnection();

module.exports = pool;