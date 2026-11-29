import Elysia from 'elysia';
import { stringify } from 'csv-stringify/sync';
import { Product } from '../models/product.model';
import type { HydratedDocument } from 'mongoose';
import type { IProduct } from '../models/product.types';

const CSV_HEADERS = [
  'ID',
  'Titel',
  'Produktnummer',
  'Marke',
  'Brick Format',
  'Teileanzahl',
  'Maße',
  'Status',
  'Zustand',
  'Kaufpreis',
  'Kaufpreis Währung',
  'Kaufdatum',
  'Lagerort',
  'Preis beim Hinzufügen',
  'Preis beim Hinzufügen Währung',
  'Aktueller Preis',
  'Aktueller Preis Währung',
  'Verfügbarkeit',
  'Zuletzt geprüft',
  'Shop Name',
  'Shop URL',
  'Bilder',
  'Notizen',
  'Erstellt am',
  'Aktualisiert am',
];

const toIso = (date?: Date) => (date ? new Date(date).toISOString() : '');

const productToCsvRow = (product: HydratedDocument<IProduct>) => [
  product._id.toString(),
  product.title ?? '',
  product.productNumber ?? '',
  product.brand ?? '',
  product.brickFormat ?? '',
  product.brickCount ?? '',
  product.productMeasurements ?? '',
  product.status ?? '',
  product.ownershipData?.condition ?? '',
  product.ownershipData?.purchasePrice?.amount ?? '',
  product.ownershipData?.purchasePrice?.currency ?? '',
  toIso(product.ownershipData?.purchaseDate),
  product.ownershipData?.location ?? '',
  product.wishlistData?.priceAtAdding?.amount ?? '',
  product.wishlistData?.priceAtAdding?.currency ?? '',
  product.wishlistData?.currentPrice?.amount ?? '',
  product.wishlistData?.currentPrice?.currency ?? '',
  product.wishlistData?.availabilityStatus ?? '',
  toIso(product.wishlistData?.lastCheckedAt),
  product.shop?.name ?? '',
  product.shop?.productUrl ?? '',
  product.images?.length
    ? JSON.stringify(product.images.map(({ type, url, isPrimary }) => ({ type, url, isPrimary })))
    : '',
  product.notes ?? '',
  toIso(product.createdAt),
  toIso(product.updatedAt),
];

const buildCsv = (products: HydratedDocument<IProduct>[]) => {
  return stringify([CSV_HEADERS, ...products.map(productToCsvRow)], {
    delimiter: ';',
    quoted: true,
    quoted_empty: false,
  });
};

const csvResponse = (csv: string, filename: string) => {
  return new Response('\uFEFF' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
};

export const exportRoutes = new Elysia({ prefix: '/export' })

  .get('/csv', async () => {
    const products = await Product.find().sort({ createdAt: -1 });
    const csv = buildCsv(products);
    return csvResponse(csv, 'bricks-all.csv');
  })

  .get('/csv/owned', async () => {
    const products = await Product.find({ status: 'owned' }).sort({ createdAt: -1 });
    const csv = buildCsv(products);
    return csvResponse(csv, 'bricks-owned.csv');
  })

  .get('/csv/wishlist', async () => {
    const products = await Product.find({ status: 'wishlist' }).sort({ createdAt: -1 });
    const csv = buildCsv(products);
    return csvResponse(csv, 'bricks-wishlist.csv');
  });
