import { Injectable } from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { PublicChildResolver } from '../../children/application/public-child-resolver';
import { MonthlyChargeClock } from '../../monthly-charges/application/monthly-charge-clock';
import { PublicMonthlyChargeQuery } from '../../monthly-charges/application/public-monthly-charge.query';
import {
  type PublicReceiptArtifact,
  PublicReceiptReader,
} from '../../receipts/application/public-receipt.reader';
import { PublicResourceUnavailableException } from '../domain/public-history.errors';

const UNAVAILABLE_CHILD_ID = '00000000-0000-0000-0000-000000000000';

@Injectable()
export class PublicHistoryService {
  constructor(
    private readonly children: PublicChildResolver,
    private readonly charges: PublicMonthlyChargeQuery,
    private readonly receipts: PublicReceiptReader,
    private readonly clock: MonthlyChargeClock,
  ) {}

  async getHistory(
    publicToken: string,
  ): Promise<components['schemas']['PublicChildHistory']> {
    const child = await this.children.resolveActiveToken(publicToken);
    const history = await this.charges.findForChild(
      child?.id ?? UNAVAILABLE_CHILD_ID,
      this.clock.today(),
    );
    if (!child) throw new PublicResourceUnavailableException();
    return {
      childName: child.childName,
      guardianName: child.guardianName,
      ...history,
    };
  }

  async getReceipt(
    publicToken: string,
    receiptId: string,
  ): Promise<components['schemas']['Receipt']> {
    const child = await this.children.resolveActiveToken(publicToken);
    const receipt = await this.receipts.findForChild(
      child?.id ?? UNAVAILABLE_CHILD_ID,
      receiptId,
    );
    if (!child || !receipt) throw new PublicResourceUnavailableException();
    return receipt;
  }

  async downloadReceipt(
    publicToken: string,
    receiptId: string,
  ): Promise<PublicReceiptArtifact> {
    const child = await this.children.resolveActiveToken(publicToken);
    const artifact = await this.receipts.downloadForChild(
      child?.id ?? UNAVAILABLE_CHILD_ID,
      receiptId,
    );
    if (!child || !artifact) throw new PublicResourceUnavailableException();
    return artifact;
  }
}
