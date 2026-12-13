"use client";

import { useEffect, useRef } from "react";
import { useSwarm } from "@/lib/store";

const COLORS = ["#a78bfa", "#38bdf8", "#34d399", "#f472b6", "#c084fc"];
const LINK_DISTANCE = 110;

interface Bird {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

/** A drifting flock behind the app. It speeds up while the swarm is working. */
export function SwarmBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const busy = useSwarm((s) => s.runStatus === "running");
  const busyRef = useRef(busy);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let birds: Bird[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let speed = 1;
    const mouse = { x: -999, y: -999 };

    const resize = () => {
      const scale = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const count = Math.min(110, Math.round((width * height) / 14000));
      birds = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        color: COLORS[i % COLORS.length],
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      speed += ((busyRef.current ? 3.2 : 1) - speed) * 0.03;

      for (const b of birds) {
        const dx = b.x - mouse.x;
        const dy = b.y - mouse.y;
        const near = Math.hypot(dx, dy);
        // Birds scatter gently away from the cursor.
        if (near < 130 && near > 0) {
          b.vx += (dx / near) * 0.03;
          b.vy += (dy / near) * 0.03;
        }
        const v = Math.hypot(b.vx, b.vy);
        if (v > 0.7) {
          b.vx *= 0.97;
          b.vy *= 0.97;
        }
        b.x = (b.x + b.vx * speed + width) % width;
        b.y = (b.y + b.vy * speed + height) % height;
      }

      for (let i = 0; i < birds.length; i++) {
        const a = birds[i];
        for (let j = i + 1; j < birds.length; j++) {
          const b = birds[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d > LINK_DISTANCE) continue;
          ctx.globalAlpha = (1 - d / LINK_DISTANCE) * 0.22;
          ctx.strokeStyle = a.color;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!still) frame = requestAnimationFrame(draw);
    };

    const move = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onResize = () => {
      resize();
      if (still) draw();
    };

    resize();
    draw();
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <div className="murmur-bg" aria-hidden="true">
      <div className="murmur-aurora a1" />
      <div className="murmur-aurora a2" />
      <div className="murmur-aurora a3" />
      <canvas ref={canvasRef} />
    </div>
  );
}
