import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ChildEntity } from './child.entity';

@Entity({ name: 'public_links' })
export class PublicLinkEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'child_id', type: 'uuid', unique: true }) childId: string;
  @Column({ type: 'varchar', length: 128, unique: true }) token: string;
  @Column({ type: 'boolean', default: true }) active: boolean;
  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;
  @Column({ name: 'replaced_at', type: 'timestamptz', nullable: true })
  replacedAt: Date | null;
  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;
  @OneToOne(() => ChildEntity, (child) => child.publicLink, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'child_id',
    foreignKeyConstraintName: 'fk_public_links_child',
  })
  child: ChildEntity;
}
