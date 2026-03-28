const express = require('express');
const router = express.Router();
const retrosController = require('../controllers/retrosController');
const authMiddleware = require('../middleware/auth');

router.use(authMiddleware);

router.get('/', retrosController.list);
router.post('/', retrosController.create);
router.get('/:id', retrosController.getById);
router.put('/:id', retrosController.update);
router.delete('/:id', retrosController.remove);

router.post('/:id/cards', retrosController.addCard);
router.put('/:id/cards/:cardId', retrosController.updateCard);
router.delete('/:id/cards/:cardId', retrosController.deleteCard);

router.post('/:id/edges', retrosController.addEdge);
router.delete('/:id/edges/:edgeId', retrosController.deleteEdge);

router.post('/:id/vote', retrosController.vote);

router.get('/:id/actions', retrosController.listActions);
router.post('/:id/actions', retrosController.addAction);
router.put('/:id/actions/:actionId', retrosController.updateAction);
router.delete('/:id/actions/:actionId', retrosController.deleteAction);

router.get('/:id/analysis/root-causes', retrosController.getRootCauses);
router.get('/:id/analysis/graph', retrosController.getGraph);
router.get('/:id/analysis/stats', retrosController.getStats);

router.get('/:id/export/pdf', retrosController.exportPdf);

module.exports = router;
