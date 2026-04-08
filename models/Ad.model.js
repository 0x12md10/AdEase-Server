import mongoose from 'mongoose';

const adSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    creative: {
      type: { type: String, enum: ['image', 'video'], required: true },
      originalUrl: { type: String, required: true },
      thumbnailUrl: { type: String, default: null },
      cloudinaryPublicId: { type: String, required: true },
    },

    copy: {
      headline: { type: String, default: '' },
      primaryText: { type: String, default: '' },
      callToAction: {
        type: String,
        enum: ['LEARN_MORE', 'SHOP_NOW', 'CONTACT_US', 'BOOK_NOW', 'SIGN_UP', 'GET_OFFER'],
        default: 'LEARN_MORE',
      },
      linkUrl: { type: String, default: '' },
    },

    targeting: {
      objective: {
        type: String,
        enum: ['AWARENESS', 'TRAFFIC', 'ENGAGEMENT', 'LEADS', 'SALES'],
        default: 'TRAFFIC',
      },
      ageMin: { type: Number, default: 18 },
      ageMax: { type: Number, default: 65 },
      genders: [{ type: String, enum: ['all', 'male', 'female'] }],
      locations: [
        {
          country: { type: String, default: 'US' },
          city: { type: String, default: '' },
          radius: { type: Number, default: 25 },
        },
      ],
      interests: [{ type: String }],
      behaviors: [{ type: String }],
    },

    budget: {
      type: { type: String, enum: ['daily', 'lifetime'], default: 'daily' },
      amount: { type: Number, default: 1000 }, // in cents
      currency: { type: String, default: 'USD' },
    },

    schedule: {
      startDate: { type: Date, default: Date.now },
      endDate: { type: Date, default: null },
      runContinuously: { type: Boolean, default: true },
    },

    platforms: [{ type: String, enum: ['facebook', 'instagram'] }],

    metaIds: {
      campaignId: { type: String, default: null },
      adSetId: { type: String, default: null },
      adId: { type: String, default: null },
      adCreativeId: { type: String, default: null },
    },

    status: {
      type: String,
      enum: ['draft', 'review', 'active', 'paused', 'completed', 'rejected', 'error'],
      default: 'draft',
      index: true,
    },
    rejectionReason: { type: String, default: null },
    errorDetails: { type: String, default: null },

    aiSuggestions: {
      headlines: [{ type: String }],
      captions: [{ type: String }],
      audiences: [{ type: String }],
      generatedAt: { type: Date, default: null },
    },

    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Ad', adSchema);
