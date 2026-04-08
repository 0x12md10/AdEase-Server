import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export const generateAdCopy = async ({ businessDescription, businessCategory, creativeAnalysis }) => {
  const response = await anthropic.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 1000,
    messages: [
      {
        role: 'user',
        content: `You are an expert Facebook and Instagram ad copywriter.

Business: ${businessDescription}
Category: ${businessCategory}
Creative analysis: ${creativeAnalysis}

Generate exactly 3 headline options (max 40 characters each) and 3 primary text options (max 125 characters each) for a Facebook/Instagram ad.

Respond ONLY in this JSON format, no other text:
{
  "headlines": ["headline1", "headline2", "headline3"],
  "primaryTexts": ["text1", "text2", "text3"]
}`,
      },
    ],
  });

  return JSON.parse(response.content[0].text);
};

export const suggestAudiences = async ({ businessDescription, businessCategory }) => {
  const response = await anthropic.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 800,
    messages: [
      {
        role: 'user',
        content: `You are a Facebook Ads targeting expert.

Business: ${businessDescription}
Category: ${businessCategory}

Suggest 3 audience profiles for a Facebook/Instagram ad campaign. Each should include age range, gender, and interests.

Respond ONLY in this JSON format, no other text:
{
  "audiences": [
    {
      "label": "Short descriptive label",
      "ageMin": 18,
      "ageMax": 35,
      "genders": ["all"],
      "interests": ["interest1", "interest2"],
      "description": "Plain English description of this audience"
    }
  ]
}`,
      },
    ],
  });

  return JSON.parse(response.content[0].text);
};

export const analyzeCreative = async ({ imageUrl, businessDescription }) => {
  // Claude vision to analyze the creative (if image URL provided)
  const content = [];

  if (imageUrl) {
    content.push({
      type: 'text',
      text: `Analyze this ad creative image for a business: ${businessDescription}. Describe what you see, the mood, colors, and main message. Be concise (2-3 sentences).`,
    });
    content.push({ type: 'image', source: { type: 'url', url: imageUrl } });
  } else {
    return `Ad creative for business: ${businessDescription}`;
  }

  const response = await anthropic.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 300,
    messages: [{ role: 'user', content }],
  });

  return response.content[0].text;
};

export const suggestBudget = async ({ objective, businessCategory, durationDays }) => {
  const suggestions = {
    AWARENESS: { min: 500, recommended: 1500, max: 5000 },
    TRAFFIC: { min: 500, recommended: 2000, max: 7500 },
    ENGAGEMENT: { min: 300, recommended: 1000, max: 3000 },
    LEADS: { min: 1000, recommended: 3000, max: 10000 },
    SALES: { min: 1000, recommended: 5000, max: 15000 },
  };

  const base = suggestions[objective] || suggestions.TRAFFIC;
  const durationMultiplier = durationDays ? Math.max(1, durationDays / 7) : 1;

  return {
    daily: {
      min: base.min,
      recommended: base.recommended,
      max: base.max,
    },
    lifetime: {
      min: Math.round(base.min * durationMultiplier),
      recommended: Math.round(base.recommended * durationMultiplier),
      max: Math.round(base.max * durationMultiplier),
    },
    note: `Based on ${objective.toLowerCase()} objective for ${businessCategory} businesses.`,
  };
};
