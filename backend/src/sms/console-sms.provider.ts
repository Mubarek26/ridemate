import { Injectable } from '@nestjs/common';
import { AppLogger } from '../common/logger/app-logger.service';
import { SmsProvider } from './sms-provider.interface';

@Injectable()
export class ConsoleSmsProvider implements SmsProvider {
  constructor(private readonly logger: AppLogger) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    this.logger.log(`SMS OTP dispatched for ${phone}: ${code}`, 'ConsoleSmsProvider');
  }
}
