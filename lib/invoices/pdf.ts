import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import {
  PDFDocument,
  type PDFFont,
  type PDFPage,
  type RGB,
  rgb,
  setCharacterSpacing,
} from 'pdf-lib';
import {
  invoiceSections,
  lineDate,
  lineTradeFee,
  type InvoiceLine,
  type InvoiceSection,
} from '@/lib/domain/invoice-lines';
import { formatInvoiceNumber } from '@/lib/domain/invoices';
import { formatMoney } from '@/lib/domain/money';
import type { InvoiceIssuer } from '@/lib/domain/settings';

export interface InvoicePdfInput {
  /** Document metadata only: the number is not printed on the page. */
  number: number;
  from: InvoiceIssuer;
  clientName: string;
  projectName: string;
  address: string;
  paymentNote: string;
  /** The client's paint accent as `#rrggbb`: the stripe, headings, and total. */
  accentColor: string;
  totalCents: number;
  lines: readonly InvoiceLine[];
}

// Letter, in points. The layout mirrors `InvoiceDocument`.
const PAGE = { width: 612, height: 792 };
const LEFT = 54;
const RIGHT = PAGE.width - LEFT;
const WIDTH = RIGHT - LEFT;
const STRIPE = 6;
const TOP = PAGE.height - STRIPE - 36;
const BOTTOM = 54;

// One family, two weights, four sizes.
const SIZE = { label: 9, body: 10, name: 13.5, total: 15 };
const LEADING = { label: 12, body: 14 };
const ROW = 20;
const SECTION_GAP = 24;
const COLUMN_GAP = 9;
/** Values print in caps with a little air between the letters. */
const CAPS_TRACKING = 0.4;

const INK = rgb(0.16, 0.16, 0.14);
const MUTED = rgb(0.45, 0.45, 0.42);
const RULE = rgb(0.87, 0.86, 0.83);

const FONT_DIR = path.join(process.cwd(), 'lib/invoices/fonts');
let fontFiles: Promise<[Buffer, Buffer]> | undefined;

/** Jost Regular and Medium, read once per server instance. */
function loadFontFiles() {
  fontFiles ??= Promise.all([
    readFile(path.join(FONT_DIR, 'Jost-Regular.ttf')),
    readFile(path.join(FONT_DIR, 'Jost-Medium.ttf')),
  ]);
  return fontFiles;
}

interface TextStyle {
  font: PDFFont;
  size: number;
  color?: RGB;
  caps?: boolean;
}

interface Column {
  x: number;
  width: number;
  align?: 'right';
}

/**
 * The embedded font covers Latin text only, and pdf-lib throws on anything
 * else. A title with an emoji must not be able to block an invoice, so
 * unsupported characters are replaced instead.
 */
function encodable(text: string, font: PDFFont): string {
  const supported = new Set(font.getCharacterSet());

  return Array.from(text.replace(/[‍️]/g, ''))
    .map((char) => {
      if (/\s/.test(char)) return ' ';
      return supported.has(char.codePointAt(0)!) ? char : '?';
    })
    .join('');
}

function tracking(style: TextStyle): number {
  return style.caps ? CAPS_TRACKING : 0;
}

function prepare(text: string, style: TextStyle): string {
  return encodable(style.caps ? text.toUpperCase() : text, style.font);
}

function measure(text: string, style: TextStyle): number {
  return style.font.widthOfTextAtSize(text, style.size) + tracking(style) * text.length;
}

function fit(text: string, style: TextStyle, maxWidth: number): string {
  if (measure(text, style) <= maxWidth) return text;

  let end = text.length;
  while (end > 0 && measure(`${text.slice(0, end)}...`, style) > maxWidth) end -= 1;
  return `${text.slice(0, end).trimEnd()}...`;
}

/** Breaks text into prepared lines no wider than `maxWidth`, keeping its own line breaks. */
function wrap(text: string, style: TextStyle, maxWidth: number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const words = prepare(paragraph, style).split(' ').filter(Boolean);
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && measure(candidate, style) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines.map((current) => fit(current, style, maxWidth));
  });
}

/** Draws prepared text at `x`, or ending at `right`. */
function draw(
  page: PDFPage,
  text: string,
  y: number,
  style: TextStyle,
  at: { x: number } | { right: number }
) {
  const spacing = tracking(style);
  // The last letter's spacing trails it, so it does not count toward the edge.
  const x = 'x' in at ? at.x : at.right - measure(text, style) + spacing;
  if (spacing) page.pushOperators(setCharacterSpacing(spacing));
  page.drawText(text, { x, y, size: style.size, font: style.font, color: style.color ?? INK });
  if (spacing) page.pushOperators(setCharacterSpacing(0));
}

/** Prepares, fits, and draws one line of text in a column. */
function drawCell(page: PDFPage, text: string, y: number, style: TextStyle, column: Column) {
  const safe = fit(prepare(text, style), style, column.width);
  draw(page, safe, y, style, column.align === 'right' ? { right: column.x + column.width } : column);
}

function drawRule(page: PDFPage, y: number, color: RGB) {
  page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness: 0.75, color });
}

function hexToRgb(hex: string): RGB {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

/** A section's three columns, split 15/65/20 (services) or 65/15/20 (furnishings). */
function sectionColumns(section: InvoiceSection): readonly [Column, Column, Column] {
  const [first, second] = section.key === 'services' ? [0.15, 0.65] : [0.65, 0.15];
  const secondX = LEFT + WIDTH * first;
  const amountX = secondX + WIDTH * second;
  return [
    { x: LEFT, width: WIDTH * first - COLUMN_GAP },
    {
      x: secondX,
      width: WIDTH * second - COLUMN_GAP,
      align: section.key === 'furnishings' ? 'right' : undefined,
    },
    { x: amountX, width: RIGHT - amountX, align: 'right' },
  ];
}

/** Renders a complete, paginated invoice. Pure: same input, same document. */
export async function renderInvoicePdf(input: InvoicePdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`Invoice ${formatInvoiceNumber(input.number)}`);

  const [regularBytes, mediumBytes] = await loadFontFiles();
  const regular = await pdf.embedFont(regularBytes, { subset: true });
  const medium = await pdf.embedFont(mediumBytes, { subset: true });
  const accent = hexToRgb(input.accentColor);

  const label: TextStyle = { font: regular, size: SIZE.label, color: MUTED };
  const body: TextStyle = { font: regular, size: SIZE.body };
  const value: TextStyle = { ...body, caps: true };
  const heading: TextStyle = { font: medium, size: SIZE.body, color: accent };
  // Per column: date, description, amount; or piece, trade fee, amount.
  const rowStyles = {
    services: [{ ...value, color: MUTED }, value, body],
    furnishings: [value, body, body],
  } as const;

  const addPage = () => {
    const next = pdf.addPage([PAGE.width, PAGE.height]);
    next.drawRectangle({
      x: 0,
      y: PAGE.height - STRIPE,
      width: PAGE.width,
      height: STRIPE,
      color: accent,
    });
    return next;
  };
  let page = addPage();

  // Letterhead. The business name wraps rather than shortens. `y` is always
  // the baseline of the last line drawn.
  const name: TextStyle = { font: medium, size: SIZE.name };
  let y = TOP - SIZE.name;
  wrap(input.from.name, name, WIDTH).forEach((line, index) => {
    if (index > 0) y -= SIZE.name + 3;
    draw(page, line, y, name, { x: LEFT });
  });
  y -= 4;
  for (const line of input.from.details.split('\n').filter(Boolean)) {
    y -= LEADING.label;
    drawCell(page, line, y, label, { x: LEFT, width: WIDTH });
  }

  // Billed to.
  y -= SECTION_GAP + LEADING.label;
  draw(page, 'Billed to', y, label, { x: LEFT });
  y -= LEADING.body;
  drawCell(page, input.clientName, y, { font: medium, size: SIZE.body, caps: true }, { x: LEFT, width: WIDTH });
  for (const line of [input.projectName, ...input.address.split('\n')]) {
    if (!line.trim()) continue;
    y -= LEADING.label;
    drawCell(page, line, y, { ...label, caps: true }, { x: LEFT, width: WIDTH });
  }

  /** Column headings over a light rule at `top`; returns the first row's baseline. */
  const drawHeadings = (section: InvoiceSection, top: number) => {
    sectionColumns(section).forEach((column, index) => {
      drawCell(page, section.columns[index], top, label, column);
    });
    drawRule(page, top - 6, RULE);
    return top - 6 - 16;
  };

  for (const section of invoiceSections(input.lines)) {
    // Keep the title, headings, and first row together.
    let titleY = y - SECTION_GAP - SIZE.body;
    if (titleY - LEADING.body - 22 < BOTTOM) {
      page = addPage();
      titleY = TOP - SIZE.body;
    }
    draw(page, section.title, titleY, heading, { x: LEFT });

    let rowY = drawHeadings(section, titleY - LEADING.body - 4);
    section.lines.forEach((line, index) => {
      if (index > 0) rowY -= ROW;
      if (rowY < BOTTOM) {
        page = addPage();
        rowY = drawHeadings(section, TOP - SIZE.label);
      }
      const amount = formatMoney(line.amountCents);
      const values =
        section.key === 'services'
          ? [lineDate(line), line.title, amount]
          : [line.title, lineTradeFee(line), amount];
      sectionColumns(section).forEach((column, index) => {
        drawCell(page, values[index], rowY, rowStyles[section.key][index], column);
      });
    });
    y = rowY;
  }

  // Under an ink rule: the payment note on the left, the total on the right.
  const note = wrap(input.paymentNote.trim(), body, WIDTH * 0.6);
  const closingHeight = 12 + SIZE.label + Math.max(note.length * LEADING.body, SIZE.total + 4);
  let ruleY = y - 8 - SECTION_GAP;
  if (ruleY - closingHeight < BOTTOM) {
    page = addPage();
    ruleY = TOP;
  }
  drawRule(page, ruleY, INK);
  const closingY = ruleY - 12 - SIZE.label;

  if (note.length > 0) {
    draw(page, 'Payment', closingY, label, { x: LEFT });
    note.forEach((line, index) => {
      draw(page, line, closingY - LEADING.body * (index + 1), body, { x: LEFT });
    });
  }
  const total: TextStyle = { font: medium, size: SIZE.total, color: accent };
  draw(page, 'Total due', closingY, label, { right: RIGHT });
  draw(page, prepare(formatMoney(input.totalCents), total), closingY - SIZE.total - 4, total, {
    right: RIGHT,
  });

  const pages = pdf.getPages();
  if (pages.length > 1) {
    pages.forEach((current, index) => {
      draw(current, `Page ${index + 1} of ${pages.length}`, BOTTOM - 28, label, { right: RIGHT });
    });
  }

  return pdf.save();
}
