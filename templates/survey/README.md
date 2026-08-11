# Survey PDF template contract

## Source of truth

- Visual / layout reference: [`sample2.docx`](./sample2.docx) (Geotek hydrogeophysical survey report)
- Runtime rendering: **PDFKit** in Nest (`SurveyPdfReportService`)
- PDFKit does **not** parse the DOCX binary. Placeholders below are the binding contract between `SurveyReportInfo` JSON and the PDF layout.

## Placeholder map

| Placeholder / loop | JSON path |
|---|---|
| `{{cover.title}}` | `report.cover.title` |
| `{{cover.locationName}}` | `report.cover.locationName` |
| `{{cover.client}}` | `report.cover.client` |
| `{{cover.reportedBy}}` | `report.cover.reportedBy` |
| `{{cover.reportDate}}` | `report.cover.reportDate` |
| `{{introduction.narrative}}` | `report.introduction.narrative` |
| `{#introduction.objectives}{{.}}{/introduction.objectives}` | `report.introduction.objectives[]` |
| `{{location.address}}` | `report.location.address` |
| `{{location.latitude}}` / `{{location.longitude}}` | `report.location.*` |
| `{{location.accessibilityNotes}}` | `report.location.accessibilityNotes` |
| `{{geology.narrative}}` | `report.geology.narrative` |
| `{{methodology.fieldTechnique}}` | `report.methodology.fieldTechnique` |
| `{{methodology.instrumentation}}` | `report.methodology.instrumentation` |
| `{#profiles}{#layers}{{depthFrom}}{{depthTo}}{{value}}{{unit}}{{inferredLithostrata}}{{remarks}}{/layers}{/profiles}` | `report.profiles[].layers[]` |
| `{{conclusion.narrative}}` | `report.conclusion.narrative` |
| `{{conclusion.yieldExpectation}}` | `report.conclusion.yieldExpectation` |
| `{#conclusion.recommendedStations}{{.}}{/...}` | `report.conclusion.recommendedStations[]` |
| `{{conclusion.recommendedDrillDepthM}}` | `report.conclusion.recommendedDrillDepthM` |
| `{{conclusion.overburdenEstimateM}}` | `report.conclusion.overburdenEstimateM` |
| `{#conclusion.cautions}{{.}}{/...}` | `report.conclusion.cautions[]` |
| `{#figures}{{artifactKey}}{{caption}}` + PNG image `{/figures}` | PNG artifacts + captions |

## Branding assets

| File | Purpose |
|---|---|
| [`assets/letterhead.jpg`](./assets/letterhead.jpg) | Full-page GeoTek letterhead (logo, watermark, blue wave corners) painted behind every PDF page |
| [`assets/letterhead-alt.jpg`](./assets/letterhead-alt.jpg) | Alternate letterhead extract from sample2 |

PDFKit paints `letterhead.jpg` as the page background, then overlays a semi-transparent **GeoTek** watermark + tagline (the JPEG washout alone is too faint), then bound survey content and page numbers.
