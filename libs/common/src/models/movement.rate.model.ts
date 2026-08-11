import {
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

@Entity('movement_rate')
export class MovementRate {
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
    name: 'movement_rate',
    type: 'decimal',
    precision: 6,
    scale: 2,
    nullable: false,
  })
  @ApiProperty({ example: 1.94, description: 'movement_rate' })
  movementRate: number;

  @CreateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  createdAt: Date;

  @UpdateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  updatedAt: Date;
}

export class MovementRateInfo {
  @ApiProperty({ description: 'Auto-generated ID.' })
  id: string;

  @ApiProperty({ description: 'Parent water infrastructure point.' })
  waterPointId: number;

  @ApiProperty({ description: 'timestamp' })
  timestamp: Date;

  @ApiProperty({ description: 'movement_rate' })
  movementRate: number;
}