import { Injectable } from '@nestjs/common';
import { ChildrenRepository } from '../infrastructure/children.repository';
import {
  ChildAvailabilityQuery,
  type ChildAvailability,
} from './children.ports';

@Injectable()
export class RepositoryChildAvailabilityQuery extends ChildAvailabilityQuery {
  constructor(private readonly children: ChildrenRepository) {
    super();
  }

  async findAvailability(childId: string): Promise<ChildAvailability> {
    const child = await this.children.findById(childId);
    if (!child) return 'missing';
    return child.archived ? 'archived' : 'available';
  }
}
