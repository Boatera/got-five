import { useCallback, useEffect, useMemo, useState } from 'react';
import { COLOR_META, formatDotSymbols, TILE_MAP } from '../data/tiles';
import {
  computeDeduction,
  createInitialGameState,
  createInitialSlots,
  diffClueImpact,
  evaluateCategoriseNotch,
  evaluateCompareDots,
  getNextTurnAfterClue,
  getNextTurnAfterDiscard,
  getNextTurnAfterReveal,
} from '../logic/deduction';
import { ClueLogEntry, GameState, TableTileSource } from '../types/game';

const STORAGE_KEY = 'got-five-board-state-v2';

function formatTileList(tileNumbers: number[]): string {
  return tileNumbers
    .filter((tileNumber) => Boolean(TILE_MAP[tileNumber]))
    .map((tileNumber) => `#${tileNumber} (${formatDotSymbols(TILE_MAP[tileNumber].dots)})`)
    .join(', ');
}

function loadInitialState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialGameState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || !Array.isArray(parsed.slots) || parsed.slots.length !== 5) {
      return createInitialGameState();
    }
    const merged = {
      ...createInitialGameState(),
      ...parsed,
    };
    const compares = Array.isArray(parsed.compares) ? parsed.compares : [];
    const notches = Array.isArray(parsed.notches) ? parsed.notches : [];
    merged.clueLog = (Array.isArray(parsed.clueLog) ? parsed.clueLog : []).map((entry) => {
      if (entry.type === 'supply-reveal' || entry.type === 'table-tile') {
        const tileNumber = Number(entry.summary.match(/#(\d+)/)?.[1]);
        const tile = TILE_MAP[tileNumber];
        if (entry.summary.startsWith('Opened 5 supply tiles')) {
          const listedNumbers = entry.summary.match(/\(([^)]*)\)/)?.[1] ?? '';
          const tileNumbers = [...listedNumbers.matchAll(/\d+/g)].map((match) =>
            Number(match[0])
          );
          const recoveredTileNumbers = tileNumbers.length > 0
            ? tileNumbers
            : Object.entries(parsed.tableTiles ?? {})
                .filter(([, source]) => source === 'supply')
                .map(([number]) => Number(number))
                .slice(0, 5);
          return {
            ...entry,
            summary: `Opened ${recoveredTileNumbers.length} supply tiles (${formatTileList(recoveredTileNumbers)})`,
          };
        }
        if (entry.summary.startsWith('Marked ') && entry.summary.includes('opponent tiles')) {
          const listedNumbers = entry.summary.match(/\(([^;)]*)/)?.[1] ?? '';
          const listedTileNumbers = [...listedNumbers.matchAll(/\d+/g)].map((match) =>
            Number(match[0])
          );
          const tileNumbers = listedTileNumbers.length > 0
            ? listedTileNumbers
            : Object.entries(parsed.tableTiles ?? {})
                .filter(([, source]) => source === 'opponent')
                .map(([tileNumber]) => Number(tileNumber));
          const players = entry.summary.match(/(\d+) players\)?$/)?.[1] ?? parsed.playerCount;
          return {
            ...entry,
            summary: `Marked ${tileNumbers.length} opponent tiles (${formatTileList(tileNumbers)}; ${players} players)`,
          };
        }
        if (!tile) return entry;
        if (entry.type === 'supply-reveal') {
          return {
            ...entry,
            summary: `Revealed #${tileNumber} (${formatDotSymbols(tile.dots)})`,
          };
        }
        if (entry.summary.startsWith('Opponent used supply')) {
          return {
            ...entry,
            summary: `Opponent used supply #${tileNumber} (${formatDotSymbols(tile.dots)})`,
          };
        }
      }
      if (entry.type === 'compare') {
        const clue = compares.find((item) => item.id === entry.refId);
        if (!clue) return entry;
        const slot = merged.slots[clue.slotIndex];
        const slotLabel = slot?.color
          ? COLOR_META[slot.color].label
          : `Slot ${clue.slotIndex + 1}`;
        return {
          ...entry,
          summary: `Compare ${slotLabel} with #${clue.tileNumber} (${formatDotSymbols(clue.dots)})`,
        };
      }
      if (entry.type === 'categorise') {
        const clue = notches.find((item) => item.id === entry.refId);
        if (!clue) return entry;
        const tile = TILE_MAP[clue.tileNumber];
        return {
          ...entry,
          summary: `Categorise #${clue.tileNumber} (${formatDotSymbols(tile.dots)})?`,
        };
      }
      return entry;
    });
    return merged;
  } catch {
    return createInitialGameState();
  }
}

export function useGameState() {
  const [state, setState] = useState<GameState>(loadInitialState);
  const [activeImpactId, setActiveImpactId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const deduction = useMemo(() => computeDeduction(state), [state]);

  const latestImpact: ClueLogEntry | null = state.clueLog[0] ?? null;

  const inspectedImpact: ClueLogEntry | null = useMemo(() => {
    if (!activeImpactId) return latestImpact;
    return state.clueLog.find((c) => c.id === activeImpactId) ?? latestImpact;
  }, [activeImpactId, latestImpact, state.clueLog]);

  const commitChange = useCallback(
    (
      updater: (prev: GameState) => GameState,
      diffMeta?: { type: ClueLogEntry['type']; summary: string; refId?: string }
    ) => {
      setState((prev) => {
        const nextRaw = updater(prev);
        let next = nextRaw;
        if (diffMeta) {
          const entry = diffClueImpact(
            prev,
            nextRaw,
            diffMeta.type,
            diffMeta.summary,
            diffMeta.refId
          );
          next = {
            ...nextRaw,
            clueLog: [entry, ...nextRaw.clueLog].slice(0, 40),
          };
          setActiveImpactId(entry.id);
        }
        return next;
      });
    },
    []
  );

  /**
   * Step 1 -> Step 2: Confirms the 5 secret numbers entered by another player,
   * sorts them ascending, assigns slot colours, hides numbers, and moves to Opponent Tile selection.
   */
  const confirmSetupStand = useCallback((numbers: number[]) => {
    const sorted = [...numbers].sort((a, b) => a - b);
    const freshSlots = createInitialSlots().map((slot, idx) => ({
      ...slot,
      color: TILE_MAP[sorted[idx]].color,
    }));

    setState({
      phase: 'opponents',
      playerCount: 2,
      turnStage: 'ask-first-turn',
      opponentTurnsRemaining: 0,
      round1Pending: true,
      round1OpponentsSeen: 0,
      secretNumbers: sorted,
      slots: freshSlots,
      notches: [],
      compares: [],
      activeSupply: [],
      tableTiles: {},
      clueLog: [],
    });
    setActiveImpactId(null);
  }, []);

  /**
   * Step 2 -> Step 3: Confirms 5, 10, or 15 visible opponent tiles (1-3 per colour),
   * marks them on the board, logs initial eliminated candidates, and moves to Initial Supply setup.
   */
  const confirmOpponentTiles = useCallback((tileIds: number[]) => {
    setState((prev) => {
      const nextTable: Record<number, TableTileSource> = {};
      for (const id of tileIds) {
        nextTable[id] = 'opponent';
      }
      const inferredPlayers = Math.min(4, Math.max(2, tileIds.length / 5 + 1));
      const nextRaw: GameState = {
        ...prev,
        phase: 'supply-setup',
        playerCount: inferredPlayers,
        tableTiles: nextTable,
      };
      const entry = diffClueImpact(
        prev,
        nextRaw,
        'table-tile',
        `Marked ${tileIds.length} opponent tiles (${formatTileList(tileIds)}; ${inferredPlayers} players)`
      );
      setActiveImpactId(entry.id);
      return {
        ...nextRaw,
        clueLog: [entry],
      };
    });
  }, []);

  /**
   * Step 3 -> Step 4: Confirms the 5 initial face-up supply tiles (1 per colour),
   * takes them out on the board, stores them in activeSupply, and starts Deduction.
   */
  const confirmInitialSupply = useCallback((tileIds: number[]) => {
    setState((prev) => {
      const nextTable = { ...prev.tableTiles };
      for (const id of tileIds) {
        nextTable[id] = 'supply';
      }
      const nextRaw: GameState = {
        ...prev,
        phase: 'deduction',
        turnStage: 'ask-first-turn',
        opponentTurnsRemaining: 0,
        round1Pending: true,
        round1OpponentsSeen: 0,
        activeSupply: [...tileIds].sort((a, b) => a - b),
        tableTiles: nextTable,
      };
      const entry = diffClueImpact(
        prev,
        nextRaw,
        'supply-reveal',
        `Opened 5 supply tiles (${formatTileList(tileIds)})`
      );
      setActiveImpactId(entry.id);
      return {
        ...nextRaw,
        clueLog: [entry, ...prev.clueLog],
      };
    });
  }, []);

  /**
   * Turn Action 1 (Reveal a Tile): Opens 1 new face-down tile of any colour into activeSupply
   * and marks it as taken out on the board.
   */
  const revealTileToSupply = useCallback(
    (tileNumber: number): { ok: boolean; error?: string } => {
      const tile = TILE_MAP[tileNumber];
      if (!tile) return { ok: false, error: 'Enter a valid tile number (1–60).' };

      const turnCheck = getNextTurnAfterReveal(state.turnStage);
      if (!turnCheck.ok || !turnCheck.nextTurnStage) {
        return { ok: false, error: turnCheck.error };
      }

      if (state.activeSupply.length >= 6) {
        return {
          ok: false,
          error:
            'Supply already has 6 tiles. Remove 1 used supply tile before revealing the next tile.',
        };
      }
      if (state.activeSupply.includes(tileNumber)) {
        return { ok: false, error: `#${tileNumber} is already in the face-up supply.` };
      }
      if (state.tableTiles[tileNumber] || state.secretNumbers.includes(tileNumber)) {
        return {
          ok: false,
          error: `#${tileNumber} cannot be revealed from the supply (check the tile on the table).`,
        };
      }

      const nextStage = turnCheck.nextTurnStage;
      commitChange(
        (prev) => ({
          ...prev,
          turnStage: nextStage,
          activeSupply: [...prev.activeSupply, tileNumber].sort((a, b) => a - b),
          tableTiles: {
            ...prev.tableTiles,
            [tileNumber]: 'supply',
          },
        }),
        {
          type: 'supply-reveal',
          summary: `Revealed #${tileNumber} (${formatDotSymbols(tile.dots)})`,
        }
      );
      return { ok: true };
    },
    [commitChange, state.activeSupply, state.secretNumbers, state.tableTiles, state.turnStage]
  );

  /**
   * Round 1 turn-order prompt: confirms whether the current turn belongs to this player
   * or an opponent who goes before them (up to playerCount - 1 opponents).
   */
  const chooseFirstTurnOwner = useCallback(
    (isMyTurn: boolean) => {
      if (state.turnStage !== 'ask-first-turn') return;
      commitChange((prev) => {
        if (isMyTurn) {
          return {
            ...prev,
            turnStage: 'your-reveal',
            opponentTurnsRemaining: 0,
            round1Pending: false,
          };
        }
        return {
          ...prev,
          turnStage: 'opp-reveal',
          opponentTurnsRemaining: 1,
          round1Pending: true,
        };
      });
    },
    [commitChange, state.turnStage]
  );

  /**
   * Sync helper when another player takes a tile from the shared supply for their clue:
   * ONLY allowed during 'opp-discard' — on the active player's turn they cannot discard.
   */
  const removeSupplyTileByOtherPlayer = useCallback(
    (tileNumber: number) => {
      if (!state.activeSupply.includes(tileNumber)) return;
      if (state.turnStage !== 'opp-discard') return;
      const tile = TILE_MAP[tileNumber];
      commitChange(
        (prev) => {
          const next = getNextTurnAfterDiscard(
            prev.turnStage,
            prev.opponentTurnsRemaining,
            prev.round1Pending,
            prev.round1OpponentsSeen,
            prev.playerCount
          );
          return {
            ...prev,
            turnStage: next.nextTurnStage,
            opponentTurnsRemaining: next.nextOpponentTurnsRemaining,
            round1Pending: next.nextRound1Pending,
            round1OpponentsSeen: next.nextRound1OpponentsSeen,
            activeSupply: prev.activeSupply.filter((n) => n !== tileNumber),
            tableTiles: {
              ...prev.tableTiles,
              [tileNumber]: 'clue',
            },
          };
        },
        {
          type: 'table-tile',
          summary: `Opponent used supply #${tileNumber} (${formatDotSymbols(tile.dots)})`,
        }
      );
    },
    [commitChange, state.activeSupply, state.turnStage]
  );

  /**
   * Action A (Categorise): auto-computes the correct notch from secretNumbers
   * (or accepts an explicit notchIndex if provided).
   */
  const askCategoriseClue = useCallback(
    (tileNumber: number, explicitNotchIndex?: number): { ok: boolean; error?: string; notchIndex?: number } => {
      if (state.turnStage !== 'your-clue') {
        return {
          ok: false,
          error:
            state.turnStage === 'your-reveal'
              ? 'Reveal 1 tile into the Shared Supply before asking for a clue.'
              : state.turnStage === 'ask-first-turn'
                ? 'Confirm whether it is your turn first.'
                : `Wait for the remaining ${state.opponentTurnsRemaining} opponent turn(s) to finish before asking your next clue.`,
        };
      }
      if (!state.activeSupply.includes(tileNumber)) {
        return {
          ok: false,
          error: 'Select a tile currently in the face-up supply.',
        };
      }
      if (state.secretNumbers.includes(tileNumber)) {
        return {
          ok: false,
          error: 'Check the supply tile number on the table — that number cannot be used as a supply clue.',
        };
      }
      const notchIndex =
        explicitNotchIndex !== undefined
          ? explicitNotchIndex
          : evaluateCategoriseNotch(state.secretNumbers, tileNumber);

      const id = `notch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      commitChange(
        (prev) => {
          const {
            nextTurnStage,
            nextOpponentTurnsRemaining,
            nextRound1Pending,
          } = getNextTurnAfterClue(prev.playerCount);
          return {
            ...prev,
            turnStage: nextTurnStage,
            opponentTurnsRemaining: nextOpponentTurnsRemaining,
            round1Pending: nextRound1Pending,
            activeSupply: prev.activeSupply.filter((n) => n !== tileNumber),
            notches: [
              ...prev.notches,
              { id, tileNumber, notchIndex, createdAt: Date.now() },
            ],
            tableTiles: {
              ...prev.tableTiles,
              [tileNumber]: 'clue',
            },
          };
        },
        {
          type: 'categorise',
          summary: `Categorise #${tileNumber} (${formatDotSymbols(TILE_MAP[tileNumber].dots)})?`,
          refId: id,
        }
      );
      return { ok: true, notchIndex };
    },
    [commitChange, state.activeSupply, state.opponentTurnsRemaining, state.secretNumbers, state.turnStage]
  );

  /**
   * Action B (Compare): auto-evaluates Yes/No against secretNumbers[slotIndex]
   * (or accepts an explicit answer if desired).
   */
  const askCompareClue = useCallback(
    (
      slotIndex: number,
      tileNumber: number,
      explicitAnswer?: boolean
    ): { ok: boolean; error?: string; isSameDots?: boolean } => {
      if (state.turnStage !== 'your-clue') {
        return {
          ok: false,
          error:
            state.turnStage === 'your-reveal'
              ? 'Reveal 1 tile into the Shared Supply before asking for a clue.'
              : state.turnStage === 'ask-first-turn'
                ? 'Confirm whether it is your turn first.'
                : `Wait for the remaining ${state.opponentTurnsRemaining} opponent turn(s) to finish before asking your next clue.`,
        };
      }
      const tile = TILE_MAP[tileNumber];
      if (!tile) return { ok: false, error: 'Enter a valid tile number (1–60).' };
      if (!state.activeSupply.includes(tileNumber)) {
        return {
          ok: false,
          error: 'Select a tile currently in the face-up supply.',
        };
      }
      if (state.secretNumbers.includes(tileNumber)) {
        return {
          ok: false,
          error: 'Check the supply tile number on the table — that number cannot be used as a supply clue.',
        };
      }
      const isSameDots =
        explicitAnswer !== undefined
          ? explicitAnswer
          : evaluateCompareDots(state.secretNumbers, slotIndex, tileNumber);

      const id = `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const slotColor = state.slots[slotIndex].color;
      const slotLabel = slotColor
        ? COLOR_META[slotColor].label
        : `Slot ${slotIndex + 1}`;
      commitChange(
        (prev) => {
          const {
            nextTurnStage,
            nextOpponentTurnsRemaining,
            nextRound1Pending,
          } = getNextTurnAfterClue(prev.playerCount);
          return {
            ...prev,
            turnStage: nextTurnStage,
            opponentTurnsRemaining: nextOpponentTurnsRemaining,
            round1Pending: nextRound1Pending,
            activeSupply: prev.activeSupply.filter((n) => n !== tileNumber),
            compares: [
              ...prev.compares,
              {
                id,
                slotIndex,
                tileNumber,
                dots: tile.dots,
                isSameDots,
                createdAt: Date.now(),
              },
            ],
            tableTiles: {
              ...prev.tableTiles,
              [tileNumber]: 'clue',
            },
          };
        },
        {
          type: 'compare',
          summary: `Compare ${slotLabel} with #${tileNumber} (${formatDotSymbols(tile.dots)})`,
          refId: id,
        }
      );
      return { ok: true, isSameDots };
    },
    [commitChange, state.activeSupply, state.opponentTurnsRemaining, state.secretNumbers, state.slots, state.turnStage]
  );

  const resetFullGame = useCallback(() => {
    setState(createInitialGameState());
    setActiveImpactId(null);
  }, []);

  return {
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
  };
}
