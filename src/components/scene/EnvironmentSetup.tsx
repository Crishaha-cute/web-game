import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DungeonData } from '../../game/types';
import { runtime } from '../../game/runtimeState';
import { isSoftwareGl } from '../../game/textures';

interface EnvironmentSetupProps {
  dungeon: DungeonData;
}

const MAX_POOLED_LIGHTS = 5;

export function EnvironmentSetup({ dungeon }: EnvironmentSetupProps) {
  const { gl, scene } = useThree();
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const playerTorchRef = useRef<THREE.PointLight>(null);
  const poolRefs = useRef<Array<THREE.PointLight | null>>([]);
  const dustRef = useRef<THREE.Points>(null);

  // Studio RoomEnvironment PMREM for PBR metallic & crystal highlights
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.42;
    scene.background = new THREE.Color('#07090f');
    scene.fog = new THREE.FogExp2('#07090f', 0.042);

    return () => {
      scene.environment = null;
      envRT.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  // Ambient floating dust motes / arcane embers
  const dustGeo = useMemo(() => {
    const count = 160;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cWarm = new THREE.Color('#fbbf24');
    const cBlue = new THREE.Color('#38bdf8');
    const cViolet = new THREE.Color('#a855f7');

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = 0.3 + Math.random() * 3.6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 26;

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

  // Pre-build combined list of light anchors (torches + crystals + exit portal)
  const lightSources = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; color: string; baseIntensity: number; flicker: boolean }> = [];
    for (const t of dungeon.torches) {
      list.push({ x: t.x, y: t.y + 0.25, z: t.z, color: t.color, baseIntensity: 11, flicker: true });
    }
    for (const c of dungeon.crystals) {
      list.push({ x: c.x, y: 1.0, z: c.z, color: c.color, baseIntensity: 7.5, flicker: false });
    }
    list.push({
      x: dungeon.exitPos.x,
      y: 2.0,
      z: dungeon.exitPos.z,
      color: dungeon.isBossFloor ? '#c084fc' : '#38bdf8',
      baseIntensity: 14,
      flicker: false,
    });
    return list;
  }, [dungeon]);

  const poolIndices = useMemo(() => Array.from({ length: MAX_POOLED_LIGHTS }, (_, i) => i), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const px = runtime.px;
    const pz = runtime.pz;

    // Move subtle shadow-casting overhead key light with player
    if (keyLightRef.current) {
      keyLightRef.current.position.set(px + 6, 14, pz + 5);
      keyLightRef.current.target.position.set(px, 0, pz);
      keyLightRef.current.target.updateMatrixWorld();
    }

    // Personal warm lantern aura around player so immediate corridors stay readable
    if (playerTorchRef.current) {
      playerTorchRef.current.position.set(px, runtime.py + 1.85, pz);
      playerTorchRef.current.intensity = 6.2 + Math.sin(t * 7.5) * 0.45;
    }

    // Assign pooled point lights to the nearest torches/crystals to the player
    if (lightSources.length > 0) {
      const ranked = lightSources
        .map((src, idx) => {
          const dx = src.x - px;
          const dz = src.z - pz;
          return { idx, distSq: dx * dx + dz * dz };
        })
        .sort((a, b) => a.distSq - b.distSq);

      for (let i = 0; i < MAX_POOLED_LIGHTS; i++) {
        const light = poolRefs.current[i];
        if (!light) continue;
        const pick = ranked[i];
        if (pick && pick.distSq < 460) {
          const src = lightSources[pick.idx];
          light.visible = true;
          light.position.set(src.x, src.y, src.z);
          light.color.set(src.color);
          const flick = src.flicker
            ? 0.86 + Math.sin(t * 9.3 + pick.idx * 2.1) * 0.1 + Math.cos(t * 16.7 + pick.idx) * 0.05
            : 0.92 + Math.sin(t * 2.4 + pick.idx) * 0.12;
          light.intensity = src.baseIntensity * flick;
        } else {
          light.visible = false;
        }
      }
    }

    // Drift dust motes centered loosely on player room
    if (dustRef.current) {
      dustRef.current.position.set(px, Math.sin(t * 0.6) * 0.18, pz);
      dustRef.current.rotation.y = t * 0.025;
    }
  });

  return (
    <>
      {/* Cool abyssal navy hemisphere fill contrasting warm torchlight */}
      <hemisphereLight args={['#3b5284', '#111520', 0.65]} />

      {/* Directional key light for crisp spatial depth & shadows */}
      <directionalLight
        ref={keyLightRef}
        color="#c7d8ff"
        intensity={0.55}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={34}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Player adventurer lantern */}
      <pointLight
        ref={playerTorchRef}
        color="#ffbe76"
        intensity={6.2}
        distance={14}
        decay={1.8}
      />

      {/* Pooled local torch & arcane crystal point lights */}
      {poolIndices.map((idx) => (
        <pointLight
          key={idx}
          ref={(el) => {
            poolRefs.current[idx] = el;
          }}
          distance={16}
          decay={1.85}
          intensity={10}
        />
      ))}

      {/* Subtle drifting dungeon dust / arcane embers */}
      <points ref={dustRef} geometry={dustGeo}>
        <pointsMaterial
          size={0.075}
          vertexColors
          transparent
          opacity={0.55}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}
