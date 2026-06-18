const express = require('express');
const router = express.Router();
const summaryController = require('../controllers/summary.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

router.get('/word', authenticateToken, summaryController.exportWord);
router.get('/pdf', authenticateToken, summaryController.exportPDF);

module.exports = router;