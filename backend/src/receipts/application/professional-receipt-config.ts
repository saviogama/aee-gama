import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type ProfessionalReceiptIdentity = {
  name: string;
  registration: string | null;
  signatureImageUrl: string | null;
};

@Injectable()
export class ProfessionalReceiptConfig {
  constructor(private readonly config: ConfigService) {}

  current(): ProfessionalReceiptIdentity {
    return {
      name: this.config.getOrThrow<string>('PROFESSIONAL_NAME'),
      registration:
        this.config.get<string | null>('PROFESSIONAL_REGISTRATION') ?? null,
      signatureImageUrl:
        this.config.get<string | null>('PROFESSIONAL_SIGNATURE_IMAGE_URL') ??
        null,
    };
  }
}
