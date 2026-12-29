import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

export type EmailProviderName = 'RESEND' | 'BREVO' | 'SMTP' | 'SIMULATED';

export interface EmailDispatchResult {
  provider: EmailProviderName;
  sentCount: number;
  failedCount: number;
  subject: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly configService: ConfigService) {}

  getActiveProvider(): EmailProviderName {
    if (this.configService.get<string>('RESEND_API_KEY')) return 'RESEND';
    const brevoKey = this.configService.get<string>('BREVO_API_KEY');
    if (brevoKey && !brevoKey.startsWith('xsmtpsib-')) return 'BREVO';
    if (brevoKey?.startsWith('xsmtpsib-')) {
      this.logger.warn(
        'BREVO_API_KEY starts with xsmtpsib- (which is an SMTP password, not an API key). Set SMTP_HOST=smtp-relay.brevo.com, SMTP_PORT=587, SMTP_USER=<Brevo SMTP Login>, and SMTP_PASS=xsmtpsib-... instead.',
      );
    }
    if (
      this.configService.get<string>('SMTP_USER') &&
      this.configService.get<string>('SMTP_PASS')
    ) {
      return 'SMTP';
    }
    return 'SIMULATED';
  }

  async sendBulkEmail(
    recipients: string[],
    subject: string,
    text: string,
    html?: string,
  ): Promise<EmailDispatchResult> {
    const uniqueEmails = Array.from(
      new Set(recipients.map((e) => e.trim().toLowerCase()).filter(Boolean)),
    );
    const provider = this.getActiveProvider();

    if (uniqueEmails.length === 0) {
      return { provider, sentCount: 0, failedCount: 0, subject };
    }

    const htmlBody =
      html ||
      `<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:20px;border:1px solid #fee2e2;border-radius:12px;">
        <h2 style="color:#dc2626;margin-top:0;">Blood Donor Network Alert</h2>
        <p style="color:#1e293b;line-height:1.5;">${text}</p>
        <p style="font-size:12px;color:#64748b;margin-top:20px;">Open Blood Donor Network to respond or manage your alerts.</p>
      </div>`;

    if (provider === 'RESEND') {
      return this.sendViaResend(uniqueEmails, subject, text, htmlBody);
    }
    if (provider === 'BREVO') {
      return this.sendViaBrevo(uniqueEmails, subject, text, htmlBody);
    }
    if (provider === 'SMTP') {
      return this.sendViaSmtp(uniqueEmails, subject, text, htmlBody);
    }

    for (const email of uniqueEmails) {
      this.logger.log(`[EMAIL SIMULATED] To ${this.maskEmail(email)} | ${subject}: ${text}`);
    }
    return {
      provider: 'SIMULATED',
      sentCount: uniqueEmails.length,
      failedCount: 0,
      subject,
    };
  }

  private async sendViaResend(
    recipients: string[],
    subject: string,
    text: string,
    html: string,
  ): Promise<EmailDispatchResult> {
    const apiKey = this.configService.get<string>('RESEND_API_KEY')!;
    const from =
      this.configService.get<string>('EMAIL_FROM') || 'Blood Donor Network <onboarding@resend.dev>';

    let sentCount = 0;
    let failedCount = 0;

    for (const to of recipients) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ from, to: [to], subject, text, html }),
        });
        if (res.ok) {
          sentCount += 1;
        } else {
          failedCount += 1;
          this.logger.error(`Resend failed (${res.status}) for ${this.maskEmail(to)}`);
        }
      } catch (error) {
        failedCount += 1;
        this.logger.error(`Resend error: ${(error as Error).message}`);
      }
    }

    return { provider: 'RESEND', sentCount, failedCount, subject };
  }

  private async sendViaBrevo(
    recipients: string[],
    subject: string,
    text: string,
    html: string,
  ): Promise<EmailDispatchResult> {
    const apiKey = this.configService.get<string>('BREVO_API_KEY')!;
    const rawFrom = this.configService.get<string>('EMAIL_FROM') || 'noreply@bloodnetwork.app';
    const emailMatch = rawFrom.match(/<([^>]+)>/);
    const senderEmail = emailMatch ? emailMatch[1] : rawFrom;

    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'Blood Donor Network', email: senderEmail },
          to: recipients.map((email) => ({ email })),
          subject,
          textContent: text,
          htmlContent: html,
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        this.logger.error(`Brevo failed (${res.status}): ${body}`);
        return { provider: 'BREVO', sentCount: 0, failedCount: recipients.length, subject };
      }

      return { provider: 'BREVO', sentCount: recipients.length, failedCount: 0, subject };
    } catch (error) {
      this.logger.error(`Brevo error: ${(error as Error).message}`);
      return { provider: 'BREVO', sentCount: 0, failedCount: recipients.length, subject };
    }
  }

  private async sendViaSmtp(
    recipients: string[],
    subject: string,
    text: string,
    html: string,
  ): Promise<EmailDispatchResult> {
    const host = this.configService.get<string>('SMTP_HOST') || 'smtp.gmail.com';
    const port = Number(this.configService.get<string>('SMTP_PORT') || 587);
    const user = this.configService.get<string>('SMTP_USER')!;
    const pass = this.configService.get<string>('SMTP_PASS')!;
    const from = this.configService.get<string>('EMAIL_FROM') || user;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    let sentCount = 0;
    let failedCount = 0;

    for (const to of recipients) {
      try {
        await transporter.sendMail({ from, to, subject, text, html });
        sentCount += 1;
      } catch (error) {
        failedCount += 1;
        this.logger.error(`SMTP failed for ${this.maskEmail(to)}: ${(error as Error).message}`);
      }
    }

    return { provider: 'SMTP', sentCount, failedCount, subject };
  }

  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!domain) return '***';
    return `${local.slice(0, 2)}***@${domain}`;
  }
}
