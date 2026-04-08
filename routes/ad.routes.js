import { Router } from 'express';
import {
  listAds, createAd, getAd, updateAd, deleteAd,
  publishAdHandler, pauseAd, resumeAd, getAdAnalytics,
} from '../controllers/ad.controller.js';
import { protect, checkAdLimit } from '../middleware/auth.middleware.js';
import { uploadMiddleware, validateUpload } from '../middleware/upload.middleware.js';
import { globalLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();
router.use(protect, globalLimiter);

router.get('/', listAds);
router.post('/', checkAdLimit, uploadMiddleware, validateUpload, createAd);
router.get('/:id', getAd);
router.patch('/:id', updateAd);
router.delete('/:id', deleteAd);
router.post('/:id/publish', publishAdHandler);
router.post('/:id/pause', pauseAd);
router.post('/:id/resume', resumeAd);
router.get('/:id/analytics', getAdAnalytics);

export default router;
