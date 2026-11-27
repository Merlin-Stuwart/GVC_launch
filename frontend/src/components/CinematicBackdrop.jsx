import { useEffect, useRef } from 'react';

// Ultra-smooth 60fps GPU-friendly 3D Warp-Speed Starfield + Digital Globe
export function CinematicBackdrop({ phase, secondsLeft, totalSeconds, pulseKey }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({ phase, secondsLeft, totalSeconds });

  // Pause backdrop animation completely when curtains or live website cover the screen
  const isPaused = phase === 'nameReveal' || phase === 'revealed';

  useEffect(() => {
    stateRef.current = { phase, secondsLeft, totalSeconds };
  }, [phase, secondsLeft, totalSeconds]);

  useEffect(() => {
    if (isPaused) return;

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
      // 1x pixel ratio for glow particles = 4x faster GPU fill, silky 60fps
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const STAR_COUNT = 130;
    const stars = Array.from({ length: STAR_COUNT }, () => ({
      x: (Math.random() - 0.5) * 2000,
      y: (Math.random() - 0.5) * 1200,
      z: Math.random() * 1500 + 80,
      isGold: Math.random() > 0.42,
    }));

    const MOTE_COUNT = 22;
    const motes = Array.from({ length: MOTE_COUNT }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.5 + 1.2,
      vy: -(Math.random() * 0.45 + 0.16),
      vx: (Math.random() - 0.5) * 0.22,
      alpha: Math.random() * 0.45 + 0.18,
      wobble: Math.random() * Math.PI * 2,
    }));

    const globePoints = [];
    const latSteps = 8;
    const lonSteps = 16;
    for (let i = 1; i < latSteps; i++) {
      const phi = (Math.PI * i) / latSteps;
      for (let j = 0; j < lonSteps; j++) {
        const theta = (Math.PI * 2 * j) / lonSteps;
        globePoints.push({
          x: Math.sin(phi) * Math.cos(theta),
          y: Math.cos(phi),
          z: Math.sin(phi) * Math.sin(theta),
        });
      }
    }

    let currentSpeed = 1.8;
    let time = 0;

    const render = () => {
      time += 0.016;
      const { phase: p, secondsLeft: sec, totalSeconds: tot } = stateRef.current;

      let targetSpeed = 1.8;
      if (p === 'countdown') {
        const urgency = 1 - Math.max(0, sec) / Math.max(1, tot);
        targetSpeed = 14 + urgency * 34 + (sec <= 3 ? 20 : 0);
      } else if (p === 'behold' || p === 'burst') {
        targetSpeed = 6;
      }
      currentSpeed += (targetSpeed - currentSpeed) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;

      // 1. 3D Holographic Digital Globe + Orbital Rings
      const globeRadius = Math.min(width, height) * (p === 'countdown' ? 0.34 : 0.31);
      const rotY = time * (p === 'countdown' ? 0.6 : 0.15);
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const cosT = Math.cos(0.28);
      const sinT = Math.sin(0.28);

      ctx.strokeStyle =
        p === 'countdown' && sec <= 3
          ? 'rgba(253, 224, 71, 0.22)'
          : 'rgba(245, 201, 97, 0.14)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, globeRadius * 1.18, globeRadius * 0.34, -0.22, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, globeRadius * 1.12, globeRadius * 0.3, 0.34, 0, Math.PI * 2);
      ctx.stroke();

      const globeAlpha = p === 'countdown' ? 0.34 : 0.26;
      for (let i = 0; i < globePoints.length; i++) {
        const pt = globePoints[i];
        const rx = pt.x * cosR - pt.z * sinR;
        const rz = pt.x * sinR + pt.z * cosR;
        const ry = pt.y * cosT - rz * sinT;
        const fz = pt.y * sinT + rz * cosT;

        if (fz < -0.2) continue;
        const depth = (fz + 1.2) / 2.2;
        const sx = cx + rx * globeRadius;
        const sy = cy + ry * globeRadius;

        ctx.fillStyle =
          p === 'countdown' && sec <= 3
            ? `rgba(255, 215, 100, ${depth * globeAlpha * 1.4})`
            : `rgba(195, 225, 255, ${depth * globeAlpha})`;
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }

      // 2. 3D Warp-Speed Starfield
      const fov = 420;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const prevZ = s.z;
        s.z -= currentSpeed;

        if (s.z <= 12) {
          s.x = (Math.random() - 0.5) * 2000;
          s.y = (Math.random() - 0.5) * 1200;
          s.z = 1500;
          continue;
        }

        const sx = cx + (s.x / s.z) * fov;
        const sy = cy + (s.y / s.z) * fov;
        if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

        const depthRatio = 1 - s.z / 1500;
        const alpha = depthRatio > 0.85 ? 1 : depthRatio * 1.1;

        if (currentSpeed > 6) {
          const px = cx + (s.x / (prevZ + currentSpeed * 1.5)) * fov;
          const py = cy + (s.y / (prevZ + currentSpeed * 1.5)) * fov;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.strokeStyle = s.isGold
            ? `rgba(255, 224, 130, ${alpha * 0.82})`
            : `rgba(147, 197, 253, ${alpha * 0.72})`;
          ctx.lineWidth = Math.max(0.8, depthRatio * 2.2);
          ctx.stroke();
        } else {
          const sz = Math.max(1.2, depthRatio * 3.2);
          ctx.fillStyle = s.isGold
            ? `rgba(255, 232, 165, ${alpha * 0.85})`
            : `rgba(219, 234, 254, ${alpha * 0.72})`;
          ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }
      }

      // 3. Ascending Golden Motes (zero gradient allocations!)
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.y += m.vy * (p === 'countdown' ? 2.2 : 1);
        m.x += m.vx + Math.sin(time * 0.8 + m.wobble) * 0.16;

        if (m.y < -10) {
          m.y = height + 10;
          m.x = Math.random() * width;
        }

        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(245, 201, 97, ${m.alpha * 0.28})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 243, 196, ${m.alpha})`;
        ctx.fill();
      }

      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
    };
  }, [isPaused]);

  if (isPaused) return null;

  return (
    <div className={`cinematic-backdrop phase-${phase}`} aria-hidden="true">
      <div className="backdrop-nebula" />
      <div className="aurora-ribbon" />
      <div className="stage-spotlight left" />
      <div className="stage-spotlight right" />
      <div className="perspective-grid" />
      <div className="backdrop-horizon" />
      {phase === 'countdown' && (
        <div
          key={pulseKey}
          className={`countdown-aura-pulse ${secondsLeft <= 3 ? 'intense' : ''}`}
        />
      )}
      <canvas ref={canvasRef} className="backdrop-canvas" />
      <div className="backdrop-vignette" />
    </div>
  );
}
