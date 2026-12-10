import React from 'react';
import {
  AlertCircle,
  ArrowDownCircle,
  Hand,
  Layers,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { COLOR_META, formatDotSymbols, TILE_MAP } from '../data/tiles';
import { TurnStage } from '../types/game';

interface SharedSupplyBarProps {
  activeSupply: number[];
  playerCount: number;
  turnStage: TurnStage;
  opponentTurnsRemaining: number;
  round1Pending: boolean;
  round1OpponentsSeen: number;
  selectedClueTile: number | null;
  onChooseFirstTurnOwner: (isMyTurn: boolean) => void;
  onOpenClueModal: (tileNumber: number) => void;
  onRequestRemoveSupply: (tileNumber: number) => void;
}

export const SharedSupplyBar: React.FC<SharedSupplyBarProps> = ({
  activeSupply,
  playerCount,
  turnStage,
  opponentTurnsRemaining,
  round1Pending,
  round1OpponentsSeen,
  selectedClueTile,
  onChooseFirstTurnOwner,
  onOpenClueModal,
  onRequestRemoveSupply,
}) => {
  const canDiscard = turnStage === 'opp-discard';
  const totalOpponents = Math.max(1, playerCount - 1);
  const currentOpponentNum = round1Pending
    ? round1OpponentsSeen + 1
    : Math.min(totalOpponents, Math.max(1, totalOpponents - opponentTurnsRemaining + 1));
  const playerPosition = round1OpponentsSeen + 1;
  const playerPositionLabel =
    ['1st', '2nd', '3rd', '4th'][playerPosition - 1] ?? `${playerPosition}th`;

  let supplyStatusText = '';
  if (turnStage === 'ask-first-turn') {
    supplyStatusText =
      round1OpponentsSeen === 0
        ? 'Are you the first player?'
        : 'Is it your turn now?';
  } else if (turnStage === 'your-reveal') {
    supplyStatusText = 'Your turn: reveal 1 tile first.';
  } else if (turnStage === 'your-clue') {
    supplyStatusText = 'Your turn: tap a supply tile to ask a clue.';
  } else if (turnStage === 'opp-reveal') {
    supplyStatusText = `Opponent ${currentOpponentNum} of ${totalOpponents}: reveal the tile they opened.`;
  } else {
    supplyStatusText = `Opponent ${currentOpponentNum} of ${totalOpponents}: tap × on the supply tile they took.`;
  }

  const noticeToneClass =
    turnStage === 'your-clue'
      ? 'is-clue'
      : turnStage === 'your-reveal'
        ? 'is-reveal'
        : turnStage === 'opp-discard'
          ? 'is-discard'
          : 'is-wait';

  const renderNoticeIcon = () => {
    if (turnStage === 'your-clue') return <Hand size={18} />;
    if (turnStage === 'your-reveal' || turnStage === 'opp-reveal') {
      return <ArrowDownCircle size={18} />;
    }
    if (turnStage === 'opp-discard') return <AlertCircle size={18} />;
    return <Users size={18} />;
  };

  return (
    <section className="supply-table-strip" aria-label="Face-up supply">
      <div className="supply-redesigned-grid">
        {/* Left: Face-up supply tiles always visible */}
        <div className="supply-tiles-zone">
          <div className="supply-heading">
            <Layers size={17} />
            <span>Face-up supply</span>
          </div>

          <div className="supply-tiles-row">
            {activeSupply.length === 0 ? (
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(255,249,238,0.8)' }}>
                No tiles currently in shared supply — reveal a new tile.
              </span>
            ) : (
              activeSupply.map((num) => {
                const tile = TILE_MAP[num];
                const meta = COLOR_META[tile.color];
                const isSelected = selectedClueTile === num;
                const isClickableForClue = turnStage === 'your-clue';
                const isClickable = isClickableForClue || canDiscard;

                return (
                  <div key={num} className="supply-tile-wrapper">
                    <button
                      type="button"
                      disabled={!isClickable}
                      className={`supply-tile-card ${isSelected ? 'is-selected' : ''} ${
                        isClickableForClue ? 'is-clue-ready' : ''
                      } ${canDiscard ? 'is-removable' : ''}`}
                      style={{
                        backgroundColor: meta.hex,
                        opacity: isClickable ? 1 : 0.85,
                        cursor: isClickable ? 'pointer' : 'default',
                      }}
                      title={
                        isClickableForClue
                          ? `Click #${num} (${meta.label}, ${formatDotSymbols(tile.dots)}) to choose Clue A or B`
                          : canDiscard
                            ? `Click #${num} to remove from Shared Supply (used by opponent)`
                            : supplyStatusText
                      }
                      onClick={() => {
                        if (isClickableForClue) {
                          onOpenClueModal(num);
                        } else if (canDiscard) {
                          onRequestRemoveSupply(num);
                        }
                      }}
                    >
                      {canDiscard && (
                        <span className="supply-tile-remove-badge" aria-hidden="true">
                          <X size={11} strokeWidth={3} />
                        </span>
                      )}
                      <span className="board-tile-number" style={{ fontSize: '1.3rem' }}>
                        {num}
                      </span>
                      <div className="board-tile-dots" aria-hidden="true">
                        {Array.from({ length: tile.dots }, (_, i) => (
                          <span key={i} className="board-tile-dot" />
                        ))}
                      </div>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: High-contrast Turn Notification Callout */}
        <div
          className={`turn-notice-card ${noticeToneClass}`}
          role="status"
          aria-live="polite"
        >
          <div className="turn-notice-main">
            <span className="turn-notice-icon">{renderNoticeIcon()}</span>
            <span className="turn-notice-text">{supplyStatusText}</span>
          </div>

          {turnStage === 'ask-first-turn' && (
            <div className="turn-notice-actions">
              <button
                type="button"
                className="btn btn-toggle-active"
                onClick={() => onChooseFirstTurnOwner(true)}
              >
                <UserCheck size={15} />
                Yes, I am {playerPositionLabel} player
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onChooseFirstTurnOwner(false)}
              >
                <Users size={15} />
                {playerPosition === playerCount - 1 ? 'No, I am last player' : 'No'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
