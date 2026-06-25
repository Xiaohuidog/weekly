const express = require('express');
const router = express.Router();
const aiController = require('../controllers/ai.controller');
const { authenticateToken, requireAdmin } = require('../middleware/auth.middleware');

router.post('/polish', authenticateToken, aiController.polish);
router.post('/polish-stream', authenticateToken, aiController.polishStream);
router.post('/standardize', authenticateToken, requireAdmin, aiController.standardize);
router.post('/check', authenticateToken, requireAdmin, aiController.check);
router.post('/collapse', authenticateToken, requireAdmin, aiController.collapse);
router.post('/deai', authenticateToken, aiController.removeAI);

module.exports = router;
