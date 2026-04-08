import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export const PLANS = {
  free: { name: 'Free', price: 0, adLimit: 1, aiCallsPerMonth: 10 },
  starter: {
    name: 'Starter',
    price: 2900,
    priceId: process.env.STRIPE_STARTER_PRICE_ID,
    adLimit: 3,
    aiCallsPerMonth: 50,
  },
  growth: {
    name: 'Growth',
    price: 7900,
    priceId: process.env.STRIPE_GROWTH_PRICE_ID,
    adLimit: Infinity,
    aiCallsPerMonth: Infinity,
  },
};

export const createOrRetrieveCustomer = async (user) => {
  if (user.subscription?.stripeCustomerId) {
    return user.subscription.stripeCustomerId;
  }
  const customer = await stripe.customers.create({
    email: user.email,
    name: user.name,
    metadata: { userId: user._id.toString() },
  });
  return customer.id;
};

export const createCheckoutSession = async ({ customerId, priceId, userId, successUrl, cancelUrl }) => {
  return stripe.checkout.sessions.create({
    customer: customerId,
    payment_method_types: ['card'],
    line_items: [{ price: priceId, quantity: 1 }],
    mode: 'subscription',
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: { userId },
  });
};

export const createPortalSession = async (customerId, returnUrl) => {
  return stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  });
};

export const constructWebhookEvent = (payload, signature) => {
  return stripe.webhooks.constructEvent(payload, signature, process.env.STRIPE_WEBHOOK_SECRET);
};

export const getSubscription = async (subscriptionId) => {
  return stripe.subscriptions.retrieve(subscriptionId);
};

export { stripe };
