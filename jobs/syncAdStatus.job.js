import Ad from '../models/Ad.model.js';
import Analytics from '../models/Analytics.model.js';
import User from '../models/User.model.js';
import { fetchAdInsights } from '../services/meta.service.js';

export const syncAdStatusJob = async () => {
  console.log('[CRON] Starting ad status sync...');

  try {
    const activeAds = await Ad.find({
      status: { $in: ['active', 'paused'] },
      'metaIds.adId': { $ne: null },
    }).populate('userId');

    for (const ad of activeAds) {
      const user = ad.userId;
      if (!user?.metaAuth?.accessToken) continue;

      const accessToken = user.getDecryptedMetaToken();
      if (!accessToken) continue;

      try {
        const insights = await fetchAdInsights(ad.metaIds.adId, accessToken, 'yesterday');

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
            { $set: { userId: user._id, metrics, syncedFromMetaAt: new Date() } },
            { upsert: true, new: true }
          );
        }
      } catch (err) {
        console.error(`[CRON] Failed to sync ad ${ad._id}:`, err.message);
      }
    }

    console.log('[CRON] Ad status sync complete.');
  } catch (err) {
    console.error('[CRON] Sync job error:', err.message);
  }
};
