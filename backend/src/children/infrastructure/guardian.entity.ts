import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChildEntity } from './child.entity';

@Entity({ name: 'guardians' })
export class GuardianEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'child_id', type: 'uuid', unique: true }) childId: string;
  @Column({ type: 'varchar', length: 200 }) name: string;
  @Column({ type: 'varchar', length: 50 }) phone: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @OneToOne(() => ChildEntity, (child) => child.guardian, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'child_id',
    foreignKeyConstraintName: 'fk_guardians_child',
  })
  child: ChildEntity;
}
