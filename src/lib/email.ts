// إرسال بريد من المنصة (إشعار إدارة عند تسجيل جديد، وبريد تفعيل للطالب).
// بيشتغل بأي مزوّد من الاتنين لو المفتاح موجود في متغيرات البيئة:
//   RESEND_API_KEY        (https://resend.com)  + ACADEMY_EMAIL_FROM
//   BREVO_API_KEY         (https://brevo.com)   + ACADEMY_EMAIL_FROM
// من غير مفتاح، الدالة بتسجّل تحذير وبترجع false — ومفيش أي تعطيل لباقي العملية.

type Mail = { to: string; subject: string; text: string; html?: string };

function splitFrom(value: string) {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1] || 'ABASS ACADEMY', email: match[2] };
  return { name: 'ABASS ACADEMY', email: value.trim() };
}

export function emailConfigured() {
  return Boolean((process.env.RESEND_API_KEY || process.env.BREVO_API_KEY) && process.env.ACADEMY_EMAIL_FROM);
}

export async function sendEmail(mail: Mail): Promise<boolean> {
  const resend = process.env.RESEND_API_KEY;
  const brevo = process.env.BREVO_API_KEY;
  const from = process.env.ACADEMY_EMAIL_FROM ?? '';
  if (!from || (!resend && !brevo)) {
    console.warn('[email] skipped (no provider configured):', mail.subject);
    return false;
  }
  try {
    if (resend) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + resend },
        body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
        cache: 'no-store',
      });
      if (!res.ok) { console.error('[email] resend failed', res.status, (await res.text()).slice(0, 300)); return false; }
      return true;
    }
    const sender = splitFrom(from);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-key': String(brevo) },
      body: JSON.stringify({
        sender,
        to: [{ email: mail.to }],
        subject: mail.subject,
        textContent: mail.text,
        htmlContent: mail.html,
      }),
      cache: 'no-store',
    });
    if (!res.ok) { console.error('[email] brevo failed', res.status, (await res.text()).slice(0, 300)); return false; }
    return true;
  } catch (error) {
    console.error('[email] send failed', error instanceof Error ? error.message : 'unknown');
    return false;
  }
}

/** بريد الإدارة اللي بيوصله إشعار التسجيلات الجديدة. */
export function adminEmail() {
  return process.env.ACADEMY_ADMIN_EMAIL || 'osamabass1975@gmail.com';
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://abass-academy-iw8q.vercel.app').replace(/\/$/, '');
}
