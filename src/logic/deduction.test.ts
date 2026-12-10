import { describe, expect, it } from 'vitest';
import {
  computeDeduction,
  createInitialGameState,
  diffClueImpact,
  evaluateCategoriseNotch,
  evaluateCompareDots,
  getNextTurnAfterClue,
  getNextTurnAfterDiscard,
  getNextTurnAfterReveal,
  validateInitialSupply,
  validateOpponentTiles,
  validateSetupNumbers,
} from './deduction';
import { GameState } from '../types/game';

function withSlotColors(
  state: GameState,
  colors: Array<'green' | 'pink' | 'blue' | 'red' | 'orange'>
): GameState {
  return {
    ...state,
    slots: state.slots.map((s, idx) => ({ ...s, color: colors[idx] })),
  };
}

describe('Got Five setup & auto-evaluation helpers', () => {
  it('validates 5 setup numbers requiring 1 of each distinct colour', () => {
    // 17 (pink), 23 (blue), 29 (red), 35 (orange), 46 (green) -> all 5 distinct colours & ascending
    const valid = validateSetupNumbers([17, 23, 29, 35, 46]);
    expect(valid.isValid).toBe(true);
    expect(valid.isAscending).toBe(true);
    expect(valid.duplicateColors).toEqual([]);

    // Out-of-order (6, 27, 28, 55, 44) must be invalid until swapped/sorted!
    const outOfOrder = validateSetupNumbers([6, 27, 28, 55, 44]);
    expect(outOfOrder.isAscending).toBe(false);
    expect(outOfOrder.isValid).toBe(false);

    // 1 (green) and 6 (green) duplicate green, missing orange
    const dup = validateSetupNumbers([1, 6, 2, 3, 4]);
    expect(dup.isValid).toBe(false);
    expect(dup.duplicateColors).toEqual(['green']);
    expect(dup.missingColors).toEqual(['orange']);
  });

  it('auto-evaluates Action A (Categorise) notch and Action B (Compare) dots from hidden stand', () => {
    const secret = [17, 23, 29, 35, 46];
    // Tile 37 fits between 35 (slot 3) and 46 (slot 4) -> notch index 4
    expect(evaluateCategoriseNotch(secret, 37)).toBe(4);
    // Tile 10 < 17 -> notch index 0
    expect(evaluateCategoriseNotch(secret, 10)).toBe(0);
    // Tile 55 > 46 -> notch index 5
    expect(evaluateCategoriseNotch(secret, 55)).toBe(5);

    // 23 has 2 dots, 37 has 2 dots -> Yes
    expect(evaluateCompareDots(secret, 1, 37)).toBe(true);
    // 17 has 1 dot, 37 has 2 dots -> No
    expect(evaluateCompareDots(secret, 0, 37)).toBe(false);
  });

  it('validates opponent tiles requiring equal 1..3 per colour (5, 10, or 15 tiles)', () => {
    // 5 tiles (1 of each colour -> 2 players)
    const five = validateOpponentTiles([1, 2, 3, 4, 5]);
    expect(five.isValid).toBe(true);
    expect(five.inferredPlayers).toBe(2);

    // 10 tiles (2 of each colour -> 3 players)
    const ten = validateOpponentTiles([1, 6, 2, 7, 3, 8, 4, 9, 5, 10]);
    expect(ten.isValid).toBe(true);
    expect(ten.inferredPlayers).toBe(3);

    // 15 tiles (3 of each colour -> 4 players)
    const fifteen = validateOpponentTiles([
      1, 6, 11,
      2, 7, 12,
      3, 8, 13,
      4, 9, 14,
      5, 10, 15,
    ]);
    expect(fifteen.isValid).toBe(true);
    expect(fifteen.inferredPlayers).toBe(4);

    // Unbalanced colours (e.g. 2 green, 1 others) -> invalid
    const unbalanced = validateOpponentTiles([1, 6, 2, 3, 4, 5]);
    expect(unbalanced.isValid).toBe(false);

    // More than 3 of one colour -> invalid
    const tooMany = validateOpponentTiles([
      1, 6, 11, 16,
      2, 7, 12, 17,
      3, 8, 13, 18,
      4, 9, 14, 19,
      5, 10, 15, 20,
    ]);
    expect(tooMany.isValid).toBe(false);
    expect(tooMany.maxPerColorExceeded.length).toBe(5);
  });

  it('validates initial 5 supply tiles (1 per colour, no overlap with opponent tiles)', () => {
    const opp = { 1: 'opponent' as const, 2: 'opponent' as const };
    // Overlaps opponent tile 1
    expect(validateInitialSupply([1, 7, 8, 9, 10], opp).isValid).toBe(false);
    // Duplicate green (6 & 11)
    expect(validateInitialSupply([6, 11, 7, 8, 9], opp).isValid).toBe(false);
    // Valid 1 per colour without overlap
    expect(validateInitialSupply([6, 7, 8, 9, 10], opp).isValid).toBe(true);
  });

  it('forbids discarding on player turn and enforces 2P/3P Round 1 turn limits', () => {
    // Player cannot discard on your-reveal or your-clue
    expect(getNextTurnAfterDiscard('your-reveal', 0, false, 0, 2).ok).toBe(false);
    expect(getNextTurnAfterDiscard('your-clue', 0, false, 0, 2).ok).toBe(false);

    // 2-Player Game: Opponent goes Turn 1 (reveal -> discard) -> Turn 2 MUST become your-reveal!
    const p2OppRev = getNextTurnAfterReveal('opp-reveal');
    expect(p2OppRev.nextTurnStage).toBe('opp-discard');
    const p2Turn2 = getNextTurnAfterDiscard('opp-discard', 1, true, 0, 2);
    expect(p2Turn2.ok).toBe(true);
    expect(p2Turn2.nextTurnStage).toBe('your-reveal');
    expect(p2Turn2.nextRound1Pending).toBe(false);

    // 3-Player Game: Turn 1 Opponent discards -> asks Turn 2; Turn 2 Opponent discards -> Turn 3 MUST be your-reveal!
    const p3Turn2 = getNextTurnAfterDiscard('opp-discard', 1, true, 0, 3);
    expect(p3Turn2.nextTurnStage).toBe('ask-first-turn');
    expect(p3Turn2.nextRound1OpponentsSeen).toBe(1);

    const p3Turn3 = getNextTurnAfterDiscard(
      'opp-discard',
      1,
      p3Turn2.nextRound1Pending,
      p3Turn2.nextRound1OpponentsSeen,
      3
    );
    expect(p3Turn3.nextTurnStage).toBe('your-reveal');
    expect(p3Turn3.nextRound1Pending).toBe(false);
    expect(p3Turn3.nextRound1OpponentsSeen).toBe(2);
  });

  it('cycles through playerCount - 1 opponent turns after player asks a clue', () => {
    const rev1 = getNextTurnAfterReveal('your-reveal');
    expect(rev1.ok).toBe(true);
    expect(rev1.nextTurnStage).toBe('your-clue');

    // Player asks a clue in a 3-player game -> 2 opponent turns before player's next turn
    const afterClue = getNextTurnAfterClue(3);
    expect(afterClue.nextTurnStage).toBe('opp-reveal');
    expect(afterClue.nextOpponentTurnsRemaining).toBe(2);

    // Opponent 1 reveals -> opp-discard -> cannot reveal again until discard
    const opp1Rev = getNextTurnAfterReveal(afterClue.nextTurnStage);
    expect(opp1Rev.nextTurnStage).toBe('opp-discard');
    expect(getNextTurnAfterReveal('opp-discard').ok).toBe(false);

    const opp1Disc = getNextTurnAfterDiscard(
      'opp-discard',
      afterClue.nextOpponentTurnsRemaining,
      false,
      0,
      3
    );
    expect(opp1Disc.nextTurnStage).toBe('opp-reveal');
    expect(opp1Disc.nextOpponentTurnsRemaining).toBe(1);

    const opp2Rev = getNextTurnAfterReveal(opp1Disc.nextTurnStage);
    expect(opp2Rev.nextTurnStage).toBe('opp-discard');
    const opp2Disc = getNextTurnAfterDiscard(
      'opp-discard',
      opp1Disc.nextOpponentTurnsRemaining,
      false,
      0,
      3
    );
    expect(opp2Disc.nextTurnStage).toBe('your-reveal');
    expect(opp2Disc.nextOpponentTurnsRemaining).toBe(0);
  });

  it('infers ruled-out dot counts automatically when all candidates with that dot count are eliminated', () => {
    const base = withSlotColors(createInitialGameState(), [
      'pink',
      'green',
      'blue',
      'red',
      'orange',
    ]);
    // Blue 3-dot tiles are 13, 28, 43, 58; mark 13 & 28 on table and categorise 20 (> slot 2)
    // Slot 0 (Pink min 2) < Slot 1 (Green min 6) < Slot 2 (Blue > 6) -> leaves 8 (2•) and 18 (1•); 3 dots must be ruled out!
    const state: GameState = {
      ...base,
      notches: [{ id: 'n1', tileNumber: 20, notchIndex: 3, createdAt: 1 }],
      tableTiles: { 13: 'supply' },
    };
    const ded = computeDeduction(state);
    expect(ded.slotCandidates[2]).toEqual([8, 18]);
    expect(ded.slotAllowedDots[2]).toEqual([1, 2]);
  });
});

describe('Got Five deduction engine', () => {
  it('propagates ascending colour bounds when all 5 slot colours are known', () => {
    const state = withSlotColors(createInitialGameState(), [
      'pink',
      'blue',
      'red',
      'orange',
      'green',
    ]);
    const ded = computeDeduction(state);
    expect(ded.slotCandidates[0]).toEqual([2, 7, 12, 17, 22, 27, 32, 37, 42, 47, 52]);
    expect(ded.slotCandidates[4]).not.toContain(1);
    expect(ded.slotCandidates[4][0]).toBe(6);
    expect(ded.slotCandidates[3]).not.toContain(60);
    expect(ded.slotCandidates[3][ded.slotCandidates[3].length - 1]).toBe(55);
    expect(ded.globalPossible.has(1)).toBe(false);
    expect(ded.globalPossible.has(57)).toBe(false);
    expect(ded.globalPossible.has(60)).toBe(false);
  });

  it('narrows bounds accurately on Categorise notch clue and reports eliminated candidates', () => {
    const prev = withSlotColors(createInitialGameState(), [
      'pink',
      'blue',
      'red',
      'orange',
      'green',
    ]);
    const next: GameState = {
      ...prev,
      notches: [{ id: 'n1', tileNumber: 37, notchIndex: 3, createdAt: 1 }],
    };

    const ded = computeDeduction(next);
    expect(Math.max(...ded.slotCandidates[0])).toBeLessThan(37);
    expect(Math.max(...ded.slotCandidates[1])).toBeLessThan(37);
    expect(Math.max(...ded.slotCandidates[2])).toBeLessThan(37);
    expect(Math.min(...ded.slotCandidates[3])).toBeGreaterThan(37);
    expect(Math.min(...ded.slotCandidates[4])).toBeGreaterThan(37);
    expect(ded.globalPossible.has(37)).toBe(false);

    const diff = diffClueImpact(prev, next, 'categorise', 'Categorised 37 between Slot 3 & Slot 4');
    expect(diff.newlyCrossedOutGlobal).toContain(37);
    expect(diff.newlyCrossedOutGlobal).toEqual(
      expect.arrayContaining([37, 42, 47, 52])
    );
    expect(diff.perSlotDiffs.length).toBe(5);
  });

  it('applies Compare dot clues (Yes / No) and shows exact newly crossed out candidates', () => {
    const prev = withSlotColors(createInitialGameState(), [
      'pink',
      'blue',
      'red',
      'orange',
      'green',
    ]);
    const next: GameState = {
      ...prev,
      compares: [
        {
          id: 'c1',
          slotIndex: 1,
          tileNumber: 37,
          dots: 2,
          isSameDots: true,
          createdAt: 1,
        },
      ],
    };

    const ded = computeDeduction(next);
    expect(ded.slotCandidates[1]).toEqual([8, 23, 38, 53]);

    const diff = diffClueImpact(prev, next, 'compare', 'Compare Slot 2 (Blue) with 37 (••): Yes');
    const slot1Diff = diff.perSlotDiffs.find((d) => d.slotIndex === 1);
    expect(slot1Diff).toBeDefined();
    expect(slot1Diff?.removedNumbers).toEqual([3, 13, 18, 28, 33, 43, 48]);
    expect(diff.newlyCrossedOutGlobal).toEqual(
      expect.arrayContaining([3, 13, 18, 28, 33, 37, 43, 48])
    );
  });

  it('propagates singleton deduction across ascending slots', () => {
    const state: GameState = {
      ...withSlotColors(createInitialGameState(), ['pink', 'blue', 'red', 'orange', 'green']),
      notches: [
        { id: 'n1', tileNumber: 12, notchIndex: 0, createdAt: 1 },
        { id: 'n2', tileNumber: 20, notchIndex: 1, createdAt: 2 },
      ],
    };
    const ded = computeDeduction(state);
    expect(ded.slotCandidates[0]).toEqual([17]);
  });
});
