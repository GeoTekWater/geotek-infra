import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import {
  MovementRate,
  MovementRateInfo,
} from '@app/common/src/models/movement.rate.model';
import {
  Inject,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Device } from '@app/common/src/models/device.model';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import { AddWaterPointMovementRateSensorReadingCommand } from '../impl';
import modelsFormatter from '@app/common/src/middlewares/models.formatter';
import { WaterPoint } from '@app/common/src/models/water.infrastructure.model';

@CommandHandler(AddWaterPointMovementRateSensorReadingCommand)
export class AddWaterPointMovementRateSensorReadingCommandHandler implements ICommandHandler<
  AddWaterPointMovementRateSensorReadingCommand,
  MovementRateInfo[]
> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(Device)
    private readonly deviceRepository: Repository<Device>,
    @InjectRepository(MovementRate)
    private readonly movementRateRepository: Repository<MovementRate>,
    @InjectRepository(WaterPoint)
    private readonly waterPointRepository: Repository<WaterPoint>,
  ) {}

  async execute(_query: AddWaterPointMovementRateSensorReadingCommand) {
    try {
      const { payload, waterPointId, deviceId, deviceKey } = _query;

      this.logger.log(
        '[ADD-WATER-POINT-MOVEMENT-RATE-SENSOR-READING-COMMAND-PROCESSING]',
      );

      const savedMovementRates: MovementRateInfo[] = [];

      const waterPoint = await this.waterPointRepository.findOne({
        where: { id: waterPointId },
      });

      if (!waterPoint) {
        throw new NotFoundException('Water point not found');
      }

      const device = await this.deviceRepository.findOne({
        where: { deviceId: deviceId },
      });

      if (!device) {
        throw new UnauthorizedException(
          'Unauthorized device for this water point.',
        );
      }

      await Promise.all(
        payload.readings.map(async (reading) => {
          try {
            this.logger.log(
              `[ADD-WATER-POINT-MOVEMENT-RATE-SENSOR-READING-COMMAND-MANAGER-PROCESSING]`,
            );

            const newMovementRate = this.movementRateRepository.create({
              movementRate: reading.movementRate,
              timestamp: reading.timestamp,
              waterPointId,
              WaterPoint: waterPoint,
            });

            const savedMovementRate =
              await this.movementRateRepository.save(newMovementRate);

            savedMovementRates.push(
              modelsFormatter.FormatMovementRate(savedMovementRate),
            );

            this.logger.log(
              `[ADD-WATER-POINT-MOVEMENT-RATE-SENSOR-READING-COMMAND-MANAGER-SUCCESS]`,
            );
          } catch (error) {
            this.logger.error(
              `[ADD-WATER-POINT-MOVEMENT-RATE-SENSOR-READING-COMMAND-MANAGER-ERROR] : ${error}`,
            );

            throw error;
          }
        }),
      );

      this.logger.log(
        '[ADD-WATER-POINT-MOVEMENT-RATE-SENSOR-READING-COMMAND-SUCCESS]',
      );

      return savedMovementRates;
    } catch (error) {
      this.logger.log(
        `[ADD-WATER-POINT-MOVEMENT-RATE-SENSOR-READING-COMMAND-ERROR] : ${error}`,
      );

      throw error;
    }
  }
}
