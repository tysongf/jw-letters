// Client-side PDF. One page (or more, if long) per recipient. Standard PDF fonts cover Latin-1,
// so typographic quotes are normalised first.
import { jsPDF } from 'jspdf';

const normalise = (s) => s
  .replace(/[„“”«»]/g, '"')
  .replace(/[‘’]/g, "'")
  .replace(/[\u2013\u2014]/g, '-')
  .replace(/…/g, '...');

/**
 * @param {{rep:object, letter:object}[]} items
 * @param {{lang:string, dateText:string, pageSize:'a4'|'letter', senderName:string}} opts
 */
export function buildPdf(items, { lang, dateText, pageSize = 'a4' }) {
  const doc = new jsPDF({ unit: 'mm', format: pageSize, compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 20;
  const maxW = W - 2 * M;
  const LH = 4.9;

  items.forEach(({ rep, letter }, i) => {
    if (i > 0) doc.addPage();
    let y = M;
    const ensure = (needed) => { if (y + needed > H - M) { doc.addPage(); y = M; } };
    const line = (text, { bold = false, size = 10.5, gap = LH } = {}) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
      for (const l of doc.splitTextToSize(normalise(text), maxW)) { ensure(gap); doc.text(l, M, y); y += gap; }
    };
    const para = (text) => { line(text); y += 2.2; };

    // sender block (top) and date
    letter.signature.forEach((s, k) => line(s, { bold: k === 0 }));
    y += 3; line(dateText); y += 3;

    // recipient block
    line(rep.name, { bold: true });
    line(`${rep.role}, ${rep.body}`);
    if (rep.postalAddress) line(rep.postalAddress);
    y += 4;

    line(letter.subject, { bold: true }); y += 3;
    para(letter.greeting);
    letter.paragraphs.forEach(para);
    line(letter.closing); y += 6;
    letter.signature.forEach((s, k) => line(s, { bold: k === 0 }));

    // sources, small print
    y += 4; ensure(14);
    doc.setDrawColor(200).line(M, y, W - M, y); y += 5;
    doc.setTextColor(90);
    line(letter.sourcesLabel, { bold: true, size: 8, gap: 3.8 });
    letter.sources.forEach((s) => line(`${s.label}: ${s.url}`, { size: 8, gap: 3.8 }));
    doc.setTextColor(0);
  });
  doc.setProperties({ title: normalise(items[0].letter.subject), creator: 'jw-letters' });
  return doc;
}
