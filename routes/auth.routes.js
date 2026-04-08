import { Router } from 'express';
import {
  register, login, logout, getMe, updateMe, completeOnboarding,
  metaConnect, metaCallback, metaStatus, metaDisconnect,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/logout', logout);

router.get('/me', protect, getMe);
router.patch('/me', protect, updateMe);
router.post('/onboarding', protect, completeOnboarding);

router.get('/meta/connect', protect, metaConnect);
router.get('/meta/callback', protect, metaCallback);
router.get('/meta/status', protect, metaStatus);
router.delete('/meta/disconnect', protect, metaDisconnect);

export default router;
