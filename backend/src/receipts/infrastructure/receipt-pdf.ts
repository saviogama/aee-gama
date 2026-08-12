import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib';
import type { components } from '../../openapi/generated/schema';
import type { SignatureImage } from './signature-image-loader';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const BODY_LEFT = 72;
const BODY_RIGHT = 523;
const HEADER_LEFT = 77;
const HEADER_RIGHT = 517;
const STATEMENT_BASELINE = 627.7;
const SIGNATURE_Y = 355;
const SIGNATURE_BOX_WIDTH = 248;
const SIGNATURE_BOX_HEIGHT = 192;
const AMOUNT_FORMATTER = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const MONTH_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export async function createReceiptPdf(
  receipt: components['schemas']['Receipt'],
  createdAt: Date,
  signature: SignatureImage,
): Promise<Buffer> {
  const document = await PDFDocument.create({ updateMetadata: false });
  document.setTitle(`Receipt ${receipt.receiptNumber}`);
  document.setAuthor('AEE Gama');
  document.setCreator('AEE Gama');
  document.setProducer('AEE Gama');
  document.setCreationDate(createdAt);
  document.setModificationDate(createdAt);

  const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const font = await document.embedFont(StandardFonts.Helvetica);
  const identifierFont = await document.embedFont(StandardFonts.Courier);
  const muted = rgb(0.39, 0.46, 0.57);

  page.drawText('Recibo', {
    x: HEADER_LEFT,
    y: 736.7,
    size: 12,
    font,
    color: muted,
  });
  page.drawText('AEE GAMA', {
    x: HEADER_LEFT,
    y: 687.5,
    size: 22,
    font,
    color: rgb(0.02, 0.04, 0.1),
  });

  drawRightAlignedText(
    page,
    'Identificador do recibo',
    HEADER_RIGHT,
    736.7,
    12,
    font,
    muted,
  );
  drawRightAlignedText(
    page,
    receipt.receiptNumber,
    HEADER_RIGHT,
    721.7,
    9,
    identifierFont,
    rgb(0.18, 0.2, 0.24),
  );

  const statement = receiptPaymentStatement(receipt);
  const textLayout = fitStatement(statement, font);
  for (const [index, line] of textLayout.lines.entries()) {
    page.drawText(line, {
      x: BODY_LEFT,
      y: STATEMENT_BASELINE - index * textLayout.lineHeight,
      size: textLayout.size,
      font,
      color: rgb(0, 0, 0),
    });
  }

  const image = await embedSignature(document, signature);
  const dimensions = image.scaleToFit(
    SIGNATURE_BOX_WIDTH,
    SIGNATURE_BOX_HEIGHT,
  );
  page.drawImage(image, {
    x: (PAGE_WIDTH - dimensions.width) / 2,
    y: SIGNATURE_Y + (SIGNATURE_BOX_HEIGHT - dimensions.height) / 2,
    width: dimensions.width,
    height: dimensions.height,
  });

  return Buffer.from(await document.save({ useObjectStreams: false }));
}

export function receiptPaymentStatement(
  receipt: components['schemas']['Receipt'],
): string {
  return (
    `Mensalidade PAGA por ${receipt.guardianName} no valor de ` +
    `R$ ${formatAmount(receipt.amount.amount)}, na data de ` +
    `${formatDate(receipt.paidOn)}, referente ao atendimento de ` +
    `${formatMonth(receipt.referenceMonth)} de ${receipt.childName}.`
  );
}

function formatAmount(amount: string): string {
  return AMOUNT_FORMATTER.format(Number(amount));
}

function formatDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

function formatMonth(value: string): string {
  return MONTH_FORMATTER.format(new Date(`${value}-01T00:00:00Z`));
}

function fitStatement(
  text: string,
  font: PDFFont,
): { lines: string[]; size: number; lineHeight: number } {
  for (let size = 14.5; size >= 8; size -= 0.5) {
    const lines = wrapText(text, font, size, BODY_RIGHT - BODY_LEFT);
    const lineHeight = size * 1.28;
    const lastBaseline = STATEMENT_BASELINE - (lines.length - 1) * lineHeight;
    if (lastBaseline >= SIGNATURE_Y + SIGNATURE_BOX_HEIGHT + 18) {
      return { lines, size, lineHeight };
    }
  }
  throw new Error('Receipt payment statement does not fit the PDF layout.');
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let current = '';

  for (const word of text.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);

    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word;
      continue;
    }

    let fragment = '';
    for (const character of word) {
      const next = `${fragment}${character}`;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        fragment = next;
      } else {
        if (fragment) lines.push(fragment);
        fragment = character;
      }
    }
    current = fragment;
  }

  if (current) lines.push(current);
  return lines;
}

function drawRightAlignedText(
  page: PDFPage,
  text: string,
  right: number,
  y: number,
  size: number,
  font: PDFFont,
  color: ReturnType<typeof rgb>,
): void {
  page.drawText(text, {
    x: right - font.widthOfTextAtSize(text, size),
    y,
    size,
    font,
    color,
  });
}

function embedSignature(
  document: PDFDocument,
  signature: SignatureImage,
): Promise<PDFImage> {
  return signature.kind === 'png'
    ? document.embedPng(signature.bytes)
    : document.embedJpg(signature.bytes);
}
