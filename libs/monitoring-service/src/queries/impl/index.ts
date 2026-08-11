import { SecureUserPayload } from '@app/common/src/interface';

// export class DemoQuery {
//   constructor(public readonly secureUser: SecureUserPayload) {}
// }

export class FetchAllWaterPointsQuery {
  constructor() {} // public readonly secureUser: SecureUserPayload
}

export class FetchWaterPointFlowRateReadingsQuery {
  constructor(
    public readonly waterPointId: number,
    public readonly date?: string,
  ) {}
}

export class FetchWaterPointMovementRateReadingsQuery {
  constructor(
    public readonly waterPointId: number,
    public readonly date?: string,
  ) {}
}

export class FetchWaterPointWaterQualityRateReadingsQuery {
  constructor(
    public readonly waterPointId: number,
    public readonly date?: string,
  ) {}
}
