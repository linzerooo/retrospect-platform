const express = require('express');
const router = express.Router();

const authRoutes = require('./auth');
const usersRoutes = require('./users');
const teamsRoutes = require('./teams');
const retrosRoutes = require('./retros');
const gamificationRoutes = require('./gamification');

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'RetroSpect API is running' });
});

// API groups
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/teams', teamsRoutes);
router.use('/retros', retrosRoutes);

// Gamification: /api/achievements, /api/challenges/..., /api/leaderboard/...
router.use('/', gamificationRoutes);

module.exports = router;
