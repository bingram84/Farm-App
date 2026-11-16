import http from 'http';
import express from 'express';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import firebaseConfig from './firebase-applet-config.json';

dotenv.config();

if (!process.env.GCLOUD_PROJECT) {
  process.env.GCLOUD_PROJECT = firebaseConfig.projectId;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const { apiApp } = require('./functions/index.cjs');

const app = express();
const port = parseInt(process.env.PORT || '3000', 10);
app.use(apiApp);

app.get('/.well-known/assetlinks.json', (_req, res) => {
  const assetLinksPath = path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json');
  if (fs.existsSync(assetLinksPath)) {
    res.setHeader('Content-Type', 'application/json');
    res.sendFile(assetLinksPath);
  } else {
    res.status(404).json({ error: 'assetlinks.json not found' });
  }
});

app.get('/privacy', (_req, res) => {
  const privacyPath = path.resolve(__dirname, 'public', 'privacy.html');
  if (fs.existsSync(privacyPath)) {
    res.setHeader('Content-Type', 'text/html');
    res.sendFile(privacyPath);
  } else {
    res.redirect('/');
  }
});

async function startServer() {
  const httpServer = http.createServer(app);
  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distPath, 'index.html'));

  if (process.env.NODE_ENV === 'production') {
    if (!hasDist) throw new Error('Production build is missing. Run npm run build before starting the server.');
    app.use(express.static(distPath, { dotfiles: 'deny' }));
    app.use(express.static(path.resolve(__dirname, 'public')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else if (process.env.NODE_ENV === 'development') {
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        forwardConsole: false,
        hmr: isHmrDisabled ? false : { server: httpServer },
        watch: isHmrDisabled ? null : undefined,
      },
      appType: 'spa',
    });

    app.use(express.static(path.resolve(__dirname, 'public')));
    app.use(vite.middlewares);
  } else {
    throw new Error('NODE_ENV must be explicitly set to "development" or "production".');
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`QK Farm Management server listening on port ${port} (${process.env.NODE_ENV}).`);
  });
}

startServer();
