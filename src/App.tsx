import { DungeonCanvas } from './components/scene/DungeonCanvas';
import { TitleScreen } from './components/ui/TitleScreen';
import { GameHUD } from './components/ui/GameHUD';
import { MobileControls } from './components/ui/MobileControls';
import { RotateOverlay } from './components/ui/RotateOverlay';
import { InventoryModal } from './components/ui/InventoryModal';
import { LevelUpModal } from './components/ui/LevelUpModal';
import { PauseAndGameOver } from './components/ui/PauseAndGameOver';

export default function App() {
  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#07090f] touch-game-surface">
      {/* Isolated 3D WebGL Dungeon Viewport */}
      <DungeonCanvas />

      {/* Game Shell Overlays */}
      <TitleScreen />
      <GameHUD />
      <MobileControls />
      <InventoryModal />
      <LevelUpModal />
      <PauseAndGameOver />
      <RotateOverlay />
    </main>
  );
}
