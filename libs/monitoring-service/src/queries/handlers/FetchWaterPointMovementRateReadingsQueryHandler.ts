import * as moment from 'moment';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { BadRequestException, Inject } from '@nestjs/common';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import { FetchWaterPointMovementRateReadingsQuery } from '../impl';
import modelsFormatter from '@app/common/src/middlewares/models.formatter';
import { MovementRate, MovementRateInfo } from '@app/common/src/models/movement.rate.model';

@QueryHandler(FetchWaterPointMovementRateReadingsQuery)
export class FetchWaterPointMovementRateReadingsQueryHandler implements IQueryHandler<
  FetchWaterPointMovementRateReadingsQuery,
  MovementRateInfo[]
> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(MovementRate)
    private readonly movementRateRepository: Repository<MovementRate>,
  ) {}

  async execute(query: FetchWaterPointMovementRateReadingsQuery) {
    try {
      const { waterPointId, date } = query;

      this.logger.log('[FETCH-WATER-POINT-MOVEMENT-RATE-READINGS-QUERY-PROCESSING]');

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

      const flowRates = await this.movementRateRepository
        .createQueryBuilder('movement_rate')
        .where('movement_rate.waterPointId = :waterPointId', { waterPointId })
        .andWhere('movement_rate.timestamp >= :dayStart', { dayStart })
        .andWhere('movement_rate.timestamp < :dayEnd', { dayEnd })
        .orderBy('movement_rate.timestamp', 'ASC')
        .getMany();

      this.logger.log(
        `[FETCH-WATER-POINT-FLOW-RATE-READINGS-QUERY-SUCCESS] waterPointId=${waterPointId} date=${dateStr}`,
      );

      return flowRates.map(modelsFormatter.FormatMovementRate);
    } catch (error) {
      this.logger.log(`[FETCH-WATER-POINT-FLOW-RATE-READINGS-QUERY-ERROR] : ${error}`);

      throw error;
    }
  }
}
