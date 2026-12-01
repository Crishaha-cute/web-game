import { DungeonCanvas } from './components/scene/DungeonCanvas';
import { TitleScreen } from './components/ui/TitleScreen';
import { GameHUD } from './components/ui/GameHUD';
import { InventoryModal } from './components/ui/InventoryModal';
import { LevelUpModal } from './components/ui/LevelUpModal';
import { PauseAndGameOver } from './components/ui/PauseAndGameOver';

export default function App() {
  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#07090f]">
      {/* Isolated 3D WebGL Dungeon Viewport */}
      <DungeonCanvas />

      {/* Game Shell Overlays */}
      <TitleScreen />
      <GameHUD />
      <InventoryModal />
      <LevelUpModal />
      <PauseAndGameOver />
    </main>
  );
}
