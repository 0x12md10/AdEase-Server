import Ad from '../models/Ad.model.js';
import Analytics from '../models/Analytics.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { publishAd, pauseMetaAd, resumeMetaAd } from '../services/meta.service.js';
import { uploadCreative, generateThumbnail, deleteCreative } from '../services/cloudinary.service.js';
import { sendAdPublishedEmail } from '../services/email.service.js';

export const listAds = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const skip = (page - 1) * limit;

  const [ads, total] = await Promise.all([
    Ad.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Ad.countDocuments({ userId: req.user._id }),
  ]);

  res.json({ success: true, ads, total, page, pages: Math.ceil(total / limit) });
});

export const createAd = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Creative file is required.', 400);

  const resourceType = req.fileType;
  const result = await uploadCreative(req.file.buffer, resourceType);
  const thumbnailUrl = await generateThumbnail(result.public_id, resourceType);

  const ad = await Ad.create({
    userId: req.user._id,
    creative: {
      type: resourceType,
      originalUrl: result.secure_url,
      thumbnailUrl,
      cloudinaryPublicId: result.public_id,
    },
    platforms: ['facebook', 'instagram'],
  });

  res.status(201).json({ success: true, ad });
});

export const getAd = asyncHandler(async (req, res) => {
  const ad = await Ad.findOne({ _id: req.params.id, userId: req.user._id });
  if (!ad) throw new AppError('Ad not found.', 404);
  res.json({ success: true, ad });
});

export const updateAd = asyncHandler(async (req, res) => {
  const ad = await Ad.findOne({ _id: req.params.id, userId: req.user._id });
  if (!ad) throw new AppError('Ad not found.', 404);
  if (!['draft', 'paused'].includes(ad.status)) {
    throw new AppError('Only draft or paused ads can be edited.', 400);
  }

  const allowedUpdates = ['copy', 'targeting', 'budget', 'schedule', 'platforms', 'aiSuggestions'];
  for (const field of allowedUpdates) {
    if (req.body[field] !== undefined) {
      ad[field] = { ...ad[field].toObject?.() ?? ad[field], ...req.body[field] };
    }
  }

  await ad.save();
  res.json({ success: true, ad });
});

export const deleteAd = asyncHandler(async (req, res) => {
  const ad = await Ad.findOne({ _id: req.params.id, userId: req.user._id });
  if (!ad) throw new AppError('Ad not found.', 404);
  if (ad.status === 'active') throw new AppError('Pause the ad before deleting.', 400);

  await deleteCreative(ad.creative.cloudinaryPublicId, ad.creative.type).catch(console.error);
  await Analytics.deleteMany({ adId: ad._id });
  await ad.deleteOne();

  res.json({ success: true, message: 'Ad deleted.' });
});

export const publishAdHandler = asyncHandler(async (req, res) => {
  const ad = await Ad.findOne({ _id: req.params.id, userId: req.user._id });
  if (!ad) throw new AppError('Ad not found.', 404);
  if (ad.status !== 'draft') throw new AppError('Only draft ads can be published.', 400);

  if (!req.user.metaAuth?.accessToken) {
    throw new AppError('Connect your Meta account before publishing ads.', 400);
  }

  ad.status = 'review';
  await ad.save();

  try {
    const metaIds = await publishAd({ ad, user: req.user });
    ad.metaIds = metaIds;
    ad.status = 'active';
    ad.publishedAt = new Date();
    await ad.save();

    sendAdPublishedEmail(req.user, ad).catch(console.error);
    res.json({ success: true, ad });
  } catch (error) {
    ad.status = 'error';
    ad.errorDetails = error.message;
    await ad.save();
    throw error;
  }
});

export const pauseAd = asyncHandler(async (req, res) => {
  const ad = await Ad.findOne({ _id: req.params.id, userId: req.user._id });
  if (!ad) throw new AppError('Ad not found.', 404);
  if (ad.status !== 'active') throw new AppError('Only active ads can be paused.', 400);

  const accessToken = req.user.getDecryptedMetaToken();
  if (ad.metaIds?.adId && accessToken) {
    await pauseMetaAd(ad.metaIds.adId, accessToken);
  }

  ad.status = 'paused';
  await ad.save();
  res.json({ success: true, ad });
});

export const resumeAd = asyncHandler(async (req, res) => {
  const ad = await Ad.findOne({ _id: req.params.id, userId: req.user._id });
  if (!ad) throw new AppError('Ad not found.', 404);
  if (ad.status !== 'paused') throw new AppError('Only paused ads can be resumed.', 400);

  const accessToken = req.user.getDecryptedMetaToken();
  if (ad.metaIds?.adId && accessToken) {
    await resumeMetaAd(ad.metaIds.adId, accessToken);
  }

  ad.status = 'active';
  await ad.save();
  res.json({ success: true, ad });
});

export const getAdAnalytics = asyncHandler(async (req, res) => {
  const ad = await Ad.findOne({ _id: req.params.id, userId: req.user._id });
  if (!ad) throw new AppError('Ad not found.', 404);

  const analytics = await Analytics.find({ adId: ad._id }).sort({ date: 1 }).lean();
  res.json({ success: true, analytics });
});
