import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { components } from '../../openapi/generated/schema';
import {
  ChildNotFoundException,
  ChildStateConflictException,
  ChildValidationException,
  FinancialHistoryConflictException,
} from '../domain/children.errors';
import type { ChildProfileInput } from '../infrastructure/children.repository';
import { ChildrenRepository } from '../infrastructure/children.repository';
import type { ChildEntity } from '../infrastructure/child.entity';
import {
  CurrentServicePlanQuery,
  FinancialHistoryQuery,
} from './children.ports';

type ChildDetails = components['schemas']['ChildDetails'];
type ChildSummary = components['schemas']['ChildSummary'];
type PublicLink = components['schemas']['PublicLink'];

@Injectable()
export class ChildrenService {
  constructor(
    private readonly repository: ChildrenRepository,
    private readonly plans: CurrentServicePlanQuery,
    private readonly financialHistory: FinancialHistoryQuery,
    private readonly config: ConfigService,
  ) {}

  async list(input: {
    page: number;
    size: number;
    query?: string;
    archived: boolean;
  }): Promise<components['schemas']['ChildPage']> {
    const result = await this.repository.list(input);
    return {
      items: await Promise.all(
        result.items.map((child) => this.summary(child)),
      ),
      page: input.page,
      size: input.size,
      totalItems: result.totalItems,
      totalPages: Math.ceil(result.totalItems / input.size),
    };
  }

  async create(input: ChildProfileInput): Promise<ChildDetails> {
    this.validate(input);
    const child = await this.repository.create(
      input,
      this.repository.createToken(),
    );
    return this.details(child);
  }

  async get(id: string): Promise<ChildDetails> {
    const child = await this.repository.findById(id);
    if (!child) throw new ChildNotFoundException();
    return this.details(child);
  }

  async update(id: string, input: ChildProfileInput): Promise<ChildDetails> {
    this.validate(input);
    const child = await this.repository.update(id, input);
    if (!child) throw new ChildNotFoundException();
    return this.details(child);
  }

  async archive(id: string): Promise<ChildDetails> {
    const child = await this.repository.archive(id);
    if (!child) throw new ChildNotFoundException();
    return this.details(child);
  }

  async delete(id: string): Promise<void> {
    const result = await this.repository.deleteIfEligible(
      id,
      async () => !(await this.financialHistory.hasFinancialHistory(id)),
    );
    if (result === 'missing') throw new ChildNotFoundException();
    if (result === 'archived') throw new ChildStateConflictException();
    if (result === 'ineligible') throw new FinancialHistoryConflictException();
  }

  async getPublicLink(id: string): Promise<PublicLink> {
    const child = await this.repository.findById(id);
    if (!child) throw new ChildNotFoundException();
    return this.publicLink(child);
  }

  async regeneratePublicLink(id: string): Promise<PublicLink> {
    const child = await this.repository.rotateLink(
      id,
      this.repository.createToken(),
    );
    if (!child) throw new ChildNotFoundException();
    return this.publicLink(child);
  }

  async revokePublicLink(id: string): Promise<PublicLink> {
    const child = await this.repository.revokeLink(id);
    if (!child) throw new ChildNotFoundException();
    return this.publicLink(child);
  }

  private validate(input: ChildProfileInput): void {
    const businessDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    if (input.birthDate > businessDate) {
      throw new ChildValidationException(
        'birthDate',
        'Birth date cannot be in the future.',
      );
    }
  }

  private async summary(child: ChildEntity): Promise<ChildSummary> {
    return {
      id: child.id,
      name: child.name,
      birthDate: child.birthDate,
      guardianName: child.guardian.name,
      archived: child.archived,
      currentServicePlan: await this.plans.findCurrentForChild(child.id),
    };
  }

  private async details(child: ChildEntity): Promise<ChildDetails> {
    return {
      ...(await this.summary(child)),
      guardian: { name: child.guardian.name, phone: child.guardian.phone },
      publicLink: this.publicLink(child),
      canDelete:
        !child.archived &&
        !(await this.financialHistory.hasFinancialHistory(child.id)),
    };
  }

  private publicLink(child: ChildEntity): PublicLink {
    const link = child.publicLink;
    const baseUrl = this.config
      .getOrThrow<string>('PUBLIC_APP_URL')
      .replace(/\/$/, '');
    return {
      active: link.active,
      shortUrl: link.active ? `${baseUrl}/p/${link.token}` : null,
      createdAt: link.createdAt.toISOString(),
    };
  }
}
