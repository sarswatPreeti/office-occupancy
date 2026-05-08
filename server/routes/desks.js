import { Router } from 'express';
import { getDesks, releaseDesk, selectDesk } from '../controllers/deskController.js';
import { verifyToken } from '../middleware/auth.js';

const router = Router();

router.use(verifyToken);
router.get('/', getDesks);
router.post('/select', selectDesk);
router.post('/:id/release', releaseDesk);

export default router;
