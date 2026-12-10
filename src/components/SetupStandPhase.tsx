import React, { useMemo, useState } from 'react';
import { CheckCircle2, EyeOff, ShieldAlert } from 'lucide-react';
import { BOARD_ROWS, COLOR_META, TILE_COLORS, TILE_MAP } from '../data/tiles';
import { validateSetupNumbers } from '../logic/deduction';

interface SetupStandPhaseProps {
  onConfirmSetup: (numbers: number[]) => void;
}

function sortFilledInputs(values: string[]): string[] {
  const filled = values
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 60)
    .sort((a, b) => a - b)
    .map(String);
  return [...filled, ...Array(5 - filled.length).fill('')];
}

export const SetupStandPhase: React.FC<SetupStandPhaseProps> = ({ onConfirmSetup }) => {
  const [inputs, setInputs] = useState<string[]>(['', '', '', '', '']);

  const parsedNumbers = useMemo(
    () =>
      inputs.map((raw) => {
        if (raw.trim() === '') return null;
        const n = Number(raw);
        return Number.isInteger(n) && n >= 1 && n <= 60 ? n : null;
      }),
    [inputs]
  );

  const validation = useMemo(
    () => validateSetupNumbers(parsedNumbers),
    [parsedNumbers]
  );

  const handleQuickTileClick = (tileId: number) => {
    const clickedColor = TILE_MAP[tileId].color;

    const existingIdx = parsedNumbers.findIndex((n) => n === tileId);
    if (existingIdx !== -1) {
      setInputs((prev) =>
        sortFilledInputs(prev.map((v, i) => (i === existingIdx ? '' : v)))
      );
      return;
    }

    // Enforce 1 number per colour: replace if that colour already exists
    const sameColorIdx = parsedNumbers.findIndex(
      (n) => n !== null && TILE_MAP[n].color === clickedColor
    );
    if (sameColorIdx !== -1) {
      setInputs((prev) =>
        sortFilledInputs(prev.map((v, i) => (i === sameColorIdx ? String(tileId) : v)))
      );
      return;
    }

    const emptyIdx = parsedNumbers.findIndex((n) => n === null);
    if (emptyIdx !== -1) {
      setInputs((prev) =>
        sortFilledInputs(prev.map((v, i) => (i === emptyIdx ? String(tileId) : v)))
      );
    }
  };

  const handleConfirm = () => {
    if (!validation.isValid) return;
    const nums = parsedNumbers.filter((n): n is number => n !== null);
    onConfirmSetup(nums);
  };

  const selectedSet = new Set(parsedNumbers.filter((n): n is number => n !== null));

  return (
    <>
      <div className="setup-table-strip">
        <div>
          <h2 className="setup-title">Stand setup</h2>
          <p className="setup-desc">
            Hand this device to another player. Enter the 5 numbers belong to this player's stand.
          </p>
        </div>
      </div>

      <div className="board-frame">

      {/* 5 Setup Slots along the magenta arrow */}
      <section className="stand-section" aria-label="Setup 5 Stand Numbers">
        <div className="arrow-track-wrapper">
          <div className="magenta-arrow-bar" aria-hidden="true">
            <span className="arrow-sign">−</span>
            <span className="arrow-sign">+</span>
          </div>

          <div className="setup-slots-grid">
            {inputs.map((raw, idx) => {
              const num = parsedNumbers[idx];
              const tile = num !== null ? TILE_MAP[num] : null;
              const meta = tile ? COLOR_META[tile.color] : null;
              const isDupColor =
                tile !== null && validation.duplicateColors.includes(tile.color);

              return (
                <div
                  key={idx}
                  className={`setup-slot-card ${isDupColor ? 'is-error' : ''}`}
                >
                  <div
                    className="setup-slot-box"
                    style={
                      meta
                        ? {
                            backgroundColor: meta.hex,
                            borderColor: isDupColor ? '#ffd166' : 'var(--ink-plum)',
                          }
                        : undefined
                    }
                  >
                    <span
                      className="setup-slot-label"
                      style={meta ? { color: 'var(--surface-cream)' } : undefined}
                    >
                      Slot {idx + 1}
                    </span>

                    <input
                      disabled
                      type="number"
                      min={1}
                      max={60}
                      placeholder=""
                      aria-label={`Secret number for Slot ${idx + 1}`}
                      className={`setup-number-input ${meta ? 'has-color' : ''}`}
                      value={raw}
                    />

                    {tile && meta ? (
                      <div className="setup-detected-meta">
                        <img src={meta.characterImage} alt="" />
                        <span>{meta.label}</span>
                        <div className="board-tile-dots">
                          {Array.from({ length: tile.dots }, (_, k) => (
                            <span key={k} className="board-tile-dot" />
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="setup-detected-empty"></div>
                    )}

                    {isDupColor && (
                      <span className="setup-slot-error-pill">Duplicate colour!</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quick-Tap 60-Tile Picker */}
      <section aria-label="Quick Pick 5 Tiles">
        <div className="tile-grid-wrapper">
          {BOARD_ROWS.map((row) => {
            const meta = COLOR_META[row.color];
            return (
              <div key={row.color} className="tile-row">
                <div className="row-mascot">
                  <img src={meta.characterImage} alt={meta.characterAlt} />
                </div>

                {row.tiles.map((tile) => {
                  const isPicked = selectedSet.has(tile.id);
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      className={`board-tile ${isPicked ? 'is-focus-match' : ''}`}
                      style={{
                        backgroundColor: meta.hex,
                        opacity:
                          !isPicked &&
                          !validation.missingColors.includes(row.color) &&
                          selectedSet.size > 0
                            ? 0.42
                            : 1,
                      }}
                      onClick={() => handleQuickTileClick(tile.id)}
                    >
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

      {/* Colour Status Pills & Confirm Bar (consistent bottom-right placement) */}
      <div className="setup-status-bar">
        <div className="colour-checklist">
          {TILE_COLORS.map((c) => {
            const meta = COLOR_META[c];
            const isDup = validation.duplicateColors.includes(c);
            const isPresent = !validation.missingColors.includes(c);
            return (
              <span
                key={c}
                className={`colour-pill ${isPresent ? 'is-ok' : ''} ${isDup ? 'is-dup' : ''}`}
                style={
                  isPresent
                    ? { backgroundColor: meta.hex, color: 'var(--surface-cream)' }
                    : undefined
                }
              >
                <img src={meta.characterImage} alt="" />
                {meta.label}
                {isDup ? ' (×2!)' : isPresent ? ' ✓' : ''}
              </span>
            );
          })}
        </div>

        <div className="setup-confirm-area">
          {validation.duplicateColors.length > 0 && (
            <span className="setup-warning-text">
              <ShieldAlert size={15} />
              Keep 1 number per colour.
            </span>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={!validation.isValid}
            onClick={handleConfirm}
            style={{ padding: '10px 18px', fontSize: '0.98rem' }}
          >
            {validation.isValid ? <CheckCircle2 size={18} /> : <EyeOff size={18} />}
            Confirm
          </button>
        </div>
      </div>
    </div>
    </>
  );
};
