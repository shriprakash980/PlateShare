/**
 * PlateShare - Resilient Nodemailer Email Utility with Exponential Backoff
 * 
 * DESIGN DECISIONS:
 * 1. Exponential Backoff & Retry Logic:
 *    Email deliverability is prone to transient network hiccups, rate-limits, or SMTP dropouts.
 *    Any outbound email automatically retries up to 3 times with exponentially increasing
 *    delays (500ms -> 1000ms -> 2000ms).
 * 
 * 2. Adaptive Transporter (Production vs Development/Testing):
 *    If real SMTP settings (SMTP_HOST, SMTP_USER, etc.) are present in environment variables,
 *    Nodemailer dispatches real emails. In local development or test mode, it safely falls back
 *    to an internal JSON/mock transporter, guaranteeing that test suites never freeze or leak real emails.
 */

const nodemailer = require('nodemailer');
const env = require('../config/env');
const logger = require('./logger');

// Initialize transporter based on environment
let transporter;

if (env.SMTP_HOST && env.SMTP_USER) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: parseInt(env.SMTP_PORT || '587', 10),
    secure: env.SMTP_SECURE === 'true',
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS
    }
  });
} else {
  // Safe mock transporter for local development, academic demo, and Jest tests
  transporter = nodemailer.createTransport({
    jsonTransport: true
  });
}

/**
 * Sends an email with automatic retries and exponential backoff
 */
const sendEmailWithRetry = async ({ to, subject, html, text }, maxRetries = 3) => {
  let attempt = 0;
  let delayMs = 500;

  while (attempt < maxRetries) {
    attempt++;
    try {
      const from = env.EMAIL_FROM || '"PlateShare Platform" <alerts@plateshare.org>';
      const plainText = text || (html ? html.replace(/<[^>]+>/g, '') : '');

      const info = await transporter.sendMail({
        from,
        to,
        subject,
        text: plainText,
        html
      });

      logger.info(
        `Email dispatched to ${to} (Subject: "${subject}") on attempt ${attempt}. Info: ${info.messageId || 'OK'}`
      );
      return { success: true, messageId: info.messageId || 'mock-id', attempt };
    } catch (err) {
      logger.warn(`Email delivery attempt ${attempt}/${maxRetries} to ${to} failed: ${err.message}`);
      if (attempt >= maxRetries) {
        logger.error(`Email delivery permanently failed for ${to} after ${maxRetries} attempts.`);
        return { success: false, error: err.message, attempts: attempt };
      }
      // Exponential backoff delay
      await new Promise((res) => setTimeout(res, delayMs));
      delayMs *= 2;
    }
  }
};

// =============================================================================
// Clean HTML Email Templates
// =============================================================================

const sendNewListingNearbyEmail = async (to, listing) => {
  const subject = `🍲 Surplus Food Alert: ${listing.title} available near you!`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; rounded: 16px;">
      <h2 style="color: #16a34a; margin-top: 0;">PlateShare Surplus Rescue Alert</h2>
      <p>Hello Food Hero,</p>
      <p>A new surplus food batch was just listed in your neighborhood:</p>
      <div style="background-color: #f8fafc; padding: 15px; border-radius: 12px; margin: 15px 0;">
        <h3 style="margin: 0 0 8px 0; color: #0f172a;">${listing.title}</h3>
        <p style="margin: 4px 0; font-size: 13px; color: #475569;"><strong>Dietary:</strong> ${listing.dietary_type}</p>
        <p style="margin: 4px 0; font-size: 13px; color: #475569;"><strong>Portions:</strong> ${listing.available_quantity || listing.quantity} ${listing.unit}</p>
        <p style="margin: 4px 0; font-size: 13px; color: #475569;"><strong>Approximate Area:</strong> ${listing.approximate_area}</p>
        <p style="margin: 4px 0; font-size: 13px; color: #dc2626;"><strong>Expires:</strong> ${new Date(listing.expires_at).toLocaleTimeString()}</p>
      </div>
      <p style="font-size: 13px; color: #64748b;">Log in to your PlateShare dashboard to reserve these meals before they expire.</p>
    </div>
  `;
  return await sendEmailWithRetry({ to, subject, html });
};

const sendReservationConfirmedEmail = async (to, reservation) => {
  const subject = `🎟️ Reservation Confirmed! Your Pickup Code is ${reservation.pickup_code}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 16px;">
      <h2 style="color: #16a34a; margin-top: 0;">PlateShare Food Rescue Hold</h2>
      <p>Your reservation has been confirmed and held for pickup:</p>
      <div style="background-color: #ecfdf5; border: 2px dashed #10b981; padding: 20px; border-radius: 12px; text-align: center; margin: 20px 0;">
        <p style="margin: 0; font-size: 12px; font-weight: bold; color: #065f46; text-transform: uppercase;">Your 6-Digit Handover Code</p>
        <h1 style="margin: 10px 0; font-family: monospace; font-size: 36px; letter-spacing: 6px; color: #047857;">${reservation.pickup_code}</h1>
        <p style="margin: 0; font-size: 12px; color: #047857;">Present this code to the restaurant counter to claim your food.</p>
      </div>
      <div style="background-color: #f8fafc; padding: 15px; border-radius: 12px; margin: 15px 0;">
        <p style="margin: 4px 0; font-size: 13px;"><strong>Item:</strong> ${reservation.listing_title || 'Surplus Meal Batch'}</p>
        <p style="margin: 4px 0; font-size: 13px;"><strong>Portions:</strong> ${reservation.quantity}</p>
        <p style="margin: 4px 0; font-size: 13px; color: #b45309;"><strong>Exact Pickup Address:</strong> ${reservation.exact_address || reservation.listing_exact_address}</p>
      </div>
      <p style="font-size: 12px; color: #64748b;">Notice: Food is held for 45 minutes. Unclaimed meals will be released back to surplus inventory.</p>
    </div>
  `;
  return await sendEmailWithRetry({ to, subject, html });
};

const sendPickupReminderEmail = async (to, reservation) => {
  const subject = `⏰ Pickup Reminder: 15 minutes left for reservation #${reservation.pickup_code}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #fed7aa; border-radius: 16px;">
      <h2 style="color: #c2410c; margin-top: 0;">Pickup Hold Expiring Soon!</h2>
      <p>Your food rescue hold for code <strong>${reservation.pickup_code}</strong> is nearing expiration.</p>
      <p>Please head to the pickup location: <strong>${reservation.exact_address || reservation.listing_exact_address}</strong>.</p>
    </div>
  `;
  return await sendEmailWithRetry({ to, subject, html });
};

const sendListingExpiredEmail = async (to, listing) => {
  const subject = `⚠️ Food Listing Expired: ${listing.title}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 16px;">
      <h3 style="color: #64748b; margin-top: 0;">Listing Expiration Notice</h3>
      <p>Your surplus food listing <strong>${listing.title}</strong> has reached its use-by time and has been moved to EXPIRED status per food safety regulations.</p>
    </div>
  `;
  return await sendEmailWithRetry({ to, subject, html });
};

const sendVerificationStatusEmail = async (to, orgName, status, notes = '') => {
  const isApproved = status === 'VERIFIED';
  const subject = isApproved
    ? `🎉 Congratulations! Your PlateShare Organization is Verified`
    : `PlateShare Organization Verification Update: ${status}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 16px;">
      <h2 style="color: ${isApproved ? '#16a34a' : '#dc2626'}; margin-top: 0;">
        ${isApproved ? 'Organization Verified!' : 'Verification Update'}
      </h2>
      <p>Hello ${orgName},</p>
      <p>Your organization registration has been reviewed by PlateShare Administrators.</p>
      <p><strong>Status:</strong> <span style="font-weight: bold; color: ${isApproved ? '#16a34a' : '#dc2626'};">${status}</span></p>
      ${notes ? `<p><strong>Administrator Notes:</strong> ${notes}</p>` : ''}
      <p style="font-size: 13px; color: #64748b;">
        ${isApproved
          ? 'You now have full access to publish surplus food listings or claim bulk NGO rescue batches!'
          : 'Please review the notes above or contact support to re-apply.'}
      </p>
    </div>
  `;
  return await sendEmailWithRetry({ to, subject, html });
};

module.exports = {
  sendEmailWithRetry,
  sendNewListingNearbyEmail,
  sendReservationConfirmedEmail,
  sendPickupReminderEmail,
  sendListingExpiredEmail,
  sendVerificationStatusEmail,
  getTransporter: () => transporter
};
