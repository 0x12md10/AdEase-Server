import { checkMetaPolicy } from '../utils/metaPolicyChecker.js';
import { AppError } from '../utils/AppError.js';

export const metaPolicyCheck = (req, _res, next) => {
  const { headline, primaryText } = req.body?.copy || {};
  if (!headline && !primaryText) return next();

  const issues = [];
  if (headline) {
    const result = checkMetaPolicy(headline);
    if (!result.passed) issues.push(...result.issues.map(i => `Headline: ${i}`));
  }
  if (primaryText) {
    const result = checkMetaPolicy(primaryText);
    if (!result.passed) issues.push(...result.issues.map(i => `Primary text: ${i}`));
  }

  if (issues.length > 0) {
    return next(new AppError(`Ad copy may violate Meta policy: ${issues.join('. ')}`, 400, 'POLICY_VIOLATION'));
  }

  next();
};
