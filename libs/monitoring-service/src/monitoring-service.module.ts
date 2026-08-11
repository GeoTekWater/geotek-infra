import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentBuilder } from '@nestjs/swagger';
import { MonitoringServiceCronHandlers } from './jobs';
import { SensorService } from './services/sensor.service';
import { Device } from '@app/common/src/models/device.model';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { setupSwaggerDocument } from '../../common/src/swagger';
import { FlowRate } from '@app/common/src/models/flow.rate.model';
import { AppLogger } from '../../common/src/logger/logger.service';
import { MonitoringServiceEventHandlers } from './events/handlers';
import { SensorController } from './controllers/sensor.controller';
import { MonitoringServiceQueryHandlers } from './queries/handlers';
import { MonitoringServiceCommandHandlers } from './commands/handlers';
import { GetSystemJWTModule } from 'libs/common/src/middlewares/config';
import { MovementRate } from '@app/common/src/models/movement.rate.model';
import { WaterPointController } from './controllers/water.point.controller';
import { HandpumpReport } from '@app/common/src/models/handpump.report.model';
import { WaterPoint } from '@app/common/src/models/water.infrastructure.model';
import { MotorizedReport } from '@app/common/src/models/motorized.report.model';
import { WaterQualityRate } from '@app/common/src/models/water.quality.rate.model';
import { HelperServiceModule } from '@app/helper-service/src/helper-service.module';
import { PythonSurveyTool } from './tools/python-survey.tool';
import { SurveyPdfReportService } from './services/survey-pdf-report.service';

@Module({
  imports: [
    CqrsModule,
    ConfigModule,
    HelperServiceModule,
    GetSystemJWTModule(),
    TypeOrmModule.forFeature([
      Device,
      FlowRate,
      WaterPoint,
      MovementRate,
      HandpumpReport,
      MotorizedReport,
      WaterQualityRate,
    ]),
  ],
  controllers: [SensorController, WaterPointController],
  providers: [
    SensorService,
    {
      provide: 'Logger',
      useClass: AppLogger,
    },
    PythonSurveyTool,
    SurveyPdfReportService,
    ...MonitoringServiceCronHandlers,
    ...MonitoringServiceQueryHandlers,
    ...MonitoringServiceEventHandlers,
    ...MonitoringServiceCommandHandlers,
  ],
  exports: [SensorService],
})
export class MonitoringServiceModule {
  constructor(private configService: ConfigService) {
    setupSwaggerDocument(
      'monitoring-service',
      new DocumentBuilder()
        .addBearerAuth()
        .addServer(this.configService.get<string>('API_HOST'))
        .setTitle('Monitoring Docs')
        .setDescription('Monitoring endpoints...')
        .setVersion('2.0')
        .build(),
    )(MonitoringServiceModule);
  }
}
