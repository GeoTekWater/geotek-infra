import {
  ArrayNotEmpty,
  IsArray,
  IsDate,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Multipart/Swagger often send blank numbers as 0 or "". Treat those as unset. */
function optionalCalcNumber({ value }: { value: unknown }): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) {
    return undefined;
  }
  return n;
}

export class AddWaterPointFlowRateSensorReadingItem {
  @ApiProperty({ example: 17.52, description: 'Flow rate reading.' })
  @IsNumber()
  flowRate!: number;

  @ApiProperty({
    example: '2026-02-01T06:30:00.000Z',
    description: 'Reading timestamp.',
  })
  @Type(() => Date)
  @IsDate()
  timestamp!: Date;

  //   @ApiProperty({ example: 1, description: 'Water point ID.' })
  //   @IsNumber()
  //   waterPointId: number;
}

export class AddWaterPointFlowRateSensorReadingDto {
  @ApiProperty({
    type: [AddWaterPointFlowRateSensorReadingItem],
    description: 'Batch of flow rate sensor readings.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => AddWaterPointFlowRateSensorReadingItem)
  readings: AddWaterPointFlowRateSensorReadingItem[] = [];
}

export class AddWaterPointMovementSensorReadingItem {
  @ApiProperty({ example: 17.52, description: 'Movement rate reading.' })
  @IsNumber()
  movementRate!: number;

  @ApiProperty({
    example: '2026-02-01T06:30:00.000Z',
    description: 'Reading timestamp.',
  })
  @Type(() => Date)
  @IsDate()
  timestamp!: Date;
}

export class AddWaterPointMovementRateSensorReadingDto {
  @ApiProperty({
    type: [AddWaterPointMovementSensorReadingItem],
    description: 'Batch of movement rate sensor readings.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => AddWaterPointMovementSensorReadingItem)
  readings!: AddWaterPointMovementSensorReadingItem[];
}

export class AddWaterPointWaterQualityRateSensorReadingItem {
  @ApiProperty({ example: 17.52, description: 'Water quality rate reading.' })
  @IsNumber()
  waterQualityRate!: number;

  @ApiProperty({
    example: '2026-02-01T06:30:00.000Z',
    description: 'Reading timestamp.',
  })
  @Type(() => Date)
  @IsDate()
  timestamp!: Date;
}

export class AddWaterPointWaterQualityRateSensorReadingDto {
  @ApiProperty({
    type: [AddWaterPointWaterQualityRateSensorReadingItem],
    description: 'Batch of water quality rate sensor readings.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => AddWaterPointWaterQualityRateSensorReadingItem)
  readings!: AddWaterPointWaterQualityRateSensorReadingItem[];
}

export interface UploadedSurveyFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export class ProcessSurveyDataMetadataDto {
  @ApiPropertyOptional({
    example: 'Bayan Dutse Hwolaza, Jos North, Plateau State',
  })
  @IsOptional()
  @IsString()
  locationName?: string;

  @ApiPropertyOptional({ example: 'Private Client' })
  @IsOptional()
  @IsString()
  client?: string;

  @ApiPropertyOptional({ example: 'GEOTEK WATER SOLUTIONS LIMITED' })
  @IsOptional()
  @IsString()
  reportedBy?: string;

  @ApiPropertyOptional({})
  @IsOptional()
  @Transform(optionalCalcNumber)
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional({})
  @IsOptional()
  @Transform(optionalCalcNumber)
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional({})
  @IsOptional()
  @IsString()
  accessibilityNotes?: string;

  @ApiPropertyOptional({})
  @IsOptional()
  @IsString()
  geologyNarrative?: string;

  @ApiPropertyOptional({})
  @IsOptional()
  @IsString()
  instrumentation?: string;

  @ApiPropertyOptional({})
  @IsOptional()
  @IsString()
  fieldTechnique?: string;

  @ApiPropertyOptional({})
  @IsOptional()
  @Transform(optionalCalcNumber)
  @IsNumber()
  drillPointX?: number;

  @ApiPropertyOptional({})
  @IsOptional()
  @Transform(optionalCalcNumber)
  @IsNumber()
  drillPointDepth?: number;

  @ApiPropertyOptional({})
  @IsOptional()
  @IsString()
  drillPointLabel?: string;
}

export class SurveyInputFileInfo {
  @ApiProperty()
  originalName!: string;

  @ApiProperty()
  mimeType!: string;

  @ApiProperty()
  size!: number;
}

export class SurveyPipelineSummaryInfo {
  @ApiProperty({ type: Object })
  standardizedColumns!: Record<string, string>;

  @ApiProperty({ type: [String] })
  resistivityColumns!: string[];

  @ApiProperty({ enum: ['depth', 'elevation'], nullable: true })
  depthConvention!: 'depth' | 'elevation' | null;

  @ApiProperty()
  rowCount!: number;

  @ApiProperty({ type: Object })
  plotCapabilities!: Record<string, boolean>;

  @ApiProperty({ type: Object })
  plotTypes!: Record<string, string>;
}

export class SurveyArtifactInfo {
  @ApiProperty()
  artifactKey!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  mimeType!: string;

  @ApiProperty()
  url!: string;

  @ApiProperty()
  publicId!: string;
}

export class SurveyCoverInfo {
  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, required: false })
  locationName?: string | null;

  @ApiProperty({ nullable: true, required: false })
  client?: string | null;

  @ApiProperty({ nullable: true, required: false })
  reportedBy?: string | null;

  @ApiProperty({ nullable: true, required: false })
  reportDate?: string | null;
}

export class SurveyIntroductionInfo {
  @ApiProperty()
  narrative!: string;

  @ApiProperty({ type: [String] })
  objectives!: string[];
}

export class SurveyLocationInfo {
  @ApiProperty({ nullable: true, required: false })
  address?: string | null;

  @ApiProperty({ nullable: true, required: false })
  latitude?: number | null;

  @ApiProperty({ nullable: true, required: false })
  longitude?: number | null;

  @ApiProperty({ nullable: true, required: false })
  accessibilityNotes?: string | null;
}

export class SurveyGeologyInfo {
  @ApiProperty({ nullable: true, required: false })
  narrative?: string | null;
}

export class SurveyMethodologyInfo {
  @ApiProperty()
  fieldTechnique!: string;

  @ApiProperty()
  instrumentation!: string;
}

export class SurveyLayerInfo {
  @ApiProperty()
  depthFrom!: number;

  @ApiProperty()
  depthTo!: number;

  @ApiProperty()
  value!: number;

  @ApiProperty()
  unit!: string;

  @ApiProperty()
  inferredLithostrata!: string;

  @ApiProperty({ nullable: true, required: false })
  remarks?: string | null;
}

export class SurveyProfileInfo {
  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, required: false })
  lineId?: string | null;

  @ApiProperty({ type: [SurveyLayerInfo] })
  layers!: SurveyLayerInfo[];
}

export class SurveyConclusionInfo {
  @ApiProperty()
  feasibility!: boolean;

  @ApiProperty()
  yieldExpectation!: string;

  @ApiProperty({ type: [String] })
  recommendedStations!: string[];

  @ApiProperty({ nullable: true, required: false })
  recommendedDrillDepthM?: number | null;

  @ApiProperty({ nullable: true, required: false })
  overburdenEstimateM?: number | null;

  @ApiProperty()
  narrative!: string;

  @ApiProperty({ type: [String] })
  cautions!: string[];
}

export class SurveyReportInfo {
  @ApiProperty({ type: SurveyCoverInfo })
  cover!: SurveyCoverInfo;

  @ApiProperty({ type: SurveyIntroductionInfo })
  introduction!: SurveyIntroductionInfo;

  @ApiProperty({ type: SurveyLocationInfo })
  location!: SurveyLocationInfo;

  @ApiProperty({ type: SurveyGeologyInfo })
  geology!: SurveyGeologyInfo;

  @ApiProperty({ type: SurveyMethodologyInfo })
  methodology!: SurveyMethodologyInfo;

  @ApiProperty({ type: [SurveyProfileInfo] })
  profiles!: SurveyProfileInfo[];

  @ApiProperty({ type: SurveyConclusionInfo })
  conclusion!: SurveyConclusionInfo;
}

export class SurveyArtifactCaptionInfo {
  @ApiProperty()
  artifactKey!: string;

  @ApiProperty()
  caption!: string;

  @ApiProperty()
  relevance!: string;
}

export class SurveyPdfLayoutInfo {
  @ApiProperty({ type: [String] })
  sectionOrder!: string[];

  @ApiProperty({ type: [String] })
  includeArtifacts!: string[];
}

export class SurveyAgentReportInfo {
  @ApiProperty()
  title!: string;

  @ApiProperty()
  executiveSummary!: string;

  @ApiProperty({ type: [SurveyArtifactCaptionInfo] })
  artifactCaptions!: SurveyArtifactCaptionInfo[];

  @ApiProperty({ type: [String] })
  cautions!: string[];

  @ApiProperty({ type: SurveyPdfLayoutInfo })
  pdfLayout!: SurveyPdfLayoutInfo;
}

export class SurveyProcessingResultInfo {
  @ApiProperty()
  analysisId!: string;

  @ApiProperty({ type: SurveyInputFileInfo })
  inputFile!: SurveyInputFileInfo;

  @ApiProperty({ type: SurveyPipelineSummaryInfo })
  pipeline!: SurveyPipelineSummaryInfo;

  @ApiProperty({ type: [SurveyArtifactInfo] })
  artifacts!: SurveyArtifactInfo[];

  @ApiProperty({ type: SurveyReportInfo })
  report!: SurveyReportInfo;

  @ApiProperty({ type: SurveyAgentReportInfo })
  agentReport!: SurveyAgentReportInfo;

  @ApiProperty({ nullable: true, required: false })
  pdfUrl!: string | null;

  @ApiProperty({ nullable: true, required: false })
  pdfPublicId!: string | null;

  @ApiProperty({ type: [String] })
  warnings!: string[];
}
