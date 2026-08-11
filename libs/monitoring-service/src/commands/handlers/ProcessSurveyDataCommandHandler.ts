import * as z from 'zod';
import {
  SurveyReportInfo,
  SurveyArtifactInfo,
  SurveyAgentReportInfo,
  SurveyPipelineSummaryInfo,
  SurveyProcessingResultInfo,
  ProcessSurveyDataMetadataDto,
} from '../../interface';
import * as path from 'path';
import { promises as fs } from 'fs';
import { randomUUID } from 'crypto';
import { Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProcessSurveyDataCommand } from '../impl';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import { PythonSurveyTool } from '../../tools/python-survey.tool';
import { LlmAgent, Runner, InMemorySessionService } from '@google/adk';
import { S3UploadService } from '@app/helper-service/src/services/s3-upload.service';
import { SurveyPdfReportService } from '../../services/survey-pdf-report.service';

@CommandHandler(ProcessSurveyDataCommand)
export class ProcessSurveyDataCommandHandler implements ICommandHandler<ProcessSurveyDataCommand> {
// ,
// SurveyProcessingResultInfo
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    private readonly configService: ConfigService,
    private readonly pythonSurveyTool: PythonSurveyTool,
    private readonly s3UploadService: S3UploadService,
    private readonly surveyPdfReportService: SurveyPdfReportService,
  ) {}

  async execute(
    _query: ProcessSurveyDataCommand,
  ): Promise<SurveyProcessingResultInfo> {
    try {
      const { file, metadata: rawMetadata } = _query;
      const metadata = this.sanitizeSurveyMetadata(rawMetadata);

      const analysisId = randomUUID();

      this.logger.log('[PROCESS-SURVEY-DATA-COMMAND-PROCESSING]');

      const pythonResult = await this.pythonSurveyTool.analyze(file, {
        metadata,
      });
      const artifacts = await Promise.all(
        pythonResult.generatedFiles.map((artifact) =>
          this.uploadArtifact(analysisId, artifact),
        ),
      );

      const polished = await this.classifyWithAgent(
        analysisId,
        pythonResult.summary,
        pythonResult.report,
        artifacts,
        pythonResult.warnings,
      );

      const report = this.mergeReportNarratives(
        pythonResult.report,
        polished.narratives,
      );

      const warnings = [...pythonResult.warnings];
      let pdfUrl: string | null = null;
      let pdfPublicId: string | null = null;

      try {
        const pdfBuffer = await this.surveyPdfReportService.build(
          report,
          artifacts,
          pythonResult.generatedFiles,
          polished.agentReport.artifactCaptions,
        );
        const pdfKey = `survey-analysis/${analysisId}/survey-report.pdf`;
        const uploadedPdf = await this.s3UploadService.uploadBufferToS3(
          pdfBuffer,
          pdfKey,
          'application/pdf',
        );
        pdfPublicId = uploadedPdf.Key;
        pdfUrl = `${this.configService.get<string>('AWS_CLOUDFRONT_API_ENDPOINT')}/${pdfKey}`;
      } catch (pdfError) {
        this.logger.log(
          `[PROCESS-SURVEY-DATA-COMMAND-PDF-FALLBACK] : ${pdfError}`,
        );
        warnings.push(
          `Survey PDF generation failed: ${(pdfError as Error).message}`,
        );
      }

      const response: SurveyProcessingResultInfo = {
        analysisId,
        inputFile: {
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        },
        pipeline: {
          standardizedColumns: pythonResult.summary.standardizedColumns,
          resistivityColumns: pythonResult.summary.resistivityColumns,
          depthConvention: pythonResult.summary.depthConvention,
          rowCount: pythonResult.summary.rowCount,
          plotCapabilities: pythonResult.summary.plotCapabilities,
          plotTypes: pythonResult.summary.plotTypes,
        },
        artifacts,
        report,
        agentReport: polished.agentReport,
        pdfUrl,
        pdfPublicId,
        warnings,
      };

      this.logger.log('[PROCESS-SURVEY-DATA-COMMAND-SUCCESS]');
      return response;
    } catch (error) {
      this.logger.log(`[PROCESS-SURVEY-DATA-COMMAND-ERROR] : ${error}`);

      throw error;
    }
  }

  /**
   * Drop blank / Swagger-default (0) numeric calc fields so they are not used
   * for drill markers or report coordinates.
   */
  private sanitizeSurveyMetadata(
    metadata: ProcessSurveyDataMetadataDto = {},
  ): ProcessSurveyDataMetadataDto & { reportDate: string } {
    const { reportDate: _ignoredReportDate, ...rest } =
      metadata as ProcessSurveyDataMetadataDto & {
        reportDate?: string;
      };
    const next: ProcessSurveyDataMetadataDto & { reportDate: string } = {
      ...rest,
      reportDate: new Date(Date.now()).toISOString().slice(0, 10),
    };
    const calcKeys = [
      'latitude',
      'longitude',
      'drillPointX',
      'drillPointDepth',
    ] as const;

    for (const key of calcKeys) {
      if (!this.isPresentCalcNumber(next[key])) {
        delete next[key];
      } else {
        next[key] = Number(next[key]);
      }
    }

    if (next.drillPointX === undefined) {
      delete next.drillPointDepth;
      delete next.drillPointLabel;
    }

    return next;
  }

  private isPresentCalcNumber(value: unknown): boolean {
    if (value === undefined || value === null || value === '') {
      return false;
    }
    const n = Number(value);
    return Number.isFinite(n) && n !== 0;
  }

  private async uploadArtifact(
    analysisId: string,
    artifact: {
      artifactKey: string;
      filePath: string;
      fileName: string;
      mimeType: string;
    },
  ): Promise<SurveyArtifactInfo> {
    const buffer = await fs.readFile(artifact.filePath);
    const extension = path.extname(artifact.fileName).replace('.', '') || 'bin';
    const key = `survey-analysis/${analysisId}/${artifact.artifactKey}.${extension}`;
    const uploaded = await this.s3UploadService.uploadBufferToS3(
      buffer,
      key,
      artifact.mimeType,
    );

    return {
      artifactKey: artifact.artifactKey,
      fileName: artifact.fileName,
      mimeType: artifact.mimeType,
      publicId: uploaded.Key,
      url: `${this.configService.get<string>('AWS_CLOUDFRONT_API_ENDPOINT')}/${key}`,
    };
  }

  private mergeReportNarratives(
    report: SurveyReportInfo,
    narratives: {
      introductionNarrative?: string;
      geologyNarrative?: string | null;
      conclusionNarrative?: string;
    },
  ): SurveyReportInfo {
    return {
      ...report,
      introduction: {
        ...report.introduction,
        narrative:
          narratives.introductionNarrative ?? report.introduction.narrative,
      },
      geology: {
        narrative:
          narratives.geologyNarrative !== undefined
            ? narratives.geologyNarrative
            : report.geology.narrative,
      },
      conclusion: {
        ...report.conclusion,
        narrative:
          narratives.conclusionNarrative ?? report.conclusion.narrative,
      },
    };
  }

  private buildFallbackAgentReport(
    report: SurveyReportInfo,
    pipeline: SurveyPipelineSummaryInfo,
    artifacts: SurveyArtifactInfo[],
    warnings: string[],
  ): {
    agentReport: SurveyAgentReportInfo;
    narratives: {
      introductionNarrative: string;
      geologyNarrative: string | null | undefined;
      conclusionNarrative: string;
    };
  } {
    const locationLabel =
      report.cover.locationName ?? report.location.address ?? 'the study area';

    return {
      narratives: {
        introductionNarrative: report.introduction.narrative,
        geologyNarrative: report.geology.narrative,
        conclusionNarrative: report.conclusion.narrative,
      },
      agentReport: {
        title: report.cover.title,
        executiveSummary: `Hydrogeophysical survey interpretation for ${locationLabel}: ${pipeline.rowCount} processed row(s), ${report.profiles.length} profile(s), yield expectation ${report.conclusion.yieldExpectation}.`,
        artifactCaptions: artifacts.map((artifact) => ({
          artifactKey: artifact.artifactKey,
          caption: `${artifact.artifactKey} generated from the uploaded survey dataset.`,
          relevance:
            'Use this figure as supporting evidence in the Field Data Processing / Interpretation section.',
        })),
        cautions:
          warnings.length > 0
            ? [...report.conclusion.cautions, ...warnings]
            : report.conclusion.cautions,
        pdfLayout: {
          sectionOrder: [
            'cover',
            'introduction',
            'location',
            'geology',
            'methodology',
            'dataTables',
            'figures',
            'conclusion',
          ],
          includeArtifacts: artifacts.map((artifact) => artifact.artifactKey),
        },
      },
    };
  }

  private async classifyWithAgent(
    analysisId: string,
    pipeline: SurveyPipelineSummaryInfo,
    report: SurveyReportInfo,
    artifacts: SurveyArtifactInfo[],
    warnings: string[],
  ): Promise<{
    agentReport: SurveyAgentReportInfo;
    narratives: {
      introductionNarrative?: string;
      geologyNarrative?: string | null;
      conclusionNarrative?: string;
    };
  }> {
    const fallback = this.buildFallbackAgentReport(
      report,
      pipeline,
      artifacts,
      warnings,
    );

    const summary = {
      analysisId,
      pipeline,
      report,
      artifacts,
      warnings,
    };

    const outputSchema = z.object({
      title: z.string(),
      executiveSummary: z.string(),
      introductionNarrative: z.string(),
      geologyNarrative: z.string().nullable(),
      conclusionNarrative: z.string(),
      artifactCaptions: z.array(
        z.object({
          artifactKey: z.string(),
          caption: z.string(),
          relevance: z.string(),
        }),
      ),
      cautions: z.array(z.string()),
      pdfLayout: z.object({
        sectionOrder: z.array(z.string()),
        includeArtifacts: z.array(z.string()),
      }),
    });

    try {
      const reportAgent = new LlmAgent({
        name: 'geotek-groundwater-survey-analysis-agent',
        model: 'gemini-flash-latest',
        description:
          'Polishes hydrogeophysical survey narratives for a sample2.docx-aligned structured report.',
        instruction: `You are a groundwater survey analyst preparing content for a hydrogeophysical survey report structured like a professional Geotek Word template.

You receive:
- pipeline metadata
- a structured report object already containing cover, location, methodology, profile layer tables, and conclusion numeric fields from the Python resistivity pipeline
- artifact URLs for generated figures

Return structured narrative polish ONLY. Do not generate a PDF, DOCX, binary data, markdown tables, or plotting code.

Rules:
- Rewrite introductionNarrative, geologyNarrative, and conclusionNarrative in clear professional survey-report prose.
- Do NOT invent or change numeric layer depths, resistivity/millivolt values, recommended drill depths, or profile names. Those stay in the provided report object and must be treated as authoritative.
- If geologyNarrative is null/empty in the input, keep geologyNarrative null unless metadata already provided geology text to polish.
- Use artifact keys exactly as provided for artifactCaptions.
- pdfLayout.sectionOrder must be: cover, introduction, location, geology, methodology, dataTables, figures, conclusion.
- Keep cautions practical and aligned with basement-terrain borehole risk language.`,
        outputSchema,
        outputKey: 'surveyReport',
        disallowTransferToParent: true,
        disallowTransferToPeers: true,
      });

      const appName = 'geotek-monitoring';
      const userId = `survey-${analysisId}`;
      const sessionId = `survey-analysis-${analysisId}`;

      const sessionService = new InMemorySessionService();
      await sessionService.createSession({ appName, userId, sessionId });

      const runner = new Runner({
        appName,
        agent: reportAgent,
        sessionService,
      });

      for await (const _event of runner.runAsync({
        userId,
        sessionId,
        newMessage: { parts: [{ text: JSON.stringify(summary) }] },
      })) {
        // Drain stream; structured output is stored in session state.
      }

      const session = await sessionService.getSession({
        appName,
        userId,
        sessionId,
      });
      const raw = session?.state?.['surveyReport'];
      const candidate = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const result = outputSchema.safeParse(candidate);

      if (!result.success) {
        return fallback;
      }

      return {
        narratives: {
          introductionNarrative: result.data.introductionNarrative,
          geologyNarrative: result.data.geologyNarrative,
          conclusionNarrative: result.data.conclusionNarrative,
        },
        agentReport: {
          title: result.data.title,
          executiveSummary: result.data.executiveSummary,
          artifactCaptions: result.data.artifactCaptions,
          cautions: result.data.cautions,
          pdfLayout: result.data.pdfLayout,
        },
      };
    } catch (error) {
      this.logger.log(
        `[PROCESS-SURVEY-DATA-COMMAND-AGENT-FALLBACK] : ${error}`,
      );
      return fallback;
    }
  }
}
