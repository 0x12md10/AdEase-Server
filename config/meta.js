export const META_CONFIG = {
  appId: process.env.META_APP_ID,
  appSecret: process.env.META_APP_SECRET,
  redirectUri: process.env.META_REDIRECT_URI || 'http://localhost:5000/api/auth/meta/callback',
  apiVersion: 'v18.0',
  baseUrl: 'https://graph.facebook.com',
  scopes: [
    'ads_management',
    'ads_read',
    'pages_read_engagement',
    'instagram_basic',
    'business_management',
  ].join(','),
};

export const getMetaApiUrl = (path) =>
  `${META_CONFIG.baseUrl}/${META_CONFIG.apiVersion}${path}`;

export const getOAuthUrl = () => {
  const params = new URLSearchParams({
    client_id: META_CONFIG.appId,
    redirect_uri: META_CONFIG.redirectUri,
    scope: META_CONFIG.scopes,
    response_type: 'code',
  });
  return `https://www.facebook.com/dialog/oauth?${params.toString()}`;
};
