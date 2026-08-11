import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import {
  WaterQualityRate,
  WaterQualityRateInfo,
} from '@app/common/src/models/water.quality.rate.model';
import { Inject, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Device } from '@app/common/src/models/device.model';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import modelsFormatter from '@app/common/src/middlewares/models.formatter';
import { AddWaterPointWaterQualityRateSensorReadingCommand } from '../impl';
import { WaterPoint } from '@app/common/src/models/water.infrastructure.model';

@CommandHandler(AddWaterPointWaterQualityRateSensorReadingCommand)
export class AddWaterPointWaterQualityRateSensorReadingCommandHandler implements ICommandHandler<
  AddWaterPointWaterQualityRateSensorReadingCommand,
  WaterQualityRateInfo[]
> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(Device)
    private readonly deviceRepository: Repository<Device>,
    @InjectRepository(WaterQualityRate)
    private readonly waterQualityRateRepository: Repository<WaterQualityRate>,
    @InjectRepository(WaterPoint)
    private readonly waterPointRepository: Repository<WaterPoint>,
  ) {}

  async execute(query: AddWaterPointWaterQualityRateSensorReadingCommand) {
    try {
      const { payload, waterPointId, deviceId, deviceKey } = query;

      this.logger.log(
        '[ADD-WATER-POINT-WATER-QUALITY-RATE-SENSOR-READING-COMMAND-PROCESSING]',
      );

      const savedWaterQualityRates: WaterQualityRateInfo[] = [];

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
              `[ADD-WATER-POINT-WATER-QUALITY-RATE-SENSOR-READING-COMMAND-MANAGER-PROCESSING]`,
            );

            const newWaterQualityRate = this.waterQualityRateRepository.create({
              waterQualityRate: reading.waterQualityRate,
              timestamp: reading.timestamp,
              waterPointId,
              WaterPoint: waterPoint,
            });

            const savedWaterQualityRate =
              await this.waterQualityRateRepository.save(newWaterQualityRate);

            savedWaterQualityRates.push(
              modelsFormatter.FormatWaterQualityRate(savedWaterQualityRate),
            );

            this.logger.log(
              `[ADD-WATER-POINT-WATER-QUALITY-RATE-SENSOR-READING-COMMAND-MANAGER-SUCCESS]`,
            );
          } catch (error) {
            this.logger.error(
              `[ADD-WATER-POINT-WATER-QUALITY-RATE-SENSOR-READING-COMMAND-MANAGER-ERROR] : ${error}`,
            );

            throw error;
          }
        }),
      );

      this.logger.log(
        '[ADD-WATER-POINT-WATER-QUALITY-RATE-SENSOR-READING-COMMAND-SUCCESS]',
      );

      return savedWaterQualityRates;
    } catch (error) {
      this.logger.log(
        `[ADD-WATER-POINT-WATER-QUALITY-RATE-SENSOR-READING-COMMAND-ERROR] : ${error}`,
      );

      throw error;
    }
  }
}
