import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { components } from '../../openapi/generated/schema';
import { AuthService, type RequestAudit } from '../application/auth.service';
import type { AuthenticatedAdministrator } from '../infrastructure/auth-token.service';
import { LoginRequestDto } from './login-request.dto';

type AuthenticatedRequest = Request & {
  authenticatedAdministrator?: AuthenticatedAdministrator;
};

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() input: LoginRequestDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<components['schemas']['AuthSession']> {
    const result = await this.authService.login(
      input.username,
      input.password,
      this.audit(request),
    );
    this.setRefreshCookie(response, result.refreshToken);
    return result.session;
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<components['schemas']['AuthSession']> {
    try {
      const result = await this.authService.refresh(
        request.cookies?.refresh_token as string | undefined,
        this.audit(request),
      );
      this.setRefreshCookie(response, result.refreshToken);
      return result.session;
    } catch (error) {
      this.clearRefreshCookie(response);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.logout(
      request.cookies?.refresh_token as string | undefined,
    );
    this.clearRefreshCookie(response);
  }

  @Get('me')
  getCurrentAdmin(
    @Req() request: AuthenticatedRequest,
  ): Promise<components['schemas']['Admin']> {
    return this.authService.getCurrentAdministrator(
      request.authenticatedAdministrator!,
    );
  }

  private audit(request: Request): RequestAudit {
    const userAgent = request.get('user-agent');
    return {
      ipAddress: request.ip || null,
      userAgent: userAgent ? userAgent.slice(0, 255) : null,
    };
  }

  private setRefreshCookie(response: Response, token: string): void {
    response.cookie('refresh_token', token, {
      httpOnly: true,
      maxAge:
        this.config.getOrThrow<number>('AUTH_REFRESH_TTL_DAYS') *
        24 *
        60 *
        60 *
        1000,
      path: '/api/auth',
      sameSite: 'lax',
      secure: this.config.getOrThrow<boolean>('AUTH_COOKIE_SECURE'),
    });
  }

  private clearRefreshCookie(response: Response): void {
    response.clearCookie('refresh_token', {
      httpOnly: true,
      path: '/api/auth',
      sameSite: 'lax',
      secure: this.config.getOrThrow<boolean>('AUTH_COOKIE_SECURE'),
    });
  }
}
