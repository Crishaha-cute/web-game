import * as THREE from 'three';

// Shared enemy & boss PBR materials created once at module scope (zero per-enemy shader/material allocations)
export const ENEMY_MATS = {
  shadowDisc: new THREE.MeshBasicMaterial({
    color: '#000000',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  }),
  windupRing: new THREE.MeshBasicMaterial({
    color: '#f43f5e',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  }),
  hpBar: new THREE.MeshBasicMaterial({
    color: '#ef4444',
    side: THREE.DoubleSide,
  }),

  // Slime
  slimeOuter: new THREE.MeshStandardMaterial({
    color: '#10b981',
    emissive: '#065f46',
    emissiveIntensity: 0.7,
    roughness: 0.2,
    metalness: 0.05,
    transparent: true,
    opacity: 0.82,
  }),
  slimeCore: new THREE.MeshStandardMaterial({
    color: '#34d399',
    emissive: '#34d399',
    emissiveIntensity: 1.5,
    roughness: 0.25,
  }),
  eyeYellow: new THREE.MeshBasicMaterial({ color: '#fef08a' }),

  // Skeleton
  bone: new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.75 }),
  boneBright: new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.7 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.82, roughness: 0.35 }),
  bladeSteel: new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.88, roughness: 0.26 }),
  bucklerIron: new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.42 }),
  eyeBlue: new THREE.MeshBasicMaterial({ color: '#38bdf8' }),

  // Goblin
  goblinLeg: new THREE.MeshStandardMaterial({ color: '#2f4f3e', roughness: 0.82 }),
  goblinSkin: new THREE.MeshStandardMaterial({ color: '#4d7c59', roughness: 0.74 }),
  goblinLeather: new THREE.MeshStandardMaterial({ color: '#4a3728', roughness: 0.88 }),
  eyeAmber: new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
  daggerSteel: new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.22 }),

  // Dark Mage
  mageRobe: new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.88, metalness: 0.1 }),
  mageSash: new THREE.MeshStandardMaterial({ color: '#4c1d95', roughness: 0.65 }),
  mageHood: new THREE.MeshStandardMaterial({ color: '#171436', roughness: 0.9 }),
  eyeViolet: new THREE.MeshBasicMaterial({ color: '#d8b4fe' }),
  arcanePurple: new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: '#a855f7',
    emissiveIntensity: 2.1,
    roughness: 0.2,
  }),

  // Guardian
  guardGreave: new THREE.MeshStandardMaterial({ color: '#273042', metalness: 0.8, roughness: 0.34 }),
  guardCuirass: new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.84, roughness: 0.3 }),
  guardHelm: new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.88, roughness: 0.26 }),
  arcaneBlue: new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 2.0,
    roughness: 0.2,
  }),

  // Boss
  bossArmorDark: new THREE.MeshStandardMaterial({ color: '#151926', metalness: 0.86, roughness: 0.3 }),
  bossArmorMid: new THREE.MeshStandardMaterial({ color: '#272f44', metalness: 0.88, roughness: 0.25 }),
  bossGold: new THREE.MeshStandardMaterial({ color: '#d99b26', metalness: 0.9, roughness: 0.24 }),
  bossCoreP1: new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: '#a855f7',
    emissiveIntensity: 2.5,
  }),
  bossCoreP2: new THREE.MeshStandardMaterial({
    color: '#f43f5e',
    emissive: '#e11d48',
    emissiveIntensity: 2.8,
  }),
  bossVisorP1: new THREE.MeshBasicMaterial({ color: '#c084fc' }),
  bossVisorP2: new THREE.MeshBasicMaterial({ color: '#fb7185' }),
};
