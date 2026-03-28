const express = require('express');
const router = express.Router();
const gamificationController = require('../controllers/gamificationController');
const authMiddleware = require('../middleware/auth');

router.use(authMiddleware);

router.get('/achievements', gamificationController.listAchievements);

// /challenges/active must be before /challenges/:id
router.get('/challenges/active', gamificationController.getActiveChallenges);
router.post('/challenges/:id/join', gamificationController.joinChallenge);
router.get('/challenges/:id/progress', gamificationController.getChallengeProgress);

router.get('/leaderboard/global', gamificationController.getLeaderboardGlobal);
router.get('/leaderboard/team/:teamId', gamificationController.getLeaderboardTeam);
router.get('/leaderboard/sprint', gamificationController.getLeaderboardSprint);

module.exports = router;
