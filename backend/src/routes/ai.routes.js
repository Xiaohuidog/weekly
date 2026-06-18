const express = require('express');
const router = express.Router();
const aiController = require('../controllers/ai.controller');
const { authenticateToken, requireAdmin } = require('../middleware/auth.middleware');

router.post('/polish', authenticateToken, aiController.polish);
router.post('/standardize', authenticateToken, requireAdmin, aiController.standardize);
router.post('/check', authenticateToken, requireAdmin, aiController.check);
router.post('/deai', authenticateToken, requireAdmin, aiController.removeAI);

module.exports = router;