import { Injectable } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import {
  ChildAvailabilityQuery,
  CurrentServicePlanQuery,
} from '../../children/application/children.ports';
import { MonthlyChargeClock } from '../../monthly-charges/application/monthly-charge-clock';
import type { components } from '../../openapi/generated/schema';
import {
  isCalendarDate,
  lastDayOfMonth,
  referenceMonth,
} from '../../time/business-calendar';
import {
  ActiveServicePlanConflictException,
  ServicePlanChildNotFoundException,
  ServicePlanNotFoundException,
  ServicePlanStateConflictException,
  ServicePlanValidationException,
} from '../domain/service-plan.errors';
import {
  ServicePlansRepository,
  type ServicePlanRecord,
} from '../infrastructure/service-plans.repository';

type ServicePlan = components['schemas']['ServicePlan'];
type ServicePlanInput = components['schemas']['ServicePlanInput'];
type ServicePlanUpdateInput = components['schemas']['ServicePlanUpdateInput'];

@Injectable()
export class ServicePlansService implements CurrentServicePlanQuery {
  constructor(
    private readonly repository: ServicePlansRepository,
    private readonly children: ChildAvailabilityQuery,
    private readonly clock: MonthlyChargeClock,
  ) {}

  async list(input: {
    childId: string;
    page: number;
    size: number;
    archived: boolean;
  }): Promise<components['schemas']['ServicePlanPage']> {
    await this.requireChild(input.childId, true);
    const result = await this.repository.list(input);
    return {
      items: result.items.map((plan) => this.map(plan)),
      page: input.page,
      size: input.size,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / input.size),
    };
  }

  async create(childId: string, input: ServicePlanInput): Promise<ServicePlan> {
    await this.requireChild(childId, false);
    const today = this.clock.today();
    this.validateCreationDate(input.startDate, today);
    try {
      return this.map(
        await this.repository.create({
          childId,
          description: input.description.trim(),
          startDate: input.startDate,
          endDate: lastDayOfMonth(input.startDate),
        }),
      );
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ActiveServicePlanConflictException();
      }
      throw error;
    }
  }

  async get(id: string): Promise<ServicePlan> {
    const plan = await this.repository.findById(id);
    if (!plan) throw new ServicePlanNotFoundException();
    return this.map(plan);
  }

  async getCurrent(childId: string): Promise<ServicePlan> {
    await this.requireChild(childId, true);
    const plan = await this.repository.findCurrentForChild(childId);
    if (!plan) throw new ServicePlanNotFoundException();
    return this.map(plan);
  }

  async update(
    id: string,
    input: ServicePlanUpdateInput,
  ): Promise<ServicePlan> {
    const current = await this.repository.findById(id);
    if (!current) throw new ServicePlanNotFoundException();
    this.validateSessions(input.sessionDates, current);
    return this.transitionResult(
      await this.repository.updateActive(id, {
        description: input.description.trim(),
        totalAmount: input.totalAmount.amount,
        sessionDates: [...input.sessionDates].sort(),
        today: this.clock.today(),
      }),
    );
  }

  async cancel(id: string): Promise<ServicePlan> {
    return this.transitionResult(
      await this.repository.transition(id, 'cancel', this.clock.today()),
    );
  }

  async archive(id: string): Promise<ServicePlan> {
    return this.transitionResult(
      await this.repository.transition(id, 'archive', this.clock.today()),
    );
  }

  async findCurrentForChild(
    childId: string,
  ): Promise<components['schemas']['ServicePlanSummary'] | null> {
    const plan = await this.repository.findCurrentForChild(childId);
    return plan
      ? { id: plan.id, description: plan.description, status: plan.status }
      : null;
  }

  private async requireChild(
    childId: string,
    allowArchived: boolean,
  ): Promise<void> {
    const availability = await this.children.findAvailability(childId);
    if (availability === 'missing')
      throw new ServicePlanChildNotFoundException();
    if (availability === 'archived' && !allowArchived) {
      throw new ServicePlanStateConflictException();
    }
  }

  private validateCreationDate(startDate: string, today: string): void {
    if (!isCalendarDate(startDate)) {
      throw new ServicePlanValidationException(
        'startDate',
        'Invalid start date.',
      );
    }
    const month = referenceMonth(today);
    const finalDay = lastDayOfMonth(today);
    if (
      referenceMonth(startDate) !== month ||
      startDate >= finalDay ||
      today === finalDay
    ) {
      throw new ServicePlanValidationException(
        'startDate',
        'Start date must be in the current month before its last day.',
      );
    }
  }

  private validateSessions(
    sessionDates: string[],
    plan: ServicePlanRecord,
  ): void {
    if (new Set(sessionDates).size !== sessionDates.length) {
      throw new ServicePlanValidationException(
        'sessionDates',
        'Session dates must be unique.',
      );
    }
    if (
      sessionDates.some(
        (date) =>
          !isCalendarDate(date) || date < plan.startDate || date > plan.endDate,
      )
    ) {
      throw new ServicePlanValidationException(
        'sessionDates',
        'Session dates must be within the service plan dates.',
      );
    }
  }

  private transitionResult(
    result: 'missing' | 'conflict' | ServicePlanRecord,
  ): ServicePlan {
    if (result === 'missing') throw new ServicePlanNotFoundException();
    if (result === 'conflict') throw new ServicePlanStateConflictException();
    return this.map(result);
  }

  private map(plan: ServicePlanRecord): ServicePlan {
    return {
      id: plan.id,
      childId: plan.childId,
      description: plan.description,
      status: plan.status,
      startDate: plan.startDate,
      endDate: plan.endDate,
      totalAmount: { amount: plan.totalAmount, currency: 'BRL' },
      sessionDates: plan.sessionDates,
      effectiveSessions: plan.sessionDates.length,
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === '23505'
    );
  }
}
