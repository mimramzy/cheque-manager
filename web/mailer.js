/* Transactional email through Resend (https://resend.com).
   Without RESEND_API_KEY the reset link is printed to the server console, so
   the flow works in local development. */

const ENDPOINT = 'https://api.resend.com/emails';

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

export async function sendVerifyEmail(to, link) {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'Cheque Manager <onboarding@resend.dev>').trim();

  if (!apiKey) {
    console.log('[mail] RESEND_API_KEY is not set. Confirm link for ' + to + ': ' + link);
    return { sent: false, dev: true };
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + apiKey,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      from: from,
      to: [to],
      subject: 'Confirm your Cheque Manager email',
      text: verifyLinkText(link),
      html: verifyLinkHtml(link)
    })
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error('Resend returned ' + res.status + ': ' + detail.slice(0, 300));
  }
  return { sent: true };
}

export async function sendPasswordResetEmail(to, link) {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'Cheque Manager <onboarding@resend.dev>').trim();

  if (!apiKey) {
    console.log('[mail] RESEND_API_KEY is not set. Reset link for ' + to + ': ' + link);
    return { sent: false, dev: true };
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + apiKey,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      from: from,
      to: [to],
      subject: 'Reset your Cheque Manager password',
      text: resetLinkText(link),
      html: resetLinkHtml(link)
    })
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error('Resend returned ' + res.status + ': ' + detail.slice(0, 300));
  }
  return { sent: true };
}
