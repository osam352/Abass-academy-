// إرسال بريد المنصة من سيرفر Next.js نفسه عبر Gmail SMTP (Nodemailer).
// البيانات السرية كلها من متغيرات البيئة فقط:
//   GMAIL_USER           بريد الجيميل (Osamabass1975@gmail.com)
//   GMAIL_APP_PASSWORD   App Password من جوجل (16 حرف) — مش كلمة مرور الحساب
//   ACADEMY_EMAIL_FROM   اختياري: صيغة المُرسل الظاهرة، مثال: أكاديمية عباس <...@gmail.com>
// من غير المتغيرين الأولين، الدوال بترجع فشل واضح ومافيش أي إرسال.

import nodemailer from 'nodemailer';

type Transport = ReturnType<typeof nodemailer.createTransport>;

export type MailResult = { ok: true; messageId: string } | { ok: false; reason: string };

export function gmailConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

export function mailFrom() {
  const explicit = process.env.ACADEMY_EMAIL_FROM?.trim();
  if (explicit) return explicit;
  return `أكاديمية عباس <${process.env.GMAIL_USER}>`;
}

let transport: Transport | null = null;

function getTransport(): Transport | null {
  if (!gmailConfigured()) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.GMAIL_SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.GMAIL_SMTP_PORT || 587),
      secure: false, // 587 = STARTTLS، مش SSL مباشر
      requireTLS: true,
      auth: {
        user: process.env.GMAIL_USER as string,
        pass: process.env.GMAIL_APP_PASSWORD as string,
      },
      // حدود زمنية مناسبة لدوال Vercel: ما نعلّقش الطلب أكتر من كذا ثانية.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      pool: false,
    });
  }
  return transport;
}

export async function sendMail(mail: { to: string; subject: string; text: string; html: string }): Promise<MailResult> {
  const tx = getTransport();
  if (!tx) return { ok: false, reason: 'not_configured' };
  try {
    const info = await tx.sendMail({ from: mailFrom(), to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
    return { ok: true, messageId: String(info.messageId ?? '') };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown';
    console.error('[mailer] gmail smtp failed:', reason);
    return { ok: false, reason };
  }
}

/** قالب رسالة استعادة كلمة المرور — عربي RTL، متوافق مع عملاء البريد، وبدون أي كلمة مرور. */
export function passwordResetEmail(link: string) {
  const safe = link.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const text = [
    'أكاديمية عباس',
    '',
    'وصلنا طلب لإعادة تعيين كلمة المرور لحسابك.',
    'افتح الرابط التالي لتعيين كلمة مرور جديدة:',
    link,
    '',
    'الرابط صالح لمدة ساعة واحدة ولمرة واحدة فقط.',
    'لن نرسل لك كلمة مرور جديدة بالبريد — أنت من يختارها من الرابط.',
    'لو مش أنت اللي طلبت الاستعادة، تجاهل الرسالة — كلمة مرورك مش هتتغير.',
    '',
    'أكاديمية عباس — رسالة تلقائية، مفيش رد على هذا البريد.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>إعادة تعيين كلمة المرور</title></head>
<body style="margin:0;padding:0;background:#eef2fa;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2fa;padding:24px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dbe3f2;">
    <tr><td style="background:#0f2347;padding:22px 24px;text-align:right;">
      <div style="color:#c9a24b;font-size:13px;letter-spacing:1px;">ABASS ACADEMY</div>
      <div style="color:#ffffff;font-size:21px;font-weight:800;margin-top:4px;">أكاديمية عباس</div>
    </td></tr>
    <tr><td style="padding:26px 24px 8px;text-align:right;">
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f2347;">إعادة تعيين كلمة المرور</h1>
      <p style="margin:0 0 12px;font-size:15px;line-height:1.9;color:#334155;">وصلنا طلب لإعادة تعيين كلمة المرور لحسابك في أكاديمية عباس. اضغط الزر التالي لتعيين كلمة مرور جديدة.</p>
    </td></tr>
    <tr><td align="center" style="padding:8px 24px 4px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#0f2347;border-radius:10px;">
        <a href="${safe}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;">تعيين كلمة مرور جديدة</a>
      </td></tr></table>
    </td></tr>
    <tr><td style="padding:18px 24px 0;text-align:right;">
      <p style="margin:0 0 8px;font-size:13px;line-height:1.9;color:#475569;">لو الزر مش شغال، انسخ الرابط ده في المتصفح:</p>
      <p style="margin:0 0 16px;font-size:12px;line-height:1.7;color:#0f2347;word-break:break-all;direction:ltr;text-align:left;background:#f5f7fc;border:1px solid #dbe3f2;border-radius:8px;padding:10px;">${safe}</p>
    </td></tr>
    <tr><td style="padding:0 24px 22px;text-align:right;">
      <ul style="margin:0;padding:0 18px 0 0;font-size:13px;line-height:1.9;color:#475569;">
        <li>الرابط صالح لمدة ساعة واحدة ولمرة واحدة فقط.</li>
        <li>لن نرسل لك كلمة مرور جديدة بالبريد — أنت من يختارها من الرابط.</li>
        <li>لو مش أنت اللي طلبت الاستعادة، تجاهل الرسالة وكلمة مرورك هتفضل زي ما هي.</li>
      </ul>
    </td></tr>
    <tr><td style="background:#f5f7fc;border-top:1px solid #dbe3f2;padding:14px 24px;text-align:right;">
      <p style="margin:0;font-size:12px;color:#64748b;">أكاديمية عباس — رسالة تلقائية، مفيش رد على هذا البريد.</p>
    </td></tr>
  </table>
</td></tr></table></body></html>`;

  return { subject: 'إعادة تعيين كلمة المرور — أكاديمية عباس', text, html };
}
