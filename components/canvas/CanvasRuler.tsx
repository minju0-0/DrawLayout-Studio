// components/canvas/CanvasRuler.tsx
'use client';

import React, { useEffect, useRef } from 'react';

export interface CanvasRulerProps {
  width: number;
  height: number;
  zoom: number;
  pan: { x: number; y: number };
  origin?: { x: number; y: number }; // Top-left of active frame
  selectedBox?: { x: number; y: number; width: number; height: number } | null;
}

const RULER_SIZE = 20;

export function CanvasRuler({
  width,
  height,
  zoom,
  pan,
  origin = { x: 80, y: 80 },
  selectedBox,
}: CanvasRulerProps): React.JSX.Element {
  const topCanvasRef = useRef<HTMLCanvasElement>(null);
  const leftCanvasRef = useRef<HTMLCanvasElement>(null);

  // Draw Horizontal Ruler
  useEffect(() => {
    const canvas = topCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isLight = document.documentElement.classList.contains('light');
    const bgColor = isLight ? '#F4F6F8' : '#0B0F14';
    const borderColor = isLight ? '#D1D8E0' : '#202D3D';
    const tickColor = isLight ? '#8C959F' : '#303E50';
    const majorTextColor = isLight ? '#57606A' : '#7D8B99';
    const selColor = isLight ? 'rgba(9, 105, 218, 0.25)' : 'rgba(56, 139, 253, 0.25)';

    const dpr = window.devicePixelRatio || 1;
    canvas.width = (width - RULER_SIZE) * dpr;
    canvas.height = RULER_SIZE * dpr;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width - RULER_SIZE, RULER_SIZE);

    // Border bottom
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, RULER_SIZE - 0.5);
    ctx.lineTo(width - RULER_SIZE, RULER_SIZE - 0.5);
    ctx.stroke();

    // Calculate start/end in world coordinates
    const startWorld = -((pan.x + origin.x * zoom) / zoom);
    const endWorld = startWorld + (width - RULER_SIZE) / zoom;

    const step = zoom < 0.3 ? 200 : zoom < 0.7 ? 100 : zoom < 1.5 ? 50 : 20;
    const firstTick = Math.floor(startWorld / step) * step;

    ctx.fillStyle = majorTextColor;
    ctx.strokeStyle = tickColor;
    ctx.font = '8px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let w = firstTick; w <= endWorld; w += step) {
      const screenX = pan.x + (origin.x + w) * zoom - RULER_SIZE;
      if (screenX < 0 || screenX > width - RULER_SIZE) continue;

      const isMajor = w % (step * 2) === 0 || w === 0;
      const tickH = isMajor ? 10 : 5;

      ctx.beginPath();
      ctx.moveTo(Math.round(screenX) + 0.5, RULER_SIZE - tickH);
      ctx.lineTo(Math.round(screenX) + 0.5, RULER_SIZE);
      ctx.stroke();

      if (isMajor) {
        ctx.fillText(`${Math.round(w)}`, screenX + 3, 2);
      }
    }

    // Draw selection highlight on ruler
    if (selectedBox) {
      const selStart = pan.x + selectedBox.x * zoom - RULER_SIZE;
      const selWidth = selectedBox.width * zoom;
      ctx.fillStyle = selColor;
      ctx.fillRect(selStart, 0, selWidth, RULER_SIZE);
    }
  }, [width, zoom, pan, origin, selectedBox]);

  // Draw Vertical Ruler
  useEffect(() => {
    const canvas = leftCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isLight = document.documentElement.classList.contains('light');
    const bgColor = isLight ? '#F4F6F8' : '#0B0F14';
    const borderColor = isLight ? '#D1D8E0' : '#202D3D';
    const tickColor = isLight ? '#8C959F' : '#303E50';
    const majorTextColor = isLight ? '#57606A' : '#7D8B99';
    const selColor = isLight ? 'rgba(9, 105, 218, 0.25)' : 'rgba(56, 139, 253, 0.25)';

    const dpr = window.devicePixelRatio || 1;
    canvas.width = RULER_SIZE * dpr;
    canvas.height = (height - RULER_SIZE) * dpr;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, RULER_SIZE, height - RULER_SIZE);

    // Border right
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(RULER_SIZE - 0.5, 0);
    ctx.lineTo(RULER_SIZE - 0.5, height - RULER_SIZE);
    ctx.stroke();

    const startWorld = -((pan.y + origin.y * zoom) / zoom);
    const endWorld = startWorld + (height - RULER_SIZE) / zoom;

    const step = zoom < 0.3 ? 200 : zoom < 0.7 ? 100 : zoom < 1.5 ? 50 : 20;
    const firstTick = Math.floor(startWorld / step) * step;

    ctx.fillStyle = majorTextColor;
    ctx.strokeStyle = tickColor;
    ctx.font = '8px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let w = firstTick; w <= endWorld; w += step) {
      const screenY = pan.y + (origin.y + w) * zoom - RULER_SIZE;
      if (screenY < 0 || screenY > height - RULER_SIZE) continue;

      const isMajor = w % (step * 2) === 0 || w === 0;
      const tickW = isMajor ? 10 : 5;

      ctx.beginPath();
      ctx.moveTo(RULER_SIZE - tickW, Math.round(screenY) + 0.5);
      ctx.lineTo(RULER_SIZE, Math.round(screenY) + 0.5);
      ctx.stroke();

      if (isMajor) {
        ctx.save();
        ctx.translate(2, screenY + 3);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(`${Math.round(w)}`, -16, 0);
        ctx.restore();
      }
    }

    // Draw selection highlight on ruler
    if (selectedBox) {
      const selStart = pan.y + selectedBox.y * zoom - RULER_SIZE;
      const selHeight = selectedBox.height * zoom;
      ctx.fillStyle = selColor;
      ctx.fillRect(0, selStart, RULER_SIZE, selHeight);
    }
  }, [height, zoom, pan, origin, selectedBox]);

  return (
    <>
      {/* Top Left Corner */}
      <div
        style={{ width: RULER_SIZE, height: RULER_SIZE }}
        className="absolute left-0 top-0 z-20 border-b border-r border-border-default bg-surface"
      />

      {/* Top Horizontal Ruler */}
      <canvas
        ref={topCanvasRef}
        style={{ left: RULER_SIZE, top: 0, width: width - RULER_SIZE, height: RULER_SIZE }}
        className="pointer-events-none absolute z-20"
      />

      {/* Left Vertical Ruler */}
      <canvas
        ref={leftCanvasRef}
        style={{ left: 0, top: RULER_SIZE, width: RULER_SIZE, height: height - RULER_SIZE }}
        className="pointer-events-none absolute z-20"
      />
    </>
  );
}

export default CanvasRuler;
