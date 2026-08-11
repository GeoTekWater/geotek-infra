import * as path from 'path';
import * as os from 'os';
import { promises as fs } from 'fs';
import { randomUUID } from 'crypto';
import { spawn } from 'child_process';
import { Injectable } from '@nestjs/common';
import {
  ProcessSurveyDataMetadataDto,
  SurveyReportInfo,
  UploadedSurveyFile,
} from '../interface';

export interface PythonSurveyArtifact {
  artifactKey: string;
  filePath: string;
  fileName: string;
  mimeType: string;
}

export interface PythonSurveySummary {
  standardizedColumns: Record<string, string>;
  resistivityColumns: string[];
  depthConvention: 'depth' | 'elevation' | null;
  rowCount: number;
  plotCapabilities: Record<string, boolean>;
  plotTypes: Record<string, string>;
}

export interface PythonSurveyResult {
  summary: PythonSurveySummary;
  report: SurveyReportInfo;
  generatedFiles: PythonSurveyArtifact[];
  warnings: string[];
}

export interface PythonSurveyAnalyzeOptions {
  metadata?: ProcessSurveyDataMetadataDto & { reportDate?: string };
}

@Injectable()
export class PythonSurveyTool {
  async analyze(
    file: UploadedSurveyFile,
    options: PythonSurveyAnalyzeOptions = {},
  ): Promise<PythonSurveyResult> {
    const pythonRoot = path.resolve(process.cwd(), 'python');
    // Use system temp; we no longer rely on a repo-local `python/tmp` folder.
    const workingDir = await fs.mkdtemp(
      path.join(os.tmpdir(), 'geotek-survey-'),
    );
    const inputFilePath = path.join(
      workingDir,
      `${randomUUID()}-${file.originalname}`,
    );
    const outputDir = path.join(workingDir, 'artifacts');

    await fs.writeFile(inputFilePath, file.buffer);
    await fs.mkdir(outputDir, { recursive: true });

    const metadata = options.metadata ?? {};
    const drillPoint = this.isPresentCalcNumber(metadata.drillPointX)
      ? {
          x: Number(metadata.drillPointX),
          depth: this.isPresentCalcNumber(metadata.drillPointDepth)
            ? Number(metadata.drillPointDepth)
            : undefined,
          label: metadata.drillPointLabel?.trim() || undefined,
        }
      : undefined;

    const payload = JSON.stringify({
      pipelinePath: path.join(
        pythonRoot,
        'advanced_resistivity_pipeline_filled_marker3.py',
      ),
      inputFilePath,
      outputDir,
      metadata: this.stripAbsentCalcFields(metadata),
      drillPoint,
    });

    // Use the venv Python binary directly — no activation script needed.
    // The venv interpreter already knows its own site-packages.
    const venvPython = path.join(pythonRoot, 'env', 'bin', 'python');
    const wrapperScript = path.resolve(
      process.cwd(),
      'libs/monitoring-service/src/tools/run_resistivity_pipeline.py',
    );

    return new Promise((resolve, reject) => {
      const python = spawn(venvPython, [wrapperScript], {
        cwd: pythonRoot,
        env: process.env,
      });

      let stdout = '';
      let stderr = '';

      python.stdout.on('data', (chunk) => {
        stdout += chunk.toString();
      });

      python.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });

      python.on('error', (error) => {
        reject(error);
      });

      python.on('close', (code) => {
        if (code !== 0) {
          reject(
            new Error(
              `Python survey pipeline failed with code ${code}: ${stderr || stdout}`,
            ),
          );
          return;
        }

        try {
          resolve(this.parsePythonResult(stdout));
        } catch (error) {
          reject(
            new Error(
              `Unable to parse Python survey output: ${(error as Error).message}. Raw output: ${stdout}`,
            ),
          );
        }
      });

      python.stdin.write(payload);
      python.stdin.end();
    });
  }

  private isPresentCalcNumber(value: unknown): boolean {
    if (value === undefined || value === null || value === '') {
      return false;
    }
    const n = Number(value);
    return Number.isFinite(n) && n !== 0;
  }

  private stripAbsentCalcFields(
    metadata: ProcessSurveyDataMetadataDto & { reportDate?: string },
  ): ProcessSurveyDataMetadataDto & { reportDate?: string } {
    const next: ProcessSurveyDataMetadataDto & { reportDate?: string } = {
      ...metadata,
    };
    for (const key of [
      'latitude',
      'longitude',
      'drillPointX',
      'drillPointDepth',
    ] as const) {
      if (!this.isPresentCalcNumber(next[key])) {
        delete next[key];
      }
    }
    if (next.drillPointX === undefined) {
      delete next.drillPointDepth;
      delete next.drillPointLabel;
    }
    return next;
  }

  private parsePythonResult(stdout: string): PythonSurveyResult {
    const trimmed = stdout.trim();
    try {
      return JSON.parse(trimmed) as PythonSurveyResult;
    } catch {
      // Pipeline may emit log lines before JSON; take the last JSON object.
      const jsonStart = trimmed.lastIndexOf('\n{');
      const candidate =
        jsonStart >= 0
          ? trimmed.slice(jsonStart + 1)
          : trimmed.slice(trimmed.indexOf('{'));
      return JSON.parse(candidate) as PythonSurveyResult;
    }
  }
}
