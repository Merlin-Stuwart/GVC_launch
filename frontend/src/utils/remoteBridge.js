// Unified Real-Time Remote Bridge:
// - Uses local Vite SSE server (/api/remote/*) on local Wi-Fi / hotspot
// - Automatically switches to HTTPS cloud SSE relay (ntfy.sh) when deployed live on Vercel/Netlify!

const ROOM_STORAGE_KEY = 'gvc_remote_room_v1';

export function getOrCreateRoomId() {
  try {
    const existing = sessionStorage.getItem(ROOM_STORAGE_KEY);
    if (existing) return existing;
    const rand = Math.random().toString(36).slice(2, 10);
    const id = `gvc-launch-${rand}`;
    sessionStorage.setItem(ROOM_STORAGE_KEY, id);
    return id;
  } catch {
    return `gvc-launch-${Date.now().toString(36)}`;
  }
}

export async function detectRemoteTransport() {
  try {
    const res = await fetch('/api/remote/info', { cache: 'no-store' });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const info = await res.json();
        if (info && info.remoteUrl) {
          return { mode: 'local', info };
        }
      }
    }
  } catch {
    // Not on local Vite server — fall through to cloud relay
  }
  return { mode: 'cloud', info: null };
}

export async function publishCloudMessage(roomId, payload) {
  const res = await fetch(`https://ntfy.sh/${encodeURIComponent(roomId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(payload),
  });
  return res.ok;
}

export function subscribeCloudRoom(roomId, onMessage, onOpen, onError) {
  const url = `https://ntfy.sh/${encodeURIComponent(roomId)}/sse`;
  const es = new EventSource(url);

  es.onopen = () => {
    onOpen?.();
  };

  es.onmessage = (event) => {
    try {
      const outer = JSON.parse(event.data);
      if (outer && outer.event === 'message' && typeof outer.message === 'string') {
        const inner = JSON.parse(outer.message);
        onMessage?.(inner);
      }
    } catch {
      // Ignore non-JSON keepalives
    }
  };

  es.onerror = () => {
    onError?.();
  };

  return es;
}
