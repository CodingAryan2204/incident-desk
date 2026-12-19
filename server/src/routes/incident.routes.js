import { Router } from 'express';
import * as controller from '../controllers/incident.controller.js';
import { validateId } from '../validators/incident.validator.js';

const router = Router();

router.param('id', validateId);

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/stats', controller.stats); // must stay above "/:id"
router.get('/export', controller.exportCsv);
router.get('/:id', controller.get);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);
router.patch('/:id/status', controller.changeStatus);
router.post('/:id/notes', controller.addNote);

export default router;
