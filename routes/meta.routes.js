import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';

const router = Router();
router.use(protect);

// Meta-specific routes (ad account info, etc.) — extend as needed
router.get('/status', (_req, res) => res.json({ success: true }));

export default router;
