import { ALL_TILES, TILE_COLORS, TILE_MAP } from '../data/tiles';
import {
  ClueLogEntry,
  DeductionResult,
  DotCount,
  GameState,
  SlotEliminationDiff,
  StandSlot,
  TableTileSource,
  TileColor,
  TurnStage,
} from '../types/game';

export function createInitialSlots(): StandSlot[] {
  return Array.from({ length: 5 }, (_, index) => ({
    index,
    color: null,
  }));
}

export function createInitialGameState(): GameState {
  return {
    phase: 'setup',
    playerCount: 2,
    turnStage: 'ask-first-turn',
    opponentTurnsRemaining: 0,
    round1Pending: true,
    round1OpponentsSeen: 0,
    secretNumbers: [],
    slots: createInitialSlots(),
    notches: [],
    compares: [],
    activeSupply: [],
    tableTiles: {},
    clueLog: [],
  };
}

/**
 * Validates the 5 numbers entered by another player during setup:
 * must be 5 integers in 1..60 with all 5 distinct colours.
 */
export function validateSetupNumbers(numbers: Array<number | null>): {
  isValid: boolean;
  hasAllFiveNumbers: boolean;
  hasDistinctColors: boolean;
  isAscending: boolean;
  duplicateColors: TileColor[];
  missingColors: TileColor[];
} {
  const validNums = numbers.filter(
    (n): n is number => n !== null && Number.isInteger(n) && n >= 1 && n <= 60
  );
  const hasAllFiveNumbers = validNums.length === 5;

  const colorCounts: Record<TileColor, number> = {
    green: 0,
    pink: 0,
    blue: 0,
    red: 0,
    orange: 0,
  };
  for (const num of validNums) {
    colorCounts[TILE_MAP[num].color] += 1;
  }

  const duplicateColors = TILE_COLORS.filter((c) => colorCounts[c] > 1);
  const missingColors = TILE_COLORS.filter((c) => colorCounts[c] === 0);
  const hasDistinctColors = hasAllFiveNumbers && duplicateColors.length === 0;

  const isAscending =
    hasAllFiveNumbers &&
    validNums.every((n, idx) => idx === 0 || n > validNums[idx - 1]);

  return {
    isValid: hasAllFiveNumbers && hasDistinctColors && isAscending,
    hasAllFiveNumbers,
    hasDistinctColors,
    isAscending,
    duplicateColors,
    missingColors,
  };
}

/**
 * Validates selected opponent tiles in Phase 2:
 * - Total must be 5, 10, or 15 (1, 2, or 3 opponents; max 4 players total)
 * - Every colour must have the exact same count k (1, 2, or 3)
 */
export function validateOpponentTiles(tileIds: number[]): {
  isValid: boolean;
  total: number;
  countsByColor: Record<TileColor, number>;
  maxPerColorExceeded: TileColor[];
  expectedPerColor: number;
  inferredPlayers: number | null;
  reason: string | null;
} {
  const uniqueIds = Array.from(new Set(tileIds)).filter(
    (id) => Number.isInteger(id) && id >= 1 && id <= 60
  );
  const countsByColor: Record<TileColor, number> = {
    green: 0,
    pink: 0,
    blue: 0,
    red: 0,
    orange: 0,
  };

  for (const id of uniqueIds) {
    countsByColor[TILE_MAP[id].color] += 1;
  }

  const counts = TILE_COLORS.map((c) => countsByColor[c]);
  const maxCount = Math.max(...counts);
  const minCount = Math.min(...counts);
  const maxPerColorExceeded = TILE_COLORS.filter((c) => countsByColor[c] > 3);
  const expectedPerColor = Math.min(3, Math.max(1, maxCount));

  const isBalanced = maxCount >= 1 && maxCount <= 3 && maxCount === minCount;
  const total = uniqueIds.length;
  const isValidTotal = total === 5 || total === 10 || total === 15;
  const isValid = isBalanced && isValidTotal && maxPerColorExceeded.length === 0;

  let reason: string | null = null;
  if (total === 0) {
    reason = 'Select 5, 10, or 15 opponent tiles (1–3 per colour).';
  } else if (maxPerColorExceeded.length > 0) {
    reason = 'Maximum 3 tiles per colour allowed (up to 4 players).';
  } else if (!isBalanced) {
    reason = `All 5 colours must have the same count (${expectedPerColor} per colour for ${
      expectedPerColor * 5
    } tiles).`;
  }

  return {
    isValid,
    total,
    countsByColor,
    maxPerColorExceeded,
    expectedPerColor,
    inferredPlayers: isValid ? maxCount + 1 : null,
    reason,
  };
}

/**
 * Validates the 5 initial face-up supply tiles in Step 3:
 * must be exactly 5 tiles, 1 of each colour, none overlapping opponent tiles.
 */
export function validateInitialSupply(
  tileIds: number[],
  opponentTiles: Record<number, TableTileSource>
): {
  isValid: boolean;
  total: number;
  countsByColor: Record<TileColor, number>;
  duplicateColors: TileColor[];
  missingColors: TileColor[];
  overlapsOpponent: number[];
} {
  const uniqueIds = Array.from(new Set(tileIds)).filter(
    (id) => Number.isInteger(id) && id >= 1 && id <= 60
  );
  const countsByColor: Record<TileColor, number> = {
    green: 0,
    pink: 0,
    blue: 0,
    red: 0,
    orange: 0,
  };
  const overlapsOpponent: number[] = [];

  for (const id of uniqueIds) {
    countsByColor[TILE_MAP[id].color] += 1;
    if (opponentTiles[id]) overlapsOpponent.push(id);
  }

  const duplicateColors = TILE_COLORS.filter((c) => countsByColor[c] > 1);
  const missingColors = TILE_COLORS.filter((c) => countsByColor[c] === 0);
  const isValid =
    uniqueIds.length === 5 &&
    duplicateColors.length === 0 &&
    missingColors.length === 0 &&
    overlapsOpponent.length === 0;

  return {
    isValid,
    total: uniqueIds.length,
    countsByColor,
    duplicateColors,
    missingColors,
    overlapsOpponent,
  };
}

/**
 * Evaluates Action A (Categorise) against the hidden secretNumbers.
 */
export function evaluateCategoriseNotch(secretNumbers: number[], tileNumber: number): number {
  return secretNumbers.filter((n) => n < tileNumber).length;
}

/**
 * Evaluates Action B (Compare) against the hidden secretNumbers[slotIndex].
 */
export function evaluateCompareDots(
  secretNumbers: number[],
  slotIndex: number,
  tileNumber: number
): boolean {
  const secretTile = TILE_MAP[secretNumbers[slotIndex]];
  const clueTile = TILE_MAP[tileNumber];
  return secretTile.dots === clueTile.dots;
}

/**
 * Computes effective allowed dot counts for a slot from CompareClues targeting that slot.
 */
export function getSlotEffectiveAllowedDots(state: GameState, slotIndex: number): DotCount[] {
  const base = new Set<DotCount>([1, 2, 3]);
  for (const clue of state.compares) {
    if (clue.slotIndex !== slotIndex) continue;
    if (clue.isSameDots) {
      for (const d of [1, 2, 3] as DotCount[]) {
        if (d !== clue.dots) base.delete(d);
      }
    } else {
      base.delete(clue.dots);
    }
  }
  return ([1, 2, 3] as DotCount[]).filter((d) => base.has(d));
}

/**
 * Runs constraint propagation across all 5 stand slots in ascending order (- to +).
 */
export function computeDeduction(state: GameState): DeductionResult {
  const tableSet = new Set(Object.keys(state.tableTiles).map(Number));

  for (const n of state.notches) {
    tableSet.add(n.tileNumber);
  }
  for (const c of state.compares) {
    tableSet.add(c.tileNumber);
  }

  const claimedColors = new Set<TileColor>();
  for (const slot of state.slots) {
    if (slot.color) claimedColors.add(slot.color);
  }

  const slotBounds = Array.from({ length: 5 }, () => ({ min: 1, max: 60 }));
  for (const clue of state.notches) {
    for (let i = 0; i < clue.notchIndex; i++) {
      slotBounds[i].max = Math.min(slotBounds[i].max, clue.tileNumber - 1);
    }
    for (let i = clue.notchIndex; i < 5; i++) {
      slotBounds[i].min = Math.max(slotBounds[i].min, clue.tileNumber + 1);
    }
  }

  const slotCandidates: number[][] = state.slots.map((slot, idx) => {
    const allowedDots = new Set(getSlotEffectiveAllowedDots(state, idx));
    const { min, max } = slotBounds[idx];

    return ALL_TILES.filter((tile) => {
      if (tableSet.has(tile.id)) return false;
      if (tile.id < min || tile.id > max) return false;
      if (!allowedDots.has(tile.dots)) return false;
      if (slot.color) {
        if (tile.color !== slot.color) return false;
      } else if (claimedColors.has(tile.color)) {
        return false;
      }
      return true;
    }).map((t) => t.id);
  });

  let changed = true;
  let guard = 0;
  while (changed && guard < 12) {
    changed = false;
    guard++;

    for (let i = 1; i < 5; i++) {
      const prev = slotCandidates[i - 1];
      if (prev.length === 0) continue;
      const minPrev = prev[0];
      const beforeLen = slotCandidates[i].length;
      slotCandidates[i] = slotCandidates[i].filter((n) => n > minPrev);
      if (slotCandidates[i].length !== beforeLen) changed = true;
    }

    for (let i = 3; i >= 0; i--) {
      const next = slotCandidates[i + 1];
      if (next.length === 0) continue;
      const maxNext = next[next.length - 1];
      const beforeLen = slotCandidates[i].length;
      slotCandidates[i] = slotCandidates[i].filter((n) => n < maxNext);
      if (slotCandidates[i].length !== beforeLen) changed = true;
    }

    for (let i = 0; i < 5; i++) {
      if (slotCandidates[i].length === 1) {
        const fixedNum = slotCandidates[i][0];
        const fixedColor = TILE_MAP[fixedNum].color;
        for (let j = 0; j < 5; j++) {
          if (j === i) continue;
          const beforeLen = slotCandidates[j].length;
          slotCandidates[j] = slotCandidates[j].filter((n) => {
            if (n === fixedNum) return false;
            if (!state.slots[j].color && TILE_MAP[n].color === fixedColor) return false;
            return true;
          });
          if (slotCandidates[j].length !== beforeLen) changed = true;
        }
      }
    }
  }

  for (let i = 0; i < 5; i++) {
    const cands = slotCandidates[i];
    if (cands.length > 0) {
      slotBounds[i] = {
        min: Math.max(slotBounds[i].min, cands[0]),
        max: Math.min(slotBounds[i].max, cands[cands.length - 1]),
      };
    }
  }

  const globalPossible = new Set<number>();
  const contradictionSlots: number[] = [];
  for (let i = 0; i < 5; i++) {
    if (slotCandidates[i].length === 0) {
      contradictionSlots.push(i);
    }
    for (const num of slotCandidates[i]) {
      globalPossible.add(num);
    }
  }

  const tileEliminationReason: Record<number, string> = {};
  for (const tile of ALL_TILES) {
    if (globalPossible.has(tile.id)) continue;
    if (tableSet.has(tile.id)) {
      const src = state.tableTiles[tile.id];
      tileEliminationReason[tile.id] =
        src === 'opponent'
          ? 'Visible on opponent stand'
          : src === 'supply'
            ? 'Face-up near supply'
            : 'Used as clue tile';
    } else {
      tileEliminationReason[tile.id] = 'Ruled out by stand clues';
    }
  }

  const slotAllowedDots: DotCount[][] = state.slots.map((_, idx) => {
    const explicit = getSlotEffectiveAllowedDots(state, idx);
    const cands = slotCandidates[idx];
    if (cands.length === 0) return explicit;
    const candDots = new Set(cands.map((n) => TILE_MAP[n].dots));
    return explicit.filter((d) => candDots.has(d));
  });

  return {
    slotCandidates,
    slotAllowedDots,
    globalPossible,
    tileEliminationReason,
    contradictionSlots,
    slotBounds,
  };
}

/**
 * Computes which candidates were newly eliminated between two GameStates.
 */
export function diffClueImpact(
  prevState: GameState,
  nextState: GameState,
  type: ClueLogEntry['type'],
  summary: string,
  refId?: string
): ClueLogEntry {
  const prevDed = computeDeduction(prevState);
  const nextDed = computeDeduction(nextState);

  const newlyCrossedOutGlobal = ALL_TILES.map((t) => t.id).filter(
    (id) => prevDed.globalPossible.has(id) && !nextDed.globalPossible.has(id)
  );

  const perSlotDiffs: SlotEliminationDiff[] = [];
  for (let i = 0; i < 5; i++) {
    const nextSet = new Set(nextDed.slotCandidates[i]);
    const removedNumbers = prevDed.slotCandidates[i].filter((n) => !nextSet.has(n));
    if (removedNumbers.length > 0) {
      perSlotDiffs.push({
        slotIndex: i,
        removedNumbers,
      });
    }
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    summary,
    newlyCrossedOutGlobal,
    perSlotDiffs,
    timestamp: Date.now(),
    refId,
  };
}

export function getNextTurnAfterReveal(turnStage: TurnStage): {
  ok: boolean;
  nextTurnStage?: TurnStage;
  error?: string;
} {
  if (turnStage === 'ask-first-turn') {
    return {
      ok: false,
      error: 'First confirm whether it is your turn or an opponent’s turn.',
    };
  }
  if (turnStage === 'your-reveal') {
    return { ok: true, nextTurnStage: 'your-clue' };
  }
  if (turnStage === 'opp-reveal') {
    return { ok: true, nextTurnStage: 'opp-discard' };
  }
  if (turnStage === 'opp-discard') {
    return {
      ok: false,
      error:
        'Discard 1 supply tile used by the opponent ("Used ×") before revealing the next tile.',
    };
  }
  return {
    ok: false,
    error: 'On your turn you must ask Clue A or B — you cannot reveal again yet.',
  };
}

export function getNextTurnAfterDiscard(
  turnStage: TurnStage,
  opponentTurnsRemaining: number,
  round1Pending: boolean,
  round1OpponentsSeen: number,
  playerCount: number
): {
  ok: boolean;
  nextTurnStage: TurnStage;
  nextOpponentTurnsRemaining: number;
  nextRound1Pending: boolean;
  nextRound1OpponentsSeen: number;
} {
  if (turnStage !== 'opp-discard') {
    return {
      ok: false,
      nextTurnStage: turnStage,
      nextOpponentTurnsRemaining: opponentTurnsRemaining,
      nextRound1Pending: round1Pending,
      nextRound1OpponentsSeen: round1OpponentsSeen,
    };
  }

  if (round1Pending) {
    const nextSeen = round1OpponentsSeen + 1;
    const maxOpponentsBeforeMe = Math.max(1, playerCount - 1);
    if (nextSeen >= maxOpponentsBeforeMe) {
      // Maximum opponents before player reached -> MUST be active player's turn now!
      return {
        ok: true,
        nextTurnStage: 'your-reveal',
        nextOpponentTurnsRemaining: 0,
        nextRound1Pending: false,
        nextRound1OpponentsSeen: nextSeen,
      };
    }
    return {
      ok: true,
      nextTurnStage: 'ask-first-turn',
      nextOpponentTurnsRemaining: 0,
      nextRound1Pending: true,
      nextRound1OpponentsSeen: nextSeen,
    };
  }

  const remaining = Math.max(0, opponentTurnsRemaining - 1);
  return {
    ok: true,
    nextTurnStage: remaining > 0 ? 'opp-reveal' : 'your-reveal',
    nextOpponentTurnsRemaining: remaining,
    nextRound1Pending: false,
    nextRound1OpponentsSeen: round1OpponentsSeen,
  };
}

export function getNextTurnAfterClue(playerCount: number): {
  nextTurnStage: TurnStage;
  nextOpponentTurnsRemaining: number;
  nextRound1Pending: boolean;
} {
  const opponents = Math.max(1, playerCount - 1);
  return {
    nextTurnStage: 'opp-reveal',
    nextOpponentTurnsRemaining: opponents,
    nextRound1Pending: false,
  };
}
