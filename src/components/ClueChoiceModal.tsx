import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, HelpCircle, X } from 'lucide-react';
import { COLOR_META, formatDotSymbols, TILE_MAP } from '../data/tiles';
import { DeductionResult, DotCount, GameState } from '../types/game';

interface ClueChoiceModalProps {
  tileNumber: number;
  state: GameState;
  deduction: DeductionResult;
  onClose: () => void;
  onChooseCategorise: (tileNumber: number) => void;
  onChooseCompare: (slotIndex: number, tileNumber: number) => void;
}

type PendingClueChoice =
  | { type: 'categorise' }
  | { type: 'compare'; slotIndex: number }
  | null;

export const ClueChoiceModal: React.FC<ClueChoiceModalProps> = ({
  tileNumber,
  state,
  deduction,
  onClose,
  onChooseCategorise,
  onChooseCompare,
}) => {
  const [pending, setPending] = useState<PendingClueChoice>(null);

  const tile = TILE_MAP[tileNumber];
  if (!tile) return null;
  const meta = COLOR_META[tile.color];

  const renderDotChips = (dotsList: DotCount[]) => (
    <div
      className="clue-slot-dots-list"
      aria-label={`Allowed dots: ${dotsList.map(formatDotSymbols).join(', ')}`}
    >
      {dotsList.map((d) => (
        <span key={d} className="clue-slot-dot-pill" title={`${formatDotSymbols(d)} still possible`}>
          {Array.from({ length: d }, (_, k) => (
            <span key={k} className="mini-dot" />
          ))}
        </span>
      ))}
    </div>
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clue-choice-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              className="supply-tile-card"
              style={{ backgroundColor: meta.hex, cursor: 'default', minWidth: '48px' }}
            >
              <span className="board-tile-number" style={{ fontSize: '1.2rem' }}>
                {tile.id}
              </span>
              <div className="board-tile-dots" aria-hidden="true">
                {Array.from({ length: tile.dots }, (_, i) => (
                  <span key={i} className="board-tile-dot" />
                ))}
              </div>
            </div>
            <div>
              <h2 id="clue-choice-title" className="modal-title" style={{ fontSize: '1.25rem' }}>
                {pending ? 'Confirm clue' : `Ask a clue with #${tile.id}`}
              </h2>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                <span style={{ color: meta.darkHex }}>{meta.label}</span>,{' '}
                {formatDotSymbols(tile.dots)}
              </div>
            </div>
          </div>

          <button type="button" className="btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {pending === null ? (
          <>
            <div className="clue-modal-section">
              <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>
                Categorise
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                Place <strong style={{ color: meta.darkHex }}>
                #{tile.id}
                </strong> in order among your 5 stand tiles.
              </p>
              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setPending({ type: 'categorise' })}
                >
                  <ArrowRight size={15} />
                  Categorise
                </button>
              </div>
            </div>

            <div className="clue-modal-section">
              <div
                style={{
                  fontWeight: 800,
                  fontSize: '0.94rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <HelpCircle size={16} />
                Compare dots ({formatDotSymbols(tile.dots)})
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                Pick a stand slot to check if it has {formatDotSymbols(tile.dots)}:
              </p>
              <div className="clue-slot-grid">
                {state.slots.map((slot) => {
                  const slotMeta = slot.color ? COLOR_META[slot.color] : null;
                  const candidates = deduction.slotCandidates[slot.index];
                  const allowedDots = deduction.slotAllowedDots[slot.index];
                  const dotAlreadyFixed = allowedDots.length <= 1;
                  const tileDotRuledOut = !allowedDots.includes(tile.dots);
                  const canCompare = !dotAlreadyFixed && !tileDotRuledOut;

                  const disabledReason = dotAlreadyFixed
                    ? 'dot known'
                    : `${formatDotSymbols(tile.dots)} ruled out`;

                  return (
                    <button
                      key={slot.index}
                      type="button"
                      disabled={!canCompare}
                      className="btn clue-slot-pick-btn"
                      style={
                        slotMeta
                          ? {
                              backgroundColor: slotMeta.hex,
                              color: 'var(--paper-cream)',
                            }
                          : undefined
                      }
                      title={
                        canCompare
                          ? `Compare Slot ${slot.index + 1} with #${tile.id} (${formatDotSymbols(tile.dots)})`
                          : `No new info: ${disabledReason}`
                      }
                      onClick={() => setPending({ type: 'compare', slotIndex: slot.index })}
                    >
                      {slotMeta && <img src={slotMeta.characterImage} alt="" />}
                      <span className="clue-slot-meta-line">
                        {candidates.length} left{!canCompare ? `, ${disabledReason}` : ''}
                      </span>
                      {renderDotChips(allowedDots)}
                    </button>
                  );
                })}
              </div>
              {state.slots.every((slot) => {
                const allowedDots = deduction.slotAllowedDots[slot.index];
                return allowedDots.length <= 1 || !allowedDots.includes(tile.dots);
              }) && (
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#8a5200' }}>
                  No slot gains new info from {formatDotSymbols(tile.dots)}.
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="clue-modal-section">
            {pending.type === 'categorise' ? (
              <>
                <div style={{ fontWeight: 800, fontSize: '0.98rem' }}>
                  Categorise <span  style={{ color: meta.darkHex }}>#{tile.id}?</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: 'var(--ink)' }}>
                  Ask your neighbour to place <strong style={{ color: meta.darkHex }}>#{tile.id}</strong> (
                  {formatDotSymbols(tile.dots)}) into the matching notch on your stand.
                </p>
              </>
            ) : (
              (() => {
                const slot = state.slots[pending.slotIndex];
                const candidates = deduction.slotCandidates[pending.slotIndex];
                const allowedDots = deduction.slotAllowedDots[pending.slotIndex];
                const slotLabel = slot.color
                  ? COLOR_META[slot.color].label
                  : `Slot ${pending.slotIndex + 1}`;
                return (
                  <>
                    <div style={{ fontWeight: 800, fontSize: '0.98rem' }}>
                      Compare{' '}
                      <span
                        style={{
                          color: slot.color ? COLOR_META[slot.color].darkHex : 'var(--ink)',
                        }}
                      >
                        {slotLabel}
                      </span>{' '}
                      with #
                      <span style={{ color: meta.darkHex }}>
                        {tile.id}?
                      </span>
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        color: 'var(--ink)',
                      }}
                    >
                      Check whether
                      <strong
                        style={{
                          color: slot.color ? COLOR_META[slot.color].darkHex : 'var(--ink)',
                        }}
                      >
                        {' '}{slotLabel}
                      </strong>{' '}
                      also has{' '}
                      <strong>{formatDotSymbols(tile.dots)}</strong>.
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        color: 'var(--ink-muted)',
                      }}
                    >
                      <span>
                        {candidates.length} numbers left, possible dots:
                      </span>
                      {renderDotChips(allowedDots)}
                    </div>
                    {allowedDots.length === 1 && (
                      <div
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 800,
                          color: '#8a5200',
                        }}
                      >
                        This slot already has only 1 possible dot count ({allowedDots[0]}•).
                      </div>
                    )}
                  </>
                );
              })()
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button type="button" className="btn" onClick={() => setPending(null)}>
                <ArrowLeft size={15} />
                Back
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (pending.type === 'categorise') {
                    onChooseCategorise(tile.id);
                  } else {
                    onChooseCompare(pending.slotIndex, tile.id);
                  }
                }}
              >
                <CheckCircle2 size={15} />
                Confirm
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
