/* Transactional email through Resend (https://resend.com).
   Without RESEND_API_KEY the link is printed to the server console, so the
   flow works in local development. A send that fails returns sent: false, so
   the page can tell the user instead of saying "check your inbox". */

const ENDPOINT = 'https://api.resend.com/emails';
const TEST_FROM = 'Cheque Manager <onboarding@resend.dev>';

export function mailConfig() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || TEST_FROM).trim();
  return { apiKey: apiKey, from: from };
}

export function mailConfigured() {
  return mailConfig().apiKey.length > 0;
}

export function resetLinkText(link) {
  return (
    'Someone asked to reset the password for this Cheque Manager account.\n\n' +
    'Open this link to set a new password:\n' +
    link +
    '\n\nThe link works for 1 hour and can be used once.\n' +
    'If you did not ask for this, you can ignore this email.'
  );
}

function resetLinkHtml(link) {
  const safe = String(link).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return (
    '<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#101826;line-height:1.55;max-width:520px">' +
    '<h2 style="font-size:18px;margin:0 0 8px">Reset your Cheque Manager password</h2>' +
    '<p style="margin:0 0 16px;color:#5C6B7D">Someone asked to reset the password for this account.</p>' +
    '<p style="margin:0 0 20px"><a href="' + safe + '" ' +
    'style="display:inline-block;background:#0A7C58;color:#FFFFFF;text-decoration:none;' +
    'padding:12px 18px;border-radius:10px;font-weight:600">Set a new password</a></p>' +
    '<p style="margin:0 0 8px;color:#5C6B7D;font-size:13px">The link works for 1 hour and can be used once.</p>' +
    '<p style="margin:0;color:#5C6B7D;font-size:13px">If you did not ask for this, you can ignore this email.</p>' +
    '</div>'
  );
}

export function verifyLinkText(link) {
  return (
    'Confirm the email address for your new Cheque Manager account.\n\n' +
    'Open this link to finish signing up:\n' +
    link +
    '\n\nThe link works for 24 hours and can be used once.\n' +
    'If you did not sign up, you can ignore this email.'
  );
}

function verifyLinkHtml(link) {
  const safe = String(link).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return (
    '<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#101826;line-height:1.55;max-width:520px">' +
    '<h2 style="font-size:18px;margin:0 0 8px">Confirm your email address</h2>' +
    '<p style="margin:0 0 16px;color:#5C6B7D">Finish creating your Cheque Manager account with the button below.</p>' +
    '<p style="margin:0 0 20px"><a href="' + safe + '" ' +
    'style="display:inline-block;background:#0A7C58;color:#FFFFFF;text-decoration:none;' +
    'padding:12px 18px;border-radius:10px;font-weight:600">Confirm my email</a></p>' +
    '<p style="margin:0 0 8px;color:#5C6B7D;font-size:13px">The link works for 24 hours and can be used once.</p>' +
    '<p style="margin:0;color:#5C6B7D;font-size:13px">If you did not sign up, you can ignore this email.</p>' +
    '</div>'
  );
}

// Returns { sent: true } or { sent: false, reason }. Never throws: a mail
// failure must not hide the account from the sign-up page.
async function sendEmail(to, subject, text, html, label, link) {
  const { apiKey, from } = mailConfig();

  if (!apiKey) {
    console.log('[mail] RESEND_API_KEY is not set. ' + label + ' for ' + to + ': ' + link);
    // The link goes back to the caller too, so the page can show it while
    // email is not set up. With a key this field is never filled in.
    return { sent: false, reason: 'no-key', link: link };
  }

  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        from: from,
        to: [to],
        subject: subject,
        text: text,
        html: html
      })
    });
  } catch (e) {
    console.error('[mail] Could not reach Resend for ' + to + ': ' + e.message);
    return { sent: false, reason: 'network' };
  }

  if (!res.ok) {
    const detail = await res.text();
    console.error(
      '[mail] Resend refused ' + label + ' to ' + to + ' from ' + from + ': ' + res.status + ' ' +
        detail.slice(0, 300)
    );
    return { sent: false, reason: 'resend-' + res.status };
  }

  console.log('[mail] Sent ' + label + ' to ' + to + ' from ' + from);
  return { sent: true };
}

export async function sendVerifyEmail(to, link) {
  return sendEmail(
    to,
    'Confirm your Cheque Manager email',
    verifyLinkText(link),
    verifyLinkHtml(link),
    'confirm link',
    link
  );
}

export async function sendPasswordResetEmail(to, link) {
  return sendEmail(
    to,
    'Reset your Cheque Manager password',
    resetLinkText(link),
    resetLinkHtml(link),
    'reset link',
    link
  );
}
