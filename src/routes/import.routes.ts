import Elysia, { t } from 'elysia';
import { parse } from 'csv-parse/sync';

import { Product } from '../models/product.model';
import { COL, csvRecordToProduct } from '../csv/product.csv';
import type { CsvRecord } from '../csv/product.csv';

export const importRoutes = new Elysia({ prefix: '/import' }).post(
  '/csv',
  async ({ body, status }) => {
    const content = await body.file.text();

    let records: CsvRecord[];
    try {
      records = parse(content, {
        bom: true,
        delimiter: ';',
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch {
      return status(400, { message: 'CSV could not be parsed' });
    }

    if (records.length > 0 && !(COL.title in records[0]!)) {
      return status(400, { message: 'Unexpected CSV format' });
    }

    let imported = 0;
    let skipped = 0;
    const errors: { row: number; message: string }[] = [];

    for (const [index, record] of records.entries()) {
      try {
        const data = csvRecordToProduct(record);

        if (data._id && (await Product.exists({ _id: data._id }))) {
          skipped++;
          continue;
        }

        const product = new Product(data);
        await product.save({ timestamps: !data.createdAt });
        imported++;
      } catch (err) {
        errors.push({
          row: index + 2,
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    return { imported, skipped, failed: errors.length, errors };
  },
  { body: t.Object({ file: t.File() }) },
);
