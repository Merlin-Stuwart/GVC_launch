import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function RemotePairingModal({
  open,
  onClose,
  remoteCount,
  audioUnlocked,
  onUnlockAudio,
}) {
  const [info, setInfo] = useState(null);
  const [selectedIp, setSelectedIp] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;

    fetch('/api/remote/info')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setInfo(data);
        setSelectedIp(data.primaryIp || 'localhost');
      })
      .catch(() => {
        if (!active) return;
        const fallback = `${window.location.origin}/?mode=remote`;
        setInfo({
          ips: [window.location.hostname],
          primaryIp: window.location.hostname,
          port: window.location.port || '5173',
          remoteUrl: fallback,
        });
        setSelectedIp(window.location.hostname);
      });

    return () => {
      active = false;
    };
  }, [open]);

  const activeRemoteUrl = info
    ? `http://${selectedIp || info.primaryIp}:${info.port}/?mode=remote`
    : '';

  useEffect(() => {
    if (!activeRemoteUrl) return;
    let active = true;
    QRCode.toDataURL(activeRemoteUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#050b1f',
        light: '#fffbeb',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeRemoteUrl]);

  if (!open) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(activeRemoteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div
      className="settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Pastor wireless remote setup"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="settings-modal remote-pairing-modal">
        <div className="settings-header">
          <h2>Pastor&apos;s Wireless Remote</h2>
          <button
            type="button"
            className="op-btn icon-only"
            onClick={onClose}
            aria-label="Close remote setup"
          >
            ✕
          </button>
        </div>

        {/* Live Status Row */}
        <div className="pairing-status-row">
          <div className={`pairing-badge ${remoteCount > 0 ? 'ready' : 'waiting'}`}>
            <span className={`status-dot ${remoteCount > 0 ? 'live' : ''}`} />
            {remoteCount > 0
              ? `Pastor Remote Connected (${remoteCount})`
              : 'Waiting For Pastor Phone To Scan'}
          </div>

          <button
            type="button"
            className={`pairing-badge clickable ${audioUnlocked ? 'ready' : 'waiting'}`}
            onClick={onUnlockAudio}
          >
            {audioUnlocked ? '✓ Speaker Audio Ready' : 'Click To Unlock Audio'}
          </button>
        </div>

        {/* Offline Scannable QR Code */}
        <div className="qr-showcase">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="Scan with Pastor's phone" className="qr-image" />
          ) : (
            <div className="qr-placeholder">Generating QR...</div>
          )}
          <p className="qr-caption">
            Scan with Pastor&apos;s Phone or iPad Camera
          </p>
        </div>

        {/* Network Selector (if laptop has multiple Wi-Fi/LAN adapters) */}
        {info && info.ips && info.ips.length > 1 && (
          <div className="settings-group">
            <span className="settings-label">Select Church Wi-Fi / Hotspot IP</span>
            <div className="preset-chips">
              {info.ips.map((ip) => (
                <button
                  key={ip}
                  type="button"
                  className={`preset-chip ${selectedIp === ip ? 'active' : ''}`}
                  onClick={() => setSelectedIp(ip)}
                >
                  {ip}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Direct Link + Copy */}
        <div className="settings-group">
          <span className="settings-label">Remote Link (Same Wi-Fi / Hotspot)</span>
          <div className="copy-url-row">
            <input
              type="text"
              readOnly
              className="settings-input"
              value={activeRemoteUrl}
            />
            <button type="button" className="secondary-action-btn" onClick={copyLink}>
              {copied ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
        </div>

        {/* Stage Checklist */}
        <ol className="stage-checklist">
          <li>Connect Tech Room Laptop &amp; Pastor&apos;s Phone to the <strong>same Wi-Fi or Phone Hotspot</strong>.</li>
          <li>Scan this QR code on Pastor&apos;s Phone/iPad — verify <strong>Connected To Projector</strong> turns green.</li>
          <li>Press <strong>Projector (`F`)</strong> on this laptop. When Pastor taps <strong>LAUNCH</strong> on stage, the show begins instantly!</li>
        </ol>
      </div>
    </div>
  );
}
