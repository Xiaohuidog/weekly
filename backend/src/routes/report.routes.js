const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

router.get('/my', authenticateToken, reportController.getMyReports);
router.post('/submit', authenticateToken, reportController.submitWeeklyReport);
router.get('/:id', authenticateToken, reportController.getReportById);
router.post('/', authenticateToken, reportController.createReport);
router.put('/:id', authenticateToken, reportController.updateReport);
router.post('/:id/submit', authenticateToken, reportController.submitReport);
router.delete('/:id', authenticateToken, reportController.deleteReport);

module.exports = router;
