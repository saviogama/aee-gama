import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AdministratorEntity } from './administrator.entity';

@Entity({ name: 'refresh_sessions' })
@Index('idx_refresh_sessions_expires_at', ['expiresAt'])
@Index('idx_refresh_sessions_revoked_at', ['revokedAt'])
export class RefreshSessionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'administrator_id', type: 'uuid' })
  administratorId: string;

  @ManyToOne(
    () => AdministratorEntity,
    (administrator) => administrator.refreshSessions,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn({
    name: 'administrator_id',
    foreignKeyConstraintName: 'fk_refresh_sessions_administrator',
  })
  administrator: AdministratorEntity;

  @Column({ name: 'token_hash', type: 'char', length: 64, unique: true })
  tokenHash: string;

  @Column({
    name: 'parent_session_id',
    type: 'uuid',
    nullable: true,
    unique: true,
  })
  parentSessionId: string | null;

  @OneToOne(() => RefreshSessionEntity, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'parent_session_id',
    foreignKeyConstraintName: 'fk_refresh_sessions_parent',
  })
  parentSession: RefreshSessionEntity | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  @Column({ name: 'rotated_at', type: 'timestamptz', nullable: true })
  rotatedAt: Date | null;

  @Column({ name: 'ip_address', type: 'inet', nullable: true })
  ipAddress: string | null;

  @Column({ name: 'user_agent', type: 'varchar', length: 255, nullable: true })
  userAgent: string | null;
}
