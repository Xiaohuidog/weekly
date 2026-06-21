const express = require('express');
const router = express.Router();
const projectController = require('../controllers/project.controller');
const { authenticateToken, requireAdmin } = require('../middleware/auth.middleware');

router.get('/', authenticateToken, projectController.getProjects);
router.post('/', authenticateToken, requireAdmin, projectController.createProject);
router.put('/:id', authenticateToken, requireAdmin, projectController.updateProject);
router.delete('/:id', authenticateToken, requireAdmin, projectController.deleteProject);

module.exports = router;