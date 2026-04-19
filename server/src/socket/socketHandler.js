import Room from '../models/Room.js';

const roomParticipants = new Map();
const roomHosts        = new Map();

export const initSocketHandler = (io) => {
  io.on('connection', (socket) => {
    console.log(`[socket] connected: ${socket.id}`);

    // ── join_room ────────────────────────────────────────────────────────
    socket.on('join_room', async ({ roomId, username }) => {
      try {
        const room = await Room.findOne({ roomId });
        if (!room) { socket.emit('error', { message: 'Room not found' }); return; }

        socket.join(roomId);
        socket.data.roomId   = roomId;
        socket.data.username = username;

        // First joiner becomes host
        if (!roomParticipants.has(roomId)) {
          roomParticipants.set(roomId, new Map());
        }
        const isHost = roomParticipants.get(roomId).size === 0;
        if (isHost) roomHosts.set(roomId, socket.id);

        roomParticipants.get(roomId).set(socket.id, {
          username,
          socketId: socket.id,
          isHost,
        });

        const participants = Array.from(roomParticipants.get(roomId).values());

        // Send current state + host flag to the joining socket only
        socket.emit('sync_state', {
          videoId:     room.videoId,
          isPlaying:   room.isPlaying,
          currentTime: room.currentTime,
          isHost,
        });

       
        io.to(roomId).emit('user_joined', {
          username,
          userId: socket.id,
          participants,
        });

        console.log(`[socket] ${username} joined room ${roomId} (host: ${isHost})`);
      } catch (err) {
        console.error('join_room error:', err);
        socket.emit('error', { message: 'Failed to join room' });
      }
    });
    // ── send_message ──────────────────────────────────────────────────────
    socket.on('send_message', ({ message }) => {
      const { roomId, username } = socket.data;
      if (!roomId || !message?.trim()) return;

      const payload = {
      username,
      message: message.trim(),
      timestamp: new Date().toISOString(),
      };

      // Broadcast to everyone in the room including sender
      io.to(roomId).emit('new_message', payload);
    });
    // ── play ─────────────────────────────────────────────────────────────
    socket.on('play', async ({ currentTime }) => {
      const { roomId } = socket.data;
      if (!roomId) return;
      try {
        await Room.findOneAndUpdate({ roomId }, { isPlaying: true, currentTime });
        socket.to(roomId).emit('play', { currentTime });
      } catch (err) { console.error('play error:', err); }
    });

    // ── pause ────────────────────────────────────────────────────────────
    socket.on('pause', async ({ currentTime }) => {
      const { roomId } = socket.data;
      if (!roomId) return;
      try {
        await Room.findOneAndUpdate({ roomId }, { isPlaying: false, currentTime });
        socket.to(roomId).emit('pause', { currentTime });
      } catch (err) { console.error('pause error:', err); }
    });

    // ── seek ─────────────────────────────────────────────────────────────
    socket.on('seek', async ({ currentTime }) => {
      const { roomId } = socket.data;
      if (!roomId) return;
      try {
        await Room.findOneAndUpdate({ roomId }, { currentTime });
        socket.to(roomId).emit('seek', { currentTime });
      } catch (err) { console.error('seek error:', err); }
    });

    // ── change_video — HOST ONLY ──────────────────────────────────────────
    socket.on('change_video', async ({ videoId }) => {
      const { roomId } = socket.data;
      if (!roomId) return;

  
      if (roomHosts.get(roomId) !== socket.id) {
        socket.emit('error', { message: 'Only the host can change the video.' });
        return;
      }

      if (!videoId || typeof videoId !== 'string' || videoId.trim().length === 0) {
        socket.emit('error', { message: 'Invalid video ID.' });
        return;
      }

      try {
        await Room.findOneAndUpdate(
          { roomId },
          { videoId: videoId.trim(), currentTime: 0, isPlaying: false }
        );
    
        io.to(roomId).emit('change_video', { videoId: videoId.trim() });
      } catch (err) { console.error('change_video error:', err); }
    });

    // ── disconnect ────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      const { roomId, username } = socket.data;
      if (!roomId) return;

      if (roomParticipants.has(roomId)) {
        roomParticipants.get(roomId).delete(socket.id);

        // If the host left, promote the next participant
        if (roomHosts.get(roomId) === socket.id) {
          roomHosts.delete(roomId);
          const remaining = roomParticipants.get(roomId);
          if (remaining.size > 0) {
            const nextSocketId    = remaining.keys().next().value;
            const nextParticipant = remaining.get(nextSocketId);
            nextParticipant.isHost = true;
            roomHosts.set(roomId, nextSocketId);
            io.to(nextSocketId).emit('promoted_to_host');
          }
        }

        if (roomParticipants.get(roomId).size === 0) {
          roomParticipants.delete(roomId);
          roomHosts.delete(roomId);
        }

        const participants = Array.from(
          (roomParticipants.get(roomId) ?? new Map()).values()
        );
        io.to(roomId).emit('user_left', { username, userId: socket.id, participants });
      }

      console.log(`[socket] disconnected: ${socket.id} (${username})`);
    });
  });
};
