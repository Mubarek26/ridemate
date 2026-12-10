import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { AppLogger } from './common/logger/app-logger.service';

async function bootstrap(): Promise<void> {
  const logger = new AppLogger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger });

  const config = app.get(ConfigService);
  const port = Number(config.get<string>('PORT', '3000'));
  const corsOrigin = config.get<string>('CORS_ORIGIN', '*');

  app.set('trust proxy', 1);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1', { exclude: ['privacy'] });
  app.enableCors({
    origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(port, '0.0.0.0');
  logger.log(`RideMate API listening on port ${port} (/api/v1)`);
}

void bootstrap();
