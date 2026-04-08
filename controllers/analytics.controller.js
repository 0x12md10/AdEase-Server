import Analytics from '../models/Analytics.model.js';
import Ad from '../models/Ad.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { fetchAdInsights } from '../services/meta.service.js';

export const getAccountSummary = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [monthlyStats, activeCount] = await Promise.all([
    Analytics.aggregate([
      { $match: { userId, date: { $gte: startOfMonth } } },
      {
        $group: {
          _id: null,
          totalSpend: { $sum: '$metrics.spend' },
          totalReach: { $sum: '$metrics.reach' },
          totalClicks: { $sum: '$metrics.clicks' },
          totalImpressions: { $sum: '$metrics.impressions' },
        },
      },
    ]),
    Ad.countDocuments({ userId, status: 'active' }),
  ]);

  const stats = monthlyStats[0] || { totalSpend: 0, totalReach: 0, totalClicks: 0, totalImpressions: 0 };

  res.json({
    success: true,
    summary: {
      totalSpendCents: stats.totalSpend,
      totalReach: stats.totalReach,
      totalClicks: stats.totalClicks,
      totalImpressions: stats.totalImpressions,
      activeAdsCount: activeCount,
    },
  });
});

export const getAllAdsAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const days = parseInt(req.query.days) || 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const analytics = await Analytics.aggregate([
    { $match: { userId, date: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
        spend: { $sum: '$metrics.spend' },
        reach: { $sum: '$metrics.reach' },
        clicks: { $sum: '$metrics.clicks' },
        impressions: { $sum: '$metrics.impressions' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  res.json({ success: true, analytics });
});

export const syncAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const user = req.user;
  const accessToken = user.getDecryptedMetaToken();

  if (!accessToken) {
    return res.json({ success: true, message: 'No Meta account connected.', synced: 0 });
  }

  const activeAds = await Ad.find({ userId, status: { $in: ['active', 'paused'] }, 'metaIds.adId': { $ne: null } });
  let synced = 0;

  for (const ad of activeAds) {
    try {
      const insights = await fetchAdInsights(ad.metaIds.adId, accessToken);
      for (const insight of insights) {
        const date = new Date(insight.date_start);
        const metrics = {
          impressions: parseInt(insight.impressions) || 0,
          reach: parseInt(insight.reach) || 0,
          clicks: parseInt(insight.clicks) || 0,
          ctr: parseFloat(insight.ctr) || 0,
          cpc: Math.round((parseFloat(insight.cpc) || 0) * 100),
          cpm: Math.round((parseFloat(insight.cpm) || 0) * 100),
          spend: Math.round((parseFloat(insight.spend) || 0) * 100),
          frequency: parseFloat(insight.frequency) || 0,
        };

        await Analytics.findOneAndUpdate(
          { adId: ad._id, date },
          { $set: { userId, metrics, syncedFromMetaAt: new Date() } },
          { upsert: true, new: true }
        );
        synced++;
      }
    } catch (err) {
      console.error(`Failed to sync analytics for ad ${ad._id}:`, err.message);
    }
  }

  res.json({ success: true, synced });
});
