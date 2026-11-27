import { useCallback, useEffect, useRef, useState } from 'react';
import { CinematicBackdrop } from './components/CinematicBackdrop';
import { CelebrationCanvas } from './components/CelebrationCanvas';
import { StageCurtain } from './components/StageCurtain';
import { PastorRemote } from './components/PastorRemote';
import { RemotePairingModal } from './components/RemotePairingModal';
import { soundEngine } from './utils/soundEngine';
import { buildRandomGodlySequence } from './utils/godlyWords';
import {
  detectRemoteTransport,
  getOrCreateRoomId,
  publishCloudMessage,
  subscribeCloudRoom,
} from './utils/remoteBridge';
import './App.css';

const STORAGE_KEY = 'gvc_launch_settings_v1';
const COUNTDOWN_PRESETS = [3, 5, 10, 15, 20, 30];

const DEFAULT_SETTINGS = {
  countdownSeconds: 10,
  websiteUrl: 'https://gracevictorychurch.vercel.app/',
  autoRedirect: true,
  redirectDelay: 8,
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      countdownSeconds: Math.min(120, Math.max(1, Number(parsed.countdownSeconds) || 10)),
      websiteUrl:
        typeof parsed.websiteUrl === 'string' && parsed.websiteUrl.trim()
          ? parsed.websiteUrl.trim()
          : DEFAULT_SETTINGS.websiteUrl,
      autoRedirect:
        typeof parsed.autoRedirect === 'boolean' ? parsed.autoRedirect : true,
      redirectDelay: Math.min(30, Math.max(2, Number(parsed.redirectDelay) || 7)),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function normalizeUrl(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return DEFAULT_SETTINGS.websiteUrl;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function RoyalWebsiteCrest() {
  return (
    <div className="royal-crest" aria-hidden="true">
      <div className="crest-halo" />
      <div className="crest-ring outer" />
      <div className="crest-ring inner" />
      <svg className="crest-svg" viewBox="0 0 80 80" fill="none">
        <defs>
          <linearGradient id="crestGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#d99b26" />
          </linearGradient>
        </defs>
        {/* Celestial Globe Meridians */}
        <circle cx="40" cy="40" r="28" stroke="url(#crestGold)" strokeWidth="1.4" opacity="0.7" />
        <ellipse cx="40" cy="40" rx="14" ry="28" stroke="#7dd3fc" strokeWidth="1" opacity="0.55" />
        <ellipse cx="40" cy="40" rx="28" ry="11" stroke="#7dd3fc" strokeWidth="1" opacity="0.45" />
        {/* Radiant Sacred Cross at Center */}
        <path
          d="M40 16V64M26 32H54"
          stroke="url(#crestGold)"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <circle cx="40" cy="32" r="3.2" fill="#ffffff" />
      </svg>
    </div>
  );
}

function ProjectorApp() {
  const [settings, setSettings] = useState(loadSettings);
  const [draftSettings, setDraftSettings] = useState(settings);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'intro' | 'countdown' | 'behold' | 'burst' | 'nameReveal' | 'revealed'
  const [secondsLeft, setSecondsLeft] = useState(settings.countdownSeconds);
  const [godlySequence, setGodlySequence] = useState([]);
  const [redirectLeft, setRedirectLeft] = useState(settings.redirectDelay);
  const [redirectPaused, setRedirectPaused] = useState(false);
  const [screenOpened, setScreenOpened] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [remoteModalOpen, setRemoteModalOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [remoteCount, setRemoteCount] = useState(0);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [customAudioName, setCustomAudioName] = useState('');
  const [roomId] = useState(getOrCreateRoomId);
  const remoteModeRef = useRef('local');
  const latestStateRef = useRef({ phase: 'idle', secondsLeft: settings.countdownSeconds });

  const introTimeoutRef = useRef(null);
  const countdownTimerRef = useRef(null);
  const beholdTimeoutRef = useRef(null);
  const burstTimeoutRef = useRef(null);
  const nameRevealTimeoutRef = useRef(null);
  const screenOpenTimeoutRef = useRef(null);
  const redirectTimerRef = useRef(null);
  const startLaunchRef = useRef(null);
  const resetLaunchRef = useRef(null);

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    soundEngine.preloadFireworks();
    return () => {
      clearTimeout(introTimeoutRef.current);
      clearInterval(countdownTimerRef.current);
      clearTimeout(beholdTimeoutRef.current);
      clearTimeout(burstTimeoutRef.current);
      clearTimeout(nameRevealTimeoutRef.current);
      clearTimeout(screenOpenTimeoutRef.current);
      clearInterval(redirectTimerRef.current);
      soundEngine.stopFireworks();
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if browser blocks fullscreen
    }
  }, []);

  const openWebsiteNow = useCallback(() => {
    window.location.href = normalizeUrl(settings.websiteUrl);
  }, [settings.websiteUrl]);

  const resetLaunch = useCallback(() => {
    clearTimeout(introTimeoutRef.current);
    clearInterval(countdownTimerRef.current);
    clearTimeout(beholdTimeoutRef.current);
    clearTimeout(burstTimeoutRef.current);
    clearTimeout(nameRevealTimeoutRef.current);
    clearTimeout(screenOpenTimeoutRef.current);
    clearInterval(redirectTimerRef.current);
    soundEngine.stopFireworks();
    setPhase('idle');
    setScreenOpened(false);
    setSecondsLeft(settings.countdownSeconds);
    setRedirectLeft(settings.redirectDelay);
    setRedirectPaused(false);
  }, [settings.countdownSeconds, settings.redirectDelay]);

  const startLaunchSequence = useCallback(() => {
    if (phase !== 'idle') return;
    setSettingsOpen(false);
    setRemoteModalOpen(false);
    setControlsOpen(false);
    clearTimeout(introTimeoutRef.current);
    clearInterval(countdownTimerRef.current);
    clearTimeout(beholdTimeoutRef.current);
    clearTimeout(burstTimeoutRef.current);
    clearTimeout(nameRevealTimeoutRef.current);
    clearTimeout(screenOpenTimeoutRef.current);
    clearInterval(redirectTimerRef.current);

    const total = Math.max(1, Number(settings.countdownSeconds) || 10);
    setGodlySequence(buildRandomGodlySequence(total));
    setSecondsLeft(total);
    setScreenOpened(false);

    // 0. Show bold "COUNTDOWN STARTS" intro first before 10, 9, 8... begins!
    setPhase('intro');
    soundEngine.playLaunchStart();

    introTimeoutRef.current = setTimeout(() => {
      setPhase('countdown');
      soundEngine.playCountdownTick(total);

      let remaining = total;
      countdownTimerRef.current = setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
          setSecondsLeft(remaining);
          soundEngine.playCountdownTick(remaining);
        } else {
          clearInterval(countdownTimerRef.current);
          setSecondsLeft(0);

          // 1. Bold motivational "BEHOLD THE NEW BEGINNING!" moment after 3, 2, 1!
          setPhase('behold');
          soundEngine.playBeholdSwell();

          beholdTimeoutRef.current = setTimeout(() => {
            setPhase('burst');
            soundEngine.playGrandReveal();

            // 2. After golden flash, reveal Launch Name & Website URL while real crackers burst!
            burstTimeoutRef.current = setTimeout(() => {
              setPhase('nameReveal');

              // 3. Then slowly part the royal velvet curtains (6.5s) to unveil the live website!
              nameRevealTimeoutRef.current = setTimeout(() => {
                soundEngine.setFireworksVolume(0.78);
                setRedirectLeft(settings.redirectDelay);
                setRedirectPaused(false);
                setPhase('revealed');

                // 4. Start auto-redirect countdown only after the slow 6.5s curtain opening finishes
                screenOpenTimeoutRef.current = setTimeout(() => {
                  setScreenOpened(true);
                }, 6500);
              }, 3500);
            }, 480);
          }, 5200);
        }
      }, 1000);
    }, 1850);
  }, [phase, settings.countdownSeconds, settings.redirectDelay]);

  // Keep refs fresh for SSE remote trigger handler
  useEffect(() => {
    startLaunchRef.current = startLaunchSequence;
    resetLaunchRef.current = resetLaunch;
  }, [startLaunchSequence, resetLaunch]);

  // Auto-unlock laptop speaker audio on first click/tap/key so remote Wi-Fi triggers always have sound!
  const handleUnlockAudio = useCallback(() => {
    soundEngine.unlockAudio();
    setAudioUnlocked(true);
  }, []);

  useEffect(() => {
    const unlockOnce = () => {
      soundEngine.unlockAudio();
      setAudioUnlocked(true);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Keep latest state ref for replying to Pastor Remote cloud handshakes
  useEffect(() => {
    latestStateRef.current = { phase, secondsLeft };
  }, [phase, secondsLeft]);

  // Connect to Pastor Remote channel (Local Wi-Fi SSE on dev/preview, Cloud ntfy.sh SSE on live Vercel!)
  useEffect(() => {
    let es = null;
    let reconnectTimer = null;
    let active = true;

    const startLocal = () => {
      if (!active) return;
      remoteModeRef.current = 'local';
      es = new EventSource('/api/remote/events?role=projector');

      es.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'connected' || msg.type === 'presence') {
            setRemoteCount(msg.remoteCount || 0);
          } else if (msg.type === 'trigger') {
            if (msg.action === 'launch') {
              startLaunchRef.current?.();
            } else if (msg.action === 'reset') {
              resetLaunchRef.current?.();
            }
          }
        } catch {
          // Ignore malformed event
        }
      };

      es.onerror = () => {
        es?.close();
        reconnectTimer = setTimeout(startLocal, 2000);
      };
    };

    const startCloud = () => {
      if (!active) return;
      remoteModeRef.current = 'cloud';
      es = subscribeCloudRoom(
        roomId,
        (msg) => {
          if (msg.from !== 'remote') return;
          setRemoteCount((c) => Math.max(1, c));

          if (msg.type === 'hello' || msg.type === 'ping') {
            publishCloudMessage(roomId, {
              from: 'projector',
              type: 'hello',
              ...latestStateRef.current,
              ts: Date.now(),
            }).catch(() => {});
          } else if (msg.type === 'trigger') {
            if (msg.action === 'launch') {
              startLaunchRef.current?.();
            } else if (msg.action === 'reset') {
              resetLaunchRef.current?.();
            }
          }
        },
        () => {
          publishCloudMessage(roomId, {
            from: 'projector',
            type: 'hello',
            ...latestStateRef.current,
            ts: Date.now(),
          }).catch(() => {});
        },
        () => {
          es?.close();
          reconnectTimer = setTimeout(startCloud, 2200);
        }
      );
    };

    detectRemoteTransport().then(({ mode }) => {
      if (!active) return;
      if (mode === 'local') {
        startLocal();
      } else {
        startCloud();
      }
    });

    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      if (es) es.close();
    };
  }, [roomId]);

  // Broadcast live projector phase & countdown to Pastor's phone remote
  useEffect(() => {
    if (remoteModeRef.current === 'cloud') {
      publishCloudMessage(roomId, {
        from: 'projector',
        type: 'status',
        phase,
        secondsLeft,
        ts: Date.now(),
      }).catch(() => {});
    } else {
      fetch('/api/remote/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phase, secondsLeft }),
      }).catch(() => {});
    }
  }, [phase, secondsLeft, roomId]);

  useEffect(() => {
    if (phase !== 'revealed' || !screenOpened || !settings.autoRedirect || redirectPaused) {
      clearInterval(redirectTimerRef.current);
      return;
    }

    redirectTimerRef.current = setInterval(() => {
      setRedirectLeft((prev) => {
        if (prev <= 1) {
          clearInterval(redirectTimerRef.current);
          openWebsiteNow();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(redirectTimerRef.current);
  }, [phase, screenOpened, settings.autoRedirect, redirectPaused, openWebsiteNow]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (settingsOpen || remoteModalOpen) {
        if (e.key === 'Escape') {
          setSettingsOpen(false);
          setRemoteModalOpen(false);
        }
        return;
      }
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if ((e.code === 'Space' || e.key === 'Enter') && phase === 'idle') {
        e.preventDefault();
        startLaunchSequence();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setMuted((prev) => !prev);
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setDraftSettings(settings);
        setSettingsOpen(true);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setRemoteModalOpen(true);
      } else if (e.key === 'Escape' && phase !== 'idle') {
        resetLaunch();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, settingsOpen, remoteModalOpen, settings, startLaunchSequence, toggleFullscreen, resetLaunch]);

  const openSettings = () => {
    setDraftSettings(settings);
    setSettingsOpen(true);
  };

  const saveSettings = (e) => {
    e.preventDefault();
    const cleaned = {
      countdownSeconds: Math.min(120, Math.max(1, Number(draftSettings.countdownSeconds) || 10)),
      websiteUrl: normalizeUrl(draftSettings.websiteUrl),
      autoRedirect: Boolean(draftSettings.autoRedirect),
      redirectDelay: Math.min(30, Math.max(2, Number(draftSettings.redirectDelay) || 7)),
    };
    setSettings(cleaned);
    setSecondsLeft(cleaned.countdownSeconds);
    setRedirectLeft(cleaned.redirectDelay);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    } catch {
      // Ignore storage errors
    }
    setSettingsOpen(false);
  };

  const fullUrl = normalizeUrl(settings.websiteUrl);
  const currentWordIndex = Math.max(
    0,
    Math.min(godlySequence.length - 1, settings.countdownSeconds - secondsLeft)
  );
  const currentGodlyWord = godlySequence[currentWordIndex] || 'All Glory To God';

  const ringRadius = 152;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progressRatio = Math.max(0, secondsLeft / Math.max(1, settings.countdownSeconds));
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  return (
    <main className="launch-stage">
      {/* 3D Warp-Speed Starfield + Digital Globe + Spotlights */}
      <CinematicBackdrop
        phase={phase}
        secondsLeft={secondsLeft}
        totalSeconds={settings.countdownSeconds}
        pulseKey={secondsLeft}
      />

      {/* Preload ACTUAL Live Website behind curtains during nameReveal, then unveil fullscreen! */}
      {(phase === 'nameReveal' || phase === 'revealed') && (
        <div
          className={`live-website-layer ${phase === 'revealed' ? 'unveiled' : 'preloading'}`}
        >
          <iframe
            src={fullUrl}
            title="Grace Victory Church Official Website"
            className="live-website-iframe"
            allow="autoplay; fullscreen; picture-in-picture"
          />
        </div>
      )}

      {/* Realistic Velvet Stage Curtains: Closed during nameReveal (with Launch Name on the curtains), then parting WITH the name! */}
      {(phase === 'nameReveal' || phase === 'revealed') && (
        <StageCurtain opening={phase === 'revealed'} websiteUrl={fullUrl} />
      )}

      {/* Fireworks Celebration Layer — keeps bursting continuously all the way until direct redirect! */}
      <CelebrationCanvas
        active={phase === 'burst' || phase === 'nameReveal' || phase === 'revealed'}
        intensity={phase === 'revealed' ? 'celebrate' : 'grand'}
      />

      {/* Supernova Light Flash at Zero */}
      {phase === 'burst' && <div className="reveal-flash-overlay" aria-hidden="true" />}

      {/* Illuminated Royal Broadcast Corner Frame (hidden once live site opens) */}
      {phase !== 'revealed' && (
        <div className="stage-frame-corners" aria-hidden="true">
          <span className="frame-corner tl" />
          <span className="frame-corner tr" />
          <span className="frame-corner bl" />
          <span className="frame-corner br" />
        </div>
      )}

      {/* Top-Left Broadcast Status Pill (hidden once live site is unveiled so it doesn't cover navbar) */}
      {phase !== 'revealed' && (
        <div className="broadcast-status-pill" aria-live="polite">
          <span
            className={`status-dot ${
              phase === 'countdown'
                ? 'deploying'
                : phase === 'nameReveal' || phase === 'burst'
                  ? 'live'
                  : ''
            }`}
          />
          <span>
            {phase === 'idle' && 'Website Launch Standby'}
            {phase === 'intro' && 'Initiating Launch Sequence'}
            {phase === 'countdown' && 'Deploying Website Worldwide'}
            {phase === 'behold' && 'Behold The New Beginning'}
            {(phase === 'burst' || phase === 'nameReveal') && 'Grand Website Unveiling'}
          </span>
        </div>
      )}

      {/* Top-Right Collapsible Projector Control Icon (Small icon by default, expands on click) */}
      <nav
        className={`operator-bar ${controlsOpen || settingsOpen ? 'expanded visible' : 'collapsed'}`}
        aria-label="Projector controls"
      >
        {!controlsOpen ? (
          <button
            type="button"
            className="op-btn icon-only op-trigger"
            onClick={() => setControlsOpen(true)}
            title="Open Projector Controls"
            aria-label="Open projector controls"
            aria-expanded="false"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none" />
              <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
              <circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none" />
            </svg>
          </button>
        ) : (
          <>
            {phase !== 'idle' && (
              <button
                type="button"
                className="op-btn danger"
                onClick={() => {
                  resetLaunch();
                  setControlsOpen(false);
                }}
                title="Reset launch (Esc)"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
                <span className="op-label">Reset</span>
              </button>
            )}

            <button
              type="button"
              className="op-btn icon-only"
              onClick={() => setMuted((m) => !m)}
              title={muted ? 'Unmute Sound (M)' : 'Mute Sound (M)'}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            >
              {muted ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>

            <button
              type="button"
              className="op-btn"
              onClick={() => {
                setRemoteModalOpen(true);
                setControlsOpen(false);
              }}
              title="Pair Pastor's Phone / iPad Remote (R)"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
              </svg>
              <span className="op-label">
                {remoteCount > 0 ? `Remote (${remoteCount})` : 'Remote'}
              </span>
            </button>

            <button
              type="button"
              className="op-btn"
              onClick={() => {
                openSettings();
                setControlsOpen(false);
              }}
              title="Configure Countdown & Website URL (S)"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span className="op-label">Settings</span>
            </button>

            <button
              type="button"
              className="op-btn"
              onClick={() => {
                toggleFullscreen();
                setControlsOpen(false);
              }}
              title="Toggle Projector Fullscreen (F)"
            >
              {isFullscreen ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                </svg>
              )}
              <span className="op-label">{isFullscreen ? 'Exit Full' : 'Projector'}</span>
            </button>

            <button
              type="button"
              className="op-btn icon-only"
              onClick={() => setControlsOpen(false)}
              title="Collapse Controls"
              aria-label="Collapse controls"
            >
              ✕
            </button>
          </>
        )}
      </nav>

      {/* Main Single-Page Stage */}
      <section className={`stage-content ${phase === 'revealed' ? 'stage-passthrough' : ''}`}>
        {/* STAGE 1: STANDBY — Website Launch Console (Website URL kept secret until reveal!) */}
        {phase === 'idle' && (
          <div className="standby-hero">
            <RoyalWebsiteCrest />

            <div className="mystery-launch-pill">
              <span className="status-dot" />
              <span>Official Digital Unveiling</span>
            </div>

            <h1 className="church-brand-title shimmer-gold">Grace Victory Church</h1>

            <div className="website-launch-headline">
              <span className="headline-bar" aria-hidden="true" />
              <span className="headline-text">Official Website Launch</span>
              <span className="headline-bar right" aria-hidden="true" />
            </div>

            <p className="hero-lead">
              Taking the message of Grace Victory Church to the world online.
              Press the button below to begin the live countdown and unveil our brand new website.
            </p>

            <div className="launch-core-zone">
              <div className="launch-btn-shell rotating-border">
                <span className="launch-ripple" aria-hidden="true" />
                <span className="launch-ripple second" aria-hidden="true" />
                <button
                  type="button"
                  className="pastor-launch-btn"
                  onClick={startLaunchSequence}
                >
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                  Launch Website
                </button>
              </div>
              <div className="launch-floor-glow" aria-hidden="true" />

              <button
                type="button"
                className="launch-sub-hint"
                onClick={openSettings}
              >
                <span>{settings.countdownSeconds}-Second Countdown</span>
                <span>•</span>
                <span>Click to customize seconds</span>
              </button>
            </div>

            <div className="website-pillars" aria-label="New website highlights">
              <div className="pillar-chip">
                <span className="pillar-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                </span>
                Global Online Access
              </div>
              <div className="pillar-chip">
                <span className="pillar-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                </span>
                Live Sermons &amp; Media
              </div>
              <div className="pillar-chip">
                <span className="pillar-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </span>
                Prayer &amp; Community
              </div>
              <div className="pillar-chip">
                <span className="pillar-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </span>
                Events &amp; Ministries
              </div>
            </div>
          </div>
        )}

        {/* STAGE 1.5: DRAMATIC "COUNTDOWN STARTS" INTRO BEFORE NUMBERS BEGIN */}
        {phase === 'intro' && (
          <div className="intro-stage">
            <div className="intro-eyebrow">✦ Grace Victory Church ✦</div>
            <h1 className="intro-title">Countdown Starts</h1>
            <div className="behold-divider" aria-hidden="true">
              <span className="headline-bar" />
              <span className="godly-sparkle">✦</span>
              <span className="headline-bar right" />
            </div>
          </div>
        )}

        {/* STAGE 2: HYPER-SPEED ANIMATED COUNTDOWN WITH RANDOM GODLY WORD PER SECOND */}
        {phase === 'countdown' && (
          <div className="countdown-stage">
            <h1 className="church-brand-title compact">Grace Victory Church</h1>
            <div className="countdown-sub-brand">Preparing For Grand Unveiling</div>

            <div className="countdown-ring-container">
              <div className="hud-orbit-outer" aria-hidden="true" />
              <div className="hud-orbit-inner" aria-hidden="true" />
              <div key={`wave-${secondsLeft}`} className="countdown-shockwave" aria-hidden="true" />

              <svg className="countdown-ring-svg" viewBox="0 0 340 340">
                <defs>
                  <linearGradient id="launchRingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="50%" stopColor="#fde68a" />
                    <stop offset="100%" stopColor="#e5a93c" />
                  </linearGradient>
                </defs>
                <circle className="ring-track" cx="170" cy="170" r={ringRadius} />
                <circle
                  className="ring-progress"
                  cx="170"
                  cy="170"
                  r={ringRadius}
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>

              <div
                key={`num-${secondsLeft}`}
                className={`countdown-number ${secondsLeft <= 3 ? 'final-three' : ''}`}
              >
                {secondsLeft}
              </div>
            </div>

            <div key={`godly-${secondsLeft}`} className="godly-word-banner">
              <span className="godly-sparkle" aria-hidden="true">✦</span>
              <span className="godly-word-text">&ldquo;{currentGodlyWord}&rdquo;</span>
              <span className="godly-sparkle" aria-hidden="true">✦</span>
            </div>
          </div>
        )}

        {/* STAGE 2.5: DRAMATIC "BEHOLD THE NEW BEGINNING!" MOMENT AFTER 3, 2, 1 */}
        {phase === 'behold' && (
          <div className="behold-stage">
            <div className="behold-aura" aria-hidden="true" />
            <div className="behold-eyebrow">✦ Isaiah 43:19 ✦</div>
            <h1 className="behold-title">Behold The New Beginning!</h1>
            <div className="behold-divider" aria-hidden="true">
              <span className="headline-bar" />
              <span className="godly-sparkle">✦</span>
              <span className="headline-bar right" />
            </div>
          </div>
        )}

        {/* STAGE 3: Launch name is rendered directly on StageCurtain so it parts realistically WITH the curtains! */}

        {/* STAGE 4: DISCREET FLOATING BOTTOM LAUNCH BAR OVER THE UNVEILED LIVE WEBSITE */}
        {phase === 'revealed' && (
          <div className="live-floating-dock" role="region" aria-label="Live website launch controls">
            <span className="dock-live-badge">
              <span className="status-dot live" />
              LIVE
            </span>

            {settings.autoRedirect && (
              <span className="dock-redirect-info">
                {!screenOpened ? (
                  'Unveiling website...'
                ) : redirectPaused ? (
                  'Redirect paused'
                ) : (
                  <>
                    Direct redirect in <strong>{redirectLeft}s</strong>
                  </>
                )}
              </span>
            )}

            <button type="button" className="dock-btn primary" onClick={openWebsiteNow}>
              Open Directly ↗
            </button>

            {settings.autoRedirect && (
              <button
                type="button"
                className="dock-btn"
                onClick={() => setRedirectPaused((p) => !p)}
              >
                {redirectPaused ? 'Resume' : 'Pause'}
              </button>
            )}

            <button type="button" className="dock-btn" onClick={resetLaunch}>
              Replay
            </button>
          </div>
        )}
      </section>

      {/* Launch Configuration Modal */}
      {settingsOpen && (
        <div
          className="settings-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Website launch settings"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <form className="settings-modal" onSubmit={saveSettings}>
            <div className="settings-header">
              <h2>Website Launch Control Settings</h2>
              <button
                type="button"
                className="op-btn icon-only"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
              >
                ✕
              </button>
            </div>

            <div className="settings-group">
              <label className="settings-label" htmlFor="countdown-seconds-input">
                Countdown Duration (Seconds)
              </label>
              <div className="preset-chips">
                {COUNTDOWN_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={`preset-chip ${Number(draftSettings.countdownSeconds) === sec ? 'active' : ''}`}
                    onClick={() =>
                      setDraftSettings((prev) => ({ ...prev, countdownSeconds: sec }))
                    }
                  >
                    {sec}s
                  </button>
                ))}
              </div>
              <input
                id="countdown-seconds-input"
                type="number"
                min={1}
                max={120}
                className="settings-input"
                value={draftSettings.countdownSeconds}
                onChange={(e) =>
                  setDraftSettings((prev) => ({
                    ...prev,
                    countdownSeconds: e.target.value,
                  }))
                }
              />
              <span className="settings-hint">
                Choose any countdown duration from 1 to 120 seconds (default: 10s).
              </span>
            </div>

            <div className="settings-group">
              <label className="settings-label" htmlFor="church-url-input">
                Grace Victory Church Website URL
              </label>
              <input
                id="church-url-input"
                type="text"
                className="settings-input"
                placeholder="https://gracevictorychurch.vercel.app/"
                value={draftSettings.websiteUrl}
                onChange={(e) =>
                  setDraftSettings((prev) => ({
                    ...prev,
                    websiteUrl: e.target.value,
                  }))
                }
              />
              <span className="settings-hint">
                Displayed in the live browser reveal &amp; used for automatic redirection.
              </span>
            </div>

            <div className="settings-group">
              <div className="settings-row">
                <span className="settings-label" style={{ marginBottom: 0 }}>
                  Auto-Redirect After Reveal
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draftSettings.autoRedirect}
                  className={`toggle-switch ${draftSettings.autoRedirect ? 'on' : ''}`}
                  onClick={() =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      autoRedirect: !prev.autoRedirect,
                    }))
                  }
                >
                  <span className="toggle-knob" />
                </button>
              </div>
            </div>

            {draftSettings.autoRedirect && (
              <div className="settings-group">
                <label className="settings-label" htmlFor="redirect-delay-input">
                  Celebration Hold Time Before Redirect (Seconds)
                </label>
                <input
                  id="redirect-delay-input"
                  type="number"
                  min={2}
                  max={30}
                  className="settings-input"
                  value={draftSettings.redirectDelay}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      redirectDelay: e.target.value,
                    }))
                  }
                />
              </div>
            )}

            <div className="settings-group">
              <label className="settings-label" htmlFor="custom-fireworks-audio">
                Real Fireworks Audio (Built-in Real Recording or Custom MP3)
              </label>
              <input
                id="custom-fireworks-audio"
                type="file"
                accept="audio/*"
                className="settings-input"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    soundEngine.setCustomFireworksFile(file);
                    setCustomAudioName(file.name);
                  }
                }}
              />
              <span className="settings-hint">
                {customAudioName
                  ? `Using custom audio: ${customAudioName}`
                  : 'Default: Real recorded fireworks audio (fireworks.ogg). Upload any MP3/WAV to override.'}
              </span>
            </div>

            <div className="settings-footer">
              <button
                type="button"
                className="secondary-action-btn"
                onClick={() => soundEngine.testFireworksPreview()}
              >
                Test Fireworks Sound
              </button>
              <button type="submit" className="visit-now-btn">
                Save Settings
              </button>
            </div>

            <p className="shortcuts-note">
              Shortcuts: <kbd>Space</kbd> Launch · <kbd>F</kbd> Projector Fullscreen · <kbd>M</kbd> Mute · <kbd>S</kbd> Settings
            </p>
          </form>
        </div>
      )}
      {/* Pastor Wireless Remote Pairing Modal (QR Code + Live Status) */}
      <RemotePairingModal
        open={remoteModalOpen}
        onClose={() => setRemoteModalOpen(false)}
        remoteCount={remoteCount}
        audioUnlocked={audioUnlocked}
        onUnlockAudio={handleUnlockAudio}
        roomId={roomId}
      />
    </main>
  );
}

export default function App() {
  const isRemoteMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'remote';

  if (isRemoteMode) {
    return <PastorRemote />;
  }

  return <ProjectorApp />;
}
