import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import socket from '../socket/socket.js';
import YouTubePlayer from '../components/YouTubePlayer.jsx';

export default function WatchRoom() {
  const { roomId }  = useParams();
  const location    = useLocation();
  const navigate    = useNavigate();
  const username    = location.state?.username;

  useEffect(() => { if (!username) navigate('/'); }, [username, navigate]);

  const [participants,  setParticipants]  = useState([]);
  const [videoId,       setVideoId]       = useState('dQw4w9WgXcQ');
  const [externalEvent, setExternalEvent] = useState(null);
  const [connected,     setConnected]     = useState(false);
  const [isHost,        setIsHost]        = useState(false);
  const [videoInput,    setVideoInput]    = useState('');
  const [copied,        setCopied]        = useState(false);
  const [videoError,    setVideoError]    = useState('');
  const [messages,      setMessages]      = useState([]);
  const [chatInput,     setChatInput]     = useState('');

  const eventCounter  = useRef(0);
  const chatBottomRef = useRef(null);
  const makeEvent = (obj) => ({ ...obj, _seq: ++eventCounter.current });

  // ── Auto-scroll chat ──────────────────────────────────────────────────────
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Socket lifecycle ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!username) return;

    socket.connect();

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join_room', { roomId, username });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('sync_state', ({ videoId: vId, isPlaying, currentTime, isHost: host }) => {
      setIsHost(host);
      setVideoId(vId);
      setExternalEvent(makeEvent({ type: 'sync', videoId: vId, isPlaying, currentTime }));
    });

    socket.on('play',  ({ currentTime }) =>
      setExternalEvent(makeEvent({ type: 'play', currentTime })));

    socket.on('pause', ({ currentTime }) =>
      setExternalEvent(makeEvent({ type: 'pause', currentTime })));

    socket.on('seek', ({ currentTime }) =>
      setExternalEvent(makeEvent({ type: 'seek', currentTime })));

    socket.on('change_video', ({ videoId: newId }) => {
      setVideoId(newId);
      setExternalEvent(makeEvent({ type: 'change_video', videoId: newId }));
    });

    socket.on('new_message', (msg) => {
      setMessages(prev => [...prev, msg]);
    });

    socket.on('user_joined', ({ participants: p }) => setParticipants(p));
    socket.on('user_left',   ({ participants: p }) => setParticipants(p));

    socket.on('promoted_to_host', () => setIsHost(true));

    socket.on('error', ({ message }) => {
      if (message.includes('video') || message.includes('host') || message.includes('Invalid')) {
        setVideoError(message);
        setTimeout(() => setVideoError(''), 4000);
      } else {
        alert(`Error: ${message}`);
        navigate('/');
      }
    });

    return () => { socket.disconnect(); socket.off(); };
  }, [username, roomId]); // eslint-disable-line

  // ── Playback callbacks ────────────────────────────────────────────────────
  const handlePlay  = useCallback((t) => socket.emit('play',  { currentTime: t }), []);
  const handlePause = useCallback((t) => socket.emit('pause', { currentTime: t }), []);
  const handleSeek  = useCallback((t) => socket.emit('seek',  { currentTime: t }), []);

  // ── Extract YouTube video ID ──────────────────────────────────────────────
  const extractVideoId = (raw) => {
    raw = raw.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
    try {
      const url = new URL(raw);
      if (url.hostname.includes('youtube.com')) {
        const v = url.searchParams.get('v');
        if (v) return v;
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts[0] === 'shorts' && parts[1]) return parts[1];
      }
      if (url.hostname === 'youtu.be') return url.pathname.slice(1).split('?')[0];
    } catch { /* not a URL */ }
    return null;
  };

  const handleChangeVideo = () => {
    setVideoError('');
    const id = extractVideoId(videoInput);
    if (!id) {
      setVideoError('Invalid YouTube URL or ID. Example: https://youtube.com/watch?v=dQw4w9WgXcQ');
      return;
    }
    socket.emit('change_video', { videoId: id });
    setVideoInput('');
  };

  // ── Chat ──────────────────────────────────────────────────────────────────
  const handleSendMessage = () => {
    if (!chatInput.trim()) return;
    socket.emit('send_message', { message: chatInput.trim() });
    setChatInput('');
  };

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (!username) return null;

  return (
    <div className="room-wrapper">

      <header className="topbar">
        <div className="topbar-left">
          <span className="logo">🎬</span>
          <span className="site-name">Watch Party</span>
        </div>
        <div className="topbar-right">
          <div className="room-chip">
            <span className="chip-label">Room ID:</span>
            <code className="chip-code">{roomId}</code>
            <button className="btn-icon" onClick={copyRoomId} title="Copy room ID">
              {copied ? '✓' : '⎘'}
            </button>
          </div>
          <span className={`status ${connected ? 'status-live' : 'status-off'}`}>
            {connected ? '● Live' : '● Reconnecting…'}
          </span>
        </div>
      </header>

      <div className="room-body">
        <main className="player-col">
          <div className="player-shell">
            <YouTubePlayer
              videoId={videoId}
              externalEvent={externalEvent}
              onPlay={handlePlay}
              onPause={handlePause}
              onSeek={handleSeek}
            />
          </div>

          {isHost && (
            <div className="video-bar-wrapper">
              <div className="video-bar">
                <input
                  className="input input-dark"
                  placeholder="Paste a YouTube URL or Video ID…"
                  value={videoInput}
                  onChange={e => { setVideoInput(e.target.value); setVideoError(''); }}
                  onKeyDown={e => e.key === 'Enter' && handleChangeVideo()}
                />
                <button className="btn btn-accent" onClick={handleChangeVideo}>
                  Change Video
                </button>
              </div>
              {videoError && <p className="video-error">{videoError}</p>}
            </div>
          )}
        </main>

        <aside className="sidebar">
          {/* Participants */}
          <div className="sidebar-panel">
            <h3 className="sidebar-heading">
              Participants
              <span className="badge">{participants.length}</span>
            </h3>
            <ul className="p-list">
              {participants.length === 0 && <li className="p-empty">Connecting…</li>}
              {participants.map(p => (
                <li key={p.socketId} className="p-item">
                  <div className="p-avatar">{p.username.charAt(0).toUpperCase()}</div>
                  <span className="p-name">{p.username}</span>
                  <div className="p-tags">
                    {p.username === username && <span className="you-tag">you</span>}
                    {p.isHost && <span className="host-tag">host</span>}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Chat */}
          <div className="chat-panel">
            <h3 className="sidebar-heading">Chat</h3>

            <div className="chat-messages">
              {messages.length === 0 && (
                <p className="chat-empty">No messages yet. Say hi 👋</p>
              )}
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`chat-msg ${msg.username === username ? 'chat-msg-mine' : ''}`}
                >
                  <span className="chat-author">{msg.username}</span>
                  <div className="chat-bubble">{msg.message}</div>
                  <span className="chat-time">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
              <div ref={chatBottomRef} />
            </div>

            <div className="chat-input-row">
              <input
                className="input input-dark chat-input"
                placeholder="Type a message…"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                maxLength={300}
              />
              <button className="btn btn-primary chat-send" onClick={handleSendMessage}>
                ↑
              </button>
            </div>
          </div>

          {!isHost && (
            <div className="sidebar-panel">
              <p className="viewer-note">👑 Only the host can change the video.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}