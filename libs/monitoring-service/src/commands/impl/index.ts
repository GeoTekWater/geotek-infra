import { SecureUserPayload } from '@app/common/src/interface';
import {
  AddWaterPointFlowRateSensorReadingDto,
  AddWaterPointMovementRateSensorReadingDto,
  AddWaterPointWaterQualityRateSensorReadingDto,
  ProcessSurveyDataMetadataDto,
  UploadedSurveyFile,
} from '../../interface';

export class AddWaterPointFlowRateSensorReadingCommand {
  constructor(
    public readonly payload: AddWaterPointFlowRateSensorReadingDto,
    public readonly waterPointId: number,
    public readonly deviceId: string,
    public readonly deviceKey: string,
  ) {}
}

export class AddWaterPointMovementRateSensorReadingCommand {
  constructor(
    public readonly payload: AddWaterPointMovementRateSensorReadingDto,
    public readonly waterPointId: number,
    public readonly deviceId: string,
    public readonly deviceKey: string,
  ) {}
}

export class AddWaterPointWaterQualityRateSensorReadingCommand {
  constructor(
    public readonly payload: AddWaterPointWaterQualityRateSensorReadingDto,
    public readonly waterPointId: number,
    public readonly deviceId: string,
    public readonly deviceKey: string,
  ) {}
}

export class ProcessSurveyDataCommand {
  constructor(
    public readonly file: UploadedSurveyFile,
    public readonly secureUserPayload: SecureUserPayload,
    public readonly metadata: ProcessSurveyDataMetadataDto = {},
  ) {}
}
