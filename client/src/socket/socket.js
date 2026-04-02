import { io } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

// autoConnect: false — we connect manually inside WatchRoom
const socket = io(SERVER_URL, { autoConnect: false });

export default socket;
