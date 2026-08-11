import * as moment from 'moment';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { BadRequestException, Inject } from '@nestjs/common';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import { FetchWaterPointWaterQualityRateReadingsQuery } from '../impl';
import modelsFormatter from '@app/common/src/middlewares/models.formatter';
import { WaterQualityRate, WaterQualityRateInfo } from '@app/common/src/models/water.quality.rate.model';

@QueryHandler(FetchWaterPointWaterQualityRateReadingsQuery)
export class FetchWaterPointWaterQualityRateReadingsQueryHandler implements IQueryHandler<
  FetchWaterPointWaterQualityRateReadingsQuery,
  WaterQualityRateInfo[]
> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(WaterQualityRate)
    private readonly waterQualityRateRepository: Repository<WaterQualityRate>,
  ) {}

  async execute(query: FetchWaterPointWaterQualityRateReadingsQuery) {
    try {
      const { waterPointId, date } = query;

      this.logger.log('[FETCH-WATER-POINT-WATER-QUALITY-RATE-READINGS-QUERY-PROCESSING]');

      const dateStr =
        (date && date.trim()) || moment().format('YYYY-MM-DD');

      const parsed = moment(dateStr, 'YYYY-MM-DD', true);
      if (!parsed.isValid()) {
        throw new BadRequestException(
          'Invalid date format. Expected YYYY-MM-DD.',
        );
      }

      const dayStart = `${dateStr} 01:00:00`;
      const dayEnd = `${parsed.clone().add(1, 'day').format('YYYY-MM-DD')} 00:00:00`;

      const flowRates = await this.waterQualityRateRepository
        .createQueryBuilder('water_quality_rate')
        .where('water_quality_rate.waterPointId = :waterPointId', { waterPointId })
        .andWhere('water_quality_rate.timestamp >= :dayStart', { dayStart })
        .andWhere('water_quality_rate.timestamp < :dayEnd', { dayEnd })
        .orderBy('water_quality_rate.timestamp', 'ASC')
        .getMany();

      this.logger.log(
        `[FETCH-WATER-POINT-WATER-QUALITY-RATE-READINGS-QUERY-SUCCESS] waterPointId=${waterPointId} date=${dateStr}`,
      );

      return flowRates.map(modelsFormatter.FormatWaterQualityRate);
    } catch (error) {
      this.logger.log(`[FETCH-WATER-POINT-WATER-QUALITY-RATE-READINGS-QUERY-ERROR] : ${error}`);

      throw error;
    }
  }
}
