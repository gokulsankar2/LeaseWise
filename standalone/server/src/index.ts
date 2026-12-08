import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { runSeed } from './seed.js';
import { apiRouter } from './routes/router.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.API_PORT || '4000', 10);

// First boot: the DB file exists (db.ts creates the schema) but is empty.
// Seed it once so the app has the same sample data the C3 version shipped
// with (listings, buildings, rules, FMR benchmarks, the demo student +
// schedule). Re-running `npm run seed` manually is safe — INSERT OR IGNORE.
const studentCount = db.prepare('SELECT COUNT(*) as c FROM lw_student').get() as { c: number };
if (studentCount.c === 0) {
  console.log('Empty database detected — running first-boot seed...');
  runSeed();
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' })); // lease PDFs arrive as base64 in the JSON body
app.use('/api', apiRouter);

// Serve the built React app (npm run build in ../web) in production so the
// whole thing is one process on one port. In dev, run `npm run dev` here
// AND `npm run dev` in ../web separately — Vite's dev server proxies /api
// to this port (see web/vite.config.mts).
const webDist = path.resolve(__dirname, '../../web/dist');
if (fs.existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(webDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`LeaseWise standalone server listening on http://localhost:${PORT}`);
  if (!fs.existsSync(webDist)) {
    console.log('(No web/dist found yet — run `npm run build` in ../web for a one-process prod server, or run `npm run dev` in ../web for local dev.)');
  }
});
