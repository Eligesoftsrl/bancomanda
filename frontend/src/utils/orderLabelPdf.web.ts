// Etichetta ordine come PDF a misura di rotolo 62 mm (stampa dal browser su iPad/iPhone)
import { jsPDF } from 'jspdf/dist/jspdf.es.min.js';
import { LabelInput } from './orderLabelTypes';

const W = 62;
const SIDE = 3;
const CONTENT = W - SIDE * 2;
const PT = 0.3528; // mm per punto

type Pen = { doc: jsPDF; y: number; draw: boolean; scale: number };

const lineH = (pt: number) => pt * PT * 1.22;

const text = (p: Pen, t: string, pt: number, opts: { bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right'; indent?: number; width?: number } = {}) => {
  const size = pt * p.scale;
  p.doc.setFont('courier', opts.bold ? (opts.italic ? 'bolditalic' : 'bold') : opts.italic ? 'italic' : 'normal');
  p.doc.setFontSize(size);
  const indent = opts.indent || 0;
  const width = (opts.width ?? CONTENT) - indent;
  const lines: string[] = p.doc.splitTextToSize(t, width);
  lines.forEach((l) => {
    p.y += lineH(size);
    if (p.draw) {
      const x = opts.align === 'center' ? W / 2 : opts.align === 'right' ? W - SIDE : SIDE + indent;
      p.doc.text(l, x, p.y - lineH(size) * 0.22, { align: opts.align || 'left' });
    }
  });
};

const rule = (p: Pen, double = false) => {
  p.y += 1.5 * p.scale;
  if (p.draw) {
    p.doc.setLineWidth(double ? 0.4 : 0.25);
    p.doc.setLineDashPattern(double ? [] : [0.8, 0.6], 0);
    p.doc.line(SIDE, p.y, W - SIDE, p.y);
    p.doc.setLineDashPattern([], 0);
  }
  p.y += 1.5 * p.scale;
};

const boxed = (p: Pen, dashed: boolean, body: () => void) => {
  const top = p.y + 0.8 * p.scale;
  p.y = top + 0.6 * p.scale;
  body();
  p.y += 1.2 * p.scale;
  if (p.draw) {
    p.doc.setLineWidth(0.25);
    p.doc.setLineDashPattern(dashed ? [0.8, 0.6] : [], 0);
    p.doc.rect(SIDE, top, CONTENT, p.y - top);
    p.doc.setLineDashPattern([], 0);
  }
  p.y += 0.8 * p.scale;
};

const drawLabel = (p: Pen, input: LabelInput, pageIdx: number) => {
  const { pages } = input;
  const isFirst = pageIdx === 0;
  const isLast = pageIdx === pages.length - 1;
  p.y = 1.5;
  text(p, `ORDINE #${input.orderNumber}${pages.length > 1 ? ` (${pageIdx + 1}/${pages.length})` : ''}`, 9, { bold: true, align: 'center' });
  text(p, `${input.channelLabel} · ${input.serviceLabel}`, 6.5, { align: 'center' });
  rule(p);
  text(p, input.customerName, 8, { bold: true });
  if (isFirst && input.address) text(p, input.address, 8);
  if (isFirst && input.phone) text(p, `Tel: ${input.phone}`, 8);
  if (input.deliveryTime) boxed(p, false, () => text(p, `ORA: ${input.deliveryTime}`, 11, { bold: true, align: 'center' }));
  if (input.rider) boxed(p, false, () => text(p, `RIDER: ${input.rider}`, 10, { bold: true, align: 'center' }));
  if (isFirst && input.notes) boxed(p, true, () => text(p, `NOTE: ${input.notes}`, 7.5, { indent: 0.8, width: CONTENT - 0.8 }));
  rule(p);
  pages[pageIdx].forEach((item) => {
    p.y += 0.6 * p.scale;
    const price = `${item.subtotal.toFixed(2)}€`;
    const startY = p.y;
    p.doc.setFont('courier', 'bold');
    p.doc.setFontSize(8.5 * p.scale);
    const priceW = p.doc.getTextWidth(price) + 1;
    text(p, `${item.quantity}x ${item.dishName}`, 8.5, { bold: true, width: CONTENT - priceW });
    if (p.draw) {
      p.doc.setFont('courier', 'normal');
      p.doc.text(price, W - SIDE, startY + lineH(8.5 * p.scale) * 0.78, { align: 'right' });
    }
    item.lines.forEach((l) => text(p, l.text, 7, { bold: l.bold, italic: !l.bold, indent: 2.5 }));
    if (item.notes) text(p, `> ${item.notes}`, 7, { italic: true, indent: 2.5 });
    p.y += 0.6 * p.scale;
  });
  if (isLast) {
    rule(p, true);
    text(p, `TOT: ${input.total.toFixed(2)}€`, 11, { bold: true, align: 'right' });
  } else {
    rule(p);
    text(p, `- continua sull'etichetta ${pageIdx + 2}/${pages.length} -`, 6.5, { align: 'center' });
  }
  return p.y + 3;
};

export const buildLabelPdf = (input: LabelInput): Blob => {
  const scratch = new jsPDF({ unit: 'mm', format: [W, 100] });
  const heights = input.pages.map((_, i) => Math.max(40, Math.ceil(drawLabel({ doc: scratch, y: 0, draw: false, scale: input.scale }, input, i))));
  // jsPDF gira la pagina se l'orientamento non corrisponde: etichette corte (meno di 62 mm) sono "orizzontali"
  const orient = (h: number) => (h >= W ? 'portrait' : 'landscape');
  const doc = new jsPDF({ unit: 'mm', format: [W, heights[0]], orientation: orient(heights[0]) });
  heights.forEach((h, i) => {
    if (i > 0) doc.addPage([W, h], orient(h));
    drawLabel({ doc, y: 0, draw: true, scale: input.scale }, input, i);
  });
  return doc.output('blob');
};

// iPad e iPhone: la stampa di un file PDF fa scegliere alla stampante la carta della misura del PDF
export const isAppleTouch = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

export const shareLabelPdf = async (input: LabelInput) => {
  const blob = buildLabelPdf(input);
  const file = new File([blob], `ordine-${input.orderNumber}.pdf`, { type: 'application/pdf' });
  const nav = navigator as any;
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: `Ordine #${input.orderNumber}` });
    } catch (e: any) {
      if (e?.name !== 'AbortError') throw e;
    }
    return;
  }
  window.open(URL.createObjectURL(blob), '_blank');
};
