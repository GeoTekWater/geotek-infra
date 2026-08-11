import { z } from 'zod';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import {
  HandpumpReport,
  HandpumpReportInfo,
} from '@app/common/src/models/handpump.report.model';
import { Inject, NotFoundException } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { AppLogger } from 'libs/common/src/logger/logger.service';
import { FlowRate } from '@app/common/src/models/flow.rate.model';
import { GenerateWaterPointHandPumpReportEvent } from '../../impl';
import { LlmAgent, Runner, InMemorySessionService } from '@google/adk';
import { MovementRate } from '@app/common/src/models/movement.rate.model';
import { WaterPoint } from '@app/common/src/models/water.infrastructure.model';
import { HandpumpOverallStatus } from '@app/common/src/constants/monitoring.report.enums';

interface HandpumpAggregation {
  periodStart: Date | null;
  periodEnd: Date | null;
  reportingPeriodHours: number;
  handleMovementCount: number;
  movementsPerHour: number;
  activeDurationSeconds: number;
  peakAccelerationYDeviation: number | null;
  averageAccelerationYDeviation: number | null;
  latestAccelerationY: number | null;
  flowSampleCount: number;
  averageFlowLpm: number | null;
  latestFlowLpm: number | null;
}

@EventsHandler(GenerateWaterPointHandPumpReportEvent)
export class GenerateHandPumpReportEventHandler implements IEventHandler<GenerateWaterPointHandPumpReportEvent> {
  constructor(
    @Inject('Logger') private readonly logger: AppLogger,
    @InjectRepository(FlowRate)
    private readonly flowRateRepository: Repository<FlowRate>,
    @InjectRepository(WaterPoint)
    private readonly waterPointRepository: Repository<WaterPoint>,
    @InjectRepository(HandpumpReport)
    private readonly handpumpReportRepository: Repository<HandpumpReport>,
  ) {}

  async handle(
    event: GenerateWaterPointHandPumpReportEvent,
  ): Promise<Partial<HandpumpReportInfo>> {
    try {
      const { waterPointId, flowRates, movementRates } = event;

      this.logger.log(
        '[GENERATE-WATER-POINT-HAND-PUMP-REPORT-EVENT-PROCESSING]',
      );

      const waterPoint = await this.waterPointRepository.findOne({
        where: { id: waterPointId },
      });

      if (!waterPoint) {
        throw new NotFoundException('Water point not found');
      }

      const flows = flowRates ?? [];
      const movements = movementRates ?? [];

      const metrics = this.aggregate(flows, movements);
      const fallbackStatus = this.resolveStatus(flows, movements);

      console.log('flows', flows);
      console.log('movements', movements);
      console.log('metrics', metrics);
      console.log('fallbackStatus', fallbackStatus);

      // return;

      const { overallStatus, narrative } = await this.classifyWithAgent(
        waterPointId,
        metrics,
        fallbackStatus,
      );

      const report: Partial<HandpumpReportInfo> = {
        waterPointId,
        reportId: `GM-HANDPUMP-${waterPointId}-HP-R-${Date.now()}`,
        deviceId: `GM-HANDPUMP-${waterPointId}`,
        infrastructureType: 'handpump',
        schemaVersion: 2,
        reportingPeriodHours: metrics.reportingPeriodHours,
        overallStatus,
        periodStart: metrics.periodStart ?? undefined,
        periodEnd: metrics.periodEnd ?? undefined,
        handleMovementCount: metrics.handleMovementCount,
        movementsPerHour: metrics.movementsPerHour,
        activeDurationSeconds: metrics.activeDurationSeconds,
        peakAccelerationYDeviation:
          metrics.peakAccelerationYDeviation ?? undefined,
        averageAccelerationYDeviation:
          metrics.averageAccelerationYDeviation ?? undefined,
        latestAccelerationY: metrics.latestAccelerationY ?? undefined,
        // Gyroscope channels have no source in MovementRate yet.
        peakGyroscopeYMagnitude: undefined,
        averageGyroscopeYMagnitude: undefined,
        latestGyroscopeY: undefined,
      };

      await this.handpumpReportRepository.save({
        waterPoint,
        reportId: `GM-HANDPUMP-${waterPointId}-HP-R-${Date.now()}`,
        deviceId: `GM-HANDPUMP-${waterPointId}`,
        infrastructureType: 'handpump',
        schemaVersion: 2,
        reportingPeriodHours: metrics.reportingPeriodHours,
        overallStatus,
        narrative,
        periodStart: metrics.periodStart ?? undefined,
        periodEnd: metrics.periodEnd ?? undefined,
        handleMovementCount: metrics.handleMovementCount,
        movementsPerHour: metrics.movementsPerHour,
        activeDurationSeconds: metrics.activeDurationSeconds,
        peakAccelerationYDeviation:
          metrics.peakAccelerationYDeviation ?? undefined,
        averageAccelerationYDeviation:
          metrics.averageAccelerationYDeviation ?? undefined,
        latestAccelerationY: metrics.latestAccelerationY ?? undefined,
        peakGyroscopeYMagnitude: undefined,
        averageGyroscopeYMagnitude: undefined,
        latestGyroscopeY: undefined,
      });

      this.logger.log(
        `[GENERATE-WATER-POINT-HAND-PUMP-REPORT-EVENT-SUCCESS] : ${narrative}`,
      );

      console.log('[WATER-POINT-HAND-PUMP-REPORT-EVENT-REPORT] :: \n', report);

      return report;
    } catch (error) {
      this.logger.log(
        `[GENERATE-WATER-POINT-HAND-PUMP-REPORT-EVENT-ERROR] : ${error}`,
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

  /** Median gap (seconds) between consecutive sorted timestamps. */
  private medianIntervalSeconds(sortedMillis: number[]): number {
    if (sortedMillis.length < 2) return 0;
    const gaps: number[] = [];
    for (let i = 1; i < sortedMillis.length; i++) {
      gaps.push((sortedMillis[i] - sortedMillis[i - 1]) / 1000);
    }
    gaps.sort((a, b) => a - b);
    const mid = Math.floor(gaps.length / 2);
    return gaps.length % 2 === 0 ? (gaps[mid - 1] + gaps[mid]) / 2 : gaps[mid];
  }

  private aggregate(
    flows: FlowRate[],
    movements: MovementRate[],
  ): HandpumpAggregation {
    const flowValues = flows
      .map((f) => this.toNumber(f.flowRate))
      .filter((n) => !Number.isNaN(n));

    const sortedMovements = [...movements].sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );

    const movementValues = sortedMovements
      .map((m) => this.toNumber(m.movementRate))
      .filter((n) => !Number.isNaN(n));

    const allMillis = [...flows, ...movements]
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

    const activeValues = movementValues.filter((v) => v > 0);
    const handleMovementCount = activeValues.length;
    const movementsPerHour = Math.round(
      handleMovementCount / reportingPeriodHours,
    );

    const movementMillis = sortedMovements
      .map((m) => new Date(m.timestamp).getTime())
      .filter((t) => !Number.isNaN(t));
    const intervalSeconds = this.medianIntervalSeconds(movementMillis);
    const activeDurationSeconds = Math.round(
      handleMovementCount * intervalSeconds,
    );

    const peak = movementValues.length ? Math.max(...movementValues) : null;
    const avg = this.mean(movementValues);
    const latest = movementValues.length
      ? movementValues[movementValues.length - 1]
      : null;

    return {
      periodStart,
      periodEnd,
      reportingPeriodHours,
      handleMovementCount,
      movementsPerHour,
      activeDurationSeconds,
      peakAccelerationYDeviation: peak !== null ? this.round(peak) : null,
      averageAccelerationYDeviation: avg !== null ? this.round(avg) : null,
      latestAccelerationY: latest !== null ? this.round(latest) : null,
      flowSampleCount: flowValues.length,
      averageFlowLpm:
        this.mean(flowValues) !== null
          ? this.round(this.mean(flowValues) as number)
          : null,
      latestFlowLpm: flowValues.length
        ? this.round(flowValues[flowValues.length - 1])
        : null,
    };
  }

  private resolveStatus(
    flows: FlowRate[],
    movements: MovementRate[],
  ): HandpumpOverallStatus {
    const hasMovement = movements.some(
      (m) => this.toNumber(m.movementRate) > 0,
    );
    if (hasMovement) return HandpumpOverallStatus.MOVEMENT_DETECTED;
    if (flows.length) return HandpumpOverallStatus.NO_MOVEMENT;
    return HandpumpOverallStatus.INACTIVE;
  }

  private async classifyWithAgent(
    waterPointId: number,
    metrics: HandpumpAggregation,
    fallbackStatus: HandpumpOverallStatus,
  ): Promise<{ overallStatus: HandpumpOverallStatus; narrative: string }> {
    // No data to reason about: skip the LLM call entirely.
    if (metrics.flowSampleCount === 0 && metrics.handleMovementCount === 0) {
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
      flow: {
        sampleCount: metrics.flowSampleCount,
        averageLpm: metrics.averageFlowLpm,
        latestLpm: metrics.latestFlowLpm,
      },
      movement: {
        handleMovementCount: metrics.handleMovementCount,
        movementsPerHour: metrics.movementsPerHour,
        activeDurationSeconds: metrics.activeDurationSeconds,
        peakAccelerationYDeviation: metrics.peakAccelerationYDeviation,
        averageAccelerationYDeviation: metrics.averageAccelerationYDeviation,
        latestAccelerationY: metrics.latestAccelerationY,
      },
      deterministicStatus: fallbackStatus,
    };

    const outputSchema = z.object({
      overallStatus: z.enum([
        HandpumpOverallStatus.MOVEMENT_DETECTED,
        HandpumpOverallStatus.NO_MOVEMENT,
        HandpumpOverallStatus.INACTIVE,
      ]),
      narrative: z
        .string()
        .describe(
          "A descriptive 2-4 sentence summary of the hand pump's current state over the reporting period. " +
            'Cite the concrete flow metrics (sample count, average/latest LPM) and movement metrics ' +
            '(handle movement count, movements per hour, active duration, acceleration deviation) that are present, ' +
            "and explain what they imply about the pump's usage and health. Do not invent values that are null. " +
            'If movement metrics are absent (zero/null), it simply means no movement readings were collected for ' +
            'this water point during the period — do not treat this as a fault or flag it for review; ignore the ' +
            'missing movement data and base the narrative on the flow readings and other available metrics.',
        ),
    });

    try {
      const reportAgent = new LlmAgent({
        name: 'geotek-monitor-handpump-report-agent',
        model: 'gemini-flash-latest',
        description:
          'Classifies hand pump activity from aggregated flow/movement metrics.',
        instruction: `You are a water infrastructure analyst. You are given aggregated flow and
movement metrics for a hand pump over a reporting period (see the JSON in the user message:
reportingPeriodHours, flow.sampleCount/averageLpm/latestLpm, movement.handleMovementCount/
movementsPerHour/activeDurationSeconds/peakAccelerationYDeviation/averageAccelerationYDeviation/
latestAccelerationY). Flow readings are always present; movement readings are optional.

Classify overallStatus as one of "movement_detected" (handle movement observed),
"no_movement" (flow present but no handle movement), or "inactive" (no flow and no movement).
Use deterministicStatus as a strong prior.

Then write a descriptive 2-4 sentence narrative about the pump's current state. Reference the
actual numbers provided: describe the flow behavior (how many samples, average and latest LPM),
the length of the window, and interpret what this means for the pump's usage and health (e.g.
actively pumped, idle, or offline). Only cite metrics that are present; never fabricate values
that are null.

IMPORTANT: If the movement metrics are absent (movement.handleMovementCount is 0/null and the
acceleration values are null), this only means no movement readings were collected for this
water point during the period. Do NOT interpret it as a stuck/failed sensor, a malfunction, or
something to review, and do not dwell on it. Simply omit or briefly note the lack of movement
data as "not collected", and focus the narrative on the flow readings and any other available
metrics. When movement metrics ARE present, describe them (movement count, movements per hour,
active duration in seconds, and acceleration deviation) as well.`,
        outputSchema,
        outputKey: 'report',
        disallowTransferToParent: true,
        disallowTransferToPeers: true,
      });

      const appName = 'geotek-monitoring';
      const userId = `wp-${waterPointId}`;
      const sessionId = `handpump-report-${waterPointId}-${Date.now()}`;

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
        overallStatus: result.data.overallStatus as HandpumpOverallStatus,
        narrative: result.data.narrative,
      };
    } catch (error) {
      this.logger.log(
        `[GENERATE-WATER-POINT-HAND-PUMP-REPORT-EVENT-AGENT-FALLBACK] : ${error}`,
      );
      return {
        overallStatus: fallbackStatus,
        narrative: this.buildFallbackNarrative(metrics, fallbackStatus),
      };
    }
  }

  private buildFallbackNarrative(
    metrics: HandpumpAggregation,
    status: HandpumpOverallStatus,
  ): string {
    const hours = metrics.reportingPeriodHours;

    const flowPart =
      metrics.flowSampleCount > 0
        ? `Flow averaged ${metrics.averageFlowLpm ?? 0} LPM (latest ${
            metrics.latestFlowLpm ?? 0
          } LPM) across ${metrics.flowSampleCount} sample(s)`
        : 'No flow readings were recorded';

    const movementPart =
      metrics.handleMovementCount > 0
        ? `${metrics.handleMovementCount} handle movement(s) were detected (~${
            metrics.movementsPerHour
          }/hr, ~${metrics.activeDurationSeconds}s active; peak acceleration deviation ${
            metrics.peakAccelerationYDeviation ?? 0
          }, average ${metrics.averageAccelerationYDeviation ?? 0})`
        : 'no handle movement was detected';

    if (status === HandpumpOverallStatus.MOVEMENT_DETECTED) {
      return `Over the last ${hours}h the hand pump was actively used: ${flowPart}, and ${movementPart}. These readings are consistent with a pump in normal operation.`;
    }
    if (status === HandpumpOverallStatus.NO_MOVEMENT) {
      return `Over the last ${hours}h, ${flowPart}. No movement readings were collected for this water point during this period, so movement is not assessed; based on the available flow data the pump shows measurable throughput.`;
    }
    return `Over the last ${hours}h, ${flowPart}. No movement readings were collected for this water point during this period. Based on the available data the hand pump shows no flow activity for this window.`;
  }
}
