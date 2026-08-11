import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Inject,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Device } from '@app/common/src/models/device.model';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import { AddWaterPointFlowRateSensorReadingCommand } from '../impl';
import modelsFormatter from '@app/common/src/middlewares/models.formatter';
import { WaterPoint } from '@app/common/src/models/water.infrastructure.model';
import { FlowRate, FlowRateInfo } from '@app/common/src/models/flow.rate.model';

@CommandHandler(AddWaterPointFlowRateSensorReadingCommand)
export class AddWaterPointFlowRateSensorReadingCommandHandler implements ICommandHandler<
  AddWaterPointFlowRateSensorReadingCommand,
  FlowRateInfo[]
> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(Device)
    private readonly deviceRepository: Repository<Device>,
    @InjectRepository(FlowRate)
    private readonly flowRateRepository: Repository<FlowRate>,
    @InjectRepository(WaterPoint)
    private readonly waterPointRepository: Repository<WaterPoint>,
  ) {}

  async execute(_query: AddWaterPointFlowRateSensorReadingCommand) {
    try {
      const { payload, waterPointId, deviceId, deviceKey } = _query;

      this.logger.log(
        '[ADD-WATER-POINT-FLOW-RATE-SENSOR-READINGS-COMMAND-PROCESSING]',
      );

      const savedFlowRates: FlowRateInfo[] = [];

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
              `[ADD-WATER-POINT-FLOW-RATE-SENSOR-READINGS-COMMAND-MANAGER-PROCESSING]`,
            );

            const newFlowRate = this.flowRateRepository.create({
              flowRate: reading.flowRate,
              timestamp: reading.timestamp,
              waterPointId,
              WaterPoint: waterPoint,
            });

            const savedFlowRate =
              await this.flowRateRepository.save(newFlowRate);

            savedFlowRates.push(modelsFormatter.FormatFlowRate(savedFlowRate));

            this.logger.log(
              `[ADD-WATER-POINT-FLOW-RATE-SENSOR-READINGS-COMMAND-MANAGER-SUCCESS]`,
            );
          } catch (error) {
            this.logger.error(
              `[ADD-WATER-POINT-FLOW-RATE-SENSOR-READINGS-COMMAND-MANAGER-ERROR] : ${error}`,
            );

            throw error;
          }
        }),
      );

      this.logger.log(
        '[ADD-WATER-POINT-FLOW-RATE-SENSOR-READINGS-COMMAND-SUCCESS]',
      );

      return savedFlowRates;
    } catch (error) {
      this.logger.log(
        `[ADD-WATER-POINT-FLOW-RATE-SENSOR-READINGS-COMMAND-ERROR] : ${error}`,
      );

      throw error;
    }
  }
}
