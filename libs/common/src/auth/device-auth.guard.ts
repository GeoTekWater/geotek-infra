import { Request } from 'express';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import {
  CanActivate,
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Device } from '../models/device.model';
import authUtils from '../security/auth.utils';
import { DeviceStatus } from '../constants/device.enums';

/**
 * Authenticates field devices via the README's `x-device-id` / `x-device-key`
 * headers (§5, §17.4-17.6):
 *  - both headers must be present
 *  - the device must exist and be ACTIVE
 *  - `x-device-key` must match the stored bcrypt secret hash
 *  - the device must belong to the submitted `waterPointId` (when provided)
 *
 * On success the authenticated device is attached to `request.device`.
 */
@Injectable()
export class DeviceAuthGuard implements CanActivate {
  constructor(
    @InjectRepository(Device)
    private readonly deviceRepository: Repository<Device>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    const deviceId = this.readHeader(request, 'x-device-id');
    const deviceKey = this.readHeader(request, 'x-device-key');

    if (!deviceId || !deviceKey) {
      throw new UnauthorizedException(
        'Missing device credentials (x-device-id / x-device-key).',
      );
    }

    // deviceSecretHash is `select: false`, so pull it explicitly for verification.
    const device = await this.deviceRepository
      .createQueryBuilder('device')
      .addSelect('device.deviceSecretHash')
      .leftJoinAndSelect('device.waterPoint', 'waterPoint')
      .where('device.deviceId = :deviceId', { deviceId })
      .getOne();

    if (!device || !device.deviceSecretHash) {
      throw new UnauthorizedException('Invalid device credentials.');
    }

    if (device.status !== DeviceStatus.ACTIVE) {
      throw new UnauthorizedException('Device is not active.');
    }

    const secretValid = authUtils.comparePassword(
      deviceKey,
      device.deviceSecretHash,
    );

    if (!secretValid) {
      throw new UnauthorizedException('Invalid device credentials.');
    }

    // README §17.5: confirm the device belongs to the submitted water point.
    const waterPointId = request.query?.waterPointId;
    if (
      waterPointId !== undefined &&
      String(device.waterPoint?.id) !== String(waterPointId)
    ) {
      throw new UnauthorizedException(
        'Device is not registered to this water point.',
      );
    }

    // Never let the secret hash travel beyond verification.
    delete (device as Partial<Device>).deviceSecretHash;
    (request as Request & { device?: Device }).device = device;

    return true;
  }

  private readHeader(request: Request, name: string): string | undefined {
    const value = request.headers[name];
    return Array.isArray(value) ? value[0] : value;
  }
}
