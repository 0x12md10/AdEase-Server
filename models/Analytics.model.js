import mongoose from 'mongoose';

const analyticsSchema = new mongoose.Schema(
  {
    adId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ad', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: Date, required: true },

    metrics: {
      impressions: { type: Number, default: 0 },
      reach: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      ctr: { type: Number, default: 0 },
      cpc: { type: Number, default: 0 }, // in cents
      cpm: { type: Number, default: 0 }, // in cents
      spend: { type: Number, default: 0 }, // in cents
      frequency: { type: Number, default: 0 },
      conversions: { type: Number, default: 0 },
      costPerConversion: { type: Number, default: 0 },
    },

    breakdown: {
      byAge: [
        {
          ageRange: String,
          impressions: { type: Number, default: 0 },
          clicks: { type: Number, default: 0 },
        },
      ],
      byGender: [
        {
          gender: String,
          impressions: { type: Number, default: 0 },
          clicks: { type: Number, default: 0 },
        },
      ],
      byPlacement: [
        {
          placement: String,
          impressions: { type: Number, default: 0 },
          clicks: { type: Number, default: 0 },
        },
      ],
    },

    syncedFromMetaAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Unique per ad per day
analyticsSchema.index({ adId: 1, date: 1 }, { unique: true });

export default mongoose.model('Analytics', analyticsSchema);
