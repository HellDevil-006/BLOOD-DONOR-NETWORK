import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  app.use(helmet());
  const rawCors = configService.get<string>('CORS_ORIGIN');
  app.enableCors({
    origin: rawCors === '*' ? true : rawCors?.split(',') || ['http://localhost:3000'],
    credentials: true,
  });
  app.setGlobalPrefix('api/v1');

  const port = Number(configService.get<string>('PORT') || 4000);
  await app.listen(port, '0.0.0.0');
  logger.log(`Blood Donor Network API running on http://localhost:${port}/api/v1`);
}

bootstrap();
