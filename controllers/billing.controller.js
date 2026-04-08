import User from '../models/User.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import {
  PLANS,
  createOrRetrieveCustomer,
  createCheckoutSession,
  createPortalSession,
  constructWebhookEvent,
  getSubscription,
} from '../services/stripe.service.js';

export const getPlans = (_req, res) => {
  const plans = Object.entries(PLANS).map(([key, plan]) => ({
    id: key,
    ...plan,
    priceId: undefined, // don't expose Stripe price IDs to client
  }));
  res.json({ success: true, plans });
};

export const createCheckout = asyncHandler(async (req, res) => {
  const { plan } = req.body;
  const planConfig = PLANS[plan];
  if (!planConfig || plan === 'free') throw new AppError('Invalid plan.', 400);

  const customerId = await createOrRetrieveCustomer(req.user);

  // Save stripeCustomerId if new
  if (!req.user.subscription?.stripeCustomerId) {
    await User.findByIdAndUpdate(req.user._id, { 'subscription.stripeCustomerId': customerId });
  }

  const session = await createCheckoutSession({
    customerId,
    priceId: planConfig.priceId,
    userId: req.user._id.toString(),
    successUrl: `${process.env.CLIENT_URL}/settings?billing=success`,
    cancelUrl: `${process.env.CLIENT_URL}/settings?billing=canceled`,
  });

  res.json({ success: true, url: session.url });
});

export const getBillingPortal = asyncHandler(async (req, res) => {
  const customerId = req.user.subscription?.stripeCustomerId;
  if (!customerId) throw new AppError('No billing account found.', 404);

  const session = await createPortalSession(
    customerId,
    `${process.env.CLIENT_URL}/settings`
  );

  res.json({ success: true, url: session.url });
});

export const getSubscriptionDetails = asyncHandler(async (req, res) => {
  res.json({ success: true, subscription: req.user.subscription });
});

export const stripeWebhook = asyncHandler(async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = constructWebhookEvent(req.body, sig);
  } catch (err) {
    throw new AppError(`Webhook signature verification failed: ${err.message}`, 400);
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const userId = session.metadata?.userId;
      const subscriptionId = session.subscription;

      if (userId && subscriptionId) {
        const subscription = await getSubscription(subscriptionId);
        const priceId = subscription.items.data[0]?.price?.id;

        const plan = Object.entries(PLANS).find(([, p]) => p.priceId === priceId)?.[0] || 'starter';

        await User.findByIdAndUpdate(userId, {
          'subscription.plan': plan,
          'subscription.stripeSubscriptionId': subscriptionId,
          'subscription.stripeCustomerId': session.customer,
          'subscription.currentPeriodEnd': new Date(subscription.current_period_end * 1000),
          'subscription.status': 'active',
        });
      }
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object;
      const customerId = invoice.customer;
      await User.findOneAndUpdate(
        { 'subscription.stripeCustomerId': customerId },
        { 'subscription.status': 'past_due' }
      );
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object;
      await User.findOneAndUpdate(
        { 'subscription.stripeSubscriptionId': subscription.id },
        { 'subscription.plan': 'free', 'subscription.status': 'canceled' }
      );
      break;
    }

    case 'customer.subscription.updated': {
      const subscription = event.data.object;
      const priceId = subscription.items.data[0]?.price?.id;
      const plan = Object.entries(PLANS).find(([, p]) => p.priceId === priceId)?.[0] || 'free';

      await User.findOneAndUpdate(
        { 'subscription.stripeSubscriptionId': subscription.id },
        {
          'subscription.plan': plan,
          'subscription.currentPeriodEnd': new Date(subscription.current_period_end * 1000),
          'subscription.status': subscription.status === 'active' ? 'active' : 'past_due',
        }
      );
      break;
    }
  }

  res.json({ received: true });
});
