// Map user-facing objective to Meta API objective
export const mapObjectiveToMeta = (objective) => {
  const map = {
    AWARENESS: 'OUTCOME_AWARENESS',
    TRAFFIC: 'OUTCOME_TRAFFIC',
    ENGAGEMENT: 'OUTCOME_ENGAGEMENT',
    LEADS: 'OUTCOME_LEADS',
    SALES: 'OUTCOME_SALES',
  };
  return map[objective] || 'OUTCOME_TRAFFIC';
};

// Map user-facing objective to Meta optimization goal
export const mapObjectiveToOptimizationGoal = (objective) => {
  const map = {
    AWARENESS: 'REACH',
    TRAFFIC: 'LINK_CLICKS',
    ENGAGEMENT: 'POST_ENGAGEMENT',
    LEADS: 'LEAD_GENERATION',
    SALES: 'OFFSITE_CONVERSIONS',
  };
  return map[objective] || 'LINK_CLICKS';
};

// Format cents to dollar string
export const centsToDollars = (cents) => (cents / 100).toFixed(2);

// Format large numbers
export const formatNumber = (num) => {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return String(num);
};

// Calculate estimated reach based on budget and objective
export const estimateReach = (dailyBudgetCents, durationDays = 7) => {
  // Rough estimate: $1 = ~500 impressions, CTR ~2%, so reach ≈ budget * 400
  const dailyDollars = dailyBudgetCents / 100;
  const dailyReach = Math.round(dailyDollars * 400);
  return {
    min: Math.round(dailyReach * 0.7 * durationDays),
    max: Math.round(dailyReach * 1.3 * durationDays),
  };
};
