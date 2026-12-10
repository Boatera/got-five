import React from 'react';
import { Sparkles } from 'lucide-react';
import { COLOR_META, formatDotSymbols, TILE_MAP } from '../data/tiles';
import { ClueLogEntry, GameState } from '../types/game';

interface ClueImpactPanelProps {
  state: GameState;
  inspectedImpact: ClueLogEntry | null;
  activeImpactId: string | null;
  onSelectImpact: (id: string | null) => void;
}

const renderSummary = (summary: string) => {
  const parts: React.ReactNode[] = [];
  const tilePattern = /#(\d+)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tilePattern.exec(summary)) !== null) {
    const tileNumber = Number(match[1]);
    const tile = TILE_MAP[tileNumber];
    parts.push(summary.slice(cursor, match.index));
    parts.push(
      <span
        key={`${match.index}-${tileNumber}`}
        style={{
          color: tile ? COLOR_META[tile.color].darkHex : 'inherit',
          fontWeight: 800,
        }}
      >
        {match[0]}
      </span>
    );
    cursor = match.index + match[0].length;
  }

  if (cursor === 0) return summary;
  parts.push(summary.slice(cursor));
  return parts;
};

export const ClueImpactPanel: React.FC<ClueImpactPanelProps> = ({
  state,
  inspectedImpact,
  activeImpactId,
  onSelectImpact,
}) => {
  return (
    <div className="desk-pane">
      <div className="pane-heading">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={16} />
          Clues History
        </span>
        {state.clueLog.length > 0 && activeImpactId && activeImpactId !== state.clueLog[0]?.id && (
          <button
            type="button"
            className="btn"
            style={{ padding: '3px 8px', fontSize: '0.74rem' }}
            onClick={() => onSelectImpact(null)}
          >
            Latest
          </button>
        )}
      </div>

      {inspectedImpact ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="impact-summary-line">
            <span>{renderSummary(inspectedImpact.summary)}</span>
            <span style={{ fontSize: '0.76rem', color: 'var(--arrow-magenta)', whiteSpace: 'nowrap' }}>
              {inspectedImpact.newlyCrossedOutGlobal.length} crossed out
            </span>
          </div>

          {inspectedImpact.newlyCrossedOutGlobal.length > 0 ? (
            <div className="impact-chip-row">
              <span style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                Numbers Crossed Out:
              </span>
              {inspectedImpact.newlyCrossedOutGlobal.map((num) => {
                const tile = TILE_MAP[num];
                return (
                  <span
                    key={num}
                    className="mini-tile-chip"
                    style={{ backgroundColor: COLOR_META[tile.color].hex }}
                    title={`#${num} (${COLOR_META[tile.color].label}, ${formatDotSymbols(tile.dots)})`}
                  >
                    {num}
                  </span>
                );
              })}
            </div>
          ) : (
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
              No new numbers crossed.
            </div>
          )}
        </div>
      ) : (
        <div
          style={{
            padding: '8px 0',
            fontSize: '0.84rem',
            fontWeight: 700,
            color: 'var(--ink-muted)',
          }}
        >
          Reveal a tile or ask a clue to see which numbers get crossed out.
        </div>
      )}

      {state.clueLog.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--ink-plum-soft)' }}>
            History Log:
          </div>
          <div className="clue-history-list">
            {state.clueLog.slice(0, 10).map((entry) => {
              const isSelected = inspectedImpact?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`clue-history-item ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectImpact(entry.id)}
                >
                  <span>{renderSummary(entry.summary)}</span>
                  <span style={{ color: 'var(--accent-magenta)', whiteSpace: 'nowrap' }}>
                    {entry.newlyCrossedOutGlobal.length > 0
                      ? `−${entry.newlyCrossedOutGlobal.length} tiles`
                      : 'updated'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
