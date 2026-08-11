import { Repository } from 'typeorm';
import { Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FetchAllWaterPointsQuery } from '../impl';
import {
  WaterPoint,
  WaterPointInfo,
} from '@app/common/src/models/water.infrastructure.model';
import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import modelsFormatter from '@app/common/src/middlewares/models.formatter';

@QueryHandler(FetchAllWaterPointsQuery)
export class FetchAllWaterPointsQueryHandler implements IQueryHandler<
  FetchAllWaterPointsQuery,
  WaterPointInfo[]
> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(WaterPoint)
    private readonly waterPointRepository: Repository<WaterPoint>,
  ) {}

  async execute(_query: FetchAllWaterPointsQuery) {
    try {
      //   const { secureUser } = query;

      this.logger.log('[FETCH-ALL-WATER-POINTS-QUERY-PROCESSING]');

      const waterPoints = await this.waterPointRepository.find();

      this.logger.log('[FETCH-ALL-WATER-POINTS-QUERY-SUCCESS]');

      return waterPoints.map(modelsFormatter.FormatWaterPoint);
    } catch (error) {
      this.logger.log(`[FETCH-ALL-WATER-POINTS-QUERY-ERROR] : ${error}`);

      throw error;
    }
  }
}
