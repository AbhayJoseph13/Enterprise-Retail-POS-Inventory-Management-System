import nodemailer from 'nodemailer';

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailSendResult {
  success: boolean;
  provider: 'resend' | 'brevo' | 'smtp' | 'none';
  messageId?: string;
  error?: string;
}

/**
 * Multi-provider free-tier email dispatcher:
 * 1. Resend API (free 3,000 emails/month) — RESEND_API_KEY
 * 2. Brevo API (free 300 emails/day) — BREVO_API_KEY
 * 3. Nodemailer SMTP fallback — SMTP_HOST / SMTP_USER / SMTP_PASS
 */
class EmailService {
  public async sendEmail(payload: EmailPayload): Promise<EmailSendResult> {
    const fromEmail = (process.env.EMAIL_FROM || process.env.SMTP_USER || 'alerts@ledgerpos.local').trim();
    const fromName = (process.env.EMAIL_FROM_NAME || 'LEDGER POS').trim();

    // 1. Resend API
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    if (resendKey && !resendKey.startsWith('your_') && !resendKey.startsWith('re_xxx')) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: `${fromName} <${fromEmail}>`,
            to: [payload.to],
            subject: payload.subject,
            text: payload.text,
            html: payload.html,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        const data: any = await res.json().catch(() => ({}));
        if (res.ok) {
          return { success: true, provider: 'resend', messageId: data?.id };
        }
        console.warn('[EmailService] Resend API error:', res.status, data?.message);
      } catch (err: unknown) {
        console.warn('[EmailService] Resend request failed:', err instanceof Error ? err.message : err);
      }
    }

    // 2. Brevo API
    const brevoKey = (process.env.BREVO_API_KEY || '').trim();
    if (brevoKey && !brevoKey.startsWith('your_') && !brevoKey.startsWith('xkeysib-xxx')) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender: { name: fromName, email: fromEmail },
            to: [{ email: payload.to }],
            subject: payload.subject,
            textContent: payload.text,
            htmlContent: payload.html,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        const data: any = await res.json().catch(() => ({}));
        if (res.ok) {
          return { success: true, provider: 'brevo', messageId: data?.messageId };
        }
        console.warn('[EmailService] Brevo API error:', res.status, data?.message);
      } catch (err: unknown) {
        console.warn('[EmailService] Brevo request failed:', err instanceof Error ? err.message : err);
      }
    }

    // 3. Nodemailer SMTP fallback
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          secure: Number(process.env.SMTP_PORT) === 465,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });
        const info = await transporter.sendMail({
          from: `"${fromName}" <${process.env.SMTP_USER}>`,
          to: payload.to,
          subject: payload.subject,
          text: payload.text,
          html: payload.html,
        });
        return { success: true, provider: 'smtp', messageId: info.messageId };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[EmailService] SMTP error:', msg);
        return { success: false, provider: 'smtp', error: msg };
      }
    }

    return {
      success: false,
      provider: 'none',
      error: 'No email provider configured (set RESEND_API_KEY, BREVO_API_KEY, or SMTP_* in server/.env).',
    };
  }
}

export const emailService = new EmailService();
export default emailService;
