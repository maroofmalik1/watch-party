import { useEffect, useRef, useCallback } from 'react';

// ── YouTube IFrame API global loader ────────────────────────────────────────
let apiState = 'idle';
const waitingCallbacks = [];

const loadYTApi = (cb) => {
  if (apiState === 'ready')   { cb(); return; }
  waitingCallbacks.push(cb);
  if (apiState === 'loading') return;

  apiState = 'loading';
  const tag = document.createElement('script');
  tag.src   = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(tag);

  window.onYouTubeIframeAPIReady = () => {
    apiState = 'ready';
    waitingCallbacks.forEach(fn => fn());
    waitingCallbacks.length = 0;
  };
};

// ── Component ───────────────────────────────────────────────────────────────
export default function YouTubePlayer({ videoId, externalEvent, onPlay, onPause, onSeek }) {
  const containerRef  = useRef(null);
  const playerRef     = useRef(null);
  const readyRef      = useRef(false);

  // true while we are applying a remote command — blocks echo back to server
  const isRemoteRef   = useRef(false);
  const remoteTimerRef = useRef(null);

  const isPlayingRef  = useRef(false);
  const lastTimeRef   = useRef(0);
  const pendingRef    = useRef(null); 
  const pollRef       = useRef(null);

  const onPlayRef  = useRef(onPlay);
  const onPauseRef = useRef(onPause);
  const onSeekRef  = useRef(onSeek);
  useEffect(() => { onPlayRef.current  = onPlay;  }, [onPlay]);
  useEffect(() => { onPauseRef.current = onPause; }, [onPause]);
  useEffect(() => { onSeekRef.current  = onSeek;  }, [onSeek]);

  const setRemote = (duration = 1500) => {
    isRemoteRef.current = true;
    if (remoteTimerRef.current) clearTimeout(remoteTimerRef.current);
    remoteTimerRef.current = setTimeout(() => {
      isRemoteRef.current = false;
    }, duration);
  };

  const applyEventRef = useRef(null);
  applyEventRef.current = (event) => {
    if (!playerRef.current || !readyRef.current) {
      pendingRef.current = event;
      return;
    }

    const p = playerRef.current;

    try {
      switch (event.type) {

        case 'sync': {
          setRemote(2000);
          if (event.isPlaying) {
            p.loadVideoById({ videoId: event.videoId, startSeconds: event.currentTime });
            isPlayingRef.current = true;
          } else {
            p.cueVideoById({ videoId: event.videoId, startSeconds: event.currentTime });
            isPlayingRef.current = false;
          }
          lastTimeRef.current = event.currentTime;
          break;
        }

        case 'play': {
          setRemote(1500);
          p.seekTo(event.currentTime, true);
          p.playVideo();
          lastTimeRef.current  = event.currentTime;
          isPlayingRef.current = true;
          break;
        }

        case 'pause': {
          setRemote(1500);
          p.seekTo(event.currentTime, true);
          p.pauseVideo();
          lastTimeRef.current  = event.currentTime;
          isPlayingRef.current = false;
          break;
        }

        case 'seek': {
          setRemote(1500);
          p.seekTo(event.currentTime, true);
          lastTimeRef.current = event.currentTime;
          break;
        }

        case 'change_video': {
          setRemote(3000);
          p.loadVideoById({ videoId: event.videoId, startSeconds: 0 });
          lastTimeRef.current  = 0;
          isPlayingRef.current = false;
          break;
        }

        default:
          break;
      }
    } catch (e) {
      console.error('[YTPlayer] applyEvent error:', e);
    }
  };

  const handleStateChangeRef = useRef(null);
  handleStateChangeRef.current = (event) => {
    if (isRemoteRef.current) return;
    const YT = window.YT;
    if (!YT || !playerRef.current) return;

    try {
      const t = playerRef.current.getCurrentTime();

      if (event.data === YT.PlayerState.PLAYING && !isPlayingRef.current) {
        isPlayingRef.current = true;
        lastTimeRef.current  = t;
        onPlayRef.current(t);
      } else if (event.data === YT.PlayerState.PAUSED && isPlayingRef.current) {
        isPlayingRef.current = false;
        lastTimeRef.current  = t;
        onPauseRef.current(t);
      } else if (event.data === YT.PlayerState.ENDED) {
        isPlayingRef.current = false;
      }
    } catch { /* ignore */ }
  };

  
  useEffect(() => {
    let destroyed = false;

    loadYTApi(() => {
      if (destroyed || !containerRef.current) return;

      playerRef.current = new window.YT.Player(containerRef.current, {
        height:     '100%',
        width:      '100%',
        videoId,
        playerVars: { autoplay: 0, modestbranding: 1, rel: 0, enablejsapi: 1 },
        events: {
          onReady: () => {
            if (destroyed) return;
            readyRef.current = true;
          
            if (pendingRef.current) {
              applyEventRef.current(pendingRef.current);
              pendingRef.current = null;
            }
          },
          // Wrapper calls the latest handleStateChange via ref
          onStateChange: (e) => handleStateChangeRef.current(e),
        },
      });
    });

    return () => {
      destroyed = true;
      clearInterval(pollRef.current);
      clearTimeout(remoteTimerRef.current);
      try { playerRef.current?.destroy(); } catch { /* ignore */ }
      playerRef.current = null;
      readyRef.current  = false;
    };
  }, []); 

  useEffect(() => {
    if (externalEvent) applyEventRef.current(externalEvent);
  }, [externalEvent]);
  useEffect(() => {
    pollRef.current = setInterval(() => {
      if (!playerRef.current || !readyRef.current || isRemoteRef.current) return;
      const YT = window.YT;
      if (!YT) return;

      try {
        const state = playerRef.current.getPlayerState();
        const now   = playerRef.current.getCurrentTime();

        if (state === YT.PlayerState.PLAYING) {
          const expected = lastTimeRef.current + 0.55;
          if (Math.abs(now - expected) > 2.5) {
            onSeekRef.current(now);
          }
          lastTimeRef.current = now;
        } else if (state === YT.PlayerState.PAUSED) {
          if (Math.abs(now - lastTimeRef.current) > 1.5) {
            onSeekRef.current(now);
            lastTimeRef.current = now;
          }
        }
      } catch { /* player not ready */ }
    }, 500);

    return () => clearInterval(pollRef.current);
  }, []); 

  return (
    <div className="yt-wrapper">
      <div ref={containerRef} className="yt-inner" />
    </div>
  );
}