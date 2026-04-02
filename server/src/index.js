import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';

import connectDB from './db/connectDB.js';
import roomRoutes from './routes/rooms.js';
import { initSocketHandler } from './socket/socketHandler.js';

dotenv.config();

const app    = express();
const server = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const io = new Server(server, {
  cors: {
    origin:  CLIENT_URL,
    methods: ['GET', 'POST'],
  },
});

// Middleware 
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

// REST routes 
app.use('/api/rooms', roomRoutes);
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// WebSocket 
initSocketHandler(io);

// Start
const PORT = process.env.PORT || 3001;

connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  });
