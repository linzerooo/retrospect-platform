const express = require('express');
const router = express.Router();
const retrosController = require('../controllers/retrosController');
const rcaController = require('../controllers/rcaController');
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

/** RCA (корневые причины) */
router.post('/:id/rca/select-problems', rcaController.selectProblems);
router.get('/:id/rca/problems', rcaController.getProblems);
router.get('/:id/categories', rcaController.getCategories);
router.post('/:id/categories', rcaController.createCategory);
router.put('/:id/categories/:categoryId', rcaController.updateCategory);
router.delete('/:id/categories/:categoryId', rcaController.deleteCategory);
router.patch('/:id/rca/cards/:cardId/selection', rcaController.toggleCardRcaSelection);
router.post('/:id/rca/causes', rcaController.createCause);
router.put('/:id/rca/causes/:causeId', rcaController.updateCause);
router.delete('/:id/rca/causes/:causeId', rcaController.deleteCause);
router.post('/:id/rca/causes/:causeId/categories', rcaController.setCauseCategories);
router.post('/:id/rca/cause-links', rcaController.createCauseLink);
router.delete('/:id/rca/cause-links/:linkId', rcaController.deleteCauseLink);
router.post('/:id/rca/cause-votes', rcaController.setCauseVote);
router.post('/:id/rca/ideas', rcaController.createIdea);
router.put('/:id/rca/ideas/:ideaId', rcaController.updateIdea);
router.post('/:id/rca/suggestions', rcaController.getAiSuggestions);
router.get('/:id/rca/suggestions/:causeId', rcaController.getLatestAiSuggestions);

module.exports = router;
