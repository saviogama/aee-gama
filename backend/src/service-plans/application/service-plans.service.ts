import { Injectable } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import {
  ChildAvailabilityQuery,
  CurrentServicePlanQuery,
} from '../../children/application/children.ports';
import type { components } from '../../openapi/generated/schema';
import {
  endDate,
  isCalendarDate,
  isYearMonth,
} from '../../time/business-calendar';
import {
  ActiveServicePlanConflictException,
  ServicePlanChildNotFoundException,
  ServicePlanNotFoundException,
  ServicePlanStateConflictException,
  ServicePlanValidationException,
} from '../domain/service-plan.errors';
import type { ServicePlanEntity } from '../infrastructure/service-plan.entity';
import { ServicePlansRepository } from '../infrastructure/service-plans.repository';

type ServicePlan = components['schemas']['ServicePlan'];
type ServicePlanInput = components['schemas']['ServicePlanInput'];
type ServicePlanUpdateInput = components['schemas']['ServicePlanUpdateInput'];

@Injectable()
export class ServicePlansService implements CurrentServicePlanQuery {
  constructor(
    private readonly repository: ServicePlansRepository,
    private readonly children: ChildAvailabilityQuery,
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
    this.validateDates(input.startDate, input.endMonth ?? null);
    try {
      return this.map(
        await this.repository.create({
          childId,
          description: input.description,
          startDate: input.startDate,
          endDate: endDate(input.startDate, input.endMonth ?? null),
          plannedSessions: input.plannedSessions,
          defaultMonthlyAmount: input.defaultMonthlyAmount.amount,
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
    this.validateDates(current.startDate, input.endMonth ?? null);
    const result = await this.repository.updateActive(id, {
      description: input.description,
      endDate: endDate(current.startDate, input.endMonth ?? null),
      plannedSessions: input.plannedSessions,
      defaultMonthlyAmount: input.defaultMonthlyAmount.amount,
    });
    return this.transitionResult(result);
  }

  async cancel(id: string): Promise<ServicePlan> {
    return this.transitionResult(
      await this.repository.transition(id, 'cancel'),
    );
  }

  async archive(id: string): Promise<ServicePlan> {
    return this.transitionResult(
      await this.repository.transition(id, 'archive'),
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

  private validateDates(startDate: string, finalMonth: string | null): void {
    if (!isCalendarDate(startDate)) {
      throw new ServicePlanValidationException(
        'startDate',
        'Invalid start date.',
      );
    }
    if (finalMonth !== null) {
      if (!isYearMonth(finalMonth)) {
        throw new ServicePlanValidationException(
          'endMonth',
          'Invalid end month.',
        );
      }
      if (finalMonth < startDate.slice(0, 7)) {
        throw new ServicePlanValidationException(
          'endMonth',
          'End month cannot precede the start month.',
        );
      }
    }
  }

  private transitionResult(
    result: 'missing' | 'conflict' | ServicePlanEntity,
  ): ServicePlan {
    if (result === 'missing') throw new ServicePlanNotFoundException();
    if (result === 'conflict') throw new ServicePlanStateConflictException();
    return this.map(result);
  }

  private map(plan: ServicePlanEntity): ServicePlan {
    return {
      id: plan.id,
      childId: plan.childId,
      description: plan.description,
      status: plan.status,
      startDate: plan.startDate,
      endDate: plan.endDate,
      plannedSessions: plan.plannedSessions,
      defaultMonthlyAmount: {
        amount: plan.defaultMonthlyAmount,
        currency: 'BRL',
      },
      dueDay: plan.dueDay,
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === '23505'
    );
  }
}
