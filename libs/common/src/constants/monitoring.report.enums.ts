export enum MotorizedOverallStatus {
  NORMAL = 'normal',
  DEGRADED = 'degraded',
  OFFLINE = 'offline',
}

export enum FlowStatus {
  WITHIN_EXPECTED_RANGE = 'within_expected_range',
  BELOW_EXPECTED_RANGE = 'below_expected_range',
  ABOVE_EXPECTED_RANGE = 'above_expected_range',
}

export enum WaterQualityStatus {
  EXCELLENT = 'excellent', // TDS < 300 ppm
  GOOD = 'good', // 300-600 ppm
  FAIR = 'fair', // 600-900 ppm
  POOR = 'poor', // 900-1200 ppm
  UNACCEPTABLE = 'unacceptable', // > 1200 ppm
}

export enum HandpumpOverallStatus {
  MOVEMENT_DETECTED = 'movement_detected',
  NO_MOVEMENT = 'no_movement',
  INACTIVE = 'inactive',
}
