import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.JWT_SECRET?.slice(0, 32).padEnd(32, '0') || '00000000000000000000000000000000';

const encrypt = (text) => {
  if (!text) return null;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
};

const decrypt = (text) => {
  if (!text) return null;
  try {
    const [ivHex, encryptedHex] = text.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
  } catch {
    return null;
  }
};

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, default: null },
    avatar: { type: String, default: null },
    businessName: { type: String, default: '' },
    businessCategory: {
      type: String,
      enum: ['restaurant', 'retail', 'salon', 'fitness', 'coaching', 'other'],
      default: 'other',
    },
    businessDescription: { type: String, default: '' },

    metaAuth: {
      accessToken: { type: String, default: null }, // stored encrypted
      tokenExpiresAt: { type: Date, default: null },
      adAccountId: { type: String, default: null },
      pageId: { type: String, default: null },
      instagramAccountId: { type: String, default: null },
      connectedAt: { type: Date, default: null },
    },

    subscription: {
      plan: { type: String, enum: ['free', 'starter', 'growth', 'agency'], default: 'free' },
      stripeCustomerId: { type: String, default: null },
      stripeSubscriptionId: { type: String, default: null },
      currentPeriodEnd: { type: Date, default: null },
      status: { type: String, enum: ['active', 'past_due', 'canceled'], default: 'active' },
    },

    onboardingComplete: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Encrypt Meta access token before save
userSchema.pre('save', function (next) {
  if (this.isModified('metaAuth.accessToken') && this.metaAuth?.accessToken) {
    // Only encrypt if not already encrypted (doesn't contain ':')
    if (!this.metaAuth.accessToken.includes(':')) {
      this.metaAuth.accessToken = encrypt(this.metaAuth.accessToken);
    }
  }
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.getDecryptedMetaToken = function () {
  return decrypt(this.metaAuth?.accessToken);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  if (obj.metaAuth?.accessToken) obj.metaAuth.accessToken = '[REDACTED]';
  return obj;
};

export default mongoose.model('User', userSchema);
