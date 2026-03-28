const express = require('express');
const router = express.Router();
const teamsController = require('../controllers/teamsController');
const authMiddleware = require('../middleware/auth');

router.use(authMiddleware);

router.get('/', teamsController.list);
router.post('/', teamsController.create);
router.post('/join', teamsController.joinByInviteCode);
router.get('/:id', teamsController.getById);
router.put('/:id', teamsController.update);
router.delete('/:id', teamsController.remove);
router.post('/:id/invite', teamsController.generateInvite);
router.post('/:id/join', teamsController.join);
router.delete('/:id/members/:userId', teamsController.removeMember);
router.get('/:id/retros', teamsController.listRetros);
router.get('/:id/analytics', teamsController.getAnalytics);

module.exports = router;
