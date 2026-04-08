import { Router } from 'express';
import {
  getPlans, createCheckout, getBillingPortal,
  getSubscriptionDetails, stripeWebhook,
} from '../controllers/billing.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = Router();

// Webhook must use raw body — registered before json() in server.js
router.post('/webhook', stripeWebhook);

router.use(protect);
router.get('/plans', getPlans);
router.post('/create-checkout', createCheckout);
router.get('/portal', getBillingPortal);
router.get('/subscription', getSubscriptionDetails);

export default router;
