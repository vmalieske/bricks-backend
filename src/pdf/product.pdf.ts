import path from 'node:path';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import type { HydratedDocument } from 'mongoose';

import type { IProduct } from '../models/product.types';
import { UPLOAD_DIR } from '../config';

export type PdfScope = 'owned' | 'wishlist';

const TITLES: Record<PdfScope, string> = {
  owned: 'Meine Sets',
  wishlist: 'Wunschliste',
};

const IMG_W = 96;
const IMG_H = 72;
const ROW_GAP = 18;
const PRICE_W = 80;

type PdfProduct = HydratedDocument<IProduct>;

const loadImage = async (product: PdfProduct): Promise<Buffer | null> => {
  const image = product.images?.find((i) => i.isPrimary) ?? product.images?.[0];
  if (!image) return null;

  const url = image.type === 'local' ? `${UPLOAD_DIR}${image.url}` : image.url;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;

    return await sharp(Buffer.from(await response.arrayBuffer()))
      .rotate()
      .resize({ width: 320, height: 240, fit: 'inside' })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch {
    return null;
  }
};

const loadImages = async (products: PdfProduct[]) => {
  const images: (Buffer | null)[] = [];
  for (let i = 0; i < products.length; i += 5) {
    images.push(...(await Promise.all(products.slice(i, i + 5).map(loadImage))));
  }
  return images;
};

const formatPrice = (amount: number, currency: string) =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(amount);

export const buildProductPdf = async (
  products: PdfProduct[],
  scope: PdfScope,
): Promise<Uint8Array> => {
  const images = await loadImages(products);

  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve) => doc.on('end', () => resolve()));

  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const bottom = doc.page.height - doc.page.margins.bottom;

  // Kopfbereich
  doc.font('Helvetica-Bold').fontSize(20).fillColor('#000000').text(TITLES[scope], left, doc.y);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#666666')
    .text(`${products.length} Sets · Stand ${new Date().toLocaleDateString('de-DE')}`);

  let y = doc.y + 20;

  products.forEach((product, index) => {
    if (y + IMG_H > bottom) {
      doc.addPage();
      y = doc.page.margins.top;
    }

    const image = images[index];
    if (image) {
      doc.image(image, left, y, { fit: [IMG_W, IMG_H], align: 'center', valign: 'center' });
    } else {
      doc.rect(left, y, IMG_W, IMG_H).fill('#eeeeee');
    }

    const textX = left + IMG_W + 14;
    const textW = right - textX - (scope === 'wishlist' ? PRICE_W : 0);

    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor('#000000')
      .text(product.title, textX, y, { width: textW, height: 30, ellipsis: true });

    const subtitle = [product.brand, product.productNumber].filter(Boolean).join(' · ');
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#555555')
      .text(subtitle, textX, y + 34, { width: textW, lineBreak: false });

    doc.text(`${product.brickCount} Teile · ${product.brickFormat}`, textX, y + 50, {
      width: textW,
      lineBreak: false,
    });

    const price = product.wishlistData?.currentPrice;
    if (scope === 'wishlist' && price) {
      doc
        .font('Helvetica-Bold')
        .fontSize(12)
        .fillColor('#000000')
        .text(formatPrice(price.amount, price.currency), right - PRICE_W, y, {
          width: PRICE_W,
          align: 'right',
          lineBreak: false,
        });
    }

    const lineY = y + IMG_H + ROW_GAP / 2;
    doc.moveTo(left, lineY).lineTo(right, lineY).lineWidth(0.5).strokeColor('#dddddd').stroke();

    y += IMG_H + ROW_GAP;
  });

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const originalBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#888888')
      .text(`Seite ${i + 1} von ${range.count}`, 0, doc.page.height - 28, {
        width: doc.page.width,
        align: 'center',
      });
    doc.page.margins.bottom = originalBottom;
  }

  doc.end();
  await finished;

  return new Uint8Array(Buffer.concat(chunks));
};
