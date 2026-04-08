import { Router } from 'express';
import {
  analyzeCreativeHandler,
  generateCopyHandler,
  suggestAudienceHandler,
  suggestBudgetHandler,
  policyCheckHandler,
} from '../controllers/ai.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { aiLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();
router.use(protect, aiLimiter);

router.post('/analyze-creative', analyzeCreativeHandler);
router.post('/generate-copy', generateCopyHandler);
router.post('/suggest-audience', suggestAudienceHandler);
router.post('/suggest-budget', suggestBudgetHandler);
router.post('/policy-check', policyCheckHandler);

export default router;
