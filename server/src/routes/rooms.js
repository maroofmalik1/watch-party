import express from 'express';
import Room from '../models/Room.js';

const router = express.Router();

const generateRoomId = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length: 8 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
};

// POST /api/rooms/create
router.post('/create', async (req, res) => {
  try {
    const { videoId = 'dQw4w9WgXcQ' } = req.body;

    let roomId;
    let exists = true;

    while (exists) {
      roomId = generateRoomId();
      exists = await Room.exists({ roomId });
    }

    const room = await Room.create({ roomId, videoId });

    res.status(201).json({ roomId: room.roomId });
  } catch (err) {
    console.error('create room error:', err);
    res.status(500).json({ error: 'Failed to create room' });
  }
});

router.get('/:roomId', async (req, res) => {
  try {
    const room = await Room.findOne(
      { roomId: req.params.roomId },
      'roomId videoId isPlaying currentTime'
    );

    if (!room) return res.status(404).json({ error: 'Room not found' });

    res.json(room);
  } catch (err) {
    console.error('get room error:', err);
    res.status(500).json({ error: 'Failed to fetch room' });
  }
});

export default router;
