// Client-side printable PDF generator (uses jsPDF).
// Produces one page (or more if text wraps over) per recipient.
// Standard PDF Helvetica covers Latin-1 only, so typographic quotes and dashes are normalized first.
import { jsPDF } from 'jspdf';

const PAGE_MARGIN_MM = 20;
const BODY_FONT_SIZE_PT = 10.5;
const BODY_LINE_HEIGHT_MM = 4.9;
const PARAGRAPH_SPACING_MM = 2.2;
const SOURCES_FONT_SIZE_PT = 8;
const SOURCES_LINE_HEIGHT_MM = 3.8;

/** @param {string} text */
function normalizeForPdfFont(text) {
  return text
    .replace(/[„“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/…/g, '...');
}

/**
 * Builds a jsPDF document containing one formatted letter per item.
 * @param {{ rep: object, letter: object }[]} items
 * @param {{ lang: string, dateText: string, pageSize?: 'a4' | 'letter' }} options
 * @returns {jsPDF}
 */
export function buildPdf(items, { dateText, pageSize = 'a4' }) {
  const pdfDocument = new jsPDF({ unit: 'mm', format: pageSize, compress: true });
  const pageWidthMm = pdfDocument.internal.pageSize.getWidth();
  const pageHeightMm = pdfDocument.internal.pageSize.getHeight();
  const contentWidthMm = pageWidthMm - PAGE_MARGIN_MM * 2;

  items.forEach(({ rep: representative, letter }, itemIndex) => {
    if (itemIndex > 0) {
      pdfDocument.addPage();
    }

    let cursorY = PAGE_MARGIN_MM;

    function ensureVerticalSpace(neededMm) {
      if (cursorY + neededMm > pageHeightMm - PAGE_MARGIN_MM) {
        pdfDocument.addPage();
        cursorY = PAGE_MARGIN_MM;
      }
    }

    function writeWrappedLine(text, { bold = false, fontSize = BODY_FONT_SIZE_PT, lineHeight = BODY_LINE_HEIGHT_MM } = {}) {
      pdfDocument.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(fontSize);
      const wrappedLines = pdfDocument.splitTextToSize(normalizeForPdfFont(text), contentWidthMm);
      for (const wrappedLine of wrappedLines) {
        ensureVerticalSpace(lineHeight);
        pdfDocument.text(wrappedLine, PAGE_MARGIN_MM, cursorY);
        cursorY += lineHeight;
      }
    }

    function writeParagraph(text) {
      writeWrappedLine(text);
      cursorY += PARAGRAPH_SPACING_MM;
    }

    // Sender block and date
    letter.signature.forEach((line, lineIndex) => writeWrappedLine(line, { bold: lineIndex === 0 }));
    cursorY += 3;
    writeWrappedLine(dateText);
    cursorY += 3;

    // Recipient address block
    writeWrappedLine(representative.name, { bold: true });
    writeWrappedLine(`${representative.role}, ${representative.body}`);
    if (representative.postalAddress) {
      writeWrappedLine(representative.postalAddress);
    }
    cursorY += 4;

    // Subject, greeting, body, closing, and signature
    writeWrappedLine(letter.subject, { bold: true });
    cursorY += 3;
    writeParagraph(letter.greeting);
    letter.paragraphs.forEach(writeParagraph);
    writeWrappedLine(letter.closing);
    cursorY += 6;
    letter.signature.forEach((line, lineIndex) => writeWrappedLine(line, { bold: lineIndex === 0 }));

    // Sources footnote
    cursorY += 4;
    ensureVerticalSpace(14);
    pdfDocument.setDrawColor(200).line(PAGE_MARGIN_MM, cursorY, pageWidthMm - PAGE_MARGIN_MM, cursorY);
    cursorY += 5;
    pdfDocument.setTextColor(90);
    writeWrappedLine(letter.sourcesLabel, {
      bold: true,
      fontSize: SOURCES_FONT_SIZE_PT,
      lineHeight: SOURCES_LINE_HEIGHT_MM,
    });
    letter.sources.forEach((source) =>
      writeWrappedLine(`${source.label}: ${source.url}`, {
        fontSize: SOURCES_FONT_SIZE_PT,
        lineHeight: SOURCES_LINE_HEIGHT_MM,
      }),
    );
    pdfDocument.setTextColor(0);
  });

  pdfDocument.setProperties({
    title: normalizeForPdfFont(items[0].letter.subject),
    creator: 'jw-letters',
  });

  return pdfDocument;
}
