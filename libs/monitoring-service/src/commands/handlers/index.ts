import { ProcessSurveyDataCommandHandler } from './ProcessSurveyDataCommandHandler';
import { AddWaterPointFlowRateSensorReadingCommandHandler } from './AddWaterPointFlowRateSensorReadingCommandHandler';
import { AddWaterPointMovementRateSensorReadingCommandHandler } from './AddWaterPointMovementRateSensorReadingCommandHandler';
import { AddWaterPointWaterQualityRateSensorReadingCommandHandler } from './AddWaterPointWaterQualityRateSensorReadingCommandHandler';

export const MonitoringServiceCommandHandlers = [
  ProcessSurveyDataCommandHandler,
  AddWaterPointFlowRateSensorReadingCommandHandler,
  AddWaterPointMovementRateSensorReadingCommandHandler,
  AddWaterPointWaterQualityRateSensorReadingCommandHandler,
];
