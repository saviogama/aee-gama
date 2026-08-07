import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GuardianEntity } from './guardian.entity';
import { PublicLinkEntity } from './public-link.entity';

@Entity({ name: 'children' })
@Index('idx_children_archived_name', ['archived', 'name', 'id'])
export class ChildEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 200 }) name: string;
  @Column({ name: 'birth_date', type: 'date' }) birthDate: string;
  @Column({ type: 'boolean', default: false }) archived: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @OneToOne(() => GuardianEntity, (guardian) => guardian.child, {
    cascade: false,
  })
  guardian: GuardianEntity;
  @OneToOne(() => PublicLinkEntity, (link) => link.child, { cascade: false })
  publicLink: PublicLinkEntity;
}
