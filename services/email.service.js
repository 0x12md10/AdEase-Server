import nodemailer from 'nodemailer';

const createTransporter = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

export const sendEmail = async ({ to, subject, html, text }) => {
  if (!process.env.SMTP_HOST) {
    console.warn('Email not configured — skipping send to:', to);
    return;
  }
  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"AdEase" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
    text,
  });
};

export const sendWelcomeEmail = (user) =>
  sendEmail({
    to: user.email,
    subject: 'Welcome to AdEase!',
    html: `<h2>Welcome, ${user.name}!</h2><p>You're all set to create your first ad in under 3 minutes.</p><p><a href="${process.env.CLIENT_URL}/dashboard">Go to Dashboard</a></p>`,
    text: `Welcome, ${user.name}! Head to ${process.env.CLIENT_URL}/dashboard to create your first ad.`,
  });

export const sendAdPublishedEmail = (user, ad) =>
  sendEmail({
    to: user.email,
    subject: 'Your ad is now live!',
    html: `<h2>Your ad "${ad.copy.headline}" is live!</h2><p>Your ad is now running on ${ad.platforms.join(' and ')}.</p><p><a href="${process.env.CLIENT_URL}/ads/${ad._id}">View Performance</a></p>`,
    text: `Your ad "${ad.copy.headline}" is now live on ${ad.platforms.join(' and ')}.`,
  });

export const sendAdRejectedEmail = (user, ad) =>
  sendEmail({
    to: user.email,
    subject: 'Your ad was rejected',
    html: `<h2>Ad Rejection Notice</h2><p>Your ad "${ad.copy.headline}" was rejected by Meta.</p><p>Reason: ${ad.rejectionReason || 'Policy violation'}</p><p><a href="${process.env.CLIENT_URL}/ads/${ad._id}">Edit Ad</a></p>`,
    text: `Your ad "${ad.copy.headline}" was rejected. Reason: ${ad.rejectionReason || 'Policy violation'}`,
  });
