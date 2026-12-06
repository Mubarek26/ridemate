import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppLogger } from '../common/logger/app-logger.service';
import { SmsProvider } from './sms-provider.interface';

/**
 * AfroMessage SMS provider for Ethiopian mobile delivery.
 * Configured via AFROMESSAGE_API_KEY and AFROMESSAGE_SENDER_ID.
 */
@Injectable()
export class AfroMessageSmsProvider implements SmsProvider {
  constructor(
    private readonly config: ConfigService,
    private readonly logger: AppLogger,
  ) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    const apiKey = this.config.get<string>('AFROMESSAGE_API_KEY');
    const senderId = this.config.get<string>('AFROMESSAGE_SENDER_ID') ?? 'RideMate';

    if (!apiKey) {
      throw new Error('AFROMESSAGE_API_KEY is required when SMS_PROVIDER=afromessage');
    }

    const response = await fetch('https://api.afromessage.com/api/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: senderId,
        to: phone,
        message: `Your RideMate verification code is ${code}. Valid for 5 minutes.`,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      this.logger.error(
        `AfroMessage SMS failed (${response.status}): ${body}`,
        undefined,
        'AfroMessageSmsProvider',
      );
      throw new Error(`Failed to send SMS via AfroMessage: ${response.status}`);
    }
  }
}
