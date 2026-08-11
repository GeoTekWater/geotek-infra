import * as moment from 'moment';
import { FlowRate, FlowRateInfo } from '../models/flow.rate.model';
import { Notification, NotificationInfo } from '../models/notification.model';
import {
  WaterPoint,
  WaterPointInfo,
} from '../models/water.infrastructure.model';
import { MovementRate, MovementRateInfo } from '../models/movement.rate.model';
import { WaterQualityRate, WaterQualityRateInfo } from '../models/water.quality.rate.model';

export function FormatNotification(
  notification: Notification,
): NotificationInfo {
  delete notification.account;

  return {
    id: notification.id.toString(),
    title: notification.title,
    message: notification.message,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
  } as unknown as NotificationInfo;
}

export function FormatWaterPoint(waterPoint: WaterPoint): WaterPointInfo {
  return {
    id: waterPoint.id.toString(),
    state: waterPoint.state,
    latitude: waterPoint.latitude,
    longitude: waterPoint.longitude,
    peopleServed: waterPoint.peopleServed,
    infrastructureType: waterPoint.infrastructureType,
    pumpType: waterPoint.pumpType,
    isMonitored: waterPoint.isMonitored,
    horsePower: waterPoint.horsePower,
    principal: waterPoint.principal,
    waterTurbidity: waterPoint.waterTurbidity,
    phLevel: waterPoint.phLevel,
    chlorineLevel: waterPoint.chlorineLevel,
    contamination: waterPoint.contamination,
    healthRiskLevel: waterPoint.healthRiskLevel,
    displayType: waterPoint.displayType,
    scarcity: waterPoint.scarcity,
  } as unknown as WaterPointInfo;
}

/** Format naive DB timestamps without UTC day-shift in API responses. */
export function formatFlowRateTimestamp(value: Date | string): string {
  if (typeof value === 'string') {
    return value;
  }

  return moment.utc(value).format('YYYY-MM-DD HH:mm:ss');
}

export function FormatFlowRate(flowRate: FlowRate): FlowRateInfo {
  return {
    id: flowRate.id.toString(),
    timestamp: formatFlowRateTimestamp(flowRate.timestamp),
    flowRate: flowRate.flowRate,
    waterPointId: flowRate.waterPointId.toString(),
  } as unknown as FlowRateInfo;
}

export function FormatMovementRate(
  movementRate: MovementRate,
): MovementRateInfo {
  return {
    id: movementRate.id.toString(),
    timestamp: formatFlowRateTimestamp(movementRate.timestamp),
    waterPointId: movementRate.waterPointId.toString(),
    movementRate: movementRate.movementRate,
  } as unknown as MovementRateInfo;
}

export function FormatWaterQualityRate(
  waterQualityRate: WaterQualityRate,
): WaterQualityRateInfo {
  return {
    id: waterQualityRate.id.toString(),
    timestamp: formatFlowRateTimestamp(waterQualityRate.timestamp),
    waterPointId: waterQualityRate.waterPointId.toString(),
    waterQualityRate: waterQualityRate.waterQualityRate,
  } as unknown as WaterQualityRateInfo;
}

export default {
  FormatFlowRate,
  FormatWaterPoint,
  FormatMovementRate,
  FormatNotification,
  FormatWaterQualityRate,
};
