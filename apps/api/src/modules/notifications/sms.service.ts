import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type SmsProviderName = 'FAST2SMS' | 'MSG91' | 'TWILIO' | 'SIMULATED';

export interface SmsDispatchResult {
  provider: SmsProviderName;
  sentCount: number;
  failedCount: number;
  messagePreview: string;
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(private readonly configService: ConfigService) {}

  getActiveProvider(): SmsProviderName {
    if (this.configService.get<string>('FAST2SMS_API_KEY')) return 'FAST2SMS';
    if (
      this.configService.get<string>('MSG91_AUTH_KEY') &&
      this.configService.get<string>('MSG91_TEMPLATE_ID')
    ) {
      return 'MSG91';
    }
    if (
      this.configService.get<string>('TWILIO_ACCOUNT_SID') &&
      this.configService.get<string>('TWILIO_AUTH_TOKEN') &&
      this.configService.get<string>('TWILIO_FROM_NUMBER')
    ) {
      return 'TWILIO';
    }
    return 'SIMULATED';
  }

  async sendBulkSms(phones: string[], text: string): Promise<SmsDispatchResult> {
    const uniquePhones = Array.from(new Set(phones.filter(Boolean)));
    const provider = this.getActiveProvider();

    if (uniquePhones.length === 0) {
      return { provider, sentCount: 0, failedCount: 0, messagePreview: text };
    }

    if (provider === 'FAST2SMS') {
      return this.sendViaFast2Sms(uniquePhones, text);
    }
    if (provider === 'MSG91') {
      return this.sendViaMsg91(uniquePhones, text);
    }
    if (provider === 'TWILIO') {
      return this.sendViaTwilio(uniquePhones, text);
    }

    // Safe fallback when no carrier SMS API key is configured
    for (const phone of uniquePhones) {
      this.logger.log(`[SMS SIMULATED] To ${this.maskPhone(phone)}: ${text}`);
    }
    return {
      provider: 'SIMULATED',
      sentCount: uniquePhones.length,
      failedCount: 0,
      messagePreview: text,
    };
  }

  private async sendViaFast2Sms(phones: string[], text: string): Promise<SmsDispatchResult> {
    const apiKey = this.configService.get<string>('FAST2SMS_API_KEY')!;
    const indianNumbers = phones.map((p) => p.replace(/^\+91/, '').replace(/\D/g, '')).join(',');

    try {
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: text,
          language: 'english',
          flash: 0,
          numbers: indianNumbers,
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        this.logger.error(`Fast2SMS failed (${res.status}): ${body}`);
        return {
          provider: 'FAST2SMS',
          sentCount: 0,
          failedCount: phones.length,
          messagePreview: text,
        };
      }

      return {
        provider: 'FAST2SMS',
        sentCount: phones.length,
        failedCount: 0,
        messagePreview: text,
      };
    } catch (error) {
      this.logger.error(`Fast2SMS network error: ${(error as Error).message}`);
      return {
        provider: 'FAST2SMS',
        sentCount: 0,
        failedCount: phones.length,
        messagePreview: text,
      };
    }
  }

  private async sendViaMsg91(phones: string[], text: string): Promise<SmsDispatchResult> {
    const authKey = this.configService.get<string>('MSG91_AUTH_KEY')!;
    const templateId = this.configService.get<string>('MSG91_TEMPLATE_ID')!;

    try {
      const res = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: {
          authkey: authKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_id: templateId,
          recipients: phones.map((p) => ({
            mobiles: p.replace(/^\+/, ''),
            message: text,
          })),
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        this.logger.error(`MSG91 failed (${res.status}): ${body}`);
        return {
          provider: 'MSG91',
          sentCount: 0,
          failedCount: phones.length,
          messagePreview: text,
        };
      }

      return {
        provider: 'MSG91',
        sentCount: phones.length,
        failedCount: 0,
        messagePreview: text,
      };
    } catch (error) {
      this.logger.error(`MSG91 network error: ${(error as Error).message}`);
      return {
        provider: 'MSG91',
        sentCount: 0,
        failedCount: phones.length,
        messagePreview: text,
      };
    }
  }

  private async sendViaTwilio(phones: string[], text: string): Promise<SmsDispatchResult> {
    const sid = this.configService.get<string>('TWILIO_ACCOUNT_SID')!;
    const token = this.configService.get<string>('TWILIO_AUTH_TOKEN')!;
    const from = this.configService.get<string>('TWILIO_FROM_NUMBER')!;
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');

    let sentCount = 0;
    let failedCount = 0;

    for (const to of phones) {
      try {
        const form = new URLSearchParams({ To: to, From: from, Body: text });
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: form.toString(),
          },
        );
        if (res.ok) {
          sentCount += 1;
        } else {
          failedCount += 1;
          this.logger.error(`Twilio SMS failed for ${this.maskPhone(to)}: ${res.status}`);
        }
      } catch (error) {
        failedCount += 1;
        this.logger.error(`Twilio network error: ${(error as Error).message}`);
      }
    }

    return { provider: 'TWILIO', sentCount, failedCount, messagePreview: text };
  }

  private maskPhone(phone: string): string {
    if (phone.length <= 5) return '***';
    return `${phone.slice(0, 5)}*****${phone.slice(-2)}`;
  }
}
