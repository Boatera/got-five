import React from 'react';
import { BOARD_ROWS, COLOR_META, formatDotSymbols } from '../data/tiles';
import { ClueLogEntry, DeductionResult, GameState } from '../types/game';

interface TileGridProps {
  state: GameState;
  deduction: DeductionResult;
  focusedSlot: number | null;
  inspectedImpact: ClueLogEntry | null;
  onTileClick: (tileNumber: number) => void;
}

export const TileGrid: React.FC<TileGridProps> = ({
  state,
  deduction,
  focusedSlot,
  inspectedImpact,
  onTileClick,
}) => {
  const newlyCrossedGlobalSet = new Set(
    inspectedImpact?.newlyCrossedOutGlobal ?? []
  );
  const focusedSlotNewlyCrossed = new Set(
    focusedSlot !== null
      ? inspectedImpact?.perSlotDiffs.find((d) => d.slotIndex === focusedSlot)
          ?.removedNumbers ?? []
      : []
  );

  const focusedCandidates =
    focusedSlot !== null ? new Set(deduction.slotCandidates[focusedSlot]) : null;

  const isRevealStage =
    state.turnStage === 'your-reveal' || state.turnStage === 'opp-reveal';

  return (
    <section aria-label="60-tile reference board">
      <div className="tile-grid-wrapper">
        {BOARD_ROWS.map((row) => {
          const meta = COLOR_META[row.color];
          return (
            <div key={row.color} className="tile-row">
              <div className="row-mascot" title={`${meta.label} tiles`}>
                <img src={meta.characterImage} alt={meta.characterAlt} />
              </div>

              {row.tiles.map((tile) => {
                const tableSource = state.tableTiles[tile.id];
                const isRuledOutBySmart = !deduction.globalPossible.has(tile.id);
                const isEliminated = Boolean(tableSource) || isRuledOutBySmart;

                const isNewlyEliminated =
                  newlyCrossedGlobalSet.has(tile.id) ||
                  focusedSlotNewlyCrossed.has(tile.id);

                let focusClass = '';
                if (focusedCandidates) {
                  focusClass = focusedCandidates.has(tile.id)
                    ? 'is-focus-match'
                    : 'is-focus-dim';
                }

                const reason = deduction.tileEliminationReason[tile.id] ?? 'Available';

                const isSupplyPickable =
                  state.turnStage === 'your-clue' &&
                  state.activeSupply.includes(tile.id);
                const isClickable = (isRevealStage && !tableSource) || isSupplyPickable;

                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={!isClickable}
                    className={`board-tile ${isEliminated ? 'is-eliminated' : ''} ${
                      isNewlyEliminated ? 'is-newly-eliminated' : ''
                    } ${focusClass}`}
                    style={{
                      backgroundColor: meta.hex,
                      cursor: isClickable ? 'pointer' : 'default',
                    }}
                    title={
                      isRevealStage && !tableSource
                        ? `Click to reveal #${tile.id} (${meta.label}, ${formatDotSymbols(tile.dots)}) into Shared Supply`
                        : isSupplyPickable
                          ? `Click to select #${tile.id} for Clue A or B`
                          : `#${tile.id} (${meta.label}, ${formatDotSymbols(tile.dots)}) — ${reason}`
                    }
                    onClick={() => onTileClick(tile.id)}
                  >
                    {tableSource && (
                      <span className="tile-badge-source">
                        {tableSource === 'opponent'
                          ? 'OPP'
                          : tableSource === 'supply'
                            ? 'SUP'
                            : 'CLU'}
                      </span>
                    )}

                    <span className="board-tile-number">{tile.id}</span>

                    <div className="board-tile-dots" aria-hidden="true">
                      {Array.from({ length: tile.dots }, (_, i) => (
                        <span key={i} className="board-tile-dot" />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
};
