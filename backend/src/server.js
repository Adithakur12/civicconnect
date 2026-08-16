import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { initDb } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import { startSlaCron } from './config/slaCron.js';

dotenv.config();

async function main() {
  await initDb();

  const app = express();
  const server = http.createServer(app);

  const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

  const io = new Server(server, {
    cors: { origin, methods: ['GET', 'POST', 'PATCH'] },
  });

  app.set('io', io);

  app.use(cors({ origin, credentials: true }));
  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: true, limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'civicconnect', time: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/upload', uploadRoutes);
  app.use('/api/departments', departmentRoutes);

  io.on('connection', (socket) => {
    socket.on('join', (payload = {}) => {
      if (payload.role === 'officer' || payload.role === 'admin') {
        socket.join('officers');
      }
      if (payload.userId) {
        socket.join(`user:${payload.userId}`);
      }
    });
  });

  startSlaCron(io);

  const PORT = Number(process.env.PORT) || 5000;
  server.listen(PORT, () => {
    console.log(`🚀 CivicConnect API on http://localhost:${PORT}`);
    console.log(`   Socket.io ready · CORS origin: ${origin}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
