import axios from 'axios';
import { getMetaApiUrl, META_CONFIG } from '../config/meta.js';
import { mapObjectiveToMeta, mapObjectiveToOptimizationGoal } from '../utils/helpers.js';
import { AppError } from '../utils/AppError.js';

const metaApi = (accessToken) =>
  axios.create({
    baseURL: `${getMetaApiUrl('')}`,
    params: { access_token: accessToken },
  });

// Exchange short-lived code for long-lived token
export const exchangeCodeForToken = async (code) => {
  const res = await axios.get(`${getMetaApiUrl('/oauth/access_token')}`, {
    params: {
      client_id: META_CONFIG.appId,
      client_secret: META_CONFIG.appSecret,
      redirect_uri: META_CONFIG.redirectUri,
      code,
    },
  });
  return res.data;
};

// Get user's ad accounts and pages
export const getMetaUserInfo = async (accessToken) => {
  const api = metaApi(accessToken);
  const [meRes, accountsRes, pagesRes] = await Promise.all([
    api.get('/me', { params: { fields: 'id,name,email' } }),
    api.get('/me/adaccounts', { params: { fields: 'id,name,account_status' } }),
    api.get('/me/accounts', { params: { fields: 'id,name,instagram_business_account' } }),
  ]);

  const adAccounts = accountsRes.data?.data || [];
  const pages = pagesRes.data?.data || [];

  const primaryAdAccount = adAccounts[0];
  const primaryPage = pages[0];
  const instagramAccount = primaryPage?.instagram_business_account;

  return {
    metaUserId: meRes.data.id,
    adAccountId: primaryAdAccount?.id || null,
    pageId: primaryPage?.id || null,
    instagramAccountId: instagramAccount?.id || null,
    pageName: primaryPage?.name || null,
    adAccountName: primaryAdAccount?.name || null,
  };
};

// Full ad publishing flow
export const publishAd = async ({ ad, user }) => {
  const accessToken = user.getDecryptedMetaToken();
  if (!accessToken) throw new AppError('Meta account not connected.', 400);

  const adAccountId = user.metaAuth.adAccountId;
  if (!adAccountId) throw new AppError('No Meta ad account found.', 400);

  const api = metaApi(accessToken);
  const createdIds = {};

  try {
    // 1. Create Campaign
    const campaignRes = await api.post(`/${adAccountId}/campaigns`, {
      name: `AdEase - ${ad.copy.headline} - ${new Date().toISOString().slice(0, 10)}`,
      objective: mapObjectiveToMeta(ad.targeting.objective),
      status: 'ACTIVE',
      special_ad_categories: [],
    });
    createdIds.campaignId = campaignRes.data.id;

    // 2. Build targeting spec
    const targetingSpec = {
      age_min: ad.targeting.ageMin,
      age_max: ad.targeting.ageMax,
    };

    if (ad.targeting.genders?.length && !ad.targeting.genders.includes('all')) {
      targetingSpec.genders = ad.targeting.genders.map((g) => (g === 'male' ? 1 : 2));
    }

    if (ad.targeting.locations?.length) {
      targetingSpec.geo_locations = {
        cities: ad.targeting.locations
          .filter((l) => l.city)
          .map((l) => ({ key: l.city, radius: l.radius || 25, distance_unit: 'kilometer' })),
        countries: ad.targeting.locations
          .filter((l) => l.country && !l.city)
          .map((l) => l.country),
      };
    }

    if (ad.targeting.interests?.length) {
      targetingSpec.flexible_spec = [
        { interests: ad.targeting.interests.map((i) => ({ id: i, name: i })) },
      ];
    }

    // 3. Create Ad Set
    const adSetPayload = {
      campaign_id: createdIds.campaignId,
      name: `AdSet - ${ad.targeting.objective}`,
      targeting: targetingSpec,
      billing_event: 'IMPRESSIONS',
      optimization_goal: mapObjectiveToOptimizationGoal(ad.targeting.objective),
      start_time: ad.schedule.startDate
        ? new Date(ad.schedule.startDate).toISOString()
        : new Date().toISOString(),
      status: 'ACTIVE',
    };

    if (ad.budget.type === 'daily') {
      adSetPayload.daily_budget = ad.budget.amount; // in cents
    } else {
      adSetPayload.lifetime_budget = ad.budget.amount;
    }

    if (!ad.schedule.runContinuously && ad.schedule.endDate) {
      adSetPayload.end_time = new Date(ad.schedule.endDate).toISOString();
    }

    const adSetRes = await api.post(`/${adAccountId}/adsets`, adSetPayload);
    createdIds.adSetId = adSetRes.data.id;

    // 4. Upload creative to Meta
    let imageHash = null;
    if (ad.creative.type === 'image') {
      const imgRes = await api.post(`/${adAccountId}/adimages`, {
        url: ad.creative.originalUrl,
      });
      imageHash = Object.values(imgRes.data.images)[0]?.hash;
    }

    // 5. Create Ad Creative
    const creativePayload = {
      name: `Creative - ${ad.copy.headline}`,
      object_story_spec: {
        page_id: user.metaAuth.pageId,
        link_data: {
          message: ad.copy.primaryText,
          link: ad.copy.linkUrl,
          call_to_action: {
            type: ad.copy.callToAction,
            value: { link: ad.copy.linkUrl },
          },
        },
      },
    };

    if (imageHash) {
      creativePayload.object_story_spec.link_data.image_hash = imageHash;
    }

    const creativeRes = await api.post(`/${adAccountId}/adcreatives`, creativePayload);
    createdIds.adCreativeId = creativeRes.data.id;

    // 6. Create Ad
    const adRes = await api.post(`/${adAccountId}/ads`, {
      adset_id: createdIds.adSetId,
      creative: { creative_id: createdIds.adCreativeId },
      status: 'ACTIVE',
      name: ad.copy.headline,
    });
    createdIds.adId = adRes.data.id;

    return createdIds;
  } catch (error) {
    // Rollback any created objects
    const rollback = metaApi(accessToken);
    if (createdIds.adId) await rollback.delete(`/${createdIds.adId}`).catch(() => {});
    if (createdIds.adCreativeId) await rollback.delete(`/${createdIds.adCreativeId}`).catch(() => {});
    if (createdIds.adSetId) await rollback.delete(`/${createdIds.adSetId}`).catch(() => {});
    if (createdIds.campaignId) await rollback.delete(`/${createdIds.campaignId}`).catch(() => {});

    const metaError = error.response?.data?.error;
    throw new AppError(
      metaError?.message || 'Failed to publish ad to Meta.',
      error.response?.status || 500
    );
  }
};

// Pause a live ad
export const pauseMetaAd = async (adId, accessToken) => {
  const api = metaApi(accessToken);
  await api.post(`/${adId}`, { status: 'PAUSED' });
};

// Resume a paused ad
export const resumeMetaAd = async (adId, accessToken) => {
  const api = metaApi(accessToken);
  await api.post(`/${adId}`, { status: 'ACTIVE' });
};

// Fetch ad insights from Meta
export const fetchAdInsights = async (metaAdId, accessToken, dateRange = 'last_7d') => {
  const api = metaApi(accessToken);
  const res = await api.get(`/${metaAdId}/insights`, {
    params: {
      fields: 'impressions,reach,clicks,ctr,cpc,cpm,spend,frequency,actions',
      date_preset: dateRange,
      time_increment: 1,
    },
  });
  return res.data?.data || [];
};
