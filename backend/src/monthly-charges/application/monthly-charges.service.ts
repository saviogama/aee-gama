import { Injectable } from '@nestjs/common';
import { FinancialHistoryQuery } from '../../children/application/children.ports';
import type { components } from '../../openapi/generated/schema';
import {
  MonthlyChargeNotFoundException,
  MonthlyChargeStateConflictException,
} from '../domain/monthly-charge.errors';
import type { ChargeProjection } from '../infrastructure/monthly-charges.repository';
import { MonthlyChargesRepository } from '../infrastructure/monthly-charges.repository';
import { MonthlyChargeClock } from './monthly-charge-clock';
import {
  type ChargeListInput,
  MonthlyChargeQuery,
} from './monthly-charge-query';

type MonthlyCharge = components['schemas']['MonthlyCharge'];
type MonthlyChargeSummary = components['schemas']['MonthlyChargeSummary'];

@Injectable()
export class MonthlyChargesService
  extends MonthlyChargeQuery
  implements FinancialHistoryQuery
{
  constructor(
    private readonly repository: MonthlyChargesRepository,
    private readonly clock: MonthlyChargeClock,
  ) {
    super();
  }

  async list(
    input: ChargeListInput,
  ): Promise<components['schemas']['MonthlyChargePage']> {
    const result = await this.repository.list(input, this.clock.today());
    return {
      items: result.items.map((charge) => this.summary(charge)),
      page: input.page,
      size: input.size,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / input.size),
    };
  }

  async get(id: string): Promise<MonthlyCharge> {
    const charge = await this.repository.findProjection(id, this.clock.today());
    if (!charge) throw new MonthlyChargeNotFoundException();
    return {
      ...this.summary(charge),
      servicePlanId: charge.servicePlanId,
      serviceDescription: charge.serviceDescription,
      effectiveSessions: charge.effectiveSessions,
      payment:
        charge.paymentId &&
        charge.paymentPaidOn &&
        charge.paymentAmount &&
        charge.paymentCreatedAt
          ? {
              id: charge.paymentId,
              paidOn: charge.paymentPaidOn,
              amount: { amount: charge.paymentAmount, currency: 'BRL' },
              createdAt: charge.paymentCreatedAt.toISOString(),
            }
          : null,
      receipt:
        charge.receiptId && charge.receiptNumber
          ? { id: charge.receiptId, receiptNumber: charge.receiptNumber }
          : null,
    };
  }

  async cancel(id: string): Promise<MonthlyCharge> {
    this.requireChargeResult(await this.repository.cancelOpen(id));
    return this.get(id);
  }

  hasFinancialHistory(childId: string): Promise<boolean> {
    return this.repository.hasFinancialHistory(childId);
  }

  private summary(charge: ChargeProjection): MonthlyChargeSummary {
    return {
      id: charge.id,
      childId: charge.childId,
      childName: charge.childName,
      referenceMonth: charge.referenceMonth,
      totalAmount: { amount: charge.totalAmount, currency: 'BRL' },
      dueDate: charge.dueDate,
      status: charge.status,
      overdue: charge.status === 'OPEN' && charge.dueDate < this.clock.today(),
      paidOn: charge.paymentPaidOn,
    };
  }

  private requireChargeResult(
    result: 'missing' | 'conflict' | 'updated',
  ): void {
    if (result === 'missing') throw new MonthlyChargeNotFoundException();
    if (result === 'conflict') throw new MonthlyChargeStateConflictException();
  }
}
