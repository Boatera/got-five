import React, { useMemo, useState } from 'react';
import { CheckCircle2, Layers } from 'lucide-react';
import { BOARD_ROWS, COLOR_META, TILE_COLORS, TILE_MAP } from '../data/tiles';
import { validateInitialSupply } from '../logic/deduction';
import { GameState } from '../types/game';

interface SupplySetupPhaseProps {
  state: GameState;
  onConfirmSupply: (tileIds: number[]) => void;
}

export const SupplySetupPhase: React.FC<SupplySetupPhaseProps> = ({
  state,
  onConfirmSupply,
}) => {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const validation = useMemo(
    () => validateInitialSupply(selectedIds, state.tableTiles),
    [selectedIds, state.tableTiles]
  );

  const handleToggleTile = (tileId: number) => {
    if (state.tableTiles[tileId]) return;

    if (selectedSet.has(tileId)) {
      setSelectedIds((prev) => prev.filter((id) => id !== tileId));
      return;
    }

    const clickedColor = TILE_MAP[tileId].color;
    // Enforce 1 tile per colour: replace existing tile of the same colour
    setSelectedIds((prev) => {
      const filtered = prev.filter((id) => TILE_MAP[id].color !== clickedColor);
      return [...filtered, tileId].sort((a, b) => a - b);
    });
  };

  return (
    <>
      <div className="setup-table-strip">
        <div>
          <h2 className="setup-title">Open 5 supply tiles</h2>
          <p className="setup-desc">
            Tap the 5 face-up tiles placed near the supply at the start of the game (1 of each
            colour).
          </p>
        </div>
      </div>

      <div className="board-frame">

      {/* 60-Tile Picker */}
      <section aria-label="Select 5 Initial Supply Tiles">
        <div className="tile-grid-wrapper">
          {BOARD_ROWS.map((row) => {
            const meta = COLOR_META[row.color];
            const pickedForRow = selectedIds.find(
              (id) => TILE_MAP[id].color === row.color
            );

            return (
              <div key={row.color} className="tile-row">
                <div
                  className="row-mascot"
                  style={{ flexDirection: 'column', gap: '2px' }}
                  title={`${meta.label}: ${pickedForRow ? `#${pickedForRow}` : 'none'}`}
                >
                  <img src={meta.characterImage} alt={meta.characterAlt} />
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: pickedForRow ? '#229444' : 'var(--ink-plum-soft)',
                    }}
                  >
                    {pickedForRow ? `#${pickedForRow}` : '0/1'}
                  </span>
                </div>

                {row.tiles.map((tile) => {
                  const isOpponent = Boolean(state.tableTiles[tile.id]);
                  const isPicked = selectedSet.has(tile.id);

                  return (
                    <button
                      key={tile.id}
                      type="button"
                      disabled={isOpponent}
                      className={`board-tile ${isOpponent ? 'is-eliminated' : ''} ${
                        isPicked ? 'is-focus-match' : ''
                      }`}
                      style={{
                        backgroundColor: meta.hex,
                        opacity:
                          !isOpponent && !isPicked && pickedForRow !== undefined
                            ? 0.45
                            : undefined,
                        cursor: isOpponent ? 'not-allowed' : 'pointer',
                      }}
                      title={
                        isOpponent
                          ? `#${tile.id} belongs to an opponent`
                          : `Select #${tile.id} as initial ${meta.label} supply tile`
                      }
                      onClick={() => handleToggleTile(tile.id)}
                    >
                      {isOpponent && <span className="tile-badge-source">OPP</span>}
                      {isPicked && <span className="tile-badge-new">✓</span>}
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

      {/* Colour Checklist & Confirm */}
      <div className="setup-status-bar">
        <div className="colour-checklist">
          {TILE_COLORS.map((c) => {
            const meta = COLOR_META[c];
            const picked = selectedIds.find((id) => TILE_MAP[id].color === c);
            return (
              <span
                key={c}
                className="colour-pill"
                style={
                  picked
                    ? { backgroundColor: meta.hex, color: 'var(--surface-cream)' }
                    : undefined
                }
              >
                <img src={meta.characterImage} alt="" />
                {meta.label}: {picked ? `#${picked} ✓` : '—'}
              </span>
            );
          })}
        </div>

        <div className="setup-confirm-area">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!validation.isValid}
            onClick={() => onConfirmSupply(selectedIds)}
            style={{ padding: '10px 18px', fontSize: '0.98rem' }}
          >
            {validation.isValid ? <CheckCircle2 size={18} /> : <Layers size={18} />}
            Start game
          </button>
        </div>
      </div>
    </div>
    </>
  );
};
