export enum DeviceStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

// Matches the README report payload `infrastructure_type` values.
export enum DeviceInfrastructureType {
  MOTORIZED = 'motorized',
  HANDPUMP = 'handpump',
}

export enum DeviceType {
  Gyroscope = 'gyroscope',
  FlowRateSensor = 'flow_rate_sensor',
  WaterQualitySensor = 'water_quality_sensor',
}