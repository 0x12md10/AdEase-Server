import jwt from 'jsonwebtoken';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import User from '../models/User.model.js';

export const protect = asyncHandler(async (req, _res, next) => {
  // Token from httpOnly cookie or Authorization header
  let token = req.cookies?.token;
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) throw new AppError('Not authenticated. Please log in.', 401);

  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decoded.id).select('-password');
  if (!user) throw new AppError('User no longer exists.', 401);

  req.user = user;
  next();
});

// Check plan limits
export const requirePlan = (minPlan) => {
  const planOrder = { free: 0, starter: 1, growth: 2, agency: 3 };
  return (req, _res, next) => {
    const userPlanLevel = planOrder[req.user.subscription?.plan] ?? 0;
    const requiredLevel = planOrder[minPlan] ?? 0;
    if (userPlanLevel < requiredLevel) {
      return next(new AppError(`This feature requires the ${minPlan} plan or higher.`, 403, 'UPGRADE_REQUIRED'));
    }
    next();
  };
};

// Check active ad count limit per plan
export const checkAdLimit = asyncHandler(async (req, _res, next) => {
  const Ad = (await import('../models/Ad.model.js')).default;
  const plan = req.user.subscription?.plan || 'free';
  const limits = { free: 1, starter: 3, growth: Infinity, agency: Infinity };
  const limit = limits[plan];

  const activeCount = await Ad.countDocuments({
    userId: req.user._id,
    status: 'active',
  });

  if (activeCount >= limit) {
    throw new AppError(
      `Your ${plan} plan allows ${limit} active ad(s). Upgrade to run more ads.`,
      403,
      'AD_LIMIT_REACHED'
    );
  }
  next();
});
