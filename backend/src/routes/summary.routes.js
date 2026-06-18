const express = require('express');
const router = express.Router();
const summaryController = require('../controllers/summary.controller');
const { authenticateToken, requireAdmin } = require('../middleware/auth.middleware');

router.get('/', authenticateToken, requireAdmin, summaryController.getSummary);
router.post('/save', authenticateToken, requireAdmin, summaryController.saveSummary);
router.post('/reset', authenticateToken, requireAdmin, summaryController.resetFinalContent);

module.exports = router;