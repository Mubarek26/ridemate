import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppLogger } from '../common/logger/app-logger.service';
import { AfroMessageSmsProvider } from './afromessage-sms.provider';
import { ConsoleSmsProvider } from './console-sms.provider';
import { SMS_PROVIDER } from './sms-provider.interface';

@Module({
  providers: [
    AppLogger,
    ConsoleSmsProvider,
    AfroMessageSmsProvider,
    {
      provide: SMS_PROVIDER,
      inject: [ConfigService, ConsoleSmsProvider, AfroMessageSmsProvider],
      useFactory: (
        config: ConfigService,
        consoleProvider: ConsoleSmsProvider,
        afroProvider: AfroMessageSmsProvider,
      ) => {
        const driver = config.get<string>('SMS_PROVIDER', 'console');
        if (driver === 'afromessage') {
          return afroProvider;
        }
        return consoleProvider;
      },
    },
  ],
  exports: [SMS_PROVIDER],
})
export class SmsModule {}
