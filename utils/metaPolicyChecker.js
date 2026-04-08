// Meta Ad Policy compliance checker
// Flags content that commonly violates Meta's advertising policies

const PROHIBITED_TERMS = [
  'guaranteed', 'free money', 'get rich quick', 'miracle', 'cure',
  'lose weight fast', 'earn from home', 'make money fast', 'click here now',
  'limited time offer expires', 'act now', 'winner', 'you have been selected',
];

const PROHIBITED_PATTERNS = [
  /\b(earn|make)\s+\$[\d,]+\s+(per|a)\s+(day|week|month)\b/i,
  /\b(lose|drop)\s+\d+\s+(pounds?|lbs?|kg)\b/i,
  /\b(100%|completely)\s+(guaranteed|free|safe)\b/i,
];

export const checkMetaPolicy = (text) => {
  const issues = [];
  const lowerText = text.toLowerCase();

  for (const term of PROHIBITED_TERMS) {
    if (lowerText.includes(term)) {
      issues.push(`Contains prohibited phrase: "${term}"`);
    }
  }

  for (const pattern of PROHIBITED_PATTERNS) {
    if (pattern.test(text)) {
      issues.push(`Contains pattern that may violate policy: ${pattern.source}`);
    }
  }

  // Check excessive caps (>30% uppercase is a flag)
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (letters.length > 10) {
    const upperCount = (text.match(/[A-Z]/g) || []).length;
    if (upperCount / letters.length > 0.3) {
      issues.push('Excessive use of capital letters');
    }
  }

  // Check excessive punctuation
  const exclCount = (text.match(/!/g) || []).length;
  if (exclCount > 3) {
    issues.push('Excessive use of exclamation marks');
  }

  return {
    passed: issues.length === 0,
    issues,
  };
};
