export type TileColor = 'green' | 'pink' | 'blue' | 'red' | 'orange';

export type DotCount = 1 | 2 | 3;

export interface TileDef {
  id: number; // 1..60
  color: TileColor;
  dots: DotCount;
}

export type GamePhase = 'setup' | 'opponents' | 'supply-setup' | 'deduction';

export type TurnStage =
  | 'ask-first-turn'
  | 'your-reveal'
  | 'your-clue'
  | 'opp-reveal'
  | 'opp-discard';

export type TableTileSource = 'opponent' | 'supply' | 'clue';

export interface StandSlot {
  index: number; // 0..4 (left '-' to right '+')
  color: TileColor | null;
}

export interface NotchClue {
  id: string;
  tileNumber: number;
  /** 0 = < Slot 1, 1 = Slot 1..2, ..., 5 = > Slot 5 */
  notchIndex: number;
  createdAt: number;
}

export interface CompareClue {
  id: string;
  slotIndex: number;
  tileNumber: number;
  dots: DotCount;
  isSameDots: boolean;
  createdAt: number;
}

export interface SlotEliminationDiff {
  slotIndex: number;
  removedNumbers: number[];
}

export interface ClueLogEntry {
  id: string;
  type: 'categorise' | 'compare' | 'table-tile' | 'supply-reveal';
  summary: string;
  /** Numbers newly eliminated across ALL 5 slots (newly crossed out on the 60-tile board) */
  newlyCrossedOutGlobal: number[];
  /** Per-slot breakdown of which candidates were ruled out by this action */
  perSlotDiffs: SlotEliminationDiff[];
  timestamp: number;
  refId?: string;
}

export interface GameState {
  phase: GamePhase;
  /** Total players in the game (2..4), inferred from Step 2 opponent tiles */
  playerCount: number;
  /** Current turn state machine stage during deduction */
  turnStage: TurnStage;
  /** Remaining opponent turns before it becomes your turn again */
  opponentTurnsRemaining: number;
  /** True until the player takes their very first turn in Round 1 */
  round1Pending: boolean;
  /** Count of opponents who went before the player in Round 1 (max playerCount - 1) */
  round1OpponentsSeen: number;
  /** Secret 5 tile numbers entered by another player during setup, sorted ascending (- to +) */
  secretNumbers: number[];
  slots: StandSlot[];
  notches: NotchClue[];
  compares: CompareClue[];
  /** Currently face-up shared supply tiles (5 between turns, 6 after Reveal a Tile) */
  activeSupply: number[];
  /** Tiles known to be on the table (opponents' stands, face-up supply, or clue tiles) */
  tableTiles: Record<number, TableTileSource>;
  /** History of clue impacts for inspection */
  clueLog: ClueLogEntry[];
}

export interface DeductionResult {
  /** Valid candidate tile numbers for each of the 5 slots */
  slotCandidates: number[][];
  /** Dot counts still possible for each slot (from Compare clues AND remaining candidates) */
  slotAllowedDots: DotCount[][];
  /** Set of all tile numbers still possible for at least one slot */
  globalPossible: Set<number>;
  /** For each tile 1..60, reason(s) it is globally ruled out when globalPossible doesn't contain it */
  tileEliminationReason: Record<number, string>;
  /** Whether any slot has 0 valid candidates (contradiction warning) */
  contradictionSlots: number[];
  /** Numeric [min, max] bounds inferred for each slot */
  slotBounds: Array<{ min: number; max: number }>;
}
