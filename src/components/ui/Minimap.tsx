import { useEffect, useRef } from 'react';
import { useGameStore } from '../../game/store';
import { runtime } from '../../game/runtimeState';

export function Minimap({ size = 144 }: { size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dungeon = useGameStore((s) => s.dungeon);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const dim = canvas.width;
      ctx.clearRect(0, 0, dim, dim);

      // Dark obsidian map backing
      ctx.fillStyle = 'rgba(10, 13, 22, 0.88)';
      ctx.fillRect(0, 0, dim, dim);

      const gw = dungeon.gridWidth;
      const gh = dungeon.gridHeight;
      const cs = dungeon.cellSize;
      const pad = dim < 110 ? 10 : 16;
      const scale = Math.min((dim - pad) / gw, (dim - pad) / gh);
      const offX = (dim - gw * scale) * 0.5;
      const offZ = (dim - gh * scale) * 0.5;

      // Draw explored walkable cells
      for (let z = 0; z < gh; z++) {
        for (let x = 0; x < gw; x++) {
          const idx = z * gw + x;
          const cell = dungeon.grid[idx];
          if (cell === 0) continue;
          const isExplored = runtime.explored[idx] === 1;
          if (!isExplored) continue;

          ctx.fillStyle = cell === 1 ? '#263149' : '#1b2336';
          ctx.fillRect(offX + x * scale, offZ + z * scale, Math.ceil(scale), Math.ceil(scale));
        }
      }

      const toMapX = (wx: number) => offX + (wx / cs) * scale;
      const toMapZ = (wz: number) => offZ + (wz / cs) * scale;

      // Doors
      for (const d of runtime.doors) {
        const idx = d.gridZ * gw + d.gridX;
        if (runtime.explored[idx] !== 1) continue;
        ctx.fillStyle = d.locked ? '#fbbf24' : d.isOpen ? '#475569' : '#b45309';
        ctx.fillRect(toMapX(d.x) - 2, toMapZ(d.z) - 2, 4, 4);
      }

      // Unopened Chests
      for (const ch of runtime.chests) {
        if (ch.opened) continue;
        const gx = Math.floor(ch.x / cs);
        const gz = Math.floor(ch.z / cs);
        if (runtime.explored[gz * gw + gx] !== 1) continue;
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(toMapX(ch.x) - 2, toMapZ(ch.z) - 2, 4, 4);
      }

      // Shrines
      for (const sh of runtime.shrines) {
        if (sh.used) continue;
        const gx = Math.floor(sh.x / cs);
        const gz = Math.floor(sh.z / cs);
        if (runtime.explored[gz * gw + gx] !== 1) continue;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(toMapX(sh.x), toMapZ(sh.z), 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Exit Portal (always subtly visible once discovered or as faint beacon)
      const exGx = Math.floor(dungeon.exitPos.x / cs);
      const exGz = Math.floor(dungeon.exitPos.z / cs);
      const exitSeen = runtime.explored[exGz * gw + exGx] === 1;
      const exX = toMapX(dungeon.exitPos.x);
      const exZ = toMapZ(dungeon.exitPos.z);
      ctx.strokeStyle = runtime.exitUnlocked ? '#38bdf8' : '#f43f5e';
      ctx.lineWidth = exitSeen ? 2 : 1;
      ctx.beginPath();
      ctx.arc(exX, exZ, exitSeen ? 3.8 : 2.8, 0, Math.PI * 2);
      ctx.stroke();

      // Nearby living enemies
      for (const e of runtime.enemies) {
        if (e.state === 'dead') continue;
        const dist = Math.hypot(e.x - runtime.px, e.z - runtime.pz);
        if (dist > 20) continue;
        ctx.fillStyle = e.isBoss ? '#c084fc' : '#f43f5e';
        ctx.beginPath();
        ctx.arc(toMapX(e.x), toMapZ(e.z), e.isBoss ? 3.5 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player position + facing direction cone
      const px = toMapX(runtime.px);
      const pz = toMapZ(runtime.pz);
      const lookX = -Math.sin(runtime.yaw);
      const lookZ = -Math.cos(runtime.yaw);
      const baseAngle = Math.atan2(lookZ, lookX);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.moveTo(px, pz);
      ctx.arc(px, pz, dim < 110 ? 9 : 11, baseAngle - 0.52, baseAngle + 0.52);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(px, pz, 2.6, 0, Math.PI * 2);
      ctx.fill();
    };

    draw();
    const timer = window.setInterval(draw, 100);
    return () => window.clearInterval(timer);
  }, [dungeon, size]);

  return (
    <div className="border border-slate-700/70 bg-[#0a0d16]/90 p-1">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="block"
      />
    </div>
  );
}
