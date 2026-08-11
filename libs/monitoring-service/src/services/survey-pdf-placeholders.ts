import {
  SurveyArtifactCaptionInfo,
  SurveyArtifactInfo,
  SurveyReportInfo,
} from '../interface';

/** Docxtemplater-style placeholder keys for the sample2.docx contract. */
export const SURVEY_PDF_PLACEHOLDERS = {
  cover: [
    'cover.title',
    'cover.locationName',
    'cover.client',
    'cover.reportedBy',
    'cover.reportDate',
  ],
  introduction: ['introduction.narrative', 'introduction.objectives'],
  location: [
    'location.address',
    'location.latitude',
    'location.longitude',
    'location.accessibilityNotes',
  ],
  geology: ['geology.narrative'],
  methodology: ['methodology.fieldTechnique', 'methodology.instrumentation'],
  profiles: [
    'profiles.name',
    'profiles.layers.depthFrom',
    'profiles.layers.depthTo',
    'profiles.layers.value',
    'profiles.layers.unit',
    'profiles.layers.inferredLithostrata',
    'profiles.layers.remarks',
  ],
  conclusion: [
    'conclusion.narrative',
    'conclusion.yieldExpectation',
    'conclusion.recommendedStations',
    'conclusion.recommendedDrillDepthM',
    'conclusion.overburdenEstimateM',
    'conclusion.cautions',
  ],
  figures: ['figures.artifactKey', 'figures.caption', 'figures.filePath'],
} as const;

export const SURVEY_PDF_SECTION_ORDER = [
  'cover',
  'introduction',
  'location',
  'geology',
  'methodology',
  'dataTables',
  'figures',
  'conclusion',
] as const;

export interface SurveyPdfFigureView {
  artifactKey: string;
  caption: string;
  filePath: string | null;
  url: string | null;
}

export interface SurveyPdfLayerView {
  depthFrom: string;
  depthTo: string;
  value: string;
  unit: string;
  inferredLithostrata: string;
  remarks: string;
}

export interface SurveyPdfProfileView {
  name: string;
  lineId: string;
  layers: SurveyPdfLayerView[];
}

export interface SurveyPdfViewModel {
  cover: {
    title: string;
    locationName: string;
    client: string;
    reportedBy: string;
    reportDate: string;
  };
  introduction: {
    narrative: string;
    objectives: string[];
  };
  location: {
    address: string;
    latitude: string;
    longitude: string;
    accessibilityNotes: string;
  };
  geology: {
    narrative: string;
  };
  methodology: {
    fieldTechnique: string;
    instrumentation: string;
  };
  profiles: SurveyPdfProfileView[];
  conclusion: {
    narrative: string;
    yieldExpectation: string;
    recommendedStations: string[];
    recommendedDrillDepthM: string;
    overburdenEstimateM: string;
    cautions: string[];
    feasibility: boolean;
  };
  figures: SurveyPdfFigureView[];
}

function text(value: unknown, fallback = '—'): string {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  return String(value);
}

export interface LocalSurveyArtifact {
  artifactKey: string;
  filePath: string;
  fileName?: string;
  mimeType: string;
}

/**
 * Bind SurveyReportInfo (+ PNG artifacts) into the sample2 placeholder view-model.
 */
export function buildSurveyPdfViewModel(
  report: SurveyReportInfo,
  artifacts: SurveyArtifactInfo[],
  localGeneratedFiles: LocalSurveyArtifact[] = [],
  captions: SurveyArtifactCaptionInfo[] = [],
): SurveyPdfViewModel {
  const captionByKey = new Map(
    captions.map((caption) => [caption.artifactKey, caption.caption]),
  );
  const localPngByKey = new Map(
    localGeneratedFiles
      .filter((file) => file.mimeType === 'image/png')
      .map((file) => [file.artifactKey, file.filePath]),
  );

  const figures: SurveyPdfFigureView[] = artifacts
    .filter(
      (artifact) =>
        artifact.mimeType === 'image/png' ||
        localPngByKey.has(artifact.artifactKey),
    )
    .map((artifact) => ({
      artifactKey: artifact.artifactKey,
      caption:
        captionByKey.get(artifact.artifactKey) ??
        `${artifact.artifactKey} generated from the uploaded survey dataset.`,
      filePath: localPngByKey.get(artifact.artifactKey) ?? null,
      url: artifact.url ?? null,
    }));

  // Include local PNGs that may not yet be represented in uploaded artifacts.
  for (const [artifactKey, filePath] of localPngByKey.entries()) {
    if (figures.some((figure) => figure.artifactKey === artifactKey)) {
      continue;
    }
    figures.push({
      artifactKey,
      caption:
        captionByKey.get(artifactKey) ??
        `${artifactKey} generated from the uploaded survey dataset.`,
      filePath,
      url: null,
    });
  }

  return {
    cover: {
      title: text(report.cover?.title, 'HYDROGEOPHYSICAL SURVEY REPORT'),
      locationName: text(report.cover?.locationName),
      client: text(report.cover?.client),
      reportedBy: text(report.cover?.reportedBy),
      reportDate: text(report.cover?.reportDate),
    },
    introduction: {
      narrative: text(report.introduction?.narrative),
      objectives: report.introduction?.objectives ?? [],
    },
    location: {
      address: text(report.location?.address),
      latitude: text(report.location?.latitude),
      longitude: text(report.location?.longitude),
      accessibilityNotes: text(report.location?.accessibilityNotes),
    },
    geology: {
      narrative: text(report.geology?.narrative, ''),
    },
    methodology: {
      fieldTechnique: text(report.methodology?.fieldTechnique),
      instrumentation: text(report.methodology?.instrumentation),
    },
    profiles: (report.profiles ?? []).map((profile) => ({
      name: text(profile.name, 'Profile'),
      lineId: text(profile.lineId, ''),
      layers: (profile.layers ?? []).map((layer) => ({
        depthFrom: text(layer.depthFrom),
        depthTo: text(layer.depthTo),
        value: text(layer.value),
        unit: text(layer.unit, 'Ohm-m'),
        inferredLithostrata: text(layer.inferredLithostrata),
        remarks: text(layer.remarks, ''),
      })),
    })),
    conclusion: {
      narrative: text(report.conclusion?.narrative),
      yieldExpectation: text(report.conclusion?.yieldExpectation),
      recommendedStations: report.conclusion?.recommendedStations ?? [],
      recommendedDrillDepthM: text(report.conclusion?.recommendedDrillDepthM),
      overburdenEstimateM: text(report.conclusion?.overburdenEstimateM),
      cautions: report.conclusion?.cautions ?? [],
      feasibility: Boolean(report.conclusion?.feasibility),
    },
    figures,
  };
}
