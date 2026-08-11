import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOkResponse,
  ApiBearerAuth,
  ApiInternalServerErrorResponse,
  ApiQuery,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { Multer } from 'multer';
import {
  FetchAllWaterPointsQuery,
  FetchWaterPointFlowRateReadingsQuery,
  FetchWaterPointMovementRateReadingsQuery,
  FetchWaterPointWaterQualityRateReadingsQuery,
} from '../queries/impl';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { FlowRateInfo } from '@app/common/src/models/flow.rate.model';
import { MovementRateInfo } from '@app/common/src/models/movement.rate.model';
import { WaterPointInfo } from '@app/common/src/models/water.infrastructure.model';
import { WaterQualityRateInfo } from '@app/common/src/models/water.quality.rate.model';
import { FileInterceptor } from '@nestjs/platform-express';
import { SecureUser } from '@app/common/src/decorator/user.decorator';
import { SecureUserPayload } from '@app/common/src/interface';
import { ProcessSurveyDataCommand } from '../commands/impl';
import {
  SurveyProcessingResultInfo,
  ProcessSurveyDataMetadataDto,
  UploadedSurveyFile,
} from '../interface';

@ApiTags('Water Infrastructure')
@Controller({ path: 'water-point' })
@ApiBearerAuth()
// @UseGuards(JwtAuthGuard)
export class WaterPointController {
  constructor(
    public queryBus: QueryBus,
    public commandBus: CommandBus,
  ) {}

  @Get('fetch')
  @ApiOkResponse({ type: WaterPointInfo, isArray: true })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async fetchAllWaterPoints() {
    return this.queryBus.execute(new FetchAllWaterPointsQuery());
  }

  @Get('flow-rate-readings')
  @ApiQuery({ name: 'waterPointId', type: Number, required: true })
  @ApiQuery({
    name: 'date',
    type: String,
    required: false,
    example: '2026-07-06',
  })
  @ApiOkResponse({ type: FlowRateInfo, isArray: true })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async fetchWaterPointFlowRateReadings(
    @Query('waterPointId') waterPointId: number,
    @Query('date') date?: string,
  ) {
    return this.queryBus.execute(
      new FetchWaterPointFlowRateReadingsQuery(waterPointId, date),
    );
  }

  @Get('movement-rate-readings')
  @ApiQuery({ name: 'waterPointId', type: Number, required: true })
  @ApiQuery({
    name: 'date',
    type: String,
    required: false,
    example: '2026-07-06',
  })
  @ApiOkResponse({ type: MovementRateInfo, isArray: true })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async fetchWaterPointMovementRateReadings(
    @Query('waterPointId') waterPointId: number,
    @Query('date') date?: string,
  ) {
    return this.queryBus.execute(
      new FetchWaterPointMovementRateReadingsQuery(waterPointId, date),
    );
  }

  @Get('water-rate-readings')
  @ApiQuery({ name: 'waterPointId', type: Number, required: true })
  @ApiQuery({
    name: 'date',
    type: String,
    required: false,
    example: '2026-07-06',
  })
  @ApiOkResponse({ type: WaterQualityRateInfo, isArray: true })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async fetchWaterPointWaterQualityRateReadings(
    @Query('waterPointId') waterPointId: number,
    @Query('date') date?: string,
  ) {
    return this.queryBus.execute(
      new FetchWaterPointWaterQualityRateReadingsQuery(waterPointId, date),
    );
  }

  @Post('process-survey-data')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        locationName: { type: 'string', example: '' },
        client: { type: 'string', example: '' },
        reportedBy: { type: 'string', example: '' },
        latitude: { type: 'number', example: 0 },
        longitude: { type: 'number', example: 0 },
        accessibilityNotes: { type: 'string', example: '' },
        geologyNarrative: { type: 'string', example: '' },
        instrumentation: { type: 'string', example: '' },
        fieldTechnique: { type: 'string', example: '' },
        drillPointX: { type: 'number', example: 0 },
        drillPointDepth: { type: 'number', example: 0 },
        drillPointLabel: { type: 'string', example: '' },
      },
      required: ['file'],
    },
  })
  @ApiOkResponse({ type: SurveyProcessingResultInfo })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async processSurveyData(
    @UploadedFile() file: UploadedSurveyFile,
    @Body() metadata: ProcessSurveyDataMetadataDto,
    @SecureUser() secureUser: SecureUserPayload,
  ): Promise<SurveyProcessingResultInfo> {
    return this.commandBus.execute(
      new ProcessSurveyDataCommand(file, secureUser, metadata ?? {}),
    );
  }
}
