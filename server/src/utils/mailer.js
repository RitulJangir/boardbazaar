// Zero-dependency transactional email notifier using Node's built-in fetch().
// Supports Brevo (free 300 emails/day with startupbillboard@gmail.com) or Resend.

const DEFAULT_FROM_EMAIL = process.env.MAIL_FROM_EMAIL || 'startupbillboard@gmail.com';
const DEFAULT_FROM_NAME = process.env.MAIL_FROM_NAME || 'BoardBazaar';
const APP_URL = (process.env.APP_URL || 'https://boardbazaar.onrender.com').replace(/\/$/, '');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendEmail({ to, subject, html, text }) {
  if (!to || !String(to).includes('@')) return { skipped: true, reason: 'No recipient email' };

  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();

  if (!brevoKey && !resendKey) {
    return { skipped: true, reason: 'No BREVO_API_KEY or RESEND_API_KEY configured' };
  }

  try {
    if (brevoKey) {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          sender: { name: DEFAULT_FROM_NAME, email: DEFAULT_FROM_EMAIL },
          to: [{ email: to }],
          subject,
          htmlContent: html,
          textContent: text
        })
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        console.error('Brevo email error:', res.status, errBody);
        return { ok: false };
      }
      return { ok: true, provider: 'brevo' };
    }

    if (resendKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: `${DEFAULT_FROM_NAME} <${DEFAULT_FROM_EMAIL}>`,
          to: [to],
          subject,
          html,
          text
        })
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        console.error('Resend email error:', res.status, errBody);
        return { ok: false };
      }
      return { ok: true, provider: 'resend' };
    }
  } catch (err) {
    console.error('Email send failed:', err.message);
  }
  return { ok: false };
}

function wrapEmail(title, bodyHtml, ctaLabel, ctaPath = '/') {
  const link = `${APP_URL}${ctaPath}`;
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#0f172a;">
      <div style="background:#0f172a;color:#ffffff;padding:18px 24px;">
        <strong style="font-size:18px;">BoardBazaar</strong>
        <span style="font-size:12px;color:#94a3b8;margin-left:8px;">India OOH Marketplace</span>
      </div>
      <div style="padding:24px;">
        <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">${escapeHtml(title)}</h2>
        <div style="font-size:14px;line-height:1.6;color:#334155;">${bodyHtml}</div>
        <div style="margin-top:22px;">
          <a href="${link}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:bold;">
            ${escapeHtml(ctaLabel)}
          </a>
        </div>
      </div>
      <div style="background:#f8fafc;padding:12px 24px;font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;">
        Sent by BoardBazaar (${escapeHtml(DEFAULT_FROM_EMAIL)}). Never pay unverified registration fees to third-party brokers.
      </div>
    </div>
  `;
}

function notifyNewChatMessage({ recipientEmail, senderName, billboardTitle, messageBody }) {
  const html = wrapEmail(
    `New message about "${billboardTitle}"`,
    `<p><strong>${escapeHtml(senderName)}</strong> sent you a message on BoardBazaar:</p>
     <blockquote style="margin:12px 0;padding:10px 14px;background:#f1f5f9;border-left:3px solid #0f172a;border-radius:4px;">
       ${escapeHtml(messageBody)}
     </blockquote>
     <p>Open BoardBazaar Chats to reply or unlock WhatsApp.</p>`,
    'Reply in BoardBazaar Chat',
    '/'
  );
  return sendEmail({
    to: recipientEmail,
    subject: `New message from ${senderName} — ${billboardTitle}`,
    html,
    text: `${senderName} sent a message about ${billboardTitle}: "${messageBody}". Reply at ${APP_URL}`
  });
}

function notifyNewBooking({ sellerEmail, buyerName, campaignName, billboardTitle, startDate, months, grandTotal }) {
  const formattedTotal = '₹' + Number(grandTotal || 0).toLocaleString('en-IN');
  const html = wrapEmail(
    `Action Required: Booking Request for ${billboardTitle}`,
    `<p><strong>${escapeHtml(buyerName || 'An advertiser')}</strong> requested to book your billboard on BoardBazaar.</p>
     <ul style="padding-left:18px;">
       <li><strong>Status:</strong> Pending Your Approval</li>
       <li><strong>Campaign:</strong> ${escapeHtml(campaignName)}</li>
       <li><strong>Start Date:</strong> ${escapeHtml(startDate)} (${escapeHtml(months)} month(s))</li>
       <li><strong>Estimated Total (incl. GST):</strong> ${escapeHtml(formattedTotal)}</li>
     </ul>
     <p>Open <strong>Seller Hub</strong> to check availability and <strong>Approve</strong> or <strong>Reject</strong> this request.</p>`,
    'Review & Approve in Seller Hub',
    '/'
  );
  return sendEmail({
    to: sellerEmail,
    subject: `Booking Request (Pending Approval) — ${billboardTitle}`,
    html,
    text: `New booking request for ${billboardTitle} by ${buyerName}. Campaign: ${campaignName}, Start: ${startDate}, Total: ${formattedTotal}. Review in Seller Hub at ${APP_URL}`
  });
}

function notifyBookingStatusUpdate({ buyerEmail, buyerName, billboardTitle, campaignName, status }) {
  const isApproved = status === 'Approved' || status === 'Confirmed';
  const headline = isApproved
    ? `Booking Approved: ${billboardTitle}`
    : status === 'Rejected'
    ? `Booking Declined: ${billboardTitle}`
    : `Booking Updated (${status}): ${billboardTitle}`;

  const message = isApproved
    ? `<p>Hi ${escapeHtml(buyerName)},</p>
       <p>Good news! The media owner has <strong>approved</strong> your campaign booking <strong>"${escapeHtml(campaignName)}"</strong> for <strong>${escapeHtml(billboardTitle)}</strong>.</p>
       <p>Open BoardBazaar Chat to finalize artwork, municipal permit copies, and GST invoicing.</p>`
    : status === 'Rejected'
    ? `<p>Hi ${escapeHtml(buyerName)},</p>
       <p>The media owner could not approve your booking request for <strong>${escapeHtml(billboardTitle)}</strong> (likely due to offline scheduling conflict).</p>
       <p>You can browse other available sites nearby or post a Bulk Campaign Requirement for instant seller pitches.</p>`
    : `<p>Hi ${escapeHtml(buyerName)},</p>
       <p>Your booking <strong>"${escapeHtml(campaignName)}"</strong> for <strong>${escapeHtml(billboardTitle)}</strong> has been marked <strong>${escapeHtml(status)}</strong>.</p>`;

  const html = wrapEmail(headline, message, 'View My Rentals', '/');
  return sendEmail({
    to: buyerEmail,
    subject: headline,
    html,
    text: `${headline} — Campaign: ${campaignName}. Check your rentals at ${APP_URL}`
  });
}

function notifyNewCampaignPitch({ buyerEmail, sellerName, campaignTitle, proposedPrice, message }) {
  const formattedRate = proposedPrice ? '₹' + Number(proposedPrice).toLocaleString('en-IN') + '/mo' : 'Custom Quote';
  const html = wrapEmail(
    `New Seller Pitch for "${campaignTitle}"`,
    `<p><strong>${escapeHtml(sellerName)}</strong> pitched a board for your bulk campaign requirement.</p>
     <p><strong>Proposed Rate:</strong> ${escapeHtml(formattedRate)}</p>
     <blockquote style="margin:12px 0;padding:10px 14px;background:#f1f5f9;border-left:3px solid #0f172a;border-radius:4px;">
       ${escapeHtml(message)}
     </blockquote>`,
    'View Incoming Pitches',
    '/campaigns'
  );
  return sendEmail({
    to: buyerEmail,
    subject: `New Seller Pitch — ${campaignTitle}`,
    html,
    text: `${sellerName} pitched ${formattedRate} on "${campaignTitle}": ${message}. View at ${APP_URL}/campaigns`
  });
}

function notifyNewRawProperty({ property, ownerEmail }) {
  const adminEmail = (process.env.ADMIN_EMAIL || DEFAULT_FROM_EMAIL).split(',')[0].trim();
  const html = wrapEmail(
    `New Raw Property Registered: ${property.tracking_code}`,
    `<p>A landowner submitted a raw space for hoarding verification:</p>
     <ul style="padding-left:18px;">
       <li><strong>Tracking ID:</strong> ${escapeHtml(property.tracking_code)}</li>
       <li><strong>Space Type:</strong> ${escapeHtml(property.property_type)} (${escapeHtml(property.owner_type)})</li>
       <li><strong>Location:</strong> ${escapeHtml(property.locality)}, ${escapeHtml(property.city)}</li>
       <li><strong>Contact Phone:</strong> ${escapeHtml(property.contact_phone)}</li>
       <li><strong>Owner Email:</strong> ${escapeHtml(ownerEmail || 'N/A')}</li>
     </ul>`,
    'Review in BoardBazaar',
    '/offer-property'
  );
  return sendEmail({
    to: adminEmail,
    subject: `New Raw Property Application (${property.tracking_code}) — ${property.city}`,
    html,
    text: `New raw property ${property.tracking_code} in ${property.locality}, ${property.city}. Phone: ${property.contact_phone}`
  });
}

module.exports = {
  sendEmail,
  notifyNewChatMessage,
  notifyNewBooking,
  notifyBookingStatusUpdate,
  notifyNewCampaignPitch,
  notifyNewRawProperty
};
