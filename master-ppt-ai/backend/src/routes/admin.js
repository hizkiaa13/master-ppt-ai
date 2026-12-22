const express = require('express');
const router = express.Router();
const { adminAuthMiddleware } = require('../middleware/adminAuth');
const {
  checkDatabaseHealth,
  checkAiHealth,
  getAdminStats,
  getAdminUsers,
  getAdminContent,
  exportAdminContentCsv,
  getAdminContentDetail,
  getAdminAccessLogs,
} = require('../controllers/adminController');

// Enforce admin JWT + DB role check + audit logging on all /api/admin/* endpoints
router.use(adminAuthMiddleware);

router.get('/health/database', (req, res) => checkDatabaseHealth(req, res));
router.get('/health/ai', (req, res) => checkAiHealth(req, res));
router.get('/stats', (req, res) => getAdminStats(req, res));
router.get('/users', (req, res) => getAdminUsers(req, res));
router.get('/content', (req, res) => getAdminContent(req, res));
router.get('/content/export', (req, res) => exportAdminContentCsv(req, res));
router.get('/content/:type/:id', (req, res) => getAdminContentDetail(req, res));
router.get('/logs', (req, res) => getAdminAccessLogs(req, res));

module.exports = router;
