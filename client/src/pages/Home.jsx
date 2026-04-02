import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const API = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export default function Home() {
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  const validate = () => {
    if (!username.trim()) { setError('Please enter your name.'); return false; }
    setError('');
    return true;
  };

  const handleCreate = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const res  = await fetch(`${API}/api/rooms/create`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create room');
      navigate(`/room/${data.roomId}`, { state: { username: username.trim() } });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!validate()) return;
    if (!joinCode.trim()) { setError('Please enter a Room ID.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/rooms/${joinCode.trim()}`);
      if (!res.ok) { setError('Room not found. Check the Room ID.'); return; }
      navigate(`/room/${joinCode.trim()}`, { state: { username: username.trim() } });
    } catch {
      setError('Cannot reach server. Is it running?');
    } finally {
      setLoading(false);
    }
  };

  const onKey = (e, fn) => { if (e.key === 'Enter') fn(); };

  return (
    <div className="home-wrapper">
      <div className="home-card">
        <div className="home-header">
          <span className="home-logo">🎬</span>
          <h1 className="home-title">Watch Party</h1>
          <p className="home-sub">Watch YouTube videos in perfect sync with friends</p>
        </div>

        <div className="field">
          <label className="label">Your name</label>
          <input
            className="input"
            placeholder="e.g. Alex"
            value={username}
            onChange={e => setUsername(e.target.value)}
            onKeyDown={e => onKey(e, handleCreate)}
            maxLength={30}
          />
        </div>

        {error && <p className="error">{error}</p>}

        <div className="home-actions">
          <div className="action-box">
            <h2 className="action-title">Create a room</h2>
            <p className="action-desc">Start a new watch party and share the Room ID with friends.</p>
            <button className="btn btn-primary" onClick={handleCreate} disabled={loading}>
              {loading ? 'Creating…' : '✦ Create Room'}
            </button>
          </div>

          <div className="divider"><span>or</span></div>

          <div className="action-box">
            <h2 className="action-title">Join a room</h2>
            <p className="action-desc">Enter an existing Room ID to watch together.</p>
            <input
              className="input"
              placeholder="Paste Room ID here"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value)}
              onKeyDown={e => onKey(e, handleJoin)}
              maxLength={8}
            />
            <button className="btn btn-secondary" onClick={handleJoin} disabled={loading}>
              {loading ? 'Joining…' : '→ Join Room'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
