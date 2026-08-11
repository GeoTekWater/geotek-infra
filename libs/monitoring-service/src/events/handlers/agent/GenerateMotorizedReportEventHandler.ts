import { z } from 'zod';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Inject, NotFoundException } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { LlmAgent, Runner, InMemorySessionService } from '@google/adk';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import { GenerateWaterPointMotorizedReportEvent } from '../../impl';
import { FlowRate } from '@app/common/src/models/flow.rate.model';
import { WaterPoint } from '@app/common/src/models/water.infrastructure.model';
import { WaterQualityRate } from '@app/common/src/models/water.quality.rate.model';
import {
  MotorizedReport,
  MotorizedReportInfo,
} from '@app/common/src/models/motorized.report.model';
import {
  FlowStatus,
  MotorizedOverallStatus,
  WaterQualityStatus,
} from '@app/common/src/constants/monitoring.report.enums';

interface MotorizedAggregation {
  periodStart: Date | null;
  periodEnd: Date | null;
  reportingPeriodHours: number;
  // Equipment envelope.
  pumpHorsepower: number;
  expectedMinimumFlowLpm: number;
  expectedMaximumFlowLpm: number;
  // Flow summary.
  totalVolumeLitres: number;
  averageActiveFlowLpm: number | null;
  minimumActiveFlowLpm: number | null;
  maximumActiveFlowLpm: number | null;
  latestFlowLpm: number | null;
  activeFlowSamples: number;
  totalFlowSamples: number;
  flowStatus: FlowStatus | null;
  // Water quality (TDS) summary.
  wqSampleCount: number;
  wqStatus: WaterQualityStatus | null;
  wqAverage: number | null;
  wqMinimum: number | null;
  wqMaximum: number | null;
  wqLatest: number | null;
}

@EventsHandler(GenerateWaterPointMotorizedReportEvent)
export class GenerateMotorizedReportEventHandler implements IEventHandler<GenerateWaterPointMotorizedReportEvent> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(FlowRate)
    private readonly flowRateRepository: Repository<FlowRate>,
    @InjectRepository(WaterPoint)
    private readonly waterPointRepository: Repository<WaterPoint>,
    @InjectRepository(MotorizedReport)
    private readonly motorizedReportRepository: Repository<MotorizedReport>,
  ) {}

  async handle(
    event: GenerateWaterPointMotorizedReportEvent,
  ): Promise<Partial<MotorizedReportInfo>> {
    try {
      const { waterPointId, flowRates, waterQualityRates } = event;

      this.logger.log(
        '[GENERATE-WATER-POINT-MOTORIZED-REPORT-EVENT-PROCESSING]',
      );

      const waterPoint = await this.waterPointRepository.findOne({
        where: { id: waterPointId },
      });

      if (!waterPoint) {
        throw new NotFoundException('Water point not found');
      }

      const flows = flowRates ?? [];
      const waterQuality = waterQualityRates ?? [];

      const metrics = this.aggregate(
        flows,
        waterQuality,
        waterPoint.horsePower,
      );
      const fallbackStatus = this.resolveOverallStatus(metrics);

      const { overallStatus, narrative } = await this.classifyWithAgent(
        waterPointId,
        metrics,
        fallbackStatus,
      );

      const report: Partial<MotorizedReportInfo> = {
        waterPointId,
        reportId: `GM-MOTOR-${waterPointId}-R-${Date.now()}`,
        deviceId: `GM-MOTOR-${waterPointId}`,
        infrastructureType: 'motorized',
        schemaVersion: 2,
        reportingPeriodHours: metrics.reportingPeriodHours,
        overallStatus,
        periodStart: metrics.periodStart ?? undefined,
        periodEnd: metrics.periodEnd ?? undefined,
        pumpHorsepower: metrics.pumpHorsepower,
        expectedMinimumFlowLpm: metrics.expectedMinimumFlowLpm,
        expectedMaximumFlowLpm: metrics.expectedMaximumFlowLpm,
        totalVolumeLitres: metrics.totalVolumeLitres,
        averageActiveFlowLpm: metrics.averageActiveFlowLpm ?? undefined,
        minimumActiveFlowLpm: metrics.minimumActiveFlowLpm ?? undefined,
        maximumActiveFlowLpm: metrics.maximumActiveFlowLpm ?? undefined,
        latestFlowLpm: metrics.latestFlowLpm ?? undefined,
        activeFlowSamples: metrics.activeFlowSamples,
        totalFlowSamples: metrics.totalFlowSamples,
        flowStatus: metrics.flowStatus ?? undefined,
        wqParameter: 'tds',
        wqUnit: 'ppm',
        wqSampleCount: metrics.wqSampleCount,
        wqStatus: metrics.wqStatus ?? undefined,
        wqAverage: metrics.wqAverage ?? undefined,
        wqMinimum: metrics.wqMinimum ?? undefined,
        wqMaximum: metrics.wqMaximum ?? undefined,
        wqLatest: metrics.wqLatest ?? undefined,
      };

      await this.motorizedReportRepository.save({
        waterPoint,
        reportId: report.reportId,
        deviceId: report.deviceId,
        infrastructureType: 'motorized',
        schemaVersion: 2,
        reportingPeriodHours: metrics.reportingPeriodHours,
        overallStatus,
        periodStart: metrics.periodStart ?? undefined,
        periodEnd: metrics.periodEnd ?? undefined,
        pumpHorsepower: metrics.pumpHorsepower,
        expectedMinimumFlowLpm: metrics.expectedMinimumFlowLpm,
        expectedMaximumFlowLpm: metrics.expectedMaximumFlowLpm,
        totalVolumeLitres: metrics.totalVolumeLitres,
        averageActiveFlowLpm: metrics.averageActiveFlowLpm ?? undefined,
        minimumActiveFlowLpm: metrics.minimumActiveFlowLpm ?? undefined,
        maximumActiveFlowLpm: metrics.maximumActiveFlowLpm ?? undefined,
        latestFlowLpm: metrics.latestFlowLpm ?? undefined,
        activeFlowSamples: metrics.activeFlowSamples,
        totalFlowSamples: metrics.totalFlowSamples,
        flowStatus: metrics.flowStatus ?? undefined,
        wqParameter: 'tds',
        wqUnit: 'ppm',
        wqSampleCount: metrics.wqSampleCount,
        wqStatus: metrics.wqStatus ?? undefined,
        wqAverage: metrics.wqAverage ?? undefined,
        wqMinimum: metrics.wqMinimum ?? undefined,
        wqMaximum: metrics.wqMaximum ?? undefined,
        wqLatest: metrics.wqLatest ?? undefined,
      });

      this.logger.log(
        `[GENERATE-WATER-POINT-MOTORIZED-REPORT-EVENT-SUCCESS] : ${narrative}`,
      );

      return report;
    } catch (error) {
      this.logger.log(
        `[GENERATE-WATER-POINT-MOTORIZED-REPORT-EVENT-ERROR] : ${error}`,
      );

      throw error;
    }
  }

  private toNumber(value: number | string): number {
    return typeof value === 'number' ? value : parseFloat(value);
  }

  private mean(values: number[]): number | null {
    if (!values.length) return null;
    return values.reduce((sum, v) => sum + v, 0) / values.length;
  }

  private round(value: number, decimals = 2): number {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
  }

  /** Median gap (minutes) between consecutive sorted timestamps. */
  private medianIntervalMinutes(sortedMillis: number[]): number {
    if (sortedMillis.length < 2) return 0;
    const gaps: number[] = [];
    for (let i = 1; i < sortedMillis.length; i++) {
      gaps.push((sortedMillis[i] - sortedMillis[i - 1]) / 60_000);
    }
    gaps.sort((a, b) => a - b);
    const mid = Math.floor(gaps.length / 2);
    return gaps.length % 2 === 0 ? (gaps[mid - 1] + gaps[mid]) / 2 : gaps[mid];
  }

  /** Normalize the stored horsepower to a supported pump band (0.5, 1, 1.5). */
  private resolveHorsepower(horsePower: number | null): number {
    if (horsePower == null) return 0.5;
    const hp = Number(horsePower);
    if (hp === 0.5 || hp === 1 || hp === 1.5) return hp;
    if (hp < 0.75) return 0.5;
    if (hp < 1.25) return 1;
    return 1.5;
  }

  /** Expected healthy L/min band for the resolved pump horsepower (README §2.1). */
  private expectedFlowBand(horsePower: number): [number, number] {
    if (horsePower <= 0.5) return [20, 60];
    if (horsePower <= 1) return [30, 80];
    return [40, 100];
  }

  /** Classify TDS (ppm) against WHO palatability bands. */
  private resolveWaterQualityStatus(
    tds: number | null,
  ): WaterQualityStatus | null {
    if (tds == null) return null;
    if (tds < 300) return WaterQualityStatus.EXCELLENT;
    if (tds < 600) return WaterQualityStatus.GOOD;
    if (tds < 900) return WaterQualityStatus.FAIR;
    if (tds < 1200) return WaterQualityStatus.POOR;
    return WaterQualityStatus.UNACCEPTABLE;
  }

  private resolveFlowStatus(
    averageActiveFlowLpm: number | null,
    min: number,
    max: number,
  ): FlowStatus | null {
    if (averageActiveFlowLpm == null) return null;
    if (averageActiveFlowLpm < min) return FlowStatus.BELOW_EXPECTED_RANGE;
    if (averageActiveFlowLpm > max) return FlowStatus.ABOVE_EXPECTED_RANGE;
    return FlowStatus.WITHIN_EXPECTED_RANGE;
  }

  private aggregate(
    flows: FlowRate[],
    waterQuality: WaterQualityRate[],
    horsePowerRaw: number | null,
  ): MotorizedAggregation {
    const pumpHorsepower = this.resolveHorsepower(horsePowerRaw);
    const [expectedMinimumFlowLpm, expectedMaximumFlowLpm] =
      this.expectedFlowBand(pumpHorsepower);

    const sortedFlows = [...flows].sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );

    const flowValues = sortedFlows
      .map((f) => this.toNumber(f.flowRate))
      .filter((n) => !Number.isNaN(n));
    const activeFlowValues = flowValues.filter((v) => v > 0);

    const wqValues = [...waterQuality]
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      )
      .map((w) => this.toNumber(w.waterQualityRate))
      .filter((n) => !Number.isNaN(n));

    const allMillis = [...flows, ...waterQuality]
      .map((r) => new Date(r.timestamp).getTime())
      .filter((t) => !Number.isNaN(t))
      .sort((a, b) => a - b);

    const periodStart = allMillis.length ? new Date(allMillis[0]) : null;
    const periodEnd = allMillis.length
      ? new Date(allMillis[allMillis.length - 1])
      : null;

    let reportingPeriodHours = 8;
    if (periodStart && periodEnd) {
      const spanHours =
        (periodEnd.getTime() - periodStart.getTime()) / 3_600_000;
      reportingPeriodHours = Math.max(1, Math.round(spanHours)) || 8;
    }

    // Estimate delivered volume: each active sample represents flow (L/min)
    // sustained over the sampling interval. README samples every ~5 min.
    const flowMillis = sortedFlows
      .map((f) => new Date(f.timestamp).getTime())
      .filter((t) => !Number.isNaN(t));
    const intervalMinutes = this.medianIntervalMinutes(flowMillis) || 5;
    const totalVolumeLitres = this.round(
      activeFlowValues.reduce((sum, v) => sum + v * intervalMinutes, 0),
    );

    const averageActiveFlowLpm =
      this.mean(activeFlowValues) !== null
        ? this.round(this.mean(activeFlowValues) as number)
        : null;
    const minimumActiveFlowLpm = activeFlowValues.length
      ? this.round(Math.min(...activeFlowValues))
      : null;
    const maximumActiveFlowLpm = activeFlowValues.length
      ? this.round(Math.max(...activeFlowValues))
      : null;
    const latestFlowLpm = flowValues.length
      ? this.round(flowValues[flowValues.length - 1])
      : null;

    const wqAverage =
      this.mean(wqValues) !== null
        ? this.round(this.mean(wqValues) as number)
        : null;
    const wqMinimum = wqValues.length
      ? this.round(Math.min(...wqValues))
      : null;
    const wqMaximum = wqValues.length
      ? this.round(Math.max(...wqValues))
      : null;
    const wqLatest = wqValues.length
      ? this.round(wqValues[wqValues.length - 1])
      : null;

    return {
      periodStart,
      periodEnd,
      reportingPeriodHours,
      pumpHorsepower,
      expectedMinimumFlowLpm,
      expectedMaximumFlowLpm,
      totalVolumeLitres,
      averageActiveFlowLpm,
      minimumActiveFlowLpm,
      maximumActiveFlowLpm,
      latestFlowLpm,
      activeFlowSamples: activeFlowValues.length,
      totalFlowSamples: flowValues.length,
      flowStatus: this.resolveFlowStatus(
        averageActiveFlowLpm,
        expectedMinimumFlowLpm,
        expectedMaximumFlowLpm,
      ),
      wqSampleCount: wqValues.length,
      wqStatus: this.resolveWaterQualityStatus(wqAverage),
      wqAverage,
      wqMinimum,
      wqMaximum,
      wqLatest,
    };
  }

  /**
   * Deterministic overall status:
   * - OFFLINE when no active flow was ever observed in the window.
   * - DEGRADED when flow is outside the expected band or water quality is poor.
   * - NORMAL otherwise.
   */
  private resolveOverallStatus(
    metrics: MotorizedAggregation,
  ): MotorizedOverallStatus {
    if (metrics.activeFlowSamples === 0) {
      return MotorizedOverallStatus.OFFLINE;
    }

    const flowDegraded =
      metrics.flowStatus === FlowStatus.BELOW_EXPECTED_RANGE ||
      metrics.flowStatus === FlowStatus.ABOVE_EXPECTED_RANGE;
    const wqDegraded =
      metrics.wqStatus === WaterQualityStatus.POOR ||
      metrics.wqStatus === WaterQualityStatus.UNACCEPTABLE;

    if (flowDegraded || wqDegraded) {
      return MotorizedOverallStatus.DEGRADED;
    }

    return MotorizedOverallStatus.NORMAL;
  }

  private async classifyWithAgent(
    waterPointId: number,
    metrics: MotorizedAggregation,
    fallbackStatus: MotorizedOverallStatus,
  ): Promise<{ overallStatus: MotorizedOverallStatus; narrative: string }> {
    // No data to reason about: skip the LLM call entirely.
    if (metrics.totalFlowSamples === 0 && metrics.wqSampleCount === 0) {
      return {
        overallStatus: fallbackStatus,
        narrative: this.buildFallbackNarrative(metrics, fallbackStatus),
      };
    }

    const summary = {
      waterPointId,
      periodStart: metrics.periodStart?.toISOString() ?? null,
      periodEnd: metrics.periodEnd?.toISOString() ?? null,
      reportingPeriodHours: metrics.reportingPeriodHours,
      equipment: {
        pumpHorsepower: metrics.pumpHorsepower,
        expectedMinimumFlowLpm: metrics.expectedMinimumFlowLpm,
        expectedMaximumFlowLpm: metrics.expectedMaximumFlowLpm,
      },
      flow: {
        totalVolumeLitres: metrics.totalVolumeLitres,
        averageActiveFlowLpm: metrics.averageActiveFlowLpm,
        minimumActiveFlowLpm: metrics.minimumActiveFlowLpm,
        maximumActiveFlowLpm: metrics.maximumActiveFlowLpm,
        latestFlowLpm: metrics.latestFlowLpm,
        activeFlowSamples: metrics.activeFlowSamples,
        totalFlowSamples: metrics.totalFlowSamples,
        flowStatus: metrics.flowStatus,
      },
      waterQuality: {
        parameter: 'tds',
        unit: 'ppm',
        sampleCount: metrics.wqSampleCount,
        status: metrics.wqStatus,
        average: metrics.wqAverage,
        minimum: metrics.wqMinimum,
        maximum: metrics.wqMaximum,
        latest: metrics.wqLatest,
      },
      deterministicStatus: fallbackStatus,
    };

    const outputSchema = z.object({
      overallStatus: z.enum([
        MotorizedOverallStatus.NORMAL,
        MotorizedOverallStatus.DEGRADED,
        MotorizedOverallStatus.OFFLINE,
      ]),
      narrative: z
        .string()
        .describe(
          "A descriptive 2-4 sentence summary of the motorized pump's current state over the " +
            'reporting period. Cite the concrete flow metrics (total volume in litres, average/min/max/latest ' +
            'LPM, active sample count) relative to the expected flow band for the pump horsepower, and the ' +
            'TDS water-quality metrics (average/min/max/latest ppm and status) when present. Explain what these ' +
            'imply about pump health and water quality. Do not invent values that are null. If water-quality ' +
            'metrics are absent (zero samples/null), it simply means no TDS readings were collected for this ' +
            'water point during the period — do not treat this as a fault or flag it for review; base the ' +
            'narrative on the flow readings and other available metrics.',
        ),
    });

    try {
      const reportAgent = new LlmAgent({
        name: 'geotek-monitor-motorized-report-agent',
        model: 'gemini-flash-latest',
        description:
          'Classifies motorized pump health from aggregated flow and TDS metrics.',
        instruction: `You are a water infrastructure analyst. You are given aggregated flow and
water-quality (TDS) metrics for a MOTORIZED water pump over a reporting period (see the JSON in
the user message: reportingPeriodHours, equipment.pumpHorsepower/expectedMinimumFlowLpm/
expectedMaximumFlowLpm, flow.totalVolumeLitres/averageActiveFlowLpm/minimumActiveFlowLpm/
maximumActiveFlowLpm/latestFlowLpm/activeFlowSamples/totalFlowSamples/flowStatus, and
waterQuality.sampleCount/status/average/minimum/maximum/latest in ppm). Flow readings are the
primary signal; TDS water-quality readings are optional.

Classify overallStatus as one of "normal" (flow within the expected band and water quality
acceptable), "degraded" (flow outside the expected band, or poor/unacceptable water quality, or
other signs of reduced performance), or "offline" (no active flow observed in the window).
Use deterministicStatus as a strong prior.

Then write a descriptive 2-4 sentence narrative about the pump's current state. Reference the
actual numbers provided: describe the flow behaviour (total volume delivered, average and latest
LPM versus the expected band for this pump horsepower), the length of the window, and the TDS
water quality (average and latest ppm and its status). Interpret what this means for pump health
and water quality (e.g. healthy operation, declining output approaching the lower expected range,
elevated dissolved solids, or an idle/offline pump). Only cite metrics that are present; never
fabricate values that are null.

IMPORTANT: If the water-quality metrics are absent (waterQuality.sampleCount is 0/null and the
TDS values are null), this only means no TDS readings were collected for this water point during
the period. Do NOT interpret it as a sensor fault, a malfunction, or something to review, and do
not dwell on it. Simply omit or briefly note the lack of water-quality data as "not collected",
and focus the narrative on the flow readings and any other available metrics.`,
        outputSchema,
        outputKey: 'report',
        disallowTransferToParent: true,
        disallowTransferToPeers: true,
      });

      const appName = 'geotek-monitoring';
      const userId = `wp-${waterPointId}`;
      const sessionId = `motorized-report-${waterPointId}-${Date.now()}`;

      const sessionService = new InMemorySessionService();
      await sessionService.createSession({ appName, userId, sessionId });

      const runner = new Runner({
        appName,
        agent: reportAgent,
        sessionService,
      });

      for await (const _ev of runner.runAsync({
        userId,
        sessionId,
        newMessage: { parts: [{ text: JSON.stringify(summary) }] },
      })) {
        // Drain the event stream; structured result lands in session state.
      }

      const session = await sessionService.getSession({
        appName,
        userId,
        sessionId,
      });
      const raw = session?.state?.['report'];
      const candidate = typeof raw === 'string' ? JSON.parse(raw) : raw;

      const result = outputSchema.safeParse(candidate);
      if (!result.success) {
        return {
          overallStatus: fallbackStatus,
          narrative: this.buildFallbackNarrative(metrics, fallbackStatus),
        };
      }

      return {
        overallStatus: result.data.overallStatus as MotorizedOverallStatus,
        narrative: result.data.narrative,
      };
    } catch (error) {
      this.logger.log(
        `[GENERATE-WATER-POINT-MOTORIZED-REPORT-EVENT-AGENT-FALLBACK] : ${error}`,
      );
      return {
        overallStatus: fallbackStatus,
        narrative: this.buildFallbackNarrative(metrics, fallbackStatus),
      };
    }
  }

  private buildFallbackNarrative(
    metrics: MotorizedAggregation,
    status: MotorizedOverallStatus,
  ): string {
    const hours = metrics.reportingPeriodHours;
    const band = `${metrics.expectedMinimumFlowLpm}-${metrics.expectedMaximumFlowLpm} LPM (${metrics.pumpHorsepower} HP)`;

    const flowPart =
      metrics.activeFlowSamples > 0
        ? `the pump delivered ~${metrics.totalVolumeLitres} L, averaging ${
            metrics.averageActiveFlowLpm ?? 0
          } LPM (latest ${metrics.latestFlowLpm ?? 0} LPM, range ${
            metrics.minimumActiveFlowLpm ?? 0
          }-${metrics.maximumActiveFlowLpm ?? 0}) across ${
            metrics.activeFlowSamples
          } active sample(s) against an expected ${band}`
        : 'no active flow was recorded';

    const wqPart =
      metrics.wqSampleCount > 0
        ? `TDS averaged ${metrics.wqAverage ?? 0} ppm (latest ${
            metrics.wqLatest ?? 0
          } ppm, status ${metrics.wqStatus ?? 'unknown'}) over ${
            metrics.wqSampleCount
          } sample(s)`
        : 'no TDS water-quality readings were collected for this period';

    if (status === MotorizedOverallStatus.NORMAL) {
      return `Over the last ${hours}h ${flowPart}. ${wqPart}. Flow sits within the expected range and these readings are consistent with a pump in normal operation.`;
    }
    if (status === MotorizedOverallStatus.DEGRADED) {
      return `Over the last ${hours}h ${flowPart}. ${wqPart}. The flow and/or water-quality readings fall outside the expected envelope, so the pump is flagged as degraded and a field inspection is recommended.`;
    }
    return `Over the last ${hours}h ${flowPart}. ${wqPart}. With no active flow measured for this window the pump appears offline for the period.`;
  }
}
