import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { ChildrenModule } from './children/children.module';
import { validateEnvironment } from './config/environment';
import { environmentFilePaths } from './config/environment-files';
import { createDatabaseOptions } from './database/database.options';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthModule } from './health/health.module';
import { ProblemExceptionFilter } from './http/problem/problem-exception.filter';
import { AccessTokenGuard } from './http/security/access-token.guard';
import { ContractSecurityService } from './http/security/contract-security.service';
import { OpenApiModule } from './openapi/open-api.module';
import { MonthlyChargesModule } from './monthly-charges/monthly-charges.module';
import { ServicePlansModule } from './service-plans/service-plans.module';
import { PaymentsModule } from './payments/payments.module';
import { ReceiptsModule } from './receipts/receipts.module';
import { PublicHistoryModule } from './public-history/public-history.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      envFilePath: environmentFilePaths,
      isGlobal: true,
      validate: validateEnvironment,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...createDatabaseOptions({
          url: config.getOrThrow<string>('DATABASE_URL'),
          ssl: config.getOrThrow<boolean>('DB_SSL'),
        }),
        autoLoadEntities: true,
      }),
    }),
    AuthModule,
    ChildrenModule,
    ServicePlansModule,
    MonthlyChargesModule,
    PaymentsModule,
    ReceiptsModule,
    PublicHistoryModule,
    DashboardModule,
    HealthModule,
    OpenApiModule,
  ],
  providers: [
    ContractSecurityService,
    { provide: APP_GUARD, useClass: AccessTokenGuard },
    { provide: APP_FILTER, useClass: ProblemExceptionFilter },
  ],
})
export class AppModule {}
