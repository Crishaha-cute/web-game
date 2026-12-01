import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DungeonData } from '../../game/types';
import { runtime } from '../../game/runtimeState';

interface EnvironmentSetupProps {
  dungeon: DungeonData;
}

export function EnvironmentSetup({ dungeon }: EnvironmentSetupProps) {
  const { gl, scene } = useThree();
  const playerTorchRef = useRef<THREE.PointLight>(null);
  const accentLightRef = useRef<THREE.PointLight>(null);
  const dustRef = useRef<THREE.Points>(null);

  const nearestIdxRef = useRef(-1);
  const scanTimerRef = useRef(0);

  // Lightweight RoomEnvironment PMREM for PBR metallic & crystal highlights
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.45;
    scene.background = new THREE.Color('#07090f');
    scene.fog = new THREE.FogExp2('#07090f', 0.05);

    return () => {
      scene.environment = null;
      envRT.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  // Lightweight ambient floating dust motes / arcane embers (80 particles)
  const dustGeo = useMemo(() => {
    const count = 80;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cWarm = new THREE.Color('#fbbf24');
    const cBlue = new THREE.Color('#38bdf8');
    const cViolet = new THREE.Color('#a855f7');

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 1] = 0.35 + Math.random() * 3.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 22;

      const pick = i % 3 === 0 ? cWarm : i % 3 === 1 ? cBlue : cViolet;
      colors[i * 3] = pick.r;
      colors[i * 3 + 1] = pick.g;
      colors[i * 3 + 2] = pick.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);

  useEffect(() => {
    return () => dustGeo.dispose();
  }, [dustGeo]);

  // Pre-build flat list of room light anchors (zero allocations per frame)
  const lightSources = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; color: THREE.Color; baseIntensity: number; flicker: boolean }> = [];
    for (const t of dungeon.torches) {
      list.push({
        x: t.x,
        y: t.y + 0.25,
        z: t.z,
        color: new THREE.Color(t.color),
        baseIntensity: 12,
        flicker: true,
      });
    }
    for (const c of dungeon.crystals) {
      list.push({
        x: c.x,
        y: 1.1,
        z: c.z,
        color: new THREE.Color(c.color),
        baseIntensity: 9,
        flicker: false,
      });
    }
    list.push({
      x: dungeon.exitPos.x,
      y: 2.0,
      z: dungeon.exitPos.z,
      color: new THREE.Color(dungeon.isBossFloor ? '#c084fc' : '#38bdf8'),
      baseIntensity: 15,
      flicker: false,
    });
    return list;
  }, [dungeon]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.getElapsedTime();
    const px = runtime.px;
    const pz = runtime.pz;

    // Personal warm lantern aura around player
    if (playerTorchRef.current) {
      playerTorchRef.current.position.set(px, runtime.py + 1.85, pz);
      playerTorchRef.current.intensity = 7.4 + Math.sin(t * 7.5) * 0.45;
    }

    // Zero-allocation throttled nearest-light lookup (~6Hz) for the single room accent PointLight
    scanTimerRef.current -= dt;
    if (scanTimerRef.current <= 0 && lightSources.length > 0) {
      scanTimerRef.current = 0.16;
      let bestIdx = -1;
      let bestDistSq = 320;
      for (let i = 0; i < lightSources.length; i++) {
        const s = lightSources[i];
        const dx = s.x - px;
        const dz = s.z - pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      nearestIdxRef.current = bestIdx;
    }

    if (accentLightRef.current) {
      const idx = nearestIdxRef.current;
      if (idx >= 0 && idx < lightSources.length) {
        const src = lightSources[idx];
        accentLightRef.current.visible = true;
        accentLightRef.current.position.set(src.x, src.y, src.z);
        accentLightRef.current.color.copy(src.color);
        const flick = src.flicker
          ? 0.88 + Math.sin(t * 9.5 + idx) * 0.12
          : 0.92 + Math.sin(t * 2.4 + idx) * 0.1;
        accentLightRef.current.intensity = src.baseIntensity * flick;
      } else {
        accentLightRef.current.visible = false;
      }
    }

    // Drift dust motes centered loosely on player
    if (dustRef.current) {
      dustRef.current.position.set(px, Math.sin(t * 0.6) * 0.16, pz);
      dustRef.current.rotation.y = t * 0.025;
    }
  });

  return (
    <>
      {/* Balanced cool navy / warm charcoal hemisphere fill */}
      <hemisphereLight args={['#4a68a6', '#161b29', 0.85]} />

      {/* Static directional fill light for architectural bevel readability (no heavy shadow-map pass) */}
      <directionalLight position={[12, 22, 10]} color="#c9dbff" intensity={0.62} />

      {/* Player warm adventurer lantern */}
      <pointLight
        ref={playerTorchRef}
        color="#ffbe76"
        intensity={7.4}
        distance={16}
        decay={1.75}
      />

      {/* Single pooled local torch / arcane crystal / portal accent light */}
      <pointLight
        ref={accentLightRef}
        distance={18}
        decay={1.8}
        intensity={12}
      />

      {/* Subtle drifting dungeon dust / arcane embers */}
      <points ref={dustRef} geometry={dustGeo}>
        <pointsMaterial
          size={0.075}
          vertexColors
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}
