import React, { useState } from 'react';
import { Award, Check, RotateCcw, X } from 'lucide-react';
import { COLOR_META, TILE_MAP } from '../data/tiles';
import { DeductionResult, GameState } from '../types/game';

interface GotFiveModalProps {
  state: GameState;
  deduction: DeductionResult;
  onClose: () => void;
  onStartNewGame: () => void;
}

export const GotFiveModal: React.FC<GotFiveModalProps> = ({
  state,
  deduction,
  onClose,
  onStartNewGame,
}) => {
  const [inputs, setInputs] = useState<string[]>(() =>
    state.slots.map((_, idx) => {
      const candidates = deduction.slotCandidates[idx];
      if (candidates.length === 1) return String(candidates[0]);
      return '';
    })
  );
  const [checked, setChecked] = useState(false);

  const parsedGuesses = inputs.map((raw, idx) => {
    if (raw.trim() === '') return null;
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 1 || num > 60) return null;
    const candidates = deduction.slotCandidates[idx];
    if (candidates.length > 0 && !candidates.includes(num)) return null;
    return num;
  });

  const invalidSlots = inputs.map((raw, idx) => {
    if (raw.trim() === '') return false;
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 1 || num > 60) return true;
    const candidates = deduction.slotCandidates[idx];
    return candidates.length > 0 && !candidates.includes(num);
  });

  const allFilled = parsedGuesses.every((n) => n !== null);
  const isStrictlyAscending =
    allFilled &&
    parsedGuesses.every(
      (n, idx) => idx === 0 || (n as number) > (parsedGuesses[idx - 1] as number)
    );

  const slotMatches = parsedGuesses.map(
    (num, idx) => num !== null && num === state.secretNumbers[idx]
  );
  const allCorrect = checked && slotMatches.every(Boolean);

  const handleSetGuess = (idx: number, val: string) => {
    setInputs((prev) => prev.map((v, i) => (i === idx ? val : v)));
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="got-five-title">
      <div className="modal-card" style={{ maxWidth: '760px' }}>
        <div className="modal-header">
          <h2 id="got-five-title" className="modal-title">
            GOT FIVE!
          </h2>
          <button type="button" className="btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: 0, fontWeight: 700, fontSize: '0.92rem' }}>
          Pick your 5 numbers from the available choices.
        </p>

        <div className="got-five-cards">
          {state.slots.map((slot, idx) => {
            const candidates = deduction.slotCandidates[idx];
            const chosen = parsedGuesses[idx];
            const tile = chosen !== null ? TILE_MAP[chosen] : null;
            const slotColor = slot.color ?? tile?.color ?? null;
            const meta = slotColor ? COLOR_META[slotColor] : null;
            const isRight = checked && slotMatches[idx];
            const isWrong = checked && !slotMatches[idx];
            const hasInvalidInput = invalidSlots[idx];

            return (
              <div
                key={idx}
                className="got-five-slot-card"
                style={{
                  ...(meta ? { backgroundColor: meta.hex } : {}),
                  borderColor: isRight
                    ? '#229444'
                    : isWrong || hasInvalidInput
                      ? '#d22b2b'
                      : 'var(--ink)',
                  boxShadow: isRight
                    ? '0 0 0 3px #d7f1df'
                    : isWrong
                      ? '0 0 0 3px #fde4e4'
                      : undefined,
                }}
              >
                <input
                  type="text"
                  disabled
                  placeholder="?"
                  aria-label={`Answer for Slot ${idx + 1}`}
                  className="got-five-input"
                  value={inputs[idx]}
                />

                {!checked && candidates.length > 0 && (
                  <div className="got-five-choices" aria-label={`Possible numbers for Slot ${idx + 1}`}>
                    {candidates.map((cand) => {
                      const isPicked = inputs[idx] === String(cand);
                      return (
                        <button
                          key={cand}
                          type="button"
                          className={`got-five-choice-chip ${isPicked ? 'is-picked' : ''}`}
                          onClick={() => handleSetGuess(idx, String(cand))}
                        >
                          {cand}
                        </button>
                      );
                    })}
                  </div>
                )}

                {!checked && candidates.length === 0 && (
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, textAlign: 'center' }}>
                    No possible numbers for this slot.
                  </span>
                )}

                {!checked && hasInvalidInput && candidates.length > 0 && (
                  <span className="got-five-invalid-hint">
                    Choose from: {candidates.join(', ')}
                  </span>
                )}

                {checked && (
                  <span style={{ fontSize: '0.76rem', fontWeight: 800, marginTop: '4px' }}>
                    {isRight ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                        <Check size={13} /> Match
                      </span>
                    ) : (
                      <span>Actual: {state.secretNumbers[idx]}</span>
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {!allFilled && !checked && (
          <div
            style={{
              background: '#fff3da',
              border: '2px solid #b67115',
              borderRadius: '10px',
              padding: '8px 10px',
              fontSize: '0.84rem',
              fontWeight: 700,
            }}
          >
            Pick a valid number for all 5 slots before checking.
          </div>
        )}

        {allFilled && !isStrictlyAscending && !checked && (
          <div
            style={{
              background: '#fde4e4',
              border: '2px solid #9a1b1b',
              borderRadius: '10px',
              padding: '8px 10px',
              fontSize: '0.84rem',
              fontWeight: 700,
              color: '#8f1616',
            }}
          >
            Numbers must increase from left to right.
          </div>
        )}

        {!checked ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-gold"
              disabled={!allFilled || !isStrictlyAscending}
              onClick={() => setChecked(true)}
            >
              <Award size={16} />
              Check my 5 numbers
            </button>
          </div>
        ) : allCorrect ? (
          <div
            style={{
              background: '#d7f1df',
              border: '2.5px solid #176b30',
              borderRadius: '14px',
              padding: '12px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <strong>Congratulations! All 5 hidden numbers match.</strong>
            <button type="button" className="btn btn-primary" onClick={onStartNewGame}>
              <RotateCcw size={15} />
              New game
            </button>
          </div>
        ) : (
          <div
            style={{
              background: '#fde4e4',
              border: '2.5px solid #9a1b1b',
              borderRadius: '14px',
              padding: '12px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <span>
              <strong>Not quite.</strong> One or more guesses missed.
            </span>
            <button type="button" className="btn btn-primary" onClick={onStartNewGame}>
              <RotateCcw size={15} />
              New game
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
