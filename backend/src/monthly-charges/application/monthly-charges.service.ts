import { Injectable } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { FinancialHistoryQuery } from '../../children/application/children.ports';
import type { components } from '../../openapi/generated/schema';
import { MonthlyDecisionPlanQuery } from '../../service-plans/application/monthly-decision-plan.query';
import {
  MonthlyChargeNotFoundException,
  MonthlyChargeStateConflictException,
  MonthlyChargeValidationException,
  MonthlyDecisionPlanNotFoundException,
  MonthlyDecisionStateConflictException,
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
    private readonly plans: MonthlyDecisionPlanQuery,
    private readonly clock: MonthlyChargeClock,
  ) {
    super();
  }

  async pending(
    referenceMonth: string,
  ): Promise<components['schemas']['PendingMonthlyConfirmation'][]> {
    const plans = await this.plans.listEligibleOpenEnded(referenceMonth);
    const state = await this.repository.decisionState(
      plans.map((plan) => plan.id),
      referenceMonth,
    );
    return plans
      .filter((plan) => !state.decided.has(plan.id))
      .map((plan) => {
        const previous = state.suggestions.get(plan.id);
        return {
          servicePlanId: plan.id,
          childId: plan.childId,
          childName: plan.childName,
          serviceDescription: plan.description,
          referenceMonth,
          suggestedSessions:
            previous?.effectiveSessions ?? plan.plannedSessions,
          suggestedAmount: {
            amount: previous?.totalAmount ?? plan.defaultMonthlyAmount,
            currency: 'BRL',
          },
          previousServicedMonth: previous?.referenceMonth ?? null,
        };
      });
  }

  async confirm(
    servicePlanId: string,
    input: components['schemas']['MonthlyConfirmationInput'],
  ): Promise<MonthlyCharge> {
    try {
      const result = await this.repository.confirm(servicePlanId, {
        referenceMonth: input.referenceMonth,
        effectiveSessions: input.effectiveSessions,
        totalAmount: input.totalAmount.amount,
      });
      if (result.kind !== 'created') this.failDecision(result.kind);
      return this.get(result.id);
    } catch (error) {
      this.rethrowDecisionConflict(error);
    }
  }

  async pause(
    servicePlanId: string,
    input: components['schemas']['MonthlyPauseInput'],
  ): Promise<components['schemas']['MonthlyPause']> {
    try {
      const result = await this.repository.pause(servicePlanId, {
        referenceMonth: input.referenceMonth,
        reason: input.reason?.trim() || null,
      });
      if (result.kind !== 'created') this.failDecision(result.kind);
      const pause = await this.repository.findPause(result.id);
      if (!pause) throw new MonthlyDecisionStateConflictException();
      return {
        id: pause.id,
        servicePlanId: pause.servicePlanId,
        referenceMonth: pause.referenceMonth,
        reason: pause.reason,
        createdAt: pause.createdAt.toISOString(),
      };
    } catch (error) {
      this.rethrowDecisionConflict(error);
    }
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
      plannedSessions: charge.plannedSessions,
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

  async update(
    id: string,
    input: components['schemas']['MonthlyChargeUpdate'],
  ): Promise<MonthlyCharge> {
    if (
      input.effectiveSessions === undefined &&
      input.totalAmount === undefined
    ) {
      throw new MonthlyChargeValidationException(
        'body',
        'At least one editable field is required.',
      );
    }
    const result = await this.repository.updateOpen(id, {
      effectiveSessions: input.effectiveSessions,
      totalAmount: input.totalAmount?.amount,
    });
    this.requireChargeResult(result);
    return this.get(id);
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

  private failDecision(kind: 'missing' | 'ineligible'): never {
    if (kind === 'missing') throw new MonthlyDecisionPlanNotFoundException();
    throw new MonthlyChargeValidationException(
      'referenceMonth',
      'Service plan was not eligible for this reference month.',
    );
  }

  private requireChargeResult(
    result: 'missing' | 'conflict' | 'updated',
  ): void {
    if (result === 'missing') throw new MonthlyChargeNotFoundException();
    if (result === 'conflict') throw new MonthlyChargeStateConflictException();
  }

  private rethrowDecisionConflict(error: unknown): never {
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === '23505'
    ) {
      throw new MonthlyDecisionStateConflictException();
    }
    throw error;
  }
}
