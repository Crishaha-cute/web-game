import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { useGameStore } from '../../game/store';
import { isSoftwareGl } from '../../game/textures';
import { EnvironmentSetup } from './EnvironmentSetup';
import { DungeonWorld } from './DungeonWorld';
import { PlayerController } from './PlayerController';
import { FirstPersonWeapon } from './FirstPersonWeapon';
import { EnemyManager } from './EnemyManager';
import { EffectsAndLoot } from './EffectsAndLoot';

function OrientationResizeSync() {
  const { gl, camera } = useThree();

  useEffect(() => {
    const syncSize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w <= 0 || h <= 0) return;
      gl.setSize(w, h, false);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    };

    const onOrientationChange = () => {
      syncSize();
      window.setTimeout(syncSize, 150);
      window.setTimeout(syncSize, 350);
    };

    window.addEventListener('orientationchange', onOrientationChange);
    screen.orientation?.addEventListener?.('change', onOrientationChange);
    return () => {
      window.removeEventListener('orientationchange', onOrientationChange);
      screen.orientation?.removeEventListener?.('change', onOrientationChange);
    };
  }, [gl, camera]);

  return null;
}

export function DungeonCanvas() {
  const dungeon = useGameStore((s) => s.dungeon);
  const lowQuality = useGameStore((s) => s.lowQuality);
  const [contextLost, setContextLost] = useState(false);

  const effectiveDpr: number | [number, number] =
    isSoftwareGl || lowQuality ? 0.85 : [1, 1.25];

  return (
    <div className="fixed inset-0 w-full h-[100dvh] bg-[#07090f] touch-game-surface">
      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#090b10] text-slate-200 p-6 text-center">
          <p className="font-display text-2xl tracking-wide text-amber-400">Graphics Context Paused</p>
          <p className="mt-2 text-sm text-slate-400 max-w-md">
            WebGL rendering was temporarily interrupted. Reload or click below to restore the 3D dungeon.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold rounded cursor-pointer"
          >
            Reload Game
          </button>
        </div>
      )}

      <Canvas
        shadows={false}
        dpr={effectiveDpr}
        camera={{ fov: 74, near: 0.1, far: 48, position: [0, 2, 0] }}
        gl={{
          antialias: !isSoftwareGl && !lowQuality,
          powerPreference: 'high-performance',
          stencil: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          const dom = gl.domElement;
          dom.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          dom.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <OrientationResizeSync />
        <EnvironmentSetup dungeon={dungeon} />
        <DungeonWorld key={`world_${dungeon.seed}`} dungeon={dungeon} />
        <PlayerController dungeon={dungeon} />
        <FirstPersonWeapon />
        <EnemyManager key={`enemies_${dungeon.seed}`} dungeon={dungeon} />
        <EffectsAndLoot key={`loot_${dungeon.seed}`} dungeon={dungeon} />
      </Canvas>
    </div>
  );
}
