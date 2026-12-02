export type McHeartMode = 'normal' | 'poison' | 'wither' | 'freezing' | 'absorption';
export type McHeartFill = 'full' | 'half' | 'empty';

interface McHeartPalette {
  outline: string;
  fill: string;
  highlight: string;
  shade: string;
  glint: string;
}

const HEART_PALETTES: Record<McHeartMode, McHeartPalette> = {
  normal: {
    outline: '#490A0A',
    fill: '#B81E1E',
    highlight: '#F34848',
    shade: '#8A1212',
    glint: '#FFFFFF',
  },
  poison: {
    outline: '#224414',
    fill: '#4E9331',
    highlight: '#7EBA34',
    shade: '#386B22',
    glint: '#D9FF9E',
  },
  wither: {
    outline: '#0F0F0F',
    fill: '#232323',
    highlight: '#484848',
    shade: '#171717',
    glint: '#888888',
  },
  freezing: {
    outline: '#23495E',
    fill: '#7CAFC6',
    highlight: '#BAE6FD',
    shade: '#4D849E',
    glint: '#FFFFFF',
  },
  absorption: {
    outline: '#694404',
    fill: '#DE9C1F',
    highlight: '#FCD640',
    shade: '#B87A10',
    glint: '#FFFCE0',
  },
};

/**
 * Authentic 9x9 pixel-grid Minecraft Heart SVG.
 */
export function McHeartSvg({
  mode,
  fill,
  size = 20,
}: {
  mode: McHeartMode;
  fill: McHeartFill;
  size?: number;
}) {
  const pal = HEART_PALETTES[mode];
  const emptyBg = '#282828';
  const showLeft = fill === 'full' || fill === 'half';
  const showRight = fill === 'full';

  const cellColor = (x: number, y: number): string => {
    const isLeft = x <= 4;
    const isLit = isLeft ? showLeft : showRight;
    if (!isLit) return emptyBg;
    if (x === 2 && y === 2) return pal.glint;
    if (y === 1 || (y === 2 && (x === 1 || x === 6))) return pal.highlight;
    if (y >= 5 || x >= 6) return pal.shade;
    return pal.fill;
  };

  // 9x9 heart silhouette: '#' = interior, 'O' = outline
  const rows = [
    '.OO...OO.',
    'O##O.O##O',
    'O###O###O',
    'O#######O',
    'O#######O',
    '.O#####O.',
    '..O###O..',
    '...O#O...',
    '....O....',
  ] as const;

  return (
    <svg
      viewBox="0 0 9 9"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rows.map((row, y) =>
        row.split('').map((ch, x) => {
          if (ch === '.') return null;
          const color = ch === 'O' ? pal.outline : cellColor(x, y);
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} />;
        })
      )}
    </svg>
  );
}

/**
 * 9x9 pixel-grid Iron Armor Chestplate SVG.
 */
export function McArmorSvg({ filled, size = 16 }: { filled: boolean; size?: number }) {
  const fill = filled ? '#D4D8DF' : '#2E323A';
  const hi = filled ? '#FFFFFF' : '#404550';
  const outline = '#121316';
  const rows = [
    '.OO...OO.',
    'O##O.O##O',
    'O###O###O',
    'O#######O',
    '.O#####O.',
    '.O#####O.',
    '.O#####O.',
    '.O#####O.',
    '..OOOOO..',
  ] as const;

  return (
    <svg viewBox="0 0 9 9" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {rows.map((row, y) =>
        row.split('').map((ch, x) => {
          if (ch === '.') return null;
          const color = ch === 'O' ? outline : y <= 2 && x <= 3 ? hi : fill;
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} />;
        })
      )}
    </svg>
  );
}

/**
 * 9x9 pixel-grid Hunger Drumstick SVG.
 */
export function McHungerSvg({ filled, size = 16 }: { filled: boolean; size?: number }) {
  const meat = filled ? '#B86A36' : '#2F2620';
  const hi = filled ? '#DF9358' : '#42362E';
  const bone = filled ? '#F3ECE1' : '#57534E';
  const outline = '#1A110B';

  return (
    <svg viewBox="0 0 9 9" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="0" width="3" height="1" fill={outline} />
      <rect x="3" y="1" width="1" height="1" fill={outline} />
      <rect x="4" y="1" width="3" height="1" fill={hi} />
      <rect x="7" y="1" width="1" height="1" fill={outline} />
      <rect x="2" y="2" width="1" height="3" fill={outline} />
      <rect x="3" y="2" width="4" height="3" fill={meat} />
      <rect x="4" y="2" width="2" height="1" fill={hi} />
      <rect x="7" y="2" width="1" height="3" fill={outline} />
      <rect x="3" y="5" width="4" height="1" fill={outline} />
      <rect x="2" y="5" width="1" height="2" fill={bone} />
      <rect x="1" y="6" width="1" height="2" fill={bone} />
      <rect x="0" y="7" width="1" height="1" fill={outline} />
    </svg>
  );
}

export function DiamondSwordSprite({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="12" y="1" width="3" height="3" fill="#2DD4BF" />
      <rect x="11" y="2" width="2" height="2" fill="#5EEAD4" />
      <rect x="9" y="4" width="3" height="3" fill="#2DD4BF" />
      <rect x="7" y="6" width="3" height="3" fill="#0D9488" />
      <rect x="5" y="8" width="3" height="3" fill="#2DD4BF" />
      <rect x="3" y="8" width="2" height="2" fill="#5C3A1B" />
      <rect x="6" y="11" width="2" height="2" fill="#5C3A1B" />
      <rect x="4" y="10" width="2" height="2" fill="#78350F" />
      <rect x="2" y="12" width="2" height="2" fill="#92400E" />
      <rect x="1" y="13" width="2" height="2" fill="#D97706" />
    </svg>
  );
}

export function GoldenAppleSprite({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {/* Stem & leaf */}
      <rect x="7" y="1" width="2" height="2" fill="#78350F" />
      <rect x="9" y="2" width="2" height="1" fill="#4ADE80" />
      {/* Gold apple outline & body */}
      <rect x="4" y="3" width="8" height="1" fill="#854D0E" />
      <rect x="3" y="4" width="10" height="8" fill="#FCD640" stroke="#854D0E" strokeWidth="1" />
      <rect x="4" y="5" width="3" height="3" fill="#FFF8B8" />
      <rect x="9" y="7" width="3" height="4" fill="#DE9C1F" />
      <rect x="4" y="12" width="8" height="1" fill="#854D0E" />
      <rect x="5" y="13" width="6" height="1" fill="#854D0E" />
    </svg>
  );
}

export function TotemOfUndyingSprite({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {/* Head */}
      <rect x="5" y="1" width="6" height="5" fill="#FCD640" stroke="#854D0E" strokeWidth="1" />
      {/* Emerald eyes */}
      <rect x="6" y="3" width="1" height="1" fill="#22C55E" />
      <rect x="9" y="3" width="1" height="1" fill="#22C55E" />
      {/* Nose/chest */}
      <rect x="7" y="4" width="2" height="2" fill="#DE9C1F" />
      {/* Outstretched wings/arms */}
      <rect x="1" y="6" width="4" height="3" fill="#FCD640" stroke="#854D0E" strokeWidth="1" />
      <rect x="11" y="6" width="4" height="3" fill="#FCD640" stroke="#854D0E" strokeWidth="1" />
      {/* Body */}
      <rect x="5" y="6" width="6" height="6" fill="#FBBF24" stroke="#854D0E" strokeWidth="1" />
      <rect x="6" y="7" width="4" height="2" fill="#FFF8B8" />
      <rect x="6" y="12" width="4" height="3" fill="#DE9C1F" stroke="#854D0E" strokeWidth="1" />
    </svg>
  );
}

export function DiamondPickaxeSprite({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="2" width="7" height="2" fill="#2DD4BF" />
      <rect x="10" y="3" width="3" height="2" fill="#5EEAD4" />
      <rect x="11" y="5" width="2" height="4" fill="#0D9488" />
      <rect x="8" y="4" width="2" height="2" fill="#78350F" />
      <rect x="6" y="6" width="2" height="2" fill="#92400E" />
      <rect x="4" y="8" width="2" height="2" fill="#78350F" />
      <rect x="2" y="10" width="2" height="3" fill="#92400E" />
    </svg>
  );
}

export function EnderPearlSprite({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="5" y="2" width="6" height="12" fill="#0F766E" />
      <rect x="3" y="4" width="10" height="8" fill="#0D9488" />
      <rect x="5" y="4" width="6" height="6" fill="#2DD4BF" />
      <rect x="6" y="5" width="2" height="2" fill="#CCFBF1" />
    </svg>
  );
}

export function SteakSprite({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="3" y="5" width="10" height="6" fill="#7C2D12" />
      <rect x="4" y="4" width="8" height="7" fill="#9A3412" />
      <rect x="5" y="6" width="4" height="2" fill="#EA580C" />
      <rect x="9" y="7" width="2" height="2" fill="#FDE68A" />
    </svg>
  );
}

export function TorchSprite({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="7" y="2" width="2" height="2" fill="#FEF08A" />
      <rect x="6" y="4" width="4" height="2" fill="#FB923C" />
      <rect x="7" y="6" width="2" height="8" fill="#78350F" />
    </svg>
  );
}

export function RedstoneClockSprite({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="2" width="8" height="12" fill="#FACC15" />
      <rect x="2" y="4" width="12" height="8" fill="#EAB308" />
      <rect x="4" y="4" width="8" height="8" fill="#1E293B" />
      <rect x="5" y="5" width="6" height="3" fill="#38BDF8" />
      <rect x="7" y="7" width="2" height="4" fill="#EF4444" />
    </svg>
  );
}
