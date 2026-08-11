import {
  Body,
  Controller,
  Headers,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiHeader,
  ApiQuery,
  ApiOkResponse,
  ApiInternalServerErrorResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { SensorService } from '../services/sensor.service';
import { DeviceAuthGuard } from '@app/common/src/auth/device-auth.guard';
import { FlowRateInfo } from '@app/common/src/models/flow.rate.model';
import {
  AddWaterPointFlowRateSensorReadingCommand,
  AddWaterPointMovementRateSensorReadingCommand,
  AddWaterPointWaterQualityRateSensorReadingCommand,
} from '../commands/impl';
import { MovementRateInfo } from '@app/common/src/models/movement.rate.model';
import {
  AddWaterPointFlowRateSensorReadingDto,
  AddWaterPointMovementRateSensorReadingDto,
  AddWaterPointWaterQualityRateSensorReadingDto,
} from '../interface';
import { WaterQualityRateInfo } from '@app/common/src/models/water.quality.rate.model';

/**
 * Sensor ingestion controller.
 *
 * Receives device-originated telemetry for monitored water points and
 * forwards validated payloads to CQRS commands for persistence.
 *
 * Authentication contract:
 * - `x-device-id`: registered device identifier
 * - `x-device-key`: device secret used for authentication
 *
 * Each endpoint accepts batched readings and a `waterPointId` query param.
 */
@ApiTags('Sensor')
@Controller({ path: 'sensor' })
// @UseGuards(DeviceAuthGuard)
@ApiHeader({
  name: 'x-device-id',
  required: true,
  description: 'Registered device ID.',
})
@ApiHeader({
  name: 'x-device-key',
  required: true,
  description: 'Device secret used to authenticate ingestion.',
})
@ApiUnauthorizedResponse({ description: 'Invalid or missing device credentials.' })
export class SensorController {
  constructor(
    public queryBus: QueryBus,
    public commandBus: CommandBus,
    public readonly sensorService: SensorService,
  ) {}

  /**
   * Ingests a batch of flow-rate readings for a single water point.
   *
   * Delegates to `AddWaterPointFlowRateSensorReadingCommand` so ingestion
   * logic (device verification, persistence, formatting) stays in the
   * application layer instead of the controller.
   */
  @Post('add-flow-rate-reading')
  @ApiQuery({ name: 'waterPointId', type: Number, required: true })
  @ApiOkResponse({ type: FlowRateInfo, isArray: true })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async addWaterPointFlowRateSensorReading(
    @Body() payload: AddWaterPointFlowRateSensorReadingDto,
    @Headers('x-device-id') deviceId: string,
    @Headers('x-device-key') deviceKey: string,
    @Query('waterPointId') waterPointId: number,
  ): Promise<FlowRateInfo[]> {
    return this.commandBus.execute(
      new AddWaterPointFlowRateSensorReadingCommand(
        payload,
        waterPointId,
        deviceId,
        deviceKey,
      ),
    );
  }

  /**
   * Ingests a batch of movement-rate readings for a single water point.
   *
   * Uses the movement command handler to process and store handpump/
   * movement telemetry while preserving the same device-authenticated
   * ingestion pattern as the other sensor endpoints.
   */
  @Post('add-movement-rate-reading')
  @ApiQuery({ name: 'waterPointId', type: Number, required: true })
  @ApiOkResponse({ type: MovementRateInfo })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async addWaterPointMovementRateSensorReading(
    @Body() payload: AddWaterPointMovementRateSensorReadingDto,
    @Headers('x-device-id') deviceId: string,
    @Headers('x-device-key') deviceKey: string,
    @Query('waterPointId') waterPointId: number,
  ): Promise<MovementRateInfo[]> {
    return this.commandBus.execute(
      new AddWaterPointMovementRateSensorReadingCommand(
        payload,
        waterPointId,
        deviceId,
        deviceKey,
      ),
    );
  }

  /**
   * Ingests a batch of water-quality (TDS) readings for a single water point.
   *
   * Routes payloads through `AddWaterPointWaterQualityRateSensorReadingCommand`
   * to centralize validation and persistence in the command handler layer.
   */
  @Post('add-water-quality-rate-reading')
  @ApiQuery({ name: 'waterPointId', type: Number, required: true })
  @ApiOkResponse({ type: WaterQualityRateInfo, isArray: true })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async addWaterPointWaterQualityRateSensorReading(
    @Body() payload: AddWaterPointWaterQualityRateSensorReadingDto,
    @Headers('x-device-id') deviceId: string,
    @Headers('x-device-key') deviceKey: string,
    @Query('waterPointId') waterPointId: number,
  ): Promise<WaterQualityRateInfo[]> {
    return this.commandBus.execute(
      new AddWaterPointWaterQualityRateSensorReadingCommand(
        payload,
        waterPointId,
        deviceId,  
        deviceKey,
      ),
    );
  }
}
