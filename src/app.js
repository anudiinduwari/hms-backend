import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { ZodError } from 'zod';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import dashboardRouter from './routes/dashboard.js';
import { crud } from './routes/crud.js';
import { resources } from './resources.js';
import { audit } from './middleware/audit.js';

export const app = express();

app.set('trust proxy', 1); // behind nginx
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(morgan('tiny'));
app.use(audit);

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
for (const [name, cfg] of Object.entries(resources)) app.use(`/api/${name}`, crud(cfg));

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Please fix the highlighted fields',
      details: err.issues.map((i) => ({ field: i.path[0], message: i.message }))
    });
  }
  if (err.code === '23505') return res.status(409).json({ error: 'Already exists, or that time slot is taken' });
  if (err.code === '23503') return res.status(400).json({ error: 'Invalid reference, or record is still in use' });
  if (err.code === '22P02') return res.status(400).json({ error: 'Invalid value' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});