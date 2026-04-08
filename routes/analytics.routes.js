import { Router } from 'express';
import { getAccountSummary, getAllAdsAnalytics, syncAnalytics } from '../controllers/analytics.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = Router();
router.use(protect);

router.get('/summary', getAccountSummary);
router.get('/ads', getAllAdsAnalytics);
router.post('/sync', syncAnalytics);

export default router;
