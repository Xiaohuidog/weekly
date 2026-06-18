const express = require('express');
const router = express.Router();
const statsController = require('../controllers/stats.controller');
const { authenticateToken, requireAdmin } = require('../middleware/auth.middleware');

router.get('/overview', authenticateToken, requireAdmin, statsController.getOverview);
router.get('/projects', authenticateToken, requireAdmin, statsController.getProjectStats);
router.get('/persons', authenticateToken, requireAdmin, statsController.getPersonStats);
router.get('/trend', authenticateToken, requireAdmin, statsController.getTrendStats);

module.exports = router;