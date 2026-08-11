import { FetchAllWaterPointsQueryHandler } from './FetchAllWaterPointsQueryHandler';
import { FetchWaterPointFlowRateReadingsQueryHandler } from './FetchWaterPointFlowRateReadingsQueryHandler';
import { FetchWaterPointMovementRateReadingsQueryHandler } from './FetchWaterPointMovementRateReadingsQueryHandler';
import { FetchWaterPointWaterQualityRateReadingsQueryHandler } from './FetchWaterPointWaterQualityRateReadingsQueryHandler';

export const MonitoringServiceQueryHandlers = [
  FetchAllWaterPointsQueryHandler,
  FetchWaterPointFlowRateReadingsQueryHandler,
  FetchWaterPointMovementRateReadingsQueryHandler,
  FetchWaterPointWaterQualityRateReadingsQueryHandler,
];
