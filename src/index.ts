import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { staticPlugin } from '@elysiajs/static';

import { connectDB } from './db';
import { productRoutes } from './routes/product.routes';
import { scrapeRoutes } from './routes/scrape.routes';
import { uploadRoutes } from './routes/upload.routes';
import { exportRoutes } from './routes/export.routes';
import { importRoutes } from './routes/import.routes';

await connectDB();

const app = new Elysia()
  .use(
    cors({
      origin: 'http://localhost:4200',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    }),
  )
  .use(staticPlugin({ prefix: '/uploads', assets: 'uploads' }))
  .get('/health', () => ({ status: 'ok', timestamp: new Date().toISOString() }))
  .use(productRoutes)
  .use(scrapeRoutes)
  .use(uploadRoutes)
  .use(exportRoutes)
  .use(importRoutes)
  .listen(process.env.PORT ?? 3000);

console.log(`Backend is running on http://localhost:${app.server?.port}`);
