import type {
  HeartRateThemePlugin,
  ThemeCategory,
  ThemeOptionsMap,
} from './types';

/**
 * Curated ordering for the 12 flagship IP themes.
 * Any additional themes added later appear cleanly after these in ID order.
 */
export const CURATED_THEME_ORDER: readonly string[] = [
  'persona5',
  'super-mario',
  'gta5',
  'minecraft',
  'resident-evil',
  'zelda',
  'cyberpunk2077',
  'pokemon',
  'eva',
  'dragon-ball',
  'sao',
  'jojo',
] as const;

type ThemeModuleExports = {
  default?: unknown;
  [key: string]: unknown;
};

const rawModules = import.meta.glob<ThemeModuleExports>('../themes/*/index.{ts,tsx}', {
  eager: true,
});

function isThemePlugin(candidate: unknown): candidate is HeartRateThemePlugin {
  if (!candidate || typeof candidate !== 'object') {
    return false;
  }
  const plugin = candidate as Partial<HeartRateThemePlugin>;
  return (
    typeof plugin.id === 'string' &&
    plugin.id.length > 0 &&
    typeof plugin.name === 'string' &&
    typeof plugin.Component === 'function' &&
    typeof plugin.zones === 'object' &&
    plugin.zones !== null
  );
}

function extractPlugin(mod: ThemeModuleExports): HeartRateThemePlugin | null {
  if (isThemePlugin(mod.default)) {
    return mod.default;
  }
  for (const exported of Object.values(mod)) {
    if (isThemePlugin(exported)) {
      return exported;
    }
  }
  return null;
}

function sortThemes(plugins: HeartRateThemePlugin[]): HeartRateThemePlugin[] {
  const rankMap = new Map<string, number>(
    CURATED_THEME_ORDER.map((id, idx) => [id, idx])
  );

  return [...plugins].sort((a, b) => {
    const rankA = rankMap.get(a.id);
    const rankB = rankMap.get(b.id);
    if (rankA !== undefined && rankB !== undefined) {
      return rankA - rankB;
    }
    if (rankA !== undefined) return -1;
    if (rankB !== undefined) return 1;
    return a.id.localeCompare(b.id);
  });
}

function loadRegisteredThemes(): HeartRateThemePlugin[] {
  const discovered: HeartRateThemePlugin[] = [];
  const seenIds = new Set<string>();

  for (const [path, mod] of Object.entries(rawModules)) {
    const plugin = extractPlugin(mod);
    if (!plugin) {
      console.warn(`[themeRegistry] Skipped invalid theme module at ${path}`);
      continue;
    }
    if (seenIds.has(plugin.id)) {
      console.warn(`[themeRegistry] Duplicate theme id "${plugin.id}" at ${path}`);
      continue;
    }
    seenIds.add(plugin.id);
    discovered.push(plugin);
  }

  return sortThemes(discovered);
}

const REGISTERED_THEMES: readonly HeartRateThemePlugin[] = loadRegisteredThemes();

/**
 * Returns all discovered theme plugins in curated order (empty array if none exist).
 */
export function getAllThemes(): readonly HeartRateThemePlugin[] {
  return REGISTERED_THEMES;
}

/**
 * Finds a registered theme plugin by its unique id.
 */
export function getThemeById(id: string): HeartRateThemePlugin | undefined {
  return REGISTERED_THEMES.find((theme) => theme.id === id);
}

/**
 * Returns themes filtered by category ('game' | 'anime').
 */
export function getThemesByCategory(category: ThemeCategory): HeartRateThemePlugin[] {
  return REGISTERED_THEMES.filter((theme) => theme.category === category);
}

/**
 * Builds the default options map for a theme plugin, merged with optional persisted values.
 */
export function resolveThemeOptions(
  plugin: HeartRateThemePlugin | undefined,
  saved?: Partial<ThemeOptionsMap>
): ThemeOptionsMap {
  const resolved: ThemeOptionsMap = {};
  if (!plugin?.options) {
    return resolved;
  }
  for (const def of plugin.options) {
    const persisted = saved?.[def.key];
    if (def.type === 'toggle' && typeof persisted === 'boolean') {
      resolved[def.key] = persisted;
    } else if (
      def.type === 'select' &&
      typeof persisted === 'string' &&
      def.options.some((opt) => opt.value === persisted)
    ) {
      resolved[def.key] = persisted;
    } else if (def.type === 'range' && typeof persisted === 'number' && Number.isFinite(persisted)) {
      resolved[def.key] = Math.min(def.max, Math.max(def.min, persisted));
    } else {
      resolved[def.key] = def.defaultValue;
    }
  }
  return resolved;
}
