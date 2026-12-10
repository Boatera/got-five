import React, { useState } from 'react';
import { Award, RotateCcw } from 'lucide-react';
import { ClueChoiceModal } from './components/ClueChoiceModal';
import { ClueImpactPanel } from './components/ClueImpactPanel';
import { ConfirmModal } from './components/ConfirmModal';
import { GotFiveModal } from './components/GotFiveModal';
import { OpponentsSetupPhase } from './components/OpponentsSetupPhase';
import { SetupStandPhase } from './components/SetupStandPhase';
import { SharedSupplyBar } from './components/SharedSupplyBar';
import { StandTracker } from './components/StandTracker';
import { SupplySetupPhase } from './components/SupplySetupPhase';
import { TileGrid } from './components/TileGrid';
import { COLOR_META, formatDotSymbols, TILE_MAP } from './data/tiles';
import { useGameState } from './hooks/useGameState';

interface PendingConfirm {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  isDanger?: boolean;
  onConfirm: () => void;
}

export const App: React.FC = () => {
  const {
    state,
    deduction,
    inspectedImpact,
    activeImpactId,
    setActiveImpactId,
    confirmSetupStand,
    confirmOpponentTiles,
    confirmInitialSupply,
    chooseFirstTurnOwner,
    revealTileToSupply,
    removeSupplyTileByOtherPlayer,
    askCategoriseClue,
    askCompareClue,
    resetFullGame,
  } = useGameState();

  const [focusedSlot, setFocusedSlot] = useState<number | null>(null);
  const [prefilledClueTile, setPrefilledClueTile] = useState<number | null>(null);
  const [clueModalTile, setClueModalTile] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [showGotFiveModal, setShowGotFiveModal] = useState(false);

  const handleOpenClueModal = (tileNumber: number) => {
    if (state.turnStage !== 'your-clue') return;
    setPrefilledClueTile(tileNumber);
    setClueModalTile(tileNumber);
  };

  const handleModalCategorise = (tileNumber: number) => {
    askCategoriseClue(tileNumber);
    setClueModalTile(null);
    setPrefilledClueTile(null);
  };

  const handleModalCompare = (slotIndex: number, tileNumber: number) => {
    askCompareClue(slotIndex, tileNumber);
    setClueModalTile(null);
    setPrefilledClueTile(null);
  };

  const requestRevealTile = (tileNumber: number): { ok: boolean; error?: string } => {
    const tile = TILE_MAP[tileNumber];
    if (!tile) return { ok: false, error: 'Enter a number from 1 to 60.' };
    if (state.turnStage !== 'your-reveal' && state.turnStage !== 'opp-reveal') {
      return { ok: false, error: 'Reveal is locked right now.' };
    }
    if (state.activeSupply.includes(tileNumber)) {
      return { ok: false, error: `#${tileNumber} is already in the supply.` };
    }
    if (state.tableTiles[tileNumber]) {
      return { ok: false, error: `#${tileNumber} is already on the table.` };
    }

    const meta = COLOR_META[tile.color];
    const who =
      state.turnStage === 'your-reveal'
        ? 'for your turn'
        : 'as opened by the opponent';

    setPendingConfirm({
      title: `Reveal #${tileNumber}?`,
      message: (
        <>
          Open <span style={{ color: meta.hex }}>#{tileNumber}</span> (
          {formatDotSymbols(tile.dots)}) into the supply {who}?
        </>
      ),
      confirmLabel: 'Yes',
      isDanger: false,
      onConfirm: () => {
        revealTileToSupply(tileNumber);
        setPendingConfirm(null);
      },
    });
    return { ok: true };
  };

  const handleTileClick = (tileNumber: number) => {
    if (state.turnStage === 'your-reveal' || state.turnStage === 'opp-reveal') {
      requestRevealTile(tileNumber);
      return;
    }
    if (state.turnStage === 'your-clue' && state.activeSupply.includes(tileNumber)) {
      handleOpenClueModal(tileNumber);
    }
  };

  const requestRemoveSupply = (tileNumber: number) => {
    const tile = TILE_MAP[tileNumber];
    const meta = COLOR_META[tile.color];
    setPendingConfirm({
      title: `Remove #${tileNumber}?`,
      message: (
        <>
          Remove <span style={{ color: meta.hex }}>#{tileNumber}</span> (
          {formatDotSymbols(tile.dots)}) from the supply as used by another player?
        </>
      ),
      confirmLabel: 'Yes',
      onConfirm: () => {
        removeSupplyTileByOtherPlayer(tileNumber);
        setPendingConfirm(null);
      },
    });
  };

  const requestConfirmSetupStand = (numbers: number[]) => {
    const sorted = [...numbers].sort((a, b) => a - b);
    setPendingConfirm({
      title: 'Confirm 5 player tiles',
      message: (
        <>
          <div>Are you sure these 5 numbers are at the player's stand?</div>
          <div>
            {sorted.map((number, index) => (
              <React.Fragment key={number}>
                {index > 0 && ', '}
                <span style={{ color: COLOR_META[TILE_MAP[number].color].hex }}>{number}</span>
              </React.Fragment>
            ))}
          </div>
        </>
      ),
      confirmLabel: 'Yes',
      isDanger: false,
      onConfirm: () => {
        confirmSetupStand(sorted);
        setPendingConfirm(null);
      },
    });
  };

  const requestConfirmOpponentTiles = (tileIds: number[]) => {
    const sorted = [...tileIds].sort((a, b) => a - b);
    setPendingConfirm({
      title: `Confirm ${sorted.length} opponent tiles`,
      message: (
        <>
          <div>Are you sure all these numbers are at the opponents’ stands?</div>
          <div>
            {sorted.map((number, index) => (
              <React.Fragment key={number}>
                {index > 0 && ', '}
                <span style={{ color: COLOR_META[TILE_MAP[number].color].hex }}>{number}</span>
              </React.Fragment>
            ))}
          </div>
        </>
      ),
      confirmLabel: 'Yes',
      isDanger: false,
      onConfirm: () => {
        confirmOpponentTiles(sorted);
        setPendingConfirm(null);
      },
    });
  };

  const requestConfirmInitialSupply = (tileIds: number[]) => {
    const sorted = [...tileIds].sort((a, b) => a - b);
    setPendingConfirm({
      title: 'Confirm 5 supply tiles',
      message: (
        <>
          <div>Are you sure these 5 numbers are the supply tiles?</div>
          <div>
            {sorted.map((number, index) => (
              <React.Fragment key={number}>
                {index > 0 && ', '}
                <span style={{ color: COLOR_META[TILE_MAP[number].color].hex }}>{number}</span>
              </React.Fragment>
            ))}
          </div>
        </>
      ),
      confirmLabel: 'Start game',
      isDanger: false,
      onConfirm: () => {
        confirmInitialSupply(sorted);
        setPendingConfirm(null);
      },
    });
  };

  const requestNewGame = () => {
    setPendingConfirm({
      title: 'Start a new game?',
      message: 'Are you sure want to start a new game?',
      confirmLabel: 'Yes',
      onConfirm: () => {
        setFocusedSlot(null);
        setPrefilledClueTile(null);
        setClueModalTile(null);
        resetFullGame();
        setPendingConfirm(null);
      },
    });
  };

  const isSetup = state.phase === 'setup';
  const isOpponents = state.phase === 'opponents';
  const isSupplySetup = state.phase === 'supply-setup';
  const isDeduction = state.phase === 'deduction';

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="brand-lockup">
          <span className="brand-wordmark">GOT FIVE!</span>
          <span className="brand-phase">
            {isSetup
              ? 'Stand setup'
              : isOpponents
                ? 'Opponents’ tiles'
                : isSupplySetup
                  ? 'Initial supply'
                  : 'Main board'}
          </span>
        </div>

        <div className="header-controls">
          {!isSetup && (
            <button
              type="button"
              className="btn btn-danger-soft"
              onClick={requestNewGame}
              title="Return to Stand Setup for a new game"
            >
              <RotateCcw size={16} />
              New Game
            </button>
          )}

          {isDeduction && (
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => setShowGotFiveModal(true)}
            >
              <Award size={16} />
              Answer
            </button>
          )}
        </div>
      </header>

      {isSetup ? (
        <SetupStandPhase onConfirmSetup={requestConfirmSetupStand} />
      ) : isOpponents ? (
        <OpponentsSetupPhase
          state={state}
          onConfirmOpponents={requestConfirmOpponentTiles}
        />
      ) : isSupplySetup ? (
        <SupplySetupPhase
          state={state}
          onConfirmSupply={requestConfirmInitialSupply}
        />
      ) : (
        <>
          <SharedSupplyBar
            activeSupply={state.activeSupply}
            playerCount={state.playerCount}
            turnStage={state.turnStage}
            opponentTurnsRemaining={state.opponentTurnsRemaining}
            round1Pending={state.round1Pending}
            round1OpponentsSeen={state.round1OpponentsSeen}
            selectedClueTile={prefilledClueTile}
            onChooseFirstTurnOwner={chooseFirstTurnOwner}
            onOpenClueModal={handleOpenClueModal}
            onRequestRemoveSupply={requestRemoveSupply}
          />

          <main className="board-frame">
            <StandTracker
              state={state}
              deduction={deduction}
              inspectedImpact={inspectedImpact}
              focusedSlot={focusedSlot}
              onFocusSlot={setFocusedSlot}
            />

            <TileGrid
              state={state}
              deduction={deduction}
              focusedSlot={focusedSlot}
              inspectedImpact={inspectedImpact}
              onTileClick={handleTileClick}
            />
          </main>

          <section className="deduction-desk deduction-desk-single" aria-label="Candidates ruled out by clues">
            <ClueImpactPanel
              state={state}
              inspectedImpact={inspectedImpact}
              activeImpactId={activeImpactId}
              onSelectImpact={setActiveImpactId}
            />
          </section>
        </>
      )}

      {clueModalTile !== null && (
        <ClueChoiceModal
          tileNumber={clueModalTile}
          state={state}
          deduction={deduction}
          onClose={() => setClueModalTile(null)}
          onChooseCategorise={handleModalCategorise}
          onChooseCompare={handleModalCompare}
        />
      )}

      {pendingConfirm && (
        <ConfirmModal
          title={pendingConfirm.title}
          message={pendingConfirm.message}
          confirmLabel={pendingConfirm.confirmLabel}
          isDanger={pendingConfirm.isDanger}
          onCancel={() => setPendingConfirm(null)}
          onConfirm={pendingConfirm.onConfirm}
        />
      )}

      {showGotFiveModal && (
        <GotFiveModal
          state={state}
          deduction={deduction}
          onClose={() => setShowGotFiveModal(false)}
          onStartNewGame={() => {
            setFocusedSlot(null);
            setPrefilledClueTile(null);
            setClueModalTile(null);
            resetFullGame();
            setShowGotFiveModal(false);
          }}
        />
      )}
    </div>
  );
};

export default App;
