import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { runtime } from '../../game/runtimeState';
import { useGameStore } from '../../game/store';
import { RARITY_CONFIG } from '../../game/items';

const _offset = new THREE.Vector3();
const _shieldOffset = new THREE.Vector3();

export function FirstPersonWeapon() {
  const { camera } = useThree();
  const phase = useGameStore((s) => s.phase);
  const thirdPerson = useGameStore((s) => s.thirdPerson);
  const weapon = useGameStore((s) => s.equippedWeapon);

  const weaponGroupRef = useRef<THREE.Group>(null);
  const shieldGroupRef = useRef<THREE.Group>(null);
  const avatarGroupRef = useRef<THREE.Group>(null);

  const style = weapon.weaponStyle ?? 'sword';
  const bladeColor = weapon.color || '#cbd5e1';
  const accentColor = weapon.accentColor || RARITY_CONFIG[weapon.rarity].glow;
  const isRareOrHigher =
    weapon.rarity === 'rare' || weapon.rarity === 'epic' || weapon.rarity === 'legendary';

  const blockLerpRef = useRef(0);
  const prevYawRef = useRef(0);
  const swayXRef = useRef(0);

  const weaponVisual = useMemo(() => {
    const emissiveInt = isRareOrHigher ? 1.6 : 0.45;
    if (style === 'axe') {
      return (
        <group>
          {/* Haft */}
          <mesh position={[0, -0.05, 0]}>
            <cylinderGeometry args={[0.024, 0.028, 0.72, 8]} />
            <meshStandardMaterial color="#3b2618" roughness={0.85} metalness={0.05} />
          </mesh>
          {/* Pommel Cap */}
          <mesh position={[0, -0.42, 0]}>
            <octahedronGeometry args={[0.042, 0]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.25} />
          </mesh>
          {/* Axe Head Collar */}
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.08, 0.14, 0.1]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.32} />
          </mesh>
          {/* Twin Curved Blades */}
          <mesh position={[0, 0.26, -0.14]} rotation={[0.12, 0, 0]}>
            <boxGeometry args={[0.026, 0.28, 0.22]} />
            <meshStandardMaterial color={bladeColor} metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.26, 0.11]} rotation={[-0.12, 0, 0]}>
            <boxGeometry args={[0.024, 0.22, 0.15]} />
            <meshStandardMaterial color={bladeColor} metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Glowing Edge Strip */}
          <mesh position={[0, 0.26, -0.25]}>
            <boxGeometry args={[0.032, 0.26, 0.024]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={emissiveInt}
              roughness={0.18}
            />
          </mesh>
        </group>
      );
    }

    if (style === 'dagger') {
      return (
        <group>
          <mesh position={[0, -0.16, 0]}>
            <cylinderGeometry args={[0.02, 0.024, 0.22, 8]} />
            <meshStandardMaterial color="#2a1d17" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.04, 0]}>
            <boxGeometry args={[0.16, 0.03, 0.05]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <coneGeometry args={[0.045, 0.42, 4]} />
            <meshStandardMaterial color={bladeColor} metalness={0.94} roughness={0.16} />
          </mesh>
          <mesh position={[0, 0.11, 0]}>
            <boxGeometry args={[0.018, 0.24, 0.052]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={emissiveInt}
            />
          </mesh>
        </group>
      );
    }

    if (style === 'staff') {
      return (
        <group>
          {/* Runic Shaft */}
          <mesh position={[0, -0.04, 0]}>
            <cylinderGeometry args={[0.025, 0.022, 0.88, 8]} />
            <meshStandardMaterial color="#272038" roughness={0.62} metalness={0.35} />
          </mesh>
          {/* Brass Cradle Prongs */}
          <mesh position={[0, 0.42, 0]}>
            <torusGeometry args={[0.085, 0.016, 8, 16]} />
            <meshStandardMaterial color="#d99b26" metalness={0.92} roughness={0.22} />
          </mesh>
          {/* Levitating Arcane Orb */}
          <mesh position={[0, 0.48, 0]}>
            <octahedronGeometry args={[0.085, 1]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={2.2}
              roughness={0.1}
              metalness={0.2}
            />
          </mesh>
          {/* Orbiting Ring */}
          <mesh position={[0, 0.48, 0]} rotation={[0.7, 0.5, 0]}>
            <torusGeometry args={[0.125, 0.01, 6, 18]} />
            <meshStandardMaterial
              color="#7dd3fc"
              emissive="#38bdf8"
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
      );
    }

    // Sword or Greatsword
    const isGreat = style === 'greatsword';
    const bladeLen = isGreat ? 0.78 : 0.58;
    const bladeWidth = isGreat ? 0.095 : 0.068;

    return (
      <group>
        {/* Leather Grip */}
        <mesh position={[0, -0.22, 0]}>
          <cylinderGeometry args={[0.022, 0.026, 0.26, 8]} />
          <meshStandardMaterial color="#2b1b14" roughness={0.88} metalness={0.05} />
        </mesh>
        {/* Pommel Gem */}
        <mesh position={[0, -0.36, 0]}>
          <octahedronGeometry args={[0.04, 0]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={emissiveInt * 0.8}
            metalness={0.7}
            roughness={0.2}
          />
        </mesh>
        {/* Forged Crossguard */}
        <mesh position={[0, -0.08, 0]}>
          <boxGeometry args={[isGreat ? 0.3 : 0.22, 0.04, 0.06]} />
          <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.28} />
        </mesh>
        {/* Main Beveled Blade */}
        <mesh position={[0, -0.06 + bladeLen * 0.5, 0]}>
          <boxGeometry args={[bladeWidth, bladeLen, 0.018]} />
          <meshStandardMaterial color={bladeColor} metalness={0.94} roughness={0.18} />
        </mesh>
        {/* Tip */}
        <mesh position={[0, -0.06 + bladeLen + 0.075, 0]}>
          <coneGeometry args={[bladeWidth * 0.55, 0.15, 4]} />
          <meshStandardMaterial color={bladeColor} metalness={0.94} roughness={0.18} />
        </mesh>
        {/* Glowing Rune Fuller */}
        <mesh position={[0, -0.02 + bladeLen * 0.44, 0]}>
          <boxGeometry args={[0.018, bladeLen * 0.72, 0.024]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={emissiveInt}
            roughness={0.15}
          />
        </mesh>
      </group>
    );
  }, [style, bladeColor, accentColor, isRareOrHigher]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.getElapsedTime();

    // Update optional Third-Person adventurer model
    if (avatarGroupRef.current) {
      avatarGroupRef.current.visible = thirdPerson && phase !== 'title';
      if (thirdPerson) {
        avatarGroupRef.current.position.set(runtime.px, runtime.py, runtime.pz);
        avatarGroupRef.current.rotation.y = runtime.yaw;
      }
    }

    const showFp = !thirdPerson && phase !== 'title';
    if (weaponGroupRef.current) weaponGroupRef.current.visible = showFp;
    if (shieldGroupRef.current) shieldGroupRef.current.visible = showFp && style !== 'staff';

    if (!showFp || !weaponGroupRef.current) return;

    // Smooth yaw turn sway
    const yawDelta = runtime.yaw - prevYawRef.current;
    prevYawRef.current = runtime.yaw;
    swayXRef.current = THREE.MathUtils.damp(
      swayXRef.current,
      THREE.MathUtils.clamp(yawDelta * 2.2, -0.1, 0.1),
      10,
      dt
    );

    blockLerpRef.current = THREE.MathUtils.damp(
      blockLerpRef.current,
      runtime.isBlocking ? 1 : 0,
      14,
      dt
    );

    // Attack swing arc math (smooth windup -> snap slash -> recover)
    let swingX = 0;
    let swingY = 0;
    let swingZ = 0;
    let swingRotX = 0;
    let swingRotY = 0;
    let swingRotZ = 0;

    if (runtime.attackAnim > 0) {
      const p = 1 - runtime.attackAnim; // 0 -> 1
      const comboSign = runtime.attackCombo % 2 === 0 ? 1 : -1;
      if (style === 'staff') {
        // Forward arcane thrust
        const thrust = Math.sin(p * Math.PI);
        swingZ = -thrust * 0.24;
        swingRotX = -thrust * 0.45;
      } else if (p < 0.22) {
        // Quick windup
        const w = p / 0.22;
        swingX = w * 0.14 * comboSign;
        swingY = w * 0.12;
        swingRotX = w * 0.45;
        swingRotZ = -w * 0.35 * comboSign;
      } else if (p < 0.56) {
        // Fast slash through center
        const s = (p - 0.22) / 0.34;
        const ease = 1 - Math.pow(1 - s, 3);
        swingX = (0.14 - ease * 0.52) * comboSign;
        swingY = 0.12 - ease * 0.28;
        swingZ = -Math.sin(ease * Math.PI) * 0.26;
        swingRotX = 0.45 - ease * 1.55;
        swingRotY = ease * 0.9 * comboSign;
        swingRotZ = (-0.35 + ease * 1.35) * comboSign;
      } else {
        // Smooth recovery
        const r = (p - 0.56) / 0.44;
        const inv = 1 - r;
        swingX = -0.38 * inv * comboSign;
        swingY = -0.16 * inv;
        swingRotX = -1.1 * inv;
        swingRotY = 0.9 * inv * comboSign;
        swingRotZ = 1.0 * inv * comboSign;
      }
    }

    const bobX = Math.cos(runtime.moveBob) * 0.022;
    const bobY = Math.abs(Math.sin(runtime.moveBob)) * -0.024;
    const breathY = Math.sin(t * 2.2) * 0.008;

    // Position weapon in camera space
    const b = blockLerpRef.current;
    _offset.set(
      0.38 + bobX - swayXRef.current + swingX - (style === 'staff' ? b * 0.22 : 0),
      -0.31 + bobY + breathY + swingY + (style === 'staff' ? b * 0.06 : 0),
      -0.62 + swingZ - (style === 'staff' ? b * 0.12 : 0)
    );
    _offset.applyQuaternion(camera.quaternion);
    weaponGroupRef.current.position.copy(camera.position).add(_offset);
    weaponGroupRef.current.quaternion.copy(camera.quaternion);

    weaponGroupRef.current.rotateX(-0.22 + swingRotX);
    weaponGroupRef.current.rotateY(0.18 + swingRotY);
    weaponGroupRef.current.rotateZ(-0.14 + swingRotZ);

    // Position offhand Runic Buckler
    if (shieldGroupRef.current && style !== 'staff') {
      _shieldOffset.set(
        THREE.MathUtils.lerp(-0.44, -0.14, b) - bobX * 0.6 - swayXRef.current * 0.5,
        THREE.MathUtils.lerp(-0.42, -0.13, b) + bobY * 0.6 + breathY,
        THREE.MathUtils.lerp(-0.58, -0.48, b)
      );
      _shieldOffset.applyQuaternion(camera.quaternion);
      shieldGroupRef.current.position.copy(camera.position).add(_shieldOffset);
      shieldGroupRef.current.quaternion.copy(camera.quaternion);
      shieldGroupRef.current.rotateY(THREE.MathUtils.lerp(0.55, 0.12, b));
      shieldGroupRef.current.rotateZ(THREE.MathUtils.lerp(0.18, -0.04, b));
    }
  });

  return (
    <>
      {/* First-Person Right-Hand Weapon */}
      <group ref={weaponGroupRef}>{weaponVisual}</group>

      {/* First-Person Offhand Runic Buckler */}
      <group ref={shieldGroupRef}>
        <mesh>
          <cylinderGeometry args={[0.21, 0.18, 0.04, 8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.34} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.02]}>
          <torusGeometry args={[0.19, 0.022, 6, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <octahedronGeometry args={[0.055, 0]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={1.6}
            roughness={0.18}
          />
        </mesh>
      </group>

      {/* Third-Person Adventurer Avatar (shown when V camera toggle is active) */}
      <group ref={avatarGroupRef} visible={false}>
        {/* Boots */}
        <mesh position={[-0.16, 0.22, 0]}>
          <boxGeometry args={[0.18, 0.44, 0.24]} />
          <meshStandardMaterial color="#1e2430" roughness={0.8} />
        </mesh>
        <mesh position={[0.16, 0.22, 0]}>
          <boxGeometry args={[0.18, 0.44, 0.24]} />
          <meshStandardMaterial color="#1e2430" roughness={0.8} />
        </mesh>
        {/* Armored Torso */}
        <mesh position={[0, 0.96, 0]}>
          <boxGeometry args={[0.56, 0.72, 0.34]} />
          <meshStandardMaterial color="#2d3748" metalness={0.72} roughness={0.38} />
        </mesh>
        {/* Cloak */}
        <mesh position={[0, 0.88, 0.21]} rotation={[0.12, 0, 0]}>
          <boxGeometry args={[0.52, 0.9, 0.06]} />
          <meshStandardMaterial color="#1e1b4b" roughness={0.9} />
        </mesh>
        {/* Pauldrons */}
        <mesh position={[-0.36, 1.24, 0]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh position={[0.36, 1.24, 0]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.3} />
        </mesh>
        {/* Hooded Helm */}
        <mesh position={[0, 1.54, 0]}>
          <boxGeometry args={[0.36, 0.38, 0.38]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.42} />
        </mesh>
        {/* Glowing Visor Slit */}
        <mesh position={[0, 1.55, -0.195]}>
          <boxGeometry args={[0.22, 0.05, 0.02]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={2.0} />
        </mesh>
      </group>
    </>
  );
}
