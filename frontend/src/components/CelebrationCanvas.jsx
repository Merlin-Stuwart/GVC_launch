import { useEffect, useRef } from 'react';
import { soundEngine } from '../utils/soundEngine';

// Ultra-fast 60fps Pyrotechnic Fireworks Engine (zero per-frame gradient allocations!)
const PYRO_PALETTES = [
  { core: '#ffffff', inner: '#fff3b0', outer: '#ffb703', glow: 'rgba(255, 183, 3, 0.45)' },
  { core: '#ffffff', inner: '#ffe5b4', outer: '#ff7b00', glow: 'rgba(255, 123, 0, 0.45)' },
  { core: '#ffffff', inner: '#e0f2fe', outer: '#38bdf8', glow: 'rgba(56, 189, 248, 0.45)' },
  { core: '#ffffff', inner: '#ffe4e6', outer: '#fb7185', glow: 'rgba(251, 113, 133, 0.45)' },
  { core: '#ffffff', inner: '#f3e8ff', outer: '#c084fc', glow: 'rgba(192, 132, 252, 0.45)' },
  { core: '#ffffff', inner: '#d1fae5', outer: '#34d399', glow: 'rgba(52, 211, 153, 0.45)' },
];

const SHELL_TYPES = ['chrysanthemum', 'willow', 'doubleRing', 'crackle'];
const MAX_SPARKS = 340;

export function CelebrationCanvas({ active, intensity = 'grand' }) {
  const canvasRef = useRef(null);
  const intensityRef = useRef(intensity);

  useEffect(() => {
    intensityRef.current = intensity;
  }, [intensity]);

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animationId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      // 1x buffer keeps additive glow strokes blazing fast at locked 60fps
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const rockets = [];
    const sparks = [];
    const flashes = [];
    const crackles = [];
    const timeouts = [];

    const scheduleTimeout = (fn, delay) => {
      const id = setTimeout(fn, delay);
      timeouts.push(id);
    };

    const spawnRocket = (targetX, targetY, forcedType) => {
      if (rockets.length >= 6) return;
      const tx = targetX ?? width * (0.14 + Math.random() * 0.72);
      const ty = targetY ?? height * (0.14 + Math.random() * 0.34);
      const startX = tx + (Math.random() - 0.5) * 120;
      const palette = PYRO_PALETTES[Math.floor(Math.random() * PYRO_PALETTES.length)];
      const shellType =
        forcedType ?? SHELL_TYPES[Math.floor(Math.random() * SHELL_TYPES.length)];

      const distY = height + 20 - ty;
      const speedY = Math.sqrt(2 * 0.2 * distY) * (0.96 + Math.random() * 0.08);
      const flightFrames = speedY / 0.2;
      const vx = (tx - startX) / Math.max(20, flightFrames);

      const pan = (startX / Math.max(1, width)) * 2 - 1;
      soundEngine.playRocketLaunch(pan);

      rockets.push({
        x: startX,
        y: height + 16,
        px: startX,
        py: height + 24,
        vx,
        vy: -speedY,
        targetY: ty,
        palette,
        shellType,
      });
    };

    const explodeShell = (x, y, palette, shellType) => {
      const pan = (x / Math.max(1, width)) * 2 - 1;
      soundEngine.playFireworkBurst(pan);

      flashes.push({
        x,
        y,
        radius: 22,
        maxRadius: shellType === 'willow' ? 160 : 130,
        alpha: 0.72,
        glow: palette.glow,
      });

      const isGrand = intensityRef.current === 'grand';
      const available = Math.max(0, MAX_SPARKS - sparks.length);
      if (available < 16) return;

      if (shellType === 'doubleRing') {
        const outerCount = Math.min(available - 16, isGrand ? 48 : 34);
        const innerCount = Math.min(20, available - outerCount);
        const innerPalette = PYRO_PALETTES[0];

        for (let i = 0; i < outerCount; i++) {
          const angle = (Math.PI * 2 * i) / outerCount;
          const speed = (isGrand ? 8.0 : 6.6) + (Math.random() - 0.5) * 0.9;
          sparks.push({
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            drag: 0.962,
            gravity: 0.075,
            alpha: 1,
            decay: 0.015 + Math.random() * 0.008,
            width: 2.3,
            palette,
            strobe: true,
            willCrackle: false,
          });
        }

        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount;
          const speed = isGrand ? 4.2 : 3.5;
          sparks.push({
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            drag: 0.958,
            gravity: 0.068,
            alpha: 1,
            decay: 0.018 + Math.random() * 0.008,
            width: 2.0,
            palette: innerPalette,
            strobe: false,
            willCrackle: false,
          });
        }
        return;
      }

      const isWillow = shellType === 'willow';
      const isCrackle = shellType === 'crackle';
      const count = Math.min(available, isGrand ? 58 : 40);

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const sphereFactor = Math.pow(Math.random(), 0.45);
        const baseSpeed = isWillow ? 7.2 : isGrand ? 8.6 : 6.8;
        const speed = sphereFactor * baseSpeed + 1.2;

        sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          drag: isWillow ? 0.972 : 0.958,
          gravity: isWillow ? 0.092 : 0.07,
          alpha: 1,
          decay: isWillow ? 0.01 + Math.random() * 0.006 : 0.015 + Math.random() * 0.01,
          width: isWillow ? 2.1 : 2.4,
          palette: isWillow ? PYRO_PALETTES[0] : palette,
          strobe: Math.random() > 0.5,
          willCrackle: isCrackle && Math.random() > 0.65,
          crackled: false,
        });
      }
    };

    // Grand opening salvo
    scheduleTimeout(() => spawnRocket(width * 0.24, height * 0.24, 'chrysanthemum'), 40);
    scheduleTimeout(() => spawnRocket(width * 0.76, height * 0.22, 'chrysanthemum'), 180);
    scheduleTimeout(() => spawnRocket(width * 0.5, height * 0.18, 'willow'), 340);

    let lastAutoLaunch = performance.now();

    const render = (now) => {
      ctx.clearRect(0, 0, width, height);

      const isGrand = intensityRef.current === 'grand';
      const interval = isGrand ? 680 : 1200;

      if (now - lastAutoLaunch > interval) {
        spawnRocket();
        lastAutoLaunch = now;
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // 1. Flash blooms (fast simple concentric circles instead of expensive radial gradients)
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.radius += (f.maxRadius - f.radius) * 0.26;
        f.alpha -= 0.065;
        if (f.alpha <= 0.02) {
          flashes.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = f.alpha * 0.4;
        ctx.fillStyle = f.glow;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = f.alpha * 0.7;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Ascending rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.px = r.x - r.vx * 3.5;
        r.py = r.y - r.vy * 3.5;
        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.2;

        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#ffd97d';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(r.px, r.py);
        ctx.lineTo(r.x, r.y);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(r.x - 2, r.y - 2, 4, 4);

        if (r.vy >= -0.8 || r.y <= r.targetY) {
          explodeShell(r.x, r.y, r.palette, r.shellType);
          rockets.splice(i, 1);
        }
      }

      // 3. Fast glowing spark streaks (zero gradient allocations!)
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.px = s.x - s.vx * 3.2;
        s.py = s.y - s.vy * 3.2;
        s.vx *= s.drag;
        s.vy *= s.drag;
        s.vy += s.gravity;
        s.x += s.vx;
        s.y += s.vy;
        s.alpha -= s.decay;

        if (s.willCrackle && !s.crackled && s.alpha < 0.34 && crackles.length < 48) {
          s.crackled = true;
          for (let c = 0; c < 4; c++) {
            const ca = Math.random() * Math.PI * 2;
            const cs = Math.random() * 2.2 + 0.8;
            crackles.push({
              x: s.x,
              y: s.y,
              vx: Math.cos(ca) * cs,
              vy: Math.sin(ca) * cs,
              alpha: 1,
              decay: 0.06,
            });
          }
        }

        if (s.alpha <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = s.strobe && s.alpha < 0.5 && Math.random() < 0.3 ? 0.3 : 1;
        const a = s.alpha * flicker;

        ctx.globalAlpha = a * 0.88;
        ctx.strokeStyle = s.palette.outer;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        ctx.globalAlpha = a;
        ctx.fillStyle = s.palette.core;
        ctx.fillRect(s.x - 1.3, s.y - 1.3, 2.6, 2.6);
      }

      // 4. Secondary crackle stars
      ctx.fillStyle = '#fff9db';
      for (let i = crackles.length - 1; i >= 0; i--) {
        const c = crackles[i];
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.04;
        c.alpha -= c.decay;
        if (c.alpha <= 0.02) {
          crackles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = c.alpha;
        ctx.fillRect(c.x - 1.5, c.y - 1.5, 3, 3);
      }

      ctx.restore();
      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationId);
      timeouts.forEach((id) => clearTimeout(id));
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;

  return <canvas ref={canvasRef} className="celebration-canvas" aria-hidden="true" />;
}
