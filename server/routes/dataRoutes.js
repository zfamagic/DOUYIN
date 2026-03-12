const express = require('express');
const router = express.Router();
const pool = require('../config/db');

// 1. 获取所有视频分类（核心接口）
router.get('/categories', async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query('SELECT DISTINCT video_topic FROM dy_action');
    const categories = rows.map(row => row.video_topic);
    res.json(categories);
    console.log('✅ categories接口：返回', categories.length, '个分类');
  } catch (err) {
    console.error('❌ categories接口失败：', err.message);
    console.error('错误堆栈：', err.stack);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release(); // 确保释放连接
  }
});

// 2. 分类热度分析
router.get('/category-popularity', async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query(
      'SELECT video_topic, COUNT(*) as view_count FROM dy_action GROUP BY video_topic ORDER BY view_count DESC LIMIT 10'
    );
    res.json(rows);
    console.log('✅ category-popularity接口：返回10条热度数据');
  } catch (err) {
    console.error('❌ category-popularity接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// 3. 点赞和转发统计
router.get('/like-relay', async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query(
      `SELECT video_topic, 
              SUM(is_like) as like_count, 
              SUM(is_forward) as relay_count 
       FROM dy_action 
       GROUP BY video_topic 
       ORDER BY like_count DESC 
       LIMIT 10`
    );
    res.json(rows);
  } catch (err) {
    console.error('❌ like-relay接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// 4. 每日活跃度分析
router.get('/daily-activity', async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query(
      `SELECT FROM_UNIXTIME(timestamp, '%Y-%m-%d') as date, 
              COUNT(DISTINCT user_id) as active_users,
              COUNT(*) as total_views
       FROM dy_action 
       GROUP BY FROM_UNIXTIME(timestamp, '%Y-%m-%d')
       ORDER BY date`
    );
    res.json(rows);
  } catch (err) {
    console.error('❌ daily-activity接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// 5. 用户行为分析（核心修复：确保like_rate是有效数字）
router.get('/user-behavior', async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query(
      `SELECT user_id,
              COUNT(*) as total_views,
              SUM(is_like) as like_count,
              SUM(is_forward) as relay_count,
              -- 修复：分母为0时返回0，避免NaN/NULL
              CASE WHEN COUNT(*) = 0 THEN 0 
                   ELSE (SUM(is_like)/COUNT(*))*100 
              END as like_rate
       FROM dy_action
       GROUP BY user_id
       HAVING total_views > 10
       ORDER BY total_views DESC
       LIMIT 20`
    );
    res.json(rows);
  } catch (err) {
    console.error('❌ user-behavior接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// 6. 按分类筛选数据
router.get('/by-category', async (req, res) => {
  const { category } = req.query;
  if (!category) return res.status(400).json({ error: '分类参数缺失' });

  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query(
      `SELECT FROM_UNIXTIME(timestamp, '%Y-%m-%d') as date,
              COUNT(*) as views,
              SUM(is_like) as likes,
              SUM(is_forward) as relays
       FROM dy_action
       WHERE video_topic = ?
       GROUP BY FROM_UNIXTIME(timestamp, '%Y-%m-%d')
       ORDER BY date`,
      [category]
    );
    res.json(rows);
  } catch (err) {
    console.error('❌ by-category接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// 7. 热门推荐分类
router.get('/recommendations/popular', async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query(
      `SELECT video_topic,
              COUNT(*) as view_count,
              SUM(is_like) as like_count,
              SUM(is_forward) as relay_count,
              (SUM(is_like) + SUM(is_forward)) / COUNT(*) as interaction_rate
       FROM dy_action
       GROUP BY video_topic
       HAVING view_count > 10
       ORDER BY interaction_rate DESC, view_count DESC
       LIMIT 8`
    );
    res.json(rows);
  } catch (err) {
    console.error('❌ popular推荐接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// 8. 相似分类推荐
router.get('/recommendations/similar', async (req, res) => {
  const { category } = req.query;
  if (!category) return res.status(400).json({ error: '分类参数缺失' });

  let connection;
  try {
    connection = await pool.getConnection();
    const [users] = await connection.query(
      `SELECT DISTINCT user_id 
       FROM dy_action 
       WHERE video_topic = ?`,
      [category]
    );
    const userIds = users.map(u => u.user_id);
    if (userIds.length === 0) return res.json([]);

    const [similarCategories] = await connection.query(
      `SELECT video_topic, COUNT(*) as view_count
       FROM dy_action
       WHERE user_id IN (?) AND video_topic != ?
       GROUP BY video_topic
       ORDER BY view_count DESC
       LIMIT 6`,
      [userIds, category]
    );
    res.json(similarCategories);
  } catch (err) {
    console.error('❌ similar推荐接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// 9. 用户个性化推荐
router.get('/recommendations/user', async (req, res) => {
  const { userId } = req.query;
  if (!userId) return res.status(400).json({ error: '用户ID参数缺失' });

  let connection;
  try {
    connection = await pool.getConnection();
    const [userCategories] = await connection.query(
      `SELECT video_topic, 
              COUNT(*) as view_count,
              SUM(is_like) as like_count,
              (SUM(is_like)/COUNT(*)) as like_rate
       FROM dy_action
       WHERE user_id = ?
       GROUP BY video_topic
       HAVING view_count > 3
       ORDER BY like_rate DESC, view_count DESC
       LIMIT 3`,
      [userId]
    );

    if (userCategories.length === 0) {
      const [popular] = await connection.query(
        `SELECT video_topic, COUNT(*) as view_count
         FROM dy_action
         GROUP BY video_topic
         ORDER BY view_count DESC
         LIMIT 6`
      );
      return res.json(popular);
    }

    const categoryIds = userCategories.map(t => t.video_topic);
    const [recommendations] = await connection.query(
      `SELECT t.video_topic, COUNT(*) as view_count
       FROM dy_action t
       WHERE t.video_topic NOT IN (?)
       AND EXISTS (
         SELECT 1 FROM dy_action u
         WHERE u.user_id = ?
         AND u.video_topic IN (?)
         AND u.user_id = t.user_id
       )
       GROUP BY t.video_topic
       ORDER BY view_count DESC
       LIMIT 6`,
      [categoryIds, userId, categoryIds]
    );
    res.json(recommendations);
  } catch (err) {
    console.error('❌ user推荐接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// 10. 获取活跃用户列表
router.get('/active-users', async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query(
      `SELECT user_id, COUNT(*) as view_count
       FROM dy_action
       GROUP BY user_id
       ORDER BY view_count DESC
       LIMIT 20`
    );
    res.json(rows);
  } catch (err) {
    console.error('❌ active-users接口失败：', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;