# 🎬 YouTube Watch Party — MERN Stack

Watch YouTube videos in perfect real-time sync with friends.

**Stack:** MongoDB · Express · React · Node.js · Socket.IO · Vite

---

## Project structure

```
watch-party/
├── server/
│   ├── src/
│   │   ├── index.js                  # Express + Socket.IO bootstrap
│   │   ├── db/
│   │   │   └── connectDB.js          # Mongoose connection
│   │   ├── models/
│   │   │   └── Room.js               # Room Mongoose schema/model
│   │   ├── routes/
│   │   │   └── rooms.js              # POST /create, GET /:roomId
│   │   └── socket/
│   │       └── socketHandler.js      # All real-time event logic
│   ├── .env.example
│   └── package.json
│
└── client/
    ├── src/
    │   ├── main.jsx
    │   ├── App.jsx                   # React Router setup
    │   ├── index.css                 # Dark cinema theme
    │   ├── socket/
    │   │   └── socket.js             # socket.io-client singleton
    │   ├── pages/
    │   │   ├── Home.jsx              # Create / Join room
    │   │   └── WatchRoom.jsx         # Live room UI + socket wiring
    │   └── components/
    │       └── YouTubePlayer.jsx     # YouTube IFrame API + sync
    ├── .env.example
    ├── vite.config.js
    ├── index.html
    └── package.json
```

---

## Prerequisites

| Tool    | Version |
|---------|---------|
| Node.js | ≥ 18    |
| npm     | ≥ 9     |
| MongoDB | local OR MongoDB Atlas (free) |

---

## 1 · MongoDB setup

### Option A — Local MongoDB
Install MongoDB Community Edition and start it:
```bash
# macOS (Homebrew)
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community

# Your connection string:
# mongodb://localhost:27017/watchparty
```

### Option B — MongoDB Atlas (cloud, free tier)
1. Sign up at **https://cloud.mongodb.com**
2. Create a free **M0 cluster**
3. Database Access → add a user with a password
4. Network Access → Add IP Address → Allow from anywhere (0.0.0.0/0)
5. Connect → Drivers → copy the connection string, e.g.:
   ```
   mongodb+srv://alex:secret@cluster0.xxxxx.mongodb.net/watchparty?retryWrites=true&w=majority
   ```

> No need to create collections manually — Mongoose handles schema creation automatically.

---

## 2 · Backend setup

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env`:

```env
PORT=3001
MONGO_URI=mongodb://localhost:27017/watchparty   # or your Atlas URI
CLIENT_URL=http://localhost:5173
```

```bash
# Development (auto-restarts on file change)
npm run dev

# Production
npm start
```

Server runs at **http://localhost:3001**

---

## 3 · Frontend setup

```bash
cd client
npm install
cp .env.example .env
```

`client/.env` (default is fine for local dev):

```env
VITE_SERVER_URL=http://localhost:3001
```

```bash
npm run dev
```

Frontend runs at **http://localhost:5173**

---

## 4 · Using the app

1. Open **http://localhost:5173** in two browser windows.
2. **Window 1** — enter your name → click **Create Room** → note the Room ID.
3. **Window 2** — enter a name → paste the Room ID → click **Join Room**.
4. Both windows share the same YouTube player.
5. Play, pause, seek, or change the video in one — the other follows instantly.

---

## REST API

| Method | Endpoint              | Body            | Response           |
|--------|-----------------------|-----------------|--------------------|
| POST   | `/api/rooms/create`   | `{ videoId? }` | `{ roomId }`       |
| GET    | `/api/rooms/:roomId`  | —               | Room state object  |

---

## WebSocket events

| Event          | Direction       | Payload                                    |
|----------------|-----------------|--------------------------------------------|
| `join_room`    | client → server | `{ roomId, username }`                     |
| `sync_state`   | server → client | `{ videoId, isPlaying, currentTime }`      |
| `play`         | bidirectional   | `{ currentTime }`                          |
| `pause`        | bidirectional   | `{ currentTime }`                          |
| `seek`         | bidirectional   | `{ currentTime }`                          |
| `change_video` | bidirectional   | `{ videoId }`                              |
| `user_joined`  | server → room   | `{ username, userId, participants }`       |
| `user_left`    | server → room   | `{ username, userId, participants }`       |
| `error`        | server → client | `{ message }`                              |

---

## Architecture overview

```
Browser A                    Node.js + Express              Browser B
─────────                    ──────────────────             ─────────
  React                         Socket.IO                    React
    │                               │                          │
    │  POST /api/rooms/create       │                          │
    │─────────────────────────────► │── Room.create() ──► MongoDB
    │◄──────────────── { roomId }── │                          │
    │                               │                          │
    │  WS: join_room                │                          │
    │─────────────────────────────► │                          │
    │◄────────────── sync_state ─── │ Room.findOne()           │
    │                               │                          │
    │                               │◄──── WS: join_room ─────│
    │◄──────────── user_joined ──── │──── user_joined ────────►│
    │                               │                          │
    │── WS: play { currentTime } ──►│ Room.findOneAndUpdate()  │
    │                               │──── play ───────────────►│
    │                    [Browser B calls player.seekTo + playVideo]
```

### Key design decisions

- **MongoDB + Mongoose** — Schema-less flexibility; the `Room` model stores `videoId`, `isPlaying`, and `currentTime`. Mongoose auto-creates the collection on first write.
- **In-memory participants** — A `Map<roomId, Map<socketId, participant>>` avoids a DB round-trip on every socket event. Participants are ephemeral; room state persists.
- **Late-joiner sync** — On `join_room`, the server reads the room from MongoDB and emits `sync_state` only to the new socket so they jump to the exact video position everyone else is at.
- **`isRemoteRef` guard** — A ref flag prevents the YouTube player's own `onStateChange` from re-emitting events that were triggered programmatically by an incoming socket message (echo prevention).
- **Seek detection via polling** — The YouTube IFrame API has no native seek event, so `YouTubePlayer.jsx` polls `getCurrentTime()` every 500 ms and fires `seek` when a time jump > 2.5 s is detected.

---

## Deployment

### Backend → Render / Railway
- Build: `npm install` · Start: `npm start`
- Env vars: `MONGO_URI` (Atlas URI), `CLIENT_URL` (your frontend URL), `PORT`

### Frontend → Vercel / Netlify
- Build: `npm run build` · Publish dir: `dist`
- Env var: `VITE_SERVER_URL` (your backend URL)

**Live URL:** `https://your-app.onrender.com`
