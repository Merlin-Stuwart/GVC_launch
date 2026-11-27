import os from 'node:os';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

function getLocalIPv4Addresses() {
  const nets = os.networkInterfaces();
  const preferred = [];
  const fallback = [];

  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    const isVirtual = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|Docker/i.test(name);
    for (const addr of addrs) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (addr.address.startsWith('169.254.')) continue;
      if (!isVirtual && (addr.address.startsWith('192.168.') || addr.address.startsWith('10.') || addr.address.startsWith('172.'))) {
        preferred.push(addr.address);
      } else {
        fallback.push(addr.address);
      }
    }
  }
  return [...new Set([...preferred, ...fallback])];
}

function attachRemoteMiddleware(middlewares, getPort) {
  const clients = new Set();
  let currentState = { phase: 'idle', secondsLeft: 10 };

  const countByRole = (role) => {
    let n = 0;
    for (const c of clients) {
      if (c.role === role) n += 1;
    }
    return n;
  };

  const broadcast = (eventObj, targetRole = null) => {
    const payload = `data: ${JSON.stringify(eventObj)}\n\n`;
    for (const c of clients) {
      if (targetRole && c.role !== targetRole) continue;
      try {
        c.res.write(payload);
      } catch {
        clients.delete(c);
      }
    }
  };

  const broadcastPresence = () => {
    broadcast({
      type: 'presence',
      projectorCount: countByRole('projector'),
      remoteCount: countByRole('remote'),
      state: currentState,
    });
  };

  // Heartbeat keeps iOS/Android mobile Wi-Fi SSE connections alive reliably
  const heartbeat = setInterval(() => {
    for (const c of clients) {
      try {
        c.res.write(': ping\n\n');
      } catch {
        clients.delete(c);
      }
    }
  }, 15000);
  if (typeof heartbeat.unref === 'function') heartbeat.unref();

  middlewares.use((req, res, next) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/remote/')) return next();

    const parsed = new URL(rawUrl, 'http://localhost');
    const pathname = parsed.pathname;

    // 1. Network info & live connection counts
    if (req.method === 'GET' && pathname === '/api/remote/info') {
      const ips = getLocalIPv4Addresses();
      const port = getPort();
      const primaryIp = ips[0] || 'localhost';
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify({
          ips,
          primaryIp,
          port,
          remoteUrl: `http://${primaryIp}:${port}/?mode=remote`,
          projectorCount: countByRole('projector'),
          remoteCount: countByRole('remote'),
          state: currentState,
        })
      );
      return;
    }

    // 2. Real-time Server-Sent Events stream
    if (req.method === 'GET' && pathname === '/api/remote/events') {
      const role = parsed.searchParams.get('role') === 'remote' ? 'remote' : 'projector';
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });

      const client = { res, role };
      clients.add(client);

      res.write(
        `data: ${JSON.stringify({
          type: 'connected',
          role,
          projectorCount: countByRole('projector'),
          remoteCount: countByRole('remote'),
          state: currentState,
        })}\n\n`
      );
      broadcastPresence();

      req.on('close', () => {
        clients.delete(client);
        broadcastPresence();
      });
      return;
    }

    // 3. Pastor Remote -> Trigger launch / reset on Tech Room Projector
    if (req.method === 'POST' && pathname === '/api/remote/trigger') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const data = JSON.parse(body || '{}');
          const action = data.action === 'reset' ? 'reset' : 'launch';
          broadcast({ type: 'trigger', action, ts: Date.now() }, 'projector');
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: true,
              action,
              delivered: countByRole('projector'),
            })
          );
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: 'Invalid payload' }));
        }
      });
      return;
    }

    // 4. Tech Room Projector -> Broadcast live status back to Pastor's Phone
    if (req.method === 'POST' && pathname === '/api/remote/status') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const data = JSON.parse(body || '{}');
          currentState = {
            phase: typeof data.phase === 'string' ? data.phase : 'idle',
            secondsLeft: Number(data.secondsLeft) || 0,
          };
          broadcast({ type: 'status', ...currentState }, 'remote');
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false }));
        }
      });
      return;
    }

    next();
  });
}

function pastorRemotePlugin() {
  return {
    name: 'pastor-wireless-remote',
    configureServer(server) {
      attachRemoteMiddleware(server.middlewares, () => {
        const addr = server.httpServer?.address();
        return typeof addr === 'object' && addr ? addr.port : 5173;
      });
    },
    configurePreviewServer(server) {
      attachRemoteMiddleware(server.middlewares, () => {
        const addr = server.httpServer?.address();
        return typeof addr === 'object' && addr ? addr.port : 4173;
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), pastorRemotePlugin()],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
