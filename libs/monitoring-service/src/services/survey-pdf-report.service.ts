import * as path from 'path';
import PDFDocument = require('pdfkit');
import { Injectable } from '@nestjs/common';
import {
  SurveyArtifactCaptionInfo,
  SurveyArtifactInfo,
  SurveyReportInfo,
} from '../interface';
import {
  LocalSurveyArtifact,
  SurveyPdfViewModel,
  buildSurveyPdfViewModel,
} from './survey-pdf-placeholders';

@Injectable()
export class SurveyPdfReportService {
  private readonly letterheadPath = path.resolve(
    process.cwd(),
    'templates/survey/assets/letterhead.jpg',
  );

  private readonly brand = {
    navy: '#0B2C5F',
    blue: '#1565C0',
    cyan: '#29B6F6',
    muted: '#607D8B', 
    line: '#90A4AE',
  };

  async build(
    report: SurveyReportInfo,
    artifacts: SurveyArtifactInfo[],
    localGeneratedFiles: LocalSurveyArtifact[] = [],
    captions: SurveyArtifactCaptionInfo[] = [],
  ): Promise<Buffer> {
    const view = buildSurveyPdfViewModel(
      report,
      artifacts,
      localGeneratedFiles,
      captions,
    );

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        bufferPages: true,
        // Leave room for logo / wave corners on the letterhead background.
        margins: { top: 110, bottom: 100, left: 56, right: 56 },
        info: {
          Title: view.cover.title,
          Author: view.cover.reportedBy,
          Subject: 'Hydrogeophysical Survey Report',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const paintChrome = () => this.applyLetterhead(doc);
      paintChrome();
      doc.on('pageAdded', paintChrome);

      try {
        this.renderCover(doc, view);
        this.renderIntroduction(doc, view);
        this.renderLocation(doc, view);
        this.renderGeology(doc, view);
        this.renderMethodology(doc, view);
        this.renderDataTables(doc, view);
        this.renderFigures(doc, view);
        this.renderConclusion(doc, view);
        this.applyPageNumbers(doc);
        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  private applyLetterhead(doc: PDFKit.PDFDocument): void {
    try {
      doc.save();
      doc.image(this.letterheadPath, 0, 0, {
        width: doc.page.width,
        height: doc.page.height,
      });
      doc.restore();
    } catch {
      // Fallback geometric chrome if letterhead asset is missing.
      this.drawFallbackChrome(doc);
    }
    // Letterhead JPEG washout is too faint; always paint a readable watermark.
    // this.drawWatermark(doc);
    // Always start content below the logo band on a fresh page.
    doc.x = doc.page.margins.left;
    doc.y = doc.page.margins.top;
  }

  // private drawWatermark(doc: PDFKit.PDFDocument): void {
  //   const w = doc.page.width;
  //   const h = doc.page.height;
  //   const bottom = doc.page.margins.bottom;
  //   const left = doc.x;
  //   const top = doc.y;
  //   // Avoid PDFKit auto page-breaks while drawing mid-page chrome.
  //   doc.page.margins.bottom = 0;
  //   doc.save();
  //   doc
  //     .fillColor('#90A4AE')
  //     .font('Helvetica-Bold')
  //     .fontSize(48)
  //     .opacity(0.22)
  //     .text('GeoTek', 0, h / 2 - 36, {
  //       align: 'center',
  //       width: w,
  //       lineBreak: false,
  //     });
  //   doc
  //     .font('Helvetica-Oblique')
  //     .fontSize(12)
  //     .opacity(0.28)
  //     .text('"...happiness in every drop of water."', 0, h / 2 + 22, {
  //       align: 'center',
  //       width: w,
  //       lineBreak: false,
  //     });
  //   doc.restore();
  //   doc.page.margins.bottom = bottom;
  //   doc.x = left;
  //   doc.y = top;
  // }

  private drawFallbackChrome(doc: PDFKit.PDFDocument): void {
    const w = doc.page.width;
    const h = doc.page.height;
    doc.save();
    // Top-right waves
    doc
      .fillColor(this.brand.navy)
      .moveTo(w * 0.35, 0)
      .bezierCurveTo(w * 0.55, 40, w * 0.7, 20, w, 90)
      .lineTo(w, 0)
      .closePath()
      .fill();
    doc
      .fillColor(this.brand.blue)
      .moveTo(w * 0.42, 0)
      .bezierCurveTo(w * 0.6, 55, w * 0.78, 35, w, 120)
      .lineTo(w, 0)
      .closePath()
      .fill();
    doc
      .fillColor(this.brand.cyan)
      .moveTo(w * 0.5, 0)
      .bezierCurveTo(w * 0.68, 70, w * 0.85, 50, w, 150)
      .lineTo(w, 0)
      .closePath()
      .fill();
    // Bottom-left waves
    doc
      .fillColor(this.brand.navy)
      .moveTo(0, h * 0.72)
      .bezierCurveTo(80, h * 0.85, 40, h * 0.92, 0, h)
      .lineTo(0, h * 0.72)
      .closePath()
      .fill();
    doc
      .fillColor(this.brand.blue)
      .moveTo(0, h * 0.78)
      .bezierCurveTo(100, h * 0.88, 60, h * 0.95, 0, h)
      .closePath()
      .fill();
    doc
      .fillColor(this.brand.cyan)
      .moveTo(0, h * 0.84)
      .bezierCurveTo(120, h * 0.9, 80, h * 0.97, 0, h)
      .closePath()
      .fill();
    // Simple logo text
    doc
      .fillColor(this.brand.navy)
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('GeoTek', 56, 36, { lineBreak: false });
    doc.restore();
  }

  private applyPageNumbers(doc: PDFKit.PDFDocument): void {
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      // Temporarily clear bottom margin so footer text in the letterhead
      // wave band does not trigger PDFKit auto page breaks.
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor(this.brand.muted)
        .text(
          `Page ${i - range.start + 1} of ${range.count}`,
          doc.page.margins.left,
          doc.page.height - 48,
          {
            width:
              doc.page.width -
              doc.page.margins.left -
              doc.page.margins.right,
            align: 'center',
            lineBreak: false,
          },
        );
      doc.page.margins.bottom = bottom;
      doc.fillColor('#000000');
    }
  }

  private renderCover(doc: PDFKit.PDFDocument, view: SurveyPdfViewModel): void {
    doc.moveDown(2);
    doc
      .fillColor(this.brand.navy)
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(view.cover.title, { align: 'center' });
    doc.moveDown(0.4);
    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor(this.brand.muted)
      .text('GEOTEK WATER SOLUTIONS LTD', { align: 'center' });
    doc.fillColor('#000000');
    doc.moveDown(2);

    this.drawInfoCard(doc, [
      ['LOCATION', view.cover.locationName],
      ['CLIENT', view.cover.client],
      ['REPORTED BY', view.cover.reportedBy],
      ['DATE', view.cover.reportDate],
    ]);
  }

  private drawInfoCard(
    doc: PDFKit.PDFDocument,
    rows: Array<[string, string]>,
  ): void {
    const x = doc.page.margins.left;
    const width =
      doc.page.width - doc.page.margins.left - doc.page.margins.right;
    let y = doc.y;

    doc
      .roundedRect(x, y, width, rows.length * 28 + 16, 8)
      .strokeColor(this.brand.line)
      .lineWidth(1)
      .stroke();

    y += 12;
    for (const [label, value] of rows) {
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(this.brand.blue)
        .text(label, x + 14, y, { width: 110, lineBreak: false });
      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#000000')
        .text(value, x + 130, y, { width: width - 150 });
      y += 28;
    }
    doc.y = y + 8;
    doc.x = doc.page.margins.left;
  }

  private renderIntroduction(
    doc: PDFKit.PDFDocument,
    view: SurveyPdfViewModel,
  ): void {
    this.sectionHeading(doc, '1.0 INTRODUCTION');
    doc.font('Helvetica').fontSize(11).text(view.introduction.narrative, {
      align: 'justify',
      lineGap: 2,
    });
    doc.moveDown(0.8);
    doc
      .font('Helvetica-Bold')
      .fillColor(this.brand.navy)
      .text('Objectives of the survey include:');
    doc.fillColor('#000000').font('Helvetica');
    for (const objective of view.introduction.objectives) {
      doc.text(`• ${objective}`, { indent: 10, lineGap: 2 });
    }
  }

  private renderLocation(
    doc: PDFKit.PDFDocument,
    view: SurveyPdfViewModel,
  ): void {
    this.sectionHeading(doc, '1.1 LOCATION AND ACCESSIBILITY');
    doc.font('Helvetica').fontSize(11);
    doc.text(`Address: ${view.location.address}`);
    doc.text(`Latitude: ${view.location.latitude}`);
    doc.text(`Longitude: ${view.location.longitude}`);
    doc.moveDown(0.4);
    doc.text(view.location.accessibilityNotes, { align: 'justify' });
  }

  private renderGeology(
    doc: PDFKit.PDFDocument,
    view: SurveyPdfViewModel,
  ): void {
    this.sectionHeading(doc, 'GEOLOGY AND HYDROGEOLOGY');
    doc.font('Helvetica').fontSize(11);
    if (view.geology.narrative) {
      doc.text(view.geology.narrative, { align: 'justify', lineGap: 2 });
    } else {
      doc
        .fillColor(this.brand.muted)
        .text(
          'No geology narrative was provided in the survey metadata for this site.',
        )
        .fillColor('#000000');
    }
  }

  private renderMethodology(
    doc: PDFKit.PDFDocument,
    view: SurveyPdfViewModel,
  ): void {
    this.sectionHeading(doc, 'METHODOLOGY');
    doc
      .font('Helvetica-Bold')
      .fillColor(this.brand.navy)
      .fontSize(11)
      .text('Field Technique');
    doc
      .fillColor('#000000')
      .font('Helvetica')
      .text(view.methodology.fieldTechnique, { align: 'justify', lineGap: 2 });
    doc.moveDown(0.5);
    doc
      .font('Helvetica-Bold')
      .fillColor(this.brand.navy)
      .text('Instrumentation');
    doc
      .fillColor('#000000')
      .font('Helvetica')
      .text(view.methodology.instrumentation, { align: 'justify', lineGap: 2 });
  }

  private renderDataTables(
    doc: PDFKit.PDFDocument,
    view: SurveyPdfViewModel,
  ): void {
    this.sectionHeading(doc, 'FIELD DATA PROCESSING AND INTERPRETATION');
    if (!view.profiles.length) {
      doc
        .font('Helvetica')
        .fontSize(11)
        .text(
          'No resistivity profile layers were derived from the uploaded dataset.',
        );
      return;
    }

    for (const profile of view.profiles) {
      this.ensureSpace(doc, 120);
      doc
        .font('Helvetica-Bold')
        .fillColor(this.brand.navy)
        .fontSize(11)
        .text(
          `Table: ${profile.name}${profile.lineId ? ` (line ${profile.lineId})` : ''}`,
        );
      doc.fillColor('#000000');
      doc.moveDown(0.3);
      this.drawLayerTable(doc, profile.layers);
      doc.moveDown(0.8);
    }
  }

  private drawLayerTable(
    doc: PDFKit.PDFDocument,
    layers: SurveyPdfViewModel['profiles'][number]['layers'],
  ): void {
    const pageWidth =
      doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const cols = [
      { key: 'depthFrom', label: 'From (m)', width: pageWidth * 0.12 },
      { key: 'depthTo', label: 'To (m)', width: pageWidth * 0.12 },
      { key: 'value', label: 'Value', width: pageWidth * 0.14 },
      { key: 'unit', label: 'Unit', width: pageWidth * 0.12 },
      {
        key: 'inferredLithostrata',
        label: 'Lithostrata',
        width: pageWidth * 0.28,
      },
      { key: 'remarks', label: 'Remarks', width: pageWidth * 0.22 },
    ] as const;

    const startX = doc.page.margins.left;
    let y = doc.y;
    const rowHeight = 18;

    doc.font('Helvetica-Bold').fontSize(9).fillColor(this.brand.navy);
    let x = startX;
    for (const col of cols) {
      doc.text(col.label, x, y, { width: col.width, continued: false });
      x += col.width;
    }
    y += rowHeight;
    doc
      .moveTo(startX, y - 4)
      .lineTo(startX + pageWidth, y - 4)
      .strokeColor(this.brand.line)
      .stroke();

    doc.font('Helvetica').fontSize(9).fillColor('#000000');
    for (const layer of layers) {
      this.ensureSpace(doc, rowHeight + 8);
      if (doc.y > y) {
        y = doc.y;
      }
      x = startX;
      const values = [
        layer.depthFrom,
        layer.depthTo,
        layer.value,
        layer.unit,
        layer.inferredLithostrata,
        layer.remarks || '—',
      ];
      values.forEach((value, index) => {
        doc.text(value, x, y, {
          width: cols[index].width,
          height: rowHeight,
          ellipsis: true,
        });
        x += cols[index].width;
      });
      y += rowHeight;
      doc.y = y;
    }
  }

  private renderFigures(
    doc: PDFKit.PDFDocument,
    view: SurveyPdfViewModel,
  ): void {
    this.sectionHeading(doc, 'FIGURES');
    const pngFigures = view.figures.filter((figure) => figure.filePath);
    if (!pngFigures.length) {
      doc
        .font('Helvetica')
        .fontSize(11)
        .text(
          'No PNG plot artifacts were available for embedding. Interactive HTML plots remain available via the API artifact URLs.',
        );
      return;
    }

    for (const figure of pngFigures) {
      this.ensureSpace(doc, 320);
      doc
        .font('Helvetica-Bold')
        .fillColor(this.brand.navy)
        .fontSize(11)
        .text(figure.artifactKey);
      doc.fillColor('#000000').font('Helvetica').fontSize(10).text(figure.caption);
      doc.moveDown(0.3);
      try {
        doc.image(figure.filePath as string, {
          fit: [480, 280],
          align: 'center',
        });
      } catch {
        doc
          .fillColor(this.brand.muted)
          .text(`Unable to embed image for ${figure.artifactKey}.`)
          .fillColor('#000000');
      }
      doc.moveDown(1);
    }
  }

  private renderConclusion(
    doc: PDFKit.PDFDocument,
    view: SurveyPdfViewModel,
  ): void {
    this.sectionHeading(doc, 'CONCLUSION AND RECOMMENDATION');
    doc.font('Helvetica').fontSize(11);
    doc.text(view.conclusion.narrative, { align: 'justify', lineGap: 2 });
    doc.moveDown(0.6);
    doc.text(
      `Feasibility: ${view.conclusion.feasibility ? 'Feasible' : 'Uncertain'}`,
    );
    doc.text(`Yield expectation: ${view.conclusion.yieldExpectation}`);
    doc.text(
      `Recommended stations: ${
        view.conclusion.recommendedStations.join(', ') || '—'
      }`,
    );
    doc.text(
      `Recommended drill depth: ${view.conclusion.recommendedDrillDepthM} m`,
    );
    doc.text(`Estimated overburden: ${view.conclusion.overburdenEstimateM} m`);
    doc.moveDown(0.6);
    doc
      .font('Helvetica-Bold')
      .fillColor(this.brand.navy)
      .text('Cautions');
    doc.fillColor('#000000').font('Helvetica');
    for (const caution of view.conclusion.cautions) {
      doc.text(`• ${caution}`, { indent: 10, lineGap: 2 });
    }
  }

  private sectionHeading(doc: PDFKit.PDFDocument, title: string): void {
    doc.addPage();
    doc
      .font('Helvetica-Bold')
      .fillColor(this.brand.navy)
      .fontSize(14)
      .text(title);
    doc
      .moveTo(doc.page.margins.left, doc.y + 4)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y + 4)
      .strokeColor(this.brand.cyan)
      .lineWidth(1.5)
      .stroke();
    doc.moveDown(0.9);
    doc.fillColor('#000000');
  }

  private ensureSpace(doc: PDFKit.PDFDocument, needed: number): void {
    const bottom = doc.page.height - doc.page.margins.bottom;
    if (doc.y + needed > bottom) {
      doc.addPage();
    }
  }
}
