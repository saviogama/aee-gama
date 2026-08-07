import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './api/auth.controller';
import { AuthService } from './application/auth.service';
import { AdministratorEntity } from './infrastructure/administrator.entity';
import { AuthRepository } from './infrastructure/auth.repository';
import { AuthTokenService } from './infrastructure/auth-token.service';
import { PasswordHasher } from './infrastructure/password-hasher';
import { RefreshSessionEntity } from './infrastructure/refresh-session.entity';

@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([AdministratorEntity, RefreshSessionEntity]),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, AuthTokenService, PasswordHasher],
  exports: [AuthTokenService],
})
export class AuthModule {}
