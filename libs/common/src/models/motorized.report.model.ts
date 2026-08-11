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
import {
  FlowStatus,
  MotorizedOverallStatus,
  WaterQualityStatus,
} from '../constants/monitoring.report.enums';

@Entity('motorized_report')
export class MotorizedReport {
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
  @ApiProperty({ example: 'GM-MOTOR-001-R-1', description: 'Unique report ID.' })
  reportId: string;

  @Column({ type: 'varchar', nullable: false })
  @ApiProperty({ example: 'GM-MOTOR-001', description: 'Reporting device ID.' })
  deviceId: string;

  @Column({ type: 'varchar', default: 'motorized' })
  @ApiProperty({ example: 'motorized', description: 'Infrastructure type.' })
  infrastructureType: string;

  @Column({ type: 'int', nullable: false, default: 2 })
  @ApiProperty({ example: 2, description: 'Payload schema version.' })
  schemaVersion: number;

  @Column({ type: 'int', nullable: false, default: 8 })
  @ApiProperty({ example: 8, description: 'Reporting period in hours.' })
  reportingPeriodHours: number;

  @Column({
    type: 'enum',
    enum: MotorizedOverallStatus,
    default: MotorizedOverallStatus.NORMAL,
  })
  @ApiProperty({
    enum: MotorizedOverallStatus,
    description: 'Overall report status.',
  })
  overallStatus: MotorizedOverallStatus;

  @Column({ type: 'timestamp', nullable: true })
  @ApiPropertyOptional({ description: 'Reporting period start.' })
  periodStart: Date;

  @Column({ type: 'timestamp', nullable: true })
  @ApiPropertyOptional({ description: 'Reporting period end.' })
  periodEnd: Date;

  @Column({ type: 'decimal', precision: 4, scale: 2, nullable: true })
  @ApiProperty({ example: 1, description: 'Pump horsepower.' })
  pumpHorsepower: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 30, description: 'Expected minimum flow (LPM).' })
  expectedMinimumFlowLpm: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 80, description: 'Expected maximum flow (LPM).' })
  expectedMaximumFlowLpm: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  @ApiProperty({ example: 18240.5, description: 'Total volume (litres).' })
  totalVolumeLitres: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 48.6, description: 'Average active flow (LPM).' })
  averageActiveFlowLpm: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 34.2, description: 'Minimum active flow (LPM).' })
  minimumActiveFlowLpm: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 71.8, description: 'Maximum active flow (LPM).' })
  maximumActiveFlowLpm: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 47.9, description: 'Latest flow (LPM).' })
  latestFlowLpm: number;

  @Column({ type: 'int', nullable: true })
  @ApiProperty({ example: 10, description: 'Active flow sample count.' })
  activeFlowSamples: number;

  @Column({ type: 'int', nullable: true })
  @ApiProperty({ example: 10, description: 'Total flow sample count.' })
  totalFlowSamples: number;

  @Column({
    type: 'enum',
    enum: FlowStatus,
    nullable: true,
  })
  @ApiProperty({ enum: FlowStatus, description: 'Flow status.' })
  flowStatus: FlowStatus;

  @Column({ type: 'varchar', default: 'tds' })
  @ApiProperty({ example: 'tds', description: 'Water quality parameter.' })
  wqParameter: string;

  @Column({ type: 'varchar', default: 'ppm' })
  @ApiProperty({ example: 'ppm', description: 'Water quality unit.' })
  wqUnit: string;

  @Column({ type: 'int', nullable: true })
  @ApiProperty({ example: 10, description: 'Water quality sample count.' })
  wqSampleCount: number;

  @Column({
    type: 'enum',
    enum: WaterQualityStatus,
    nullable: true,
  })
  @ApiProperty({ enum: WaterQualityStatus, description: 'Water quality status.' })
  wqStatus: WaterQualityStatus;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 213.4, description: 'Water quality average.' })
  wqAverage: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 188.2, description: 'Water quality minimum.' })
  wqMinimum: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 241.7, description: 'Water quality maximum.' })
  wqMaximum: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  @ApiProperty({ example: 219.6, description: 'Water quality latest.' })
  wqLatest: number;

  @CreateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  createdAt: Date;

  @UpdateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  updatedAt: Date;
}

export class MotorizedReportInfo {
  @ApiProperty({ example: '1', description: 'Auto-generated ID.' })
  id: string;

  @ApiProperty({ example: 1, description: 'Water point ID.' })
  waterPointId: number;

  @ApiProperty({ example: 'GM-MOTOR-001-R-1', description: 'Unique report ID.' })
  reportId: string;

  @ApiProperty({ example: 'GM-MOTOR-001', description: 'Reporting device ID.' })
  deviceId: string;

  @ApiProperty({ example: 'motorized', description: 'Infrastructure type.' })
  infrastructureType: string;

  @ApiProperty({ example: 2, description: 'Payload schema version.' })
  schemaVersion: number;

  @ApiProperty({ example: 8, description: 'Reporting period in hours.' })
  reportingPeriodHours: number;

  @ApiProperty({
    enum: MotorizedOverallStatus,
    description: 'Overall report status.',
  })
  overallStatus: MotorizedOverallStatus;

  @ApiPropertyOptional({ description: 'Reporting period start.' })
  periodStart: Date;

  @ApiPropertyOptional({ description: 'Reporting period end.' })
  periodEnd: Date;

  @ApiProperty({ example: 1, description: 'Pump horsepower.' })
  pumpHorsepower: number;

  @ApiProperty({ example: 30, description: 'Expected minimum flow (LPM).' })
  expectedMinimumFlowLpm: number;

  @ApiProperty({ example: 80, description: 'Expected maximum flow (LPM).' })
  expectedMaximumFlowLpm: number;

  @ApiProperty({ example: 18240.5, description: 'Total volume (litres).' })
  totalVolumeLitres: number;

  @ApiProperty({ example: 48.6, description: 'Average active flow (LPM).' })
  averageActiveFlowLpm: number;

  @ApiProperty({ example: 34.2, description: 'Minimum active flow (LPM).' })
  minimumActiveFlowLpm: number;

  @ApiProperty({ example: 71.8, description: 'Maximum active flow (LPM).' })
  maximumActiveFlowLpm: number;

  @ApiProperty({ example: 47.9, description: 'Latest flow (LPM).' })
  latestFlowLpm: number;

  @ApiProperty({ example: 10, description: 'Active flow sample count.' })
  activeFlowSamples: number;

  @ApiProperty({ example: 10, description: 'Total flow sample count.' })
  totalFlowSamples: number;

  @ApiProperty({ enum: FlowStatus, description: 'Flow status.' })
  flowStatus: FlowStatus;

  @ApiProperty({ example: 'tds', description: 'Water quality parameter.' })
  wqParameter: string;

  @ApiProperty({ example: 'ppm', description: 'Water quality unit.' })
  wqUnit: string;

  @ApiProperty({ example: 10, description: 'Water quality sample count.' })
  wqSampleCount: number;

  @ApiProperty({ enum: WaterQualityStatus, description: 'Water quality status.' })
  wqStatus: WaterQualityStatus;

  @ApiProperty({ example: 213.4, description: 'Water quality average.' })
  wqAverage: number;

  @ApiProperty({ example: 188.2, description: 'Water quality minimum.' })
  wqMinimum: number;

  @ApiProperty({ example: 241.7, description: 'Water quality maximum.' })
  wqMaximum: number;

  @ApiProperty({ example: 219.6, description: 'Water quality latest.' })
  wqLatest: number;
}
