import { useEffect, useRef, useState } from 'react';
import {
  detectRemoteTransport,
  publishCloudMessage,
  subscribeCloudRoom,
} from '../utils/remoteBridge';

// Pastor's Stage Wireless Remote Screen (works BOTH on Local Wi-Fi AND Live Vercel HTTPS!)
export function PastorRemote() {
  const [connected, setConnected] = useState(false);
  const [projectorOnline, setProjectorOnline] = useState(false);
  const [liveState, setLiveState] = useState({ phase: 'idle', secondsLeft: 10 });
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');
  const transportRef = useRef({ mode: 'local', roomId: '' });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomId = params.get('room') || '';

    let es = null;
    let reconnectTimer = null;
    let pingTimer = null;
    let active = true;

    const startLocal = () => {
      if (!active) return;
      transportRef.current = { mode: 'local', roomId: '' };
      es = new EventSource('/api/remote/events?role=remote');

      es.onopen = () => setConnected(true);

      es.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'connected' || msg.type === 'presence') {
            setConnected(true);
            setProjectorOnline((msg.projectorCount || 0) > 0);
            if (msg.state) setLiveState(msg.state);
          } else if (msg.type === 'status') {
            setLiveState({
              phase: msg.phase || 'idle',
              secondsLeft: msg.secondsLeft || 0,
            });
          }
        } catch {
          // Ignore malformed event
        }
      };

      es.onerror = () => {
        setConnected(false);
        es?.close();
        reconnectTimer = setTimeout(startLocal, 1800);
      };
    };

    const startCloud = () => {
      if (!active || !roomId) return;
      transportRef.current = { mode: 'cloud', roomId };

      es = subscribeCloudRoom(
        roomId,
        (msg) => {
          if (msg.from === 'projector') {
            setProjectorOnline(true);
            if (msg.type === 'status' || msg.type === 'hello') {
              setLiveState({
                phase: msg.phase || 'idle',
                secondsLeft: msg.secondsLeft || 0,
              });
            }
          }
        },
        () => {
          setConnected(true);
          // Announce Pastor remote joined so projector replies with its live state
          publishCloudMessage(roomId, {
            from: 'remote',
            type: 'hello',
            ts: Date.now(),
          }).catch(() => {});
        },
        () => {
          setConnected(false);
          es?.close();
          reconnectTimer = setTimeout(startCloud, 2000);
        }
      );

      // Periodic presence ping so projector knows remote is alive
      clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        publishCloudMessage(roomId, {
          from: 'remote',
          type: 'ping',
          ts: Date.now(),
        }).catch(() => {});
      }, 12000);
    };

    detectRemoteTransport().then(({ mode }) => {
      if (!active) return;
      if (mode === 'local') {
        startLocal();
      } else if (roomId) {
        startCloud();
      } else {
        setFeedback('Please scan the QR code from the Projector Remote menu.');
      }
    });

    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      clearInterval(pingTimer);
      if (es) es.close();
    };
  }, []);

  const triggerLaunch = async () => {
    if (sending || liveState.phase !== 'idle') return;
    setSending(true);
    setFeedback('');

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([70, 40, 140]);
    }

    try {
      const { mode, roomId } = transportRef.current;
      if (mode === 'cloud' && roomId) {
        const ok = await publishCloudMessage(roomId, {
          from: 'remote',
          type: 'trigger',
          action: 'launch',
          ts: Date.now(),
        });
        setFeedback(ok ? 'Launch signal sent to projector!' : 'Could not send signal. Tap again.');
      } else {
        const res = await fetch('/api/remote/trigger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'launch' }),
        });
        const data = await res.json();
        if (data.ok && data.delivered > 0) {
          setFeedback('Launch signal sent to projector!');
        } else if (data.ok && data.delivered === 0) {
          setFeedback('Signal sent — please check projector screen is open.');
        } else {
          setFeedback('Could not send signal. Tap again.');
        }
      }
    } catch {
      setFeedback('Connection lost. Please tap again.');
    } finally {
      setSending(false);
    }
  };

  const triggerReset = async () => {
    if (!window.confirm('Reset the projector screen back to Standby?')) return;
    try {
      const { mode, roomId } = transportRef.current;
      if (mode === 'cloud' && roomId) {
        await publishCloudMessage(roomId, {
          from: 'remote',
          type: 'trigger',
          action: 'reset',
          ts: Date.now(),
        });
      } else {
        await fetch('/api/remote/trigger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset' }),
        });
      }
      setFeedback('');
    } catch {
      // Ignore
    }
  };

  const isIdle = liveState.phase === 'idle';

  return (
    <main className="pastor-remote-page">
      <div className="remote-bg-glow" aria-hidden="true" />

      {/* Top Live Connection Indicator */}
      <header className="remote-header">
        <div className={`remote-conn-pill ${connected && projectorOnline ? 'online' : 'warn'}`}>
          <span className={`remote-conn-dot ${connected && projectorOnline ? 'online' : 'warn'}`} />
          <span>
            {!connected
              ? 'Connecting To Projector...'
              : projectorOnline
                ? 'Connected To Projector'
                : 'Ready — Waiting For Projector'}
          </span>
        </div>
      </header>

      {/* Main Pastor Launch Console */}
      <section className="remote-center">
        <div className="remote-eyebrow">✦ Pastor&apos;s Stage Remote ✦</div>
        <h1 className="remote-brand">Grace Victory Church</h1>
        <p className="remote-sub">Official Website Launch Control</p>

        {isIdle ? (
          <div className="remote-button-wrap">
            <span className="remote-pulse-ring" aria-hidden="true" />
            <span className="remote-pulse-ring second" aria-hidden="true" />
            <button
              type="button"
              className="remote-big-launch-btn"
              onClick={triggerLaunch}
              disabled={sending}
            >
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <span className="remote-btn-main-text">
                {sending ? 'LAUNCHING...' : 'LAUNCH'}
              </span>
              <span className="remote-btn-sub-text">TAP TO GO LIVE</span>
            </button>
          </div>
        ) : (
          <div className="remote-live-card">
            {liveState.phase === 'intro' && (
              <>
                <div className="remote-live-label">SEQUENCE STARTED</div>
                <div className="remote-live-big">Countdown Starts</div>
              </>
            )}
            {liveState.phase === 'countdown' && (
              <>
                <div className="remote-live-label">COUNTDOWN ON PROJECTOR</div>
                <div className="remote-live-number">{liveState.secondsLeft}</div>
              </>
            )}
            {liveState.phase === 'behold' && (
              <>
                <div className="remote-live-label">ISAIAH 43:19</div>
                <div className="remote-live-big">Behold The New Beginning!</div>
              </>
            )}
            {(liveState.phase === 'burst' || liveState.phase === 'nameReveal') && (
              <>
                <div className="remote-live-label">CELEBRATION ACTIVE</div>
                <div className="remote-live-big">Fireworks &amp; Unveiling!</div>
              </>
            )}
            {liveState.phase === 'revealed' && (
              <>
                <div className="remote-live-label live-green">● OFFICIALLY LIVE</div>
                <div className="remote-live-big">Website Unveiled!</div>
                <p className="remote-live-note">To God be all the glory!</p>
              </>
            )}
          </div>
        )}

        {feedback && <p className="remote-feedback">{feedback}</p>}
      </section>

      {/* Rehearsal Reset Footer */}
      <footer className="remote-footer">
        {!isIdle ? (
          <button type="button" className="remote-reset-link" onClick={triggerReset}>
            Reset Projector For Rehearsal
          </button>
        ) : (
          <p className="remote-tip">Tap the golden button when ready on stage</p>
        )}
      </footer>
    </main>
  );
}
