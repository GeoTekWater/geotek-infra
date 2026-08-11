import {
  Column,
  Entity,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { WaterPoint } from './water.infrastructure.model';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HandpumpOverallStatus } from '../constants/monitoring.report.enums';

@Entity('handpump_report')
export class HandpumpReport {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  @ApiPropertyOptional({ description: 'Auto-generated ID.' })
  id: number;

  @ManyToOne(() => WaterPoint, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'waterPointId' })
  @ApiProperty({ description: 'Parent water infrastructure point.' })
  waterPoint: WaterPoint;

  @Column({ type: 'varchar', unique: true, nullable: false })
  @ApiProperty({
    example: 'GM-HANDPUMP-001-HP-R-1',
    description: 'Unique report ID.',
  })
  reportId: string;

  @Column({ type: 'varchar', nullable: false })
  @ApiProperty({
    example: 'GM-HANDPUMP-001',
    description: 'Reporting device ID.',
  })
  deviceId: string;

  @Column({ type: 'varchar', default: 'handpump' })
  @ApiProperty({ example: 'handpump', description: 'Infrastructure type.' })
  infrastructureType: string;

  @Column({ type: 'int', nullable: false, default: 2 })
  @ApiProperty({ example: 2, description: 'Payload schema version.' })
  schemaVersion: number;

  @Column({ type: 'int', nullable: false, default: 8 })
  @ApiProperty({ example: 8, description: 'Reporting period in hours.' })
  reportingPeriodHours: number;

  @Column({
    type: 'enum',
    enum: HandpumpOverallStatus,
    default: HandpumpOverallStatus.NO_MOVEMENT,
  })
  @ApiProperty({
    enum: HandpumpOverallStatus,
    description: 'Overall report status.',
  })
  overallStatus: HandpumpOverallStatus;

  @Column({ type: 'timestamp', nullable: true })
  @ApiPropertyOptional({ description: 'Reporting period start.' })
  periodStart: Date;

  @Column({ type: 'timestamp', nullable: true })
  @ApiPropertyOptional({ description: 'Reporting period end.' })
  periodEnd: Date;

  @Column({ type: 'int', nullable: true })
  @ApiProperty({ example: 1240, description: 'Handle movement count.' })
  handleMovementCount: number;

  @Column({ type: 'int', nullable: true })
  @ApiProperty({ example: 155, description: 'Movements per hour.' })
  movementsPerHour: number;

  @Column({ type: 'int', nullable: true })
  @ApiProperty({ example: 3600, description: 'Active duration (seconds).' })
  activeDurationSeconds: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 2.45, description: 'Peak acceleration Y deviation.' })
  peakAccelerationYDeviation: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({
    example: 1.32,
    description: 'Average acceleration Y deviation.',
  })
  averageAccelerationYDeviation: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 1.18, description: 'Latest acceleration Y.' })
  latestAccelerationY: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 3.87, description: 'Peak gyroscope Y magnitude.' })
  peakGyroscopeYMagnitude: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 2.05, description: 'Average gyroscope Y magnitude.' })
  averageGyroscopeYMagnitude: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 1.94, description: 'Latest gyroscope Y.' })
  latestGyroscopeY: number;

  @Column({ type: 'varchar', nullable: true })
  @ApiProperty({ example: 'report', description: 'Report narrative.' })
  narrative: string;

  @CreateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  createdAt: Date;

  @UpdateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  updatedAt: Date;
}

export class HandpumpReportInfo {
  @ApiProperty({ example: '1', description: 'Auto-generated ID.' })
  id: string;

  @ApiProperty({ example: 1, description: 'Water point ID.' })
  waterPointId: number;

  @ApiProperty({
    example: 'GM-HANDPUMP-001-HP-R-1',
    description: 'Unique report ID.',
  })
  reportId: string;

  @ApiProperty({
    example: 'GM-HANDPUMP-001',
    description: 'Reporting device ID.',
  })
  deviceId: string;

  @ApiProperty({ example: 'handpump', description: 'Infrastructure type.' })
  infrastructureType: string;

  @ApiProperty({ example: 2, description: 'Payload schema version.' })
  schemaVersion: number;

  @ApiProperty({ example: 8, description: 'Reporting period in hours.' })
  reportingPeriodHours: number;

  @ApiProperty({
    enum: HandpumpOverallStatus,
    description: 'Overall report status.',
  })
  overallStatus: HandpumpOverallStatus;

  @ApiPropertyOptional({ description: 'Reporting period start.' })
  periodStart: Date;

  @ApiPropertyOptional({ description: 'Reporting period end.' })
  periodEnd: Date;

  @ApiProperty({ example: 1240, description: 'Handle movement count.' })
  handleMovementCount: number;

  @ApiProperty({ example: 155, description: 'Movements per hour.' })
  movementsPerHour: number;

  @ApiProperty({ example: 3600, description: 'Active duration (seconds).' })
  activeDurationSeconds: number;

  @ApiProperty({ example: 2.45, description: 'Peak acceleration Y deviation.' })
  peakAccelerationYDeviation: number;

  @ApiProperty({
    example: 1.32,
    description: 'Average acceleration Y deviation.',
  })
  averageAccelerationYDeviation: number;

  @ApiProperty({ example: 1.18, description: 'Latest acceleration Y.' })
  latestAccelerationY: number;

  @ApiProperty({ example: 3.87, description: 'Peak gyroscope Y magnitude.' })
  peakGyroscopeYMagnitude: number;

  @ApiProperty({ example: 2.05, description: 'Average gyroscope Y magnitude.' })
  averageGyroscopeYMagnitude: number;

  @ApiProperty({ example: 1.94, description: 'Latest gyroscope Y.' })
  latestGyroscopeY: number;
}
