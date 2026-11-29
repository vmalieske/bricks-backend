import Elysia from 'elysia';
import { stringify } from 'csv-stringify/sync';

import { Product } from '../models/product.model';
import type { HydratedDocument } from 'mongoose';
import type { IProduct } from '../models/product.types';
import { CSV_HEADERS, productToRecord } from '../csv/product.csv';
import { buildProductPdf } from '../pdf/product.pdf';

const buildCsv = (products: HydratedDocument<IProduct>[]) =>
  stringify(products.map(productToRecord), {
    header: true,
    columns: [...CSV_HEADERS],
    delimiter: ';',
    quoted: true,
    quoted_empty: false,
  });

const csvResponse = (csv: string, filename: string) =>
  new Response('\uFEFF' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });

const pdfResponse = (pdf: Uint8Array, filename: string) =>
  new Response(pdf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });

export const exportRoutes = new Elysia({ prefix: '/export' })

  .get('/csv', async () => {
    const products = await Product.find().sort({ createdAt: -1 });
    return csvResponse(buildCsv(products), 'bricks-all.csv');
  })

  .get('/csv/owned', async () => {
    const products = await Product.find({ status: 'owned' }).sort({ createdAt: -1 });
    return csvResponse(buildCsv(products), 'bricks-owned.csv');
  })

  .get('/csv/wishlist', async () => {
    const products = await Product.find({ status: 'wishlist' }).sort({ createdAt: -1 });
    return csvResponse(buildCsv(products), 'bricks-wishlist.csv');
  })

  .get('/pdf/owned', async () => {
    const products = await Product.find({ status: 'owned' })
      .collation({ locale: 'de' })
      .sort({ title: 1 });
    return pdfResponse(await buildProductPdf(products, 'owned'), 'bricks-owned.pdf');
  })
  .get('/pdf/wishlist', async () => {
    const products = await Product.find({ status: 'wishlist' })
      .collation({ locale: 'de' })
      .sort({ title: 1 });
    return pdfResponse(await buildProductPdf(products, 'wishlist'), 'bricks-wishlist.pdf');
  });
