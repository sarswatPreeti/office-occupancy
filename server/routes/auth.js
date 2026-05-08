import { Router } from 'express';
import { loginController, logoutController, meController, signupController } from '../controllers/authController.js';
import { verifyToken } from '../middleware/auth.js';

const router = Router();

router.post('/signup', signupController);
router.post('/login', loginController);
router.post('/logout', logoutController);
router.get('/me', verifyToken, meController);

export default router;
