import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye } from 'lucide-react';
import { BOARD_ROWS, COLOR_META, TILE_MAP } from '../data/tiles';
import { validateOpponentTiles } from '../logic/deduction';
import { GameState } from '../types/game';

interface OpponentsSetupPhaseProps {
  state: GameState;
  onConfirmOpponents: (tileIds: number[]) => void;
}

export const OpponentsSetupPhase: React.FC<OpponentsSetupPhaseProps> = ({
  state,
  onConfirmOpponents,
}) => {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const validation = useMemo(() => validateOpponentTiles(selectedIds), [selectedIds]);

  const handleToggleTile = (tileId: number) => {
    if (selectedSet.has(tileId)) {
      setSelectedIds((prev) => prev.filter((id) => id !== tileId));
      return;
    }

    const color = TILE_MAP[tileId].color;
    const currentCount = validation.countsByColor[color];
    if (currentCount >= 3) return;

    setSelectedIds((prev) => [...prev, tileId]);
  };

  return (
    <>
      <div className="setup-table-strip">
        <div>
          <h2 className="setup-title">Mark opponents’ tiles</h2>
          <p className="setup-desc">
            Tap every number visible on the other players’ stands.
          </p>
        </div>
      </div>

      <div className="board-frame">

      {/* Your stand along the magenta arrow (colours only, numbers & dots hidden) */}
      <section className="stand-section" aria-label="Your Stand">
        <div className="arrow-track-wrapper">
          <div className="magenta-arrow-bar" aria-hidden="true">
            <span className="arrow-sign">−</span>
            <span className="arrow-sign">+</span>
          </div>

          <div className="setup-slots-grid">
            {state.slots.map((slot) => {
              const meta = slot.color ? COLOR_META[slot.color] : null;
              return (
                <div key={slot.index} className="setup-slot-card">
                  <div
                    className="setup-slot-box"
                    style={
                      meta
                        ? {
                            backgroundColor: meta.hex,
                            borderColor: 'var(--ink-plum)',
                          }
                        : undefined
                    }
                  >
                    <span
                      className="setup-slot-label"
                      style={meta ? { color: 'var(--surface-cream)' } : undefined}
                    >
                      Slot {slot.index + 1}
                    </span>

                    <div
                      className={`setup-number-input ${meta ? 'has-color' : ''}`}
                      aria-label={`Slot ${slot.index + 1} hidden number`}
                    >
                      ?
                    </div>

                    {meta ? (
                      <div className="setup-detected-meta">
                        <img src={meta.characterImage} alt="" />
                        <span>{meta.label}</span>
                      </div>
                    ) : (
                      <div className="setup-detected-empty" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 60-Tile Selection Grid */}
      <section aria-label="Select Opponents' Tiles">
        <div className="tile-grid-wrapper">
          {BOARD_ROWS.map((row) => {
            const meta = COLOR_META[row.color];
            const countForColor = validation.countsByColor[row.color];
            const isAtMax = countForColor >= 3;

            return (
              <div key={row.color} className="tile-row">
                <div
                  className="row-mascot"
                  style={{ flexDirection: 'column', gap: '2px' }}
                  title={`${meta.label}: ${countForColor} / 3 selected`}
                >
                  <img src={meta.characterImage} alt={meta.characterAlt} />
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: isAtMax ? 'var(--accent-magenta)' : 'var(--ink-plum)',
                    }}
                  >
                    {countForColor}/3
                  </span>
                </div>

                {row.tiles.map((tile) => {
                  const isPicked = selectedSet.has(tile.id);
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      className={`board-tile ${isPicked ? 'is-eliminated is-focus-match' : ''}`}
                      style={{
                        backgroundColor: meta.hex,
                        opacity: !isPicked && isAtMax ? 0.45 : undefined,
                      }}
                      onClick={() => handleToggleTile(tile.id)}
                    >
                      {isPicked && <span className="tile-badge-source">OPP</span>}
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

      {/* Confirm Bar */}
      <div className="setup-status-bar">
        <div className="setup-confirm-area">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!validation.isValid}
            onClick={() => onConfirmOpponents(selectedIds)}
            style={{ padding: '10px 18px', fontSize: '0.98rem' }}
          >
            {validation.isValid ? <CheckCircle2 size={18} /> : <Eye size={18} />}
            Confirm
          </button>
        </div>
      </div>
    </div>
    </>
  );
};
