import {
  Index,
  Column,
  Entity,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WaterPoint } from './water.infrastructure.model';

@Entity('flow_rate')
// @Index(['waterPointId', 'timestamp'], { unique: true })
export class FlowRate {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  @ApiPropertyOptional({ description: 'Auto-generated ID.' })
  id: number;

  @Column({ type: 'bigint', name: 'waterPointId', nullable: false })
  waterPointId: number;

  @ManyToOne(() => WaterPoint, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'waterPointId' })
  @ApiProperty({ description: 'Parent water infrastructure point.' })
  WaterPoint: WaterPoint;

  @Column({ type: 'timestamp', nullable: false })
  @ApiProperty({
    example: '2026-02-01T06:30:00.000Z',
    description: 'timestamp',
  })
  timestamp: Date;

  @Column({
    name: 'flowRate',
    type: 'decimal',
    precision: 6,
    scale: 2,
    nullable: false,
  })
  @ApiProperty({ example: 17.52, description: 'flowRate' })
  flowRate: number;

  @CreateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  createdAt: Date;

  @UpdateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  updatedAt: Date;
}

export class FlowRateInfo {
  @ApiProperty({ example: '1', description: 'Auto-generated ID.' })
  id: string;

  @ApiProperty({ example: 1, description: 'Water point ID.' })
  waterPointId: number;

  @ApiProperty({
    description: 'Timestamp (YYYY-MM-DD HH:mm:ss).',
    example: '2026-02-01 06:30:00',
  })
  timestamp: string;

  @ApiProperty({ example: 17.52, description: 'Flow rate.' })
  flowRate: number;
}
