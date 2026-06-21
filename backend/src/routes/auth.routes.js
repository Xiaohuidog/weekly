const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

router.post('/login', authController.login);
router.post('/logout', authenticateToken, authController.logout);
router.get('/profile', authenticateToken, authController.profile);
router.post('/refresh', authController.refreshToken);
router.put('/change-password', authenticateToken, authController.changePassword);

module.exports = router;