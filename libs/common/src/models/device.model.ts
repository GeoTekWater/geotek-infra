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
import {
  DeviceStatus,
  DeviceInfrastructureType,
  DeviceType,
} from '../constants/device.enums';

@Entity('devices')
export class Device {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  @ApiPropertyOptional({ description: 'Auto-generated ID.' })
  id: number;

  @Column({ type: 'varchar', unique: true, nullable: false })
  @ApiProperty({
    example: 'GM-MOTOR-001',
    description: 'Unique business device ID (x-device-id).',
  })
  deviceId: string;

  @Column({ type: 'varchar', nullable: true, select: false })
  @ApiPropertyOptional({
    description:
      'Hashed device secret (x-device-key). Never stored or returned in plaintext.',
  })
  deviceSecretHash: string;

  @ManyToOne(() => WaterPoint, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'waterPointId' })
  @ApiProperty({ description: 'Registered water infrastructure point.' })
  waterPoint: WaterPoint;

  @Column({
    type: 'enum',
    enum: DeviceStatus,
    default: DeviceStatus.ACTIVE,
  })
  @ApiProperty({ enum: DeviceStatus, description: 'Device status.' })
  status: DeviceStatus;

  @Column({ type: 'enum', enum: DeviceType, nullable: true })
  @ApiPropertyOptional({ enum: DeviceType, description: 'Device type.' })
  deviceType: DeviceType;

  @CreateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  createdAt: Date;

  @UpdateDateColumn({ nullable: true })
  @ApiPropertyOptional()
  updatedAt: Date;
}

export class DeviceInfo {
  @ApiProperty({ example: '1', description: 'Auto-generated ID.' })
  id: string;

  @ApiProperty({
    example: 'GM-MOTOR-001',
    description: 'Unique business device ID.',
  })
  deviceId: string;

  @ApiProperty({ example: 1, description: 'Registered water point ID.' })
  waterPointId: number;

  @ApiProperty({
    enum: DeviceInfrastructureType,
    description: 'Infrastructure type.',
  })
  infrastructureType: DeviceInfrastructureType;

  @ApiPropertyOptional({ example: '1.0.2', description: 'Firmware version.' })
  firmwareVersion: string;

  @ApiProperty({ enum: DeviceStatus, description: 'Device status.' })
  status: DeviceStatus;

  @ApiPropertyOptional({
    description: 'Last time the device ingested a reading.',
  })
  lastSeenAt: Date;

  @ApiPropertyOptional()
  createdAt: Date;

  @ApiPropertyOptional()
  updatedAt: Date;
}
