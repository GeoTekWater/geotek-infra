import {
  Index,
  Column,
  Entity,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { FlowRate } from './flow.rate.model';
import { MovementRate } from './movement.rate.model';
import { WaterQualityRate } from './water.quality.rate.model';
import {
  PumpType,
  Principal,
  HealthRiskLevel,
  WaterDisplayType,
  InfrastructureType,
} from '../constants/water.infrastructure.enums';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

@Entity('water_point')
@Index(['state', 'latitude', 'longitude'], { unique: true })
export class WaterPoint {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  @ApiPropertyOptional({ description: 'Auto-generated ID.' })
  id: number;

  @Column({ nullable: false, default: '' })
  @ApiProperty({ example: 'Adamawa', description: 'STATES' })
  state: string;

  @Column({ type: 'decimal', precision: 12, scale: 9, nullable: false })
  @ApiProperty({ example: 9.289875429, description: 'LATITUDE' })
  latitude: number;

  @Column({ type: 'decimal', precision: 12, scale: 9, nullable: false })
  @ApiProperty({ example: 12.42396892, description: 'LONGTITUDE' })
  longitude: number;

  @Column({ type: 'int', nullable: false, default: 0 })
  @ApiProperty({ example: 188400, description: 'PEOPLE SERVED' })
  peopleServed: number;

  @Column({
    type: 'enum',
    enum: InfrastructureType,
    default: InfrastructureType.BOREHOLE,
  })
  @ApiProperty({
    enum: InfrastructureType,
    description: 'WATER INFRASTRUCTURE POINTS',
  })
  infrastructureType: InfrastructureType;

  @Column({ type: 'enum', enum: PumpType, nullable: false })
  @ApiProperty({ enum: PumpType, description: 'PUMP TYPE' })
  pumpType: PumpType;

  @Column({ type: 'boolean', default: false })
  @ApiProperty({ example: false, description: 'IS MONITORED' })
  isMonitored: boolean;

  @Column({
    type: 'decimal',
    precision: 4,
    scale: 2,
    nullable: true,
    default: null,
  })
  @ApiPropertyOptional({
    example: 0.5,
    description: 'HORSE POWER (null for hand pumps)',
  })
  horsePower: number | null;

  @Column({ type: 'enum', enum: Principal, nullable: false })
  @ApiProperty({ enum: Principal, description: 'PRINCIPAL' })
  principal: Principal;

  @Column({
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: false,
    default: 0,
  })
  @ApiProperty({ example: 14.9, description: 'WATER TURBIDITY' })
  waterTurbidity: number;

  @Column({
    type: 'decimal',
    precision: 4,
    scale: 2,
    nullable: false,
    default: 0,
  })
  @ApiProperty({ example: 7.54, description: 'pH LEVEL' })
  phLevel: number;

  @Column({
    type: 'decimal',
    precision: 4,
    scale: 2,
    nullable: false,
    default: 0,
  })
  @ApiProperty({ example: 0.58, description: 'CHLORINE LEVEL' })
  chlorineLevel: number;

  @Column({
    type: 'decimal',
    precision: 4,
    scale: 2,
    nullable: false,
    default: 0,
  })
  @ApiProperty({ example: 0.52, description: 'CONTAMINATION' })
  contamination: number;

  @Column({ type: 'enum', enum: HealthRiskLevel, nullable: false })
  @ApiProperty({ enum: HealthRiskLevel, description: 'HEALTH RISK LEVEL' })
  healthRiskLevel: HealthRiskLevel;

  @Column({ type: 'enum', enum: WaterDisplayType, nullable: false })
  @ApiProperty({ enum: WaterDisplayType, description: 'DISPLAY TYPE' })
  displayType: WaterDisplayType;

  @Column({ type: 'boolean', default: false })
  @ApiProperty({ example: true, description: 'SCARCITY' })
  scarcity: boolean;

  //   @Column({ type: 'text', nullable: true, default: null })
  //   @ApiPropertyOptional({ description: 'FLOW_RATE linked spreadsheet URL' })
  //   flowRateUrl: string | null;

  //   @Column({ type: 'text', nullable: true, default: null })
  //   @ApiPropertyOptional({ description: 'MOVEMENT_RATE linked spreadsheet URL' })
  //   movementRateUrl: string | null;

  //   @Column({ type: 'text', nullable: true, default: null })
  //   @ApiPropertyOptional({
  //     description: 'WATER_QUALITY_RATE linked spreadsheet URL',
  //   })
  //   waterQualityRateUrl: string | null;

  @CreateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  createdAt: Date;

  @UpdateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  updatedAt: Date;
}

export class WaterPointInfo {
  @ApiProperty({ example: '1', description: 'Auto-generated ID.' })
  id: string;

  @ApiProperty({ example: 'Adamawa', description: 'STATES' })
  state: string;

  @ApiProperty({ example: 9.289875429, description: 'LATITUDE' })
  latitude: number;

  @ApiProperty({ example: 12.42396892, description: 'LONGTITUDE' })
  longitude: number;

  @ApiProperty({ example: 188400, description: 'PEOPLE SERVED' })
  peopleServed: number;

  @ApiProperty({
    description: 'INFRASTRUCTURE TYPE',
    example: InfrastructureType.BOREHOLE,
  })
  infrastructureType: InfrastructureType;

  @ApiProperty({ example: PumpType.HAND_PUMP, description: 'PUMP TYPE' })
  pumpType: PumpType;

  @ApiProperty({ example: true, description: 'IS MONITORED' })
  isMonitored: boolean;

  @ApiProperty({ example: 0.5, description: 'HORSE POWER' })
  horsePower: number;

  @ApiProperty({ example: Principal.COMMUNITY, description: 'PRINCIPAL' })
  principal: Principal;

  @ApiProperty({ example: 14.9, description: 'WATER TURBIDITY' })
  waterTurbidity: number;

  @ApiProperty({ example: 7.54, description: 'pH LEVEL' })
  phLevel: number;

  @ApiProperty({ example: 0.58, description: 'CHLORINE LEVEL' })
  chlorineLevel: number;

  @ApiProperty({ example: 0.52, description: 'CONTAMINATION' })
  contamination: number;

  @ApiProperty({
    example: HealthRiskLevel.LOW,
    description: 'HEALTH RISK LEVEL',
  })
  healthRiskLevel: HealthRiskLevel;

  @ApiProperty({
    example: WaterDisplayType.GOODWATER,
    description: 'DISPLAY TYPE',
  })
  displayType: WaterDisplayType;

  @ApiProperty({ example: true, description: 'SCARCITY' })
  scarcity: boolean;
}
