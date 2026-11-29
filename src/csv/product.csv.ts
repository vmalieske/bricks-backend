import { isValidObjectId } from 'mongoose';
import type { HydratedDocument } from 'mongoose';
import type { IProduct, ProductImage } from '../models/product.types';

export const COL = {
  id: 'ID',
  title: 'Titel',
  productNumber: 'Produktnummer',
  brand: 'Marke',
  brickFormat: 'Brick Format',
  brickCount: 'Teileanzahl',
  measurements: 'Maße',
  status: 'Status',
  condition: 'Zustand',
  purchasePrice: 'Kaufpreis',
  purchaseCurrency: 'Kaufpreis Währung',
  purchaseDate: 'Kaufdatum',
  location: 'Lagerort',
  priceAtAdding: 'Preis beim Hinzufügen',
  priceAtAddingCurrency: 'Preis beim Hinzufügen Währung',
  currentPrice: 'Aktueller Preis',
  currentPriceCurrency: 'Aktueller Preis Währung',
  availability: 'Verfügbarkeit',
  lastCheckedAt: 'Zuletzt geprüft',
  shopName: 'Shop Name',
  shopUrl: 'Shop URL',
  images: 'Bilder',
  notes: 'Notizen',
  createdAt: 'Erstellt am',
  updatedAt: 'Aktualisiert am',
} as const;

export const CSV_HEADERS = Object.values(COL);

export type CsvRecord = Record<string, string | undefined>;

// ── Export ───────────────────────────────────────────────────────────────

const toIso = (date?: Date) => (date ? new Date(date).toISOString() : undefined);

export const productToRecord = (product: HydratedDocument<IProduct>) => ({
  [COL.id]: product._id.toString(),
  [COL.title]: product.title,
  [COL.productNumber]: product.productNumber,
  [COL.brand]: product.brand,
  [COL.brickFormat]: product.brickFormat,
  [COL.brickCount]: product.brickCount,
  [COL.measurements]: product.productMeasurements,
  [COL.status]: product.status,
  [COL.condition]: product.ownershipData?.condition,
  [COL.purchasePrice]: product.ownershipData?.purchasePrice?.amount,
  [COL.purchaseCurrency]: product.ownershipData?.purchasePrice?.currency,
  [COL.purchaseDate]: toIso(product.ownershipData?.purchaseDate),
  [COL.location]: product.ownershipData?.location,
  [COL.priceAtAdding]: product.wishlistData?.priceAtAdding?.amount,
  [COL.priceAtAddingCurrency]: product.wishlistData?.priceAtAdding?.currency,
  [COL.currentPrice]: product.wishlistData?.currentPrice?.amount,
  [COL.currentPriceCurrency]: product.wishlistData?.currentPrice?.currency,
  [COL.availability]: product.wishlistData?.availabilityStatus,
  [COL.lastCheckedAt]: toIso(product.wishlistData?.lastCheckedAt),
  [COL.shopName]: product.shop?.name,
  [COL.shopUrl]: product.shop?.productUrl,
  [COL.images]: product.images?.length
    ? JSON.stringify(product.images.map(({ type, url, isPrimary }) => ({ type, url, isPrimary })))
    : undefined,
  [COL.notes]: product.notes,
  [COL.createdAt]: toIso(product.createdAt),
  [COL.updatedAt]: toIso(product.updatedAt),
});

// ── Import ───────────────────────────────────────────────────────────────

const text = (value?: string) => value?.trim() || undefined;

const num = (value?: string) => {
  const trimmed = text(value);
  if (!trimmed) return undefined;
  const parsed = Number(trimmed.replace(',', '.'));
  return Number.isNaN(parsed) ? undefined : parsed;
};

const date = (value?: string) => {
  const trimmed = text(value);
  if (!trimmed) return undefined;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const money = (amount?: string, currency?: string) => {
  const parsed = num(amount);
  return parsed === undefined ? undefined : { amount: parsed, currency: text(currency) ?? 'EUR' };
};

const images = (value?: string): ProductImage[] => {
  const trimmed = text(value);
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const nullIfEmpty = <T extends object>(value: T) =>
  Object.values(value).some((v) => v !== undefined) ? value : undefined;

export const csvRecordToProduct = (record: CsvRecord) => {
  const id = text(record[COL.id]);

  return {
    ...(id && isValidObjectId(id) ? { _id: id } : {}),
    title: text(record[COL.title]),
    productNumber: text(record[COL.productNumber]),
    brand: text(record[COL.brand]),
    brickFormat: text(record[COL.brickFormat]),
    brickCount: num(record[COL.brickCount]),
    productMeasurements: text(record[COL.measurements]),
    status: text(record[COL.status]),
    shop: text(record[COL.shopName])
      ? { name: text(record[COL.shopName]), productUrl: text(record[COL.shopUrl]) }
      : undefined,
    images: images(record[COL.images]),
    ownershipData: nullIfEmpty({
      condition: text(record[COL.condition]),
      purchasePrice: money(record[COL.purchasePrice], record[COL.purchaseCurrency]),
      purchaseDate: date(record[COL.purchaseDate]),
      location: text(record[COL.location]),
    }),
    wishlistData: nullIfEmpty({
      priceAtAdding: money(record[COL.priceAtAdding], record[COL.priceAtAddingCurrency]),
      currentPrice: money(record[COL.currentPrice], record[COL.currentPriceCurrency]),
      availabilityStatus: text(record[COL.availability]),
      lastCheckedAt: date(record[COL.lastCheckedAt]),
    }),
    notes: text(record[COL.notes]),
    createdAt: date(record[COL.createdAt]),
    updatedAt: date(record[COL.updatedAt]),
  };
};
