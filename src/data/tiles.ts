import { DotCount, TileColor, TileDef } from '../types/game';

export interface ColorMeta {
  id: TileColor;
  label: string;
  hex: string;
  darkHex: string;
  softHex: string;
  characterImage: string;
  characterAlt: string;
}

export const TILE_COLORS: TileColor[] = ['green', 'pink', 'blue', 'red', 'orange'];

export function formatDotSymbols(dots: DotCount): string {
  return '•'.repeat(dots);
}

export const COLOR_META: Record<TileColor, ColorMeta> = {
  green: {
    id: 'green',
    label: 'Green',
    hex: '#229444',
    darkHex: '#176B30',
    softHex: '#D7F1DF',
    characterImage: `${import.meta.env.BASE_URL}assets/characters/green.png`,
    characterAlt: 'Green character with sleepy eyes',
  },
  pink: {
    id: 'pink',
    label: 'Pink',
    hex: '#CC83B1',
    darkHex: '#9C5482',
    softHex: '#F7E5F0',
    characterImage: `${import.meta.env.BASE_URL}assets/characters/pink.png`,
    characterAlt: 'Pink character with flower eyes',
  },
  blue: {
    id: 'blue',
    label: 'Blue',
    hex: '#429BB8',
    darkHex: '#2B728A',
    softHex: '#DCEFF5',
    characterImage: `${import.meta.env.BASE_URL}assets/characters/blue.png`,
    characterAlt: 'Blue character with diamond eyes',
  },
  red: {
    id: 'red',
    label: 'Red',
    hex: '#D22B2B',
    darkHex: '#9A1B1B',
    softHex: '#FBE0E0',
    characterImage: `${import.meta.env.BASE_URL}assets/characters/red.png`,
    characterAlt: 'Red character with side-eye',
  },
  orange: {
    id: 'orange',
    label: 'Orange',
    hex: '#EA9B2E',
    darkHex: '#B67115',
    softHex: '#FCECD5',
    characterImage: `${import.meta.env.BASE_URL}assets/characters/orange.png`,
    characterAlt: 'Orange character with tall eyes',
  },
};

export function getTileColor(tileNumber: number): TileColor {
  const mod = ((tileNumber - 1) % 5) as 0 | 1 | 2 | 3 | 4;
  return TILE_COLORS[mod];
}

export function getTileDots(tileNumber: number): DotCount {
  return (((Math.floor((tileNumber - 1) / 5)) % 3) + 1) as DotCount;
}

export const ALL_TILES: TileDef[] = Array.from({ length: 60 }, (_, idx) => {
  const id = idx + 1;
  return {
    id,
    color: getTileColor(id),
    dots: getTileDots(id),
  };
});

export const TILE_MAP: Record<number, TileDef> = Object.fromEntries(
  ALL_TILES.map((t) => [t.id, t])
);

/** Rows ordered exactly like the official Got Five! game board */
export const BOARD_ROWS: Array<{ color: TileColor; tiles: TileDef[] }> = TILE_COLORS.map(
  (color, rowIdx) => ({
    color,
    tiles: Array.from({ length: 12 }, (_, colIdx) => {
      const id = colIdx * 5 + rowIdx + 1;
      return TILE_MAP[id];
    }),
  })
);
