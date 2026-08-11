import { GenerateHandPumpReportEventHandler } from './agent/GenerateHandPumpReportEventHandler';
import { GenerateMotorizedReportEventHandler } from './agent/GenerateMotorizedReportEventHandler';

export const MonitoringServiceEventHandlers = [
  GenerateHandPumpReportEventHandler,
  GenerateMotorizedReportEventHandler,
];
