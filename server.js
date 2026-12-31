import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleDeleteObject,
  handleListObjects,
  handleMigrateUrl,
  handlePresignUpload,
  handlePublicMedia,
  handleReplaceObject,
  handleSignedReadUrl,
  handleStatus,
  handleVerifyUpload,
} from './api/_lib/handlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const HOST = '0.0.0.0';

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Cloudflare R2 API routes (shared with Vercel Serverless Functions in /api/r2/*)
app.all('/api/r2/status', (req, res) => void handleStatus(req, res));
app.all('/api/r2/presign-upload', (req, res) => void handlePresignUpload(req, res));
app.all('/api/r2/verify-upload', (req, res) => void handleVerifyUpload(req, res));
app.all('/api/r2/media', (req, res) => void handlePublicMedia(req, res));
app.all('/api/r2/signed-url', (req, res) => void handleSignedReadUrl(req, res));
app.all('/api/r2/replace', (req, res) => void handleReplaceObject(req, res));
app.all('/api/r2/object', (req, res) => void handleDeleteObject(req, res));
app.all('/api/r2/list', (req, res) => void handleListObjects(req, res));
app.all('/api/r2/migrate-url', (req, res) => void handleMigrateUrl(req, res));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(express.static(distDir));

app.use((req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
