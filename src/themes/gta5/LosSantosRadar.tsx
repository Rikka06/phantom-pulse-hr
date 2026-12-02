import { useEffect, useRef } from 'react';
import type { HeartRateTelemetry } from '../../core/types';

interface LosSantosRadarProps {
  telemetry: HeartRateTelemetry;
  wantedStars: number;
  protagonistColor: string;
  rotateRadar: boolean;
  isWasted: boolean;
}

/**
 * Pure-code HTML5 Canvas vector street-grid radar minimap inspired by GTA V.
 * Renders rotating Los Santos blocks, waterways, GPS spline, beat-pulsing player
 * blip, FOV cone, and red/blue sweeping police vision cones when wanted > 0.
 */
export function LosSantosRadar({
  telemetry,
  wantedStars,
  protagonistColor,
  rotateRadar,
  isWasted,
}: LosSantosRadarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    telemetry,
    wantedStars,
    protagonistColor,
    rotateRadar,
    isWasted,
  });

  stateRef.current = {
    telemetry,
    wantedStars,
    protagonistColor,
    rotateRadar,
    isWasted,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let headingAngle = 0.25;
    let scrollX = 0;
    let scrollY = 0;
    let policeTick = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const {
        telemetry: tel,
        wantedStars: stars,
        protagonistColor: pColor,
        rotateRadar: shouldRotate,
        isWasted: wasted,
      } = stateRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(160, Math.round(rect.width * dpr));
      const targetH = Math.max(100, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.54;

      const speedFactor = wasted ? 0.12 : 0.45 + tel.intensity * 1.9;
      if (!tel.isPaused) {
        if (shouldRotate) {
          headingAngle += dt * (0.28 + tel.intensity * 0.55) * (wasted ? 0.2 : 1);
        }
        scrollX += dt * 18 * speedFactor * Math.sin(headingAngle);
        scrollY -= dt * 18 * speedFactor * Math.cos(headingAngle);
        policeTick += dt * (1.8 + stars * 0.85);
      }

      ctx.save();
      ctx.clearRect(0, 0, w, h);

      // Asphalt base
      ctx.fillStyle = '#121815';
      ctx.fillRect(0, 0, w, h);

      // Rotating & scrolling street grid
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(shouldRotate ? -headingAngle * 0.45 : 0);

      const cell = Math.max(24, w * 0.14);
      const ox = ((scrollX % cell) + cell) % cell;
      const oy = ((scrollY % cell) + cell) % cell;
      const span = Math.hypot(w, h) * 0.75;

      // Park & LA River water zones
      ctx.fillStyle = '#1a2e22';
      ctx.fillRect(-span * 0.55 - ox, -cell * 2 - oy, cell * 2.1, cell * 1.7);
      ctx.fillRect(cell * 1.1 - ox, cell * 0.5 - oy, cell * 1.8, cell * 2.1);

      ctx.fillStyle = '#162835';
      ctx.beginPath();
      ctx.moveTo(-span, cell * 1.8);
      ctx.bezierCurveTo(-cell, cell * 1.1, cell, cell * 2.6, span, cell * 1.2);
      ctx.lineTo(span, cell * 2.1);
      ctx.bezierCurveTo(cell, cell * 3.4, -cell, cell * 1.9, -span, cell * 2.7);
      ctx.closePath();
      ctx.fill();

      // City blocks
      ctx.fillStyle = '#1c231f';
      for (let gx = -span - cell; gx <= span + cell; gx += cell) {
        for (let gy = -span - cell; gy <= span + cell; gy += cell) {
          const bx = gx - ox + 3 * dpr;
          const by = gy - oy + 3 * dpr;
          const bw = cell - 6 * dpr;
          const bh = cell - 6 * dpr;
          ctx.fillRect(bx, by, bw, bh);
        }
      }

      // Secondary grid streets
      ctx.strokeStyle = '#2d3732';
      ctx.lineWidth = Math.max(1.5, 2.2 * dpr);
      ctx.beginPath();
      for (let g = -span - cell; g <= span + cell; g += cell) {
        ctx.moveTo(g - ox, -span);
        ctx.lineTo(g - ox, span);
        ctx.moveTo(-span, g - oy);
        ctx.lineTo(span, g - oy);
      }
      ctx.stroke();

      // Major Los Santos diagonal boulevard / freeway
      ctx.strokeStyle = '#3f4b44';
      ctx.lineWidth = Math.max(3.5, 5 * dpr);
      ctx.beginPath();
      ctx.moveTo(-span, -span * 0.38);
      ctx.lineTo(span, span * 0.42);
      ctx.moveTo(-span * 0.45, span);
      ctx.lineTo(span * 0.52, -span);
      ctx.stroke();

      // Purple GPS waypoint route spline
      ctx.strokeStyle = '#a050ff';
      ctx.lineWidth = Math.max(2, 3 * dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -cell * 1.2);
      ctx.lineTo(cell * 1.4, -cell * 1.8);
      ctx.lineTo(cell * 2.2, -cell * 3.1);
      ctx.stroke();

      // Police cruisers & sweeping FOV cones when wantedStars >= 1
      if (stars > 0) {
        const unitCount = Math.min(4, stars);
        for (let i = 0; i < unitCount; i++) {
          const orbitAngle = policeTick * (0.45 + i * 0.14) + (i * Math.PI * 2) / unitCount;
          const dist = w * (0.28 + (i % 2) * 0.12);
          const px = Math.cos(orbitAngle) * dist;
          const py = Math.sin(orbitAngle) * dist * 0.72;
          const coneSweep = orbitAngle + Math.PI + Math.sin(policeTick * 1.7 + i) * 0.5;
          const isRedPhase = Math.floor(policeTick * 4 + i) % 2 === 0;

          // Vision cone
          const coneGrad = ctx.createRadialGradient(px, py, 2, px, py, w * 0.25);
          coneGrad.addColorStop(
            0,
            isRedPhase ? 'rgba(224, 50, 50, 0.5)' : 'rgba(93, 181, 229, 0.5)'
          );
          coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.arc(px, py, w * 0.25, coneSweep - 0.42, coneSweep + 0.42);
          ctx.closePath();
          ctx.fill();

          // Police blip dot
          ctx.fillStyle = isRedPhase ? '#e03232' : '#5db5e5';
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1.5 * dpr;
          ctx.beginPath();
          ctx.arc(px, py, 3.6 * dpr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();

      // Directional FOV cone ahead of player
      const fovRadius = Math.min(w, h) * 0.48;
      const fovGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, fovRadius);
      fovGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
      fovGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = fovGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, fovRadius, -Math.PI * 0.7, -Math.PI * 0.3);
      ctx.closePath();
      ctx.fill();

      // Heartbeat pulse ping wave from player blip
      const ringProgress = tel.beatPhase;
      const ringRadius = (6 + ringProgress * 30) * dpr;
      ctx.strokeStyle = wasted ? '#e03232' : pColor;
      ctx.globalAlpha = Math.max(0, 0.82 * (1 - ringProgress));
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Player directional chevron blip
      const blipScale = (1 + tel.pulse * 0.26) * dpr;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(blipScale, blipScale);
      ctx.fillStyle = wasted ? '#e03232' : '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(5.8, 6.2);
      ctx.lineTo(0, 3.2);
      ctx.lineTo(-5.8, 6.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Inner dark bezel vignette
      const vig = ctx.createRadialGradient(cx, cy, w * 0.28, cx, cy, w * 0.65);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="gta-radar-canvas"
      aria-label="Los Santos radar minimap"
    />
  );
}
