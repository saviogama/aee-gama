import { PDFDocument, StandardFonts, rgb, type PDFImage } from 'pdf-lib';
import type { components } from '../../openapi/generated/schema';
import type { SignatureImage } from './signature-image-loader';

export async function createReceiptPdf(
  receipt: components['schemas']['Receipt'],
  createdAt: Date,
  signature: SignatureImage | null,
): Promise<Buffer> {
  const document = await PDFDocument.create({ updateMetadata: false });
  document.setTitle(`Receipt ${receipt.receiptNumber}`);
  document.setAuthor(receipt.professional.name);
  document.setCreator('AEE Gama');
  document.setProducer('AEE Gama');
  document.setCreationDate(createdAt);
  document.setModificationDate(createdAt);
  const page = document.addPage([595.28, 841.89]);
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const left = 56;
  let y = 770;
  page.drawText('RECIBO', { x: left, y, size: 20, font: bold });
  y -= 30;
  const rows = [
    `Numero: ${receipt.receiptNumber}`,
    `Profissional: ${receipt.professional.name}`,
    ...(receipt.professional.registration
      ? [`Registro: ${receipt.professional.registration}`]
      : []),
    `Crianca: ${receipt.childName}`,
    `Responsavel: ${receipt.guardianName}`,
    `Mes de referencia: ${receipt.referenceMonth}`,
    `Sessoes realizadas: ${receipt.effectiveSessions}`,
    `Servico: ${receipt.serviceDescription}`,
    `Valor: BRL ${receipt.amount.amount}`,
    `Data do pagamento: ${receipt.paidOn}`,
  ];
  for (const row of rows) {
    page.drawText(row, { x: left, y, size: 11, font, color: rgb(0, 0, 0) });
    y -= 22;
  }
  y -= 35;
  if (signature) {
    const image = await embedSignature(document, signature);
    const dimensions = image.scaleToFit(180, 70);
    page.drawImage(image, {
      x: left,
      y: y - dimensions.height,
      width: dimensions.width,
      height: dimensions.height,
    });
    y -= dimensions.height + 8;
  }
  page.drawLine({
    start: { x: left, y },
    end: { x: left + 220, y },
    thickness: 0.5,
  });
  page.drawText(receipt.professional.name, {
    x: left,
    y: y - 18,
    size: 10,
    font,
  });
  return Buffer.from(await document.save({ useObjectStreams: false }));
}

function embedSignature(
  document: PDFDocument,
  signature: SignatureImage,
): Promise<PDFImage> {
  return signature.kind === 'png'
    ? document.embedPng(signature.bytes)
    : document.embedJpg(signature.bytes);
}
