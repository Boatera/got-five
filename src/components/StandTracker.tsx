import React from 'react';
import { COLOR_META, formatDotSymbols, TILE_MAP } from '../data/tiles';
import {
  ClueLogEntry,
  DeductionResult,
  DotCount,
  GameState,
} from '../types/game';

interface StandTrackerProps {
  state: GameState;
  deduction: DeductionResult;
  inspectedImpact: ClueLogEntry | null;
  focusedSlot: number | null;
  onFocusSlot: (slotIndex: number | null) => void;
}

const NOTCH_LABELS = ['< 1', '1–2', '2–3', '3–4', '4–5', '> 5'];

export const StandTracker: React.FC<StandTrackerProps> = ({
  state,
  deduction,
  inspectedImpact,
  focusedSlot,
  onFocusSlot,
}) => {
  const renderNotchColumn = (notchIndex: number) => {
    const cluesInNotch = state.notches.filter((n) => n.notchIndex === notchIndex);

    return (
      <div key={`notch-${notchIndex}`} className="notch-column">
        <span className="notch-zone-label" title="Categorisation notch">
          {NOTCH_LABELS[notchIndex]}
        </span>

        <div className="notch-stack">
          {cluesInNotch.map((clue) => {
            const tile = TILE_MAP[clue.tileNumber];
            const meta = COLOR_META[tile.color];
            return (
              <div
                key={clue.id}
                className="notch-tile-pill"
                style={{ backgroundColor: meta.hex }}
                title={`Categorised #${clue.tileNumber} (${meta.label}, ${formatDotSymbols(tile.dots)})`}
              >
                <div>{clue.tileNumber}</div>
                <div className="notch-dots-row">
                  {Array.from({ length: tile.dots }, (_, i) => (
                    <span key={i} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section className="stand-section" aria-label="Your Stand and Categorisation Zone">

      <div className="arrow-track-wrapper">
        <div className="magenta-arrow-bar" aria-hidden="true">
          <span className="arrow-sign">−</span>
          <span className="arrow-sign">+</span>
        </div>

        <div className="stand-grid">
          {renderNotchColumn(0)}

          {state.slots.map((slot, idx) => {
            const candidates = deduction.slotCandidates[idx];
            const allowedDots = deduction.slotAllowedDots[idx];
            const isFocused = focusedSlot === idx;
            const isContradiction = candidates.length === 0;
            const colorMeta = slot.color ? COLOR_META[slot.color] : null;
            const slotDiff = inspectedImpact?.perSlotDiffs.find((d) => d.slotIndex === idx);
            const bounds = deduction.slotBounds[idx];
            const comparesForSlot = state.compares.filter((c) => c.slotIndex === idx);

            let boxDisplay = '?';
            let boxSizeClass = 'is-unknown';
            if (candidates.length === 0) {
              boxDisplay = '!';
              boxSizeClass = 'is-zero';
            } else if (candidates.length === 1) {
              boxDisplay = String(candidates[0]);
              boxSizeClass = 'is-solved';
            } else if (candidates.length <= 6) {
              boxDisplay = candidates.join(', ');
              boxSizeClass = candidates.length <= 3 ? 'is-few' : 'is-several';
            }

            return (
              <React.Fragment key={`slot-group-${idx}`}>
                <div
                  className={`slot-card ${idx % 2 === 0 ? 'has-burst' : ''} ${
                    isFocused ? 'is-focused' : ''
                  } ${isContradiction ? 'is-contradiction' : ''}`}
                >
                  {slotDiff && slotDiff.removedNumbers.length > 0 && (
                    <span
                      className="slot-diff-badge"
                      title={`Latest clue ruled out: ${slotDiff.removedNumbers.join(', ')}`}
                    >
                      −{slotDiff.removedNumbers.length}
                    </span>
                  )}

                  <button
                    type="button"
                    className="setup-slot-box tracker-slot-box"
                    style={
                      colorMeta
                        ? {
                            backgroundColor: colorMeta.hex,
                            borderColor: isFocused ? 'var(--highlight-gold)' : 'var(--ink)',
                          }
                        : undefined
                    }
                    onClick={() => onFocusSlot(isFocused ? null : idx)}
                  >
                    <div className={`stand-possibilities-box ${boxSizeClass}`}>
                      {boxDisplay}
                    </div>

                    {colorMeta && (
                      <div className="setup-detected-meta">
                        <img src={colorMeta.characterImage} alt="" />
                      </div>
                    )}
                  </button>

                  <div className="slot-meta-strip">
                    <div
                      className="dot-status-strip"
                      aria-label={`Allowed dots for Slot ${idx + 1}: ${allowedDots.map(formatDotSymbols).join(', ')}`}
                      title={`Allowed dots from Compare clues: ${allowedDots.map(formatDotSymbols).join(', ')}`}
                    >
                      {([1, 2, 3] as DotCount[]).map((d) => {
                        const allowed = allowedDots.includes(d);
                        const isConfirmedSingle = allowed && allowedDots.length === 1;
                        return (
                          <span
                            key={d}
                            className={`dot-indicator ${
                              isConfirmedSingle
                                ? 'is-confirmed'
                                : allowed
                                  ? 'is-allowed'
                                  : 'is-ruled-out'
                            }`}
                          >
                            {Array.from({ length: d }, (_, k) => (
                              <span key={k} className="mini-dot" />
                            ))}
                          </span>
                        );
                      })}
                    </div>

                    <div
                      className={`slot-candidates-footer ${
                        candidates.length === 0 ? 'zero' : ''
                      }`}
                    >
                      {/* <span>
                        {candidates.length === 0 ? '0 left!' : `${candidates.length} left`}
                      </span>
                      <span>
                        {bounds.min}–{bounds.max}
                      </span> */}
                    </div>

                    {comparesForSlot.length > 0 && (
                      <div
                        className="slot-compare-stack"
                        aria-label={`Compare tiles for Slot ${idx + 1}`}
                      >
                        {comparesForSlot.map((clue) => {
                          const cTile = TILE_MAP[clue.tileNumber];
                          const cMeta = COLOR_META[cTile.color];
                          return (
                            <div
                              key={clue.id}
                              className={`notch-tile-pill compare-tile-pill ${
                                clue.isSameDots ? 'is-yes' : 'is-no'
                              }`}
                              style={{ backgroundColor: cMeta.hex }}
                              title={`Compared #${clue.tileNumber} (${cMeta.label}, ${formatDotSymbols(
                                cTile.dots
                              )}): ${clue.isSameDots ? 'Yes (same dots)' : 'No (different dots)'}`}
                            >
                              <span
                                className={`compare-result-badge ${
                                  clue.isSameDots ? 'is-yes' : 'is-no'
                                }`}
                              >
                                {clue.isSameDots ? '✓' : '×'}
                              </span>
                              <div>{clue.tileNumber}</div>
                              <div className="notch-dots-row">
                                {Array.from({ length: cTile.dots }, (_, i) => (
                                  <span key={i} />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {renderNotchColumn(idx + 1)}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
};
