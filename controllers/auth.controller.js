import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { getOAuthUrl } from '../config/meta.js';
import { exchangeCodeForToken, getMetaUserInfo } from '../services/meta.service.js';
import { sendWelcomeEmail } from '../services/email.service.js';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const sendTokenCookie = (res, token) => {
  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
};

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) throw new AppError('Name, email, and password are required.', 400);
  if (password.length < 8) throw new AppError('Password must be at least 8 characters.', 400);

  const user = await User.create({ name, email, password });
  sendWelcomeEmail(user).catch(console.error);

  const token = signToken(user._id);
  sendTokenCookie(res, token);

  res.status(201).json({ success: true, user: user.toSafeObject() });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Email and password are required.', 400);

  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user._id);
  sendTokenCookie(res, token);

  res.json({ success: true, user: user.toSafeObject() });
});

export const logout = (_req, res) => {
  res.clearCookie('token');
  res.json({ success: true, message: 'Logged out.' });
};

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toSafeObject() });
});

export const updateMe = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'businessName', 'businessCategory', 'businessDescription', 'avatar'];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  // Handle password change separately
  if (req.body.password) {
    if (!req.body.currentPassword) throw new AppError('Current password required to change password.', 400);
    const user = await User.findById(req.user._id);
    if (!(await user.comparePassword(req.body.currentPassword))) {
      throw new AppError('Current password is incorrect.', 400);
    }
    updates.password = req.body.password;
  }

  const updated = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  res.json({ success: true, user: updated.toSafeObject() });
});

export const completeOnboarding = asyncHandler(async (req, res) => {
  const { businessName, businessCategory, businessDescription } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { businessName, businessCategory, businessDescription, onboardingComplete: true },
    { new: true, runValidators: true }
  );

  res.json({ success: true, user: user.toSafeObject() });
});

// Meta OAuth
export const metaConnect = (_req, res) => {
  res.redirect(getOAuthUrl());
};

export const metaCallback = asyncHandler(async (req, res) => {
  const { code } = req.query;
  if (!code) throw new AppError('No authorization code received from Meta.', 400);

  const tokenData = await exchangeCodeForToken(code);
  const accessToken = tokenData.access_token;

  const metaInfo = await getMetaUserInfo(accessToken);

  await User.findByIdAndUpdate(req.user._id, {
    'metaAuth.accessToken': accessToken,
    'metaAuth.tokenExpiresAt': tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000)
      : null,
    'metaAuth.adAccountId': metaInfo.adAccountId,
    'metaAuth.pageId': metaInfo.pageId,
    'metaAuth.instagramAccountId': metaInfo.instagramAccountId,
    'metaAuth.connectedAt': new Date(),
  });

  res.redirect(`${process.env.CLIENT_URL}/settings?meta=connected`);
});

export const metaStatus = asyncHandler(async (req, res) => {
  const user = req.user;
  const connected = !!(user.metaAuth?.accessToken && user.metaAuth?.adAccountId);
  res.json({
    success: true,
    connected,
    adAccountId: user.metaAuth?.adAccountId || null,
    pageId: user.metaAuth?.pageId || null,
    connectedAt: user.metaAuth?.connectedAt || null,
  });
});

export const metaDisconnect = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    'metaAuth.accessToken': null,
    'metaAuth.tokenExpiresAt': null,
    'metaAuth.adAccountId': null,
    'metaAuth.pageId': null,
    'metaAuth.instagramAccountId': null,
    'metaAuth.connectedAt': null,
  });
  res.json({ success: true, message: 'Meta account disconnected.' });
});
