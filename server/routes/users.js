const express = require('express');
const router = express.Router({ mergeParams: true });
const usersController = require('../controllers/usersController');
const authMiddleware = require('../middleware/auth');

router.get('/:id', authMiddleware, usersController.getProfile);
router.put('/:id', authMiddleware, usersController.updateProfile);
router.get('/:id/stats', authMiddleware, usersController.getStats);
router.get('/:id/achievements', authMiddleware, usersController.getAchievements);

module.exports = router;
