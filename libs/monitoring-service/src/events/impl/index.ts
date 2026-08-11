import { FlowRate } from '@app/common/src/models/flow.rate.model';
import { MovementRate } from '@app/common/src/models/movement.rate.model';
import { WaterQualityRate } from '@app/common/src/models/water.quality.rate.model';

export class GenerateWaterPointHandPumpReportEvent {
  constructor(
    public readonly waterPointId: number,
    public readonly flowRates: FlowRate[],
    public readonly movementRates: MovementRate[],
  ) {}
}

export class GenerateWaterPointMotorizedReportEvent {
  constructor(
    public readonly waterPointId: number,
    public readonly flowRates: FlowRate[],
    public readonly waterQualityRates: WaterQualityRate[],
  ) {}
}
