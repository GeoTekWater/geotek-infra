import { Repository } from 'typeorm';
import * as moment from 'moment';
import { BadRequestException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { FetchWaterPointFlowRateReadingsQuery } from '../impl';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import modelsFormatter from '@app/common/src/middlewares/models.formatter';
import { FlowRate, FlowRateInfo } from '@app/common/src/models/flow.rate.model';

@QueryHandler(FetchWaterPointFlowRateReadingsQuery)
export class FetchWaterPointFlowRateReadingsQueryHandler implements IQueryHandler<
  FetchWaterPointFlowRateReadingsQuery,
  FlowRateInfo[]
> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(FlowRate)
    private readonly flowRateRepository: Repository<FlowRate>,
  ) {}

  async execute(query: FetchWaterPointFlowRateReadingsQuery) {
    try {
      const { waterPointId, date } = query;

      this.logger.log('[FETCH-WATER-POINT-FLOW-RATE-READINGS-QUERY-PROCESSING]');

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

      const flowRates = await this.flowRateRepository
        .createQueryBuilder('flow_rate')
        .where('flow_rate.waterPointId = :waterPointId', { waterPointId })
        .andWhere('flow_rate.timestamp >= :dayStart', { dayStart })
        .andWhere('flow_rate.timestamp < :dayEnd', { dayEnd })
        .orderBy('flow_rate.timestamp', 'ASC')
        .getMany();

      this.logger.log(
        `[FETCH-WATER-POINT-FLOW-RATE-READINGS-QUERY-SUCCESS] waterPointId=${waterPointId} date=${dateStr}`,
      );

      return flowRates.map(modelsFormatter.FormatFlowRate);
    } catch (error) {
      this.logger.log(`[FETCH-WATER-POINT-FLOW-RATE-READINGS-QUERY-ERROR] : ${error}`);

      throw error;
    }
  }
}
