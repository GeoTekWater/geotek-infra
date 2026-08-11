import {
  GenerateWaterPointHandPumpReportEvent,
  GenerateWaterPointMotorizedReportEvent,
} from '../events/impl';
import * as moment from 'moment';
import { Cron } from '@nestjs/schedule';
import { JwtService } from '@nestjs/jwt';
import { Not, In, Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { CommandBus, EventBus } from '@nestjs/cqrs';
import { Inject, Injectable } from '@nestjs/common';
import { FlowRate } from '@app/common/src/models/flow.rate.model';
import { AppLogger } from '../../../common/src/logger/logger.service';
import { MovementRate } from '@app/common/src/models/movement.rate.model';
import { WaterPoint } from '@app/common/src/models/water.infrastructure.model';
import { PumpType } from '@app/common/src/constants/water.infrastructure.enums';
import { WaterQualityRate } from '@app/common/src/models/water.quality.rate.model';

@Injectable()
export class MonitoringCronService {
  constructor(
    public eventBus: EventBus,
    public commandBus: CommandBus,
    private configService: ConfigService,
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(FlowRate)
    private readonly flowRateRepository: Repository<FlowRate>,
    @InjectRepository(WaterPoint)
    private readonly waterPointRepository: Repository<WaterPoint>,
    @InjectRepository(MovementRate)
    private readonly movementRateRepository: Repository<MovementRate>,
    @InjectRepository(WaterQualityRate)
    private readonly waterQualityRateRepository: Repository<WaterQualityRate>,
  ) {}

  /*
   * Process water point hand pump report cron job
   * This job is responsible for processing the water point hand pump report
   * It is scheduled to run every day at 3:30 AM, 11:30 AM, and 9:30 PM in Lagos timezone
   */
  // @Cron('*/20 * * * * *', { timeZone: 'Africa/Lagos' })
  @Cron('30 7,15,23 * * *', { timeZone: 'Africa/Lagos' })
  async processWaterPointHandPumpReport(): Promise<void> {
    try {
      const waterPoints = await this.waterPointRepository.find({
        where: {
          pumpType: PumpType.HAND_PUMP,
        },
        take: 1,
      });

      await Promise.all(
        waterPoints.map(async (waterPoint) => {
          try {
            this.logger.log(
              `[PROCESS-WATER-POINT-HAND-PUMP-REPORT-CRON-PROCESSING] : ${waterPoint.id}`,
            );

            const waterPointId = waterPoint.id;

            // Resolve the current 8-hour session window from the run time so the
            // report only aggregates readings from the session in progress.
            const now = moment('2026-07-03T00:00:00Z');

            const dateStr = now.format('YYYY-MM-DD');
            const hour = now.hour();

            let session: 'morning' | 'afternoon' | 'evening';
            let startTime: string;
            let endTime: string;

            if (hour < 8) {
              session = 'morning';
              startTime = '00:00:00';
              endTime = '08:00:00';
            } else if (hour < 16) {
              session = 'afternoon';
              startTime = '08:00:00';
              endTime = '16:00:00';
            } else {
              session = 'evening';
              startTime = '16:00:00';
              endTime = '24:00:00';
            }

            const dayStart = `${dateStr} ${startTime}`;
            const dayEnd =
              endTime === '24:00:00'
                ? `${now.clone().add(1, 'day').format('YYYY-MM-DD')} 00:00:00`
                : `${dateStr} ${endTime}`;

            this.logger.log(
              `[PROCESS-WATER-POINT-HAND-PUMP-REPORT-CRON-SESSION] : ${session} (${dayStart} -> ${dayEnd})`,
            );

            const flowRates = await this.flowRateRepository
              .createQueryBuilder('flow_rate')
              .where('flow_rate.waterPointId = :waterPointId', {
                waterPointId,
              })
              .andWhere('flow_rate.timestamp >= :dayStart', { dayStart })
              .andWhere('flow_rate.timestamp < :dayEnd', { dayEnd })
              .orderBy('flow_rate.timestamp', 'ASC')
              .getMany();

            const movementRates = await this.movementRateRepository
              .createQueryBuilder('movement_rate')
              .where('movement_rate.waterPointId = :waterPointId', {
                waterPointId,
              })
              .andWhere('movement_rate.timestamp >= :dayStart', { dayStart })
              .andWhere('movement_rate.timestamp < :dayEnd', { dayEnd })
              .orderBy('movement_rate.timestamp', 'ASC')
              .getMany();

            await this.eventBus.publish(
              new GenerateWaterPointHandPumpReportEvent(
                waterPointId,
                flowRates,
                movementRates,
              ),
            );
          } catch (error) {
            this.logger.error(
              `[PROCESS-WATER-POINT-HAND-PUMP-REPORT-CRON-ERROR] : ${error}`,
            );
            throw error;
          }
        }),
      );
    } catch (error) {
      this.logger.error(
        `[PROCESS-WATER-POINT-HAND-PUMP-REPORT-CRON-ERROR] : ${error}`,
      );
      throw error;
    }
  }

  /*
   * Process water point motorized report cron job
   * This job is responsible for processing the water point hand pump report
   * It is scheduled to run every day at 3:30 AM, 11:30 AM, and 9:30 PM in Lagos timezone
   */
  // @Cron('*/20 * * * * *', { timeZone: 'Africa/Lagos' })
  @Cron('45 7,15,23 * * *', { timeZone: 'Africa/Lagos' })
  async processWaterPointMotorizedReportCronHandler(): Promise<void> {
    try {
      const waterPoints = await this.waterPointRepository.find({
        where: {
          pumpType: PumpType.MOTORIZED,
        },
        take: 1,
      });

      await Promise.all(
        waterPoints.map(async (waterPoint) => {
          try {
            this.logger.log(
              `[PROCESS-WATER-POINT-MOTORIZED-REPORT-CRON-PROCESSING] : ${waterPoint.id}`,
            );

            const waterPointId = waterPoint.id;

            // Resolve the current 8-hour session window from the run time so the
            // report only aggregates readings from the session in progress.
            const now = moment('2026-07-03T00:00:00Z');

            const dateStr = now.format('YYYY-MM-DD');
            const hour = now.hour();

            let session: 'morning' | 'afternoon' | 'evening';
            let startTime: string;
            let endTime: string;

            if (hour < 8) {
              session = 'morning';
              startTime = '00:00:00';
              endTime = '08:00:00';
            } else if (hour < 16) {
              session = 'afternoon';
              startTime = '08:00:00';
              endTime = '16:00:00';
            } else {
              session = 'evening';
              startTime = '16:00:00';
              endTime = '24:00:00';
            }

            const dayStart = `${dateStr} ${startTime}`;
            const dayEnd =
              endTime === '24:00:00'
                ? `${now.clone().add(1, 'day').format('YYYY-MM-DD')} 00:00:00`
                : `${dateStr} ${endTime}`;

            this.logger.log(
              `[PROCESS-WATER-POINT-MOTORIZED-REPORT-CRON-SESSION] : ${session} (${dayStart} -> ${dayEnd})`,
            );

            const flowRates = await this.flowRateRepository
              .createQueryBuilder('flow_rate')
              .where('flow_rate.waterPointId = :waterPointId', {
                waterPointId,
              })
              .andWhere('flow_rate.timestamp >= :dayStart', { dayStart })
              .andWhere('flow_rate.timestamp < :dayEnd', { dayEnd })
              .orderBy('flow_rate.timestamp', 'ASC')
              .getMany();

            const waterQualityRates = await this.waterQualityRateRepository
              .createQueryBuilder('water_quality_rate')
              .where('water_quality_rate.waterPointId = :waterPointId', {
                waterPointId,
              })
              .andWhere('water_quality_rate.timestamp >= :dayStart', {
                dayStart,
              })
              .andWhere('water_quality_rate.timestamp < :dayEnd', { dayEnd })
              .orderBy('water_quality_rate.timestamp', 'ASC')
              .getMany();

            await this.eventBus.publish(
              new GenerateWaterPointMotorizedReportEvent(
                waterPointId,
                flowRates,
                waterQualityRates,
              ),
            );
          } catch (error) {
            this.logger.error(
              `[PROCESS-WATER-POINT-MOTORIZED-REPORT-CRON-ERROR] : ${error}`,
            );
            throw error;
          }
        }),
      );
    } catch (error) {
      this.logger.error(
        `[PROCESS-WATER-POINT-MOTORIZED-REPORT-CRON-ERROR] : ${error}`,
      );
      throw error;
    }
  }
}
