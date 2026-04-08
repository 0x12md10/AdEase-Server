import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { generateAdCopy, suggestAudiences, analyzeCreative, suggestBudget } from '../services/ai.service.js';
import { checkMetaPolicy } from '../utils/metaPolicyChecker.js';

export const analyzeCreativeHandler = asyncHandler(async (req, res) => {
  const { imageUrl, businessDescription } = req.body;
  if (!businessDescription) throw new AppError('Business description required.', 400);

  const analysis = await analyzeCreative({ imageUrl, businessDescription });
  res.json({ success: true, analysis });
});

export const generateCopyHandler = asyncHandler(async (req, res) => {
  const { businessDescription, businessCategory, creativeAnalysis } = req.body;
  if (!businessDescription) throw new AppError('Business description required.', 400);

  const user = req.user;
  const copy = await generateAdCopy({
    businessDescription: businessDescription || user.businessDescription,
    businessCategory: businessCategory || user.businessCategory,
    creativeAnalysis: creativeAnalysis || '',
  });

  res.json({ success: true, ...copy });
});

export const suggestAudienceHandler = asyncHandler(async (req, res) => {
  const { businessDescription, businessCategory } = req.body;

  const result = await suggestAudiences({
    businessDescription: businessDescription || req.user.businessDescription,
    businessCategory: businessCategory || req.user.businessCategory,
  });

  res.json({ success: true, audiences: result.audiences });
});

export const suggestBudgetHandler = asyncHandler(async (req, res) => {
  const { objective, durationDays } = req.body;
  if (!objective) throw new AppError('Objective is required.', 400);

  const suggestion = await suggestBudget({
    objective,
    businessCategory: req.user.businessCategory,
    durationDays,
  });

  res.json({ success: true, suggestion });
});

export const policyCheckHandler = asyncHandler(async (req, res) => {
  const { headline, primaryText } = req.body;
  if (!headline && !primaryText) throw new AppError('Provide headline or primary text.', 400);

  const headlineResult = headline ? checkMetaPolicy(headline) : { passed: true, issues: [] };
  const textResult = primaryText ? checkMetaPolicy(primaryText) : { passed: true, issues: [] };

  const allIssues = [
    ...headlineResult.issues.map((i) => `Headline: ${i}`),
    ...textResult.issues.map((i) => `Primary text: ${i}`),
  ];

  res.json({
    success: true,
    passed: allIssues.length === 0,
    issues: allIssues,
  });
});
