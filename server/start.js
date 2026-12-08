import express from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import app from './index.js';

const dist = resolve('dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => res.sendFile(resolve(dist, 'index.html')));
}

app.listen(Number(process.env.PORT || 3001), process.env.TRACEAM_HOST || '127.0.0.1', () => {
  console.log('TraceAM API ready');
});
