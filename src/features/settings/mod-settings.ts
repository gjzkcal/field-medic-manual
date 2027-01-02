// 使っている ACE Medical の MOD。トリアージのフローは、これを見て branch ノードで自動に分岐する。
// settings のキー `mods` に保存する。
import { create } from "zustand";

import { MOD_TARGET_LABELS } from "@/features/content/meta";
import { ALWAYS_ACTIVE_MODS, type ActiveMods } from "@/features/triage/runner";
import type { ModTarget } from "@/lib/bindings/ModTarget";
import { errorMessage, settingsGet, settingsSet } from "@/lib/tauri";

/** 設定で切り替える MOD（表示と保存の順）。Core は常にあり、Defibrillation は未公開なので出さない */
export const SELECTABLE_MODS = [
  "hitzones",
  "circulation",
  "breathing",
  "ai",
] as const satisfies readonly ModTarget[];
export type SelectableMod = (typeof SELECTABLE_MODS)[number];

export interface ModSettings {
  enabled: SelectableMod[];
}

// 作者の普段の組み合わせ。同じサーバーで遊ぶ友人は設定しなくてよい
export const DEFAULT_MOD_SETTINGS: ModSettings = { enabled: ["circulation", "breathing"] };

const MODS_KEY = "mods";

export function isSelectableMod(value: unknown): value is SelectableMod {
  return SELECTABLE_MODS.some((mod) => mod === value);
}

export function parseModSettings(value: unknown): ModSettings {
  const record: Record<string, unknown> =
    typeof value === "object" && value !== null ? Object.fromEntries(Object.entries(value)) : {};
  const enabled = record["enabled"];
  if (!Array.isArray(enabled)) {
    return DEFAULT_MOD_SETTINGS;
  }
  const items: unknown[] = enabled;
  const chosen = new Set(items.filter((item) => isSelectableMod(item)));
  return { enabled: SELECTABLE_MODS.filter((mod) => chosen.has(mod)) };
}

/** どちらも parseModSettings が決まった順に並べているので、順に比べる */
function sameMods(a: ModSettings, b: ModSettings): boolean {
  return a.enabled.length === b.enabled.length && a.enabled.every((mod, i) => mod === b.enabled[i]);
}

/** branch ノードの判定に使う、有効な MOD の集合 */
export function activeMods(settings: ModSettings): ActiveMods {
  return new Set<ModTarget>([...ALWAYS_ACTIVE_MODS, ...settings.enabled]);
}

/** 「Core + Circulation + Breathing」の形の 1 行 */
export function modSummary(settings: ModSettings): string {
  const mods: ModTarget[] = ["core", ...settings.enabled];
  return mods.map((mod) => MOD_TARGET_LABELS[mod]).join(" + ");
}

interface ModSettingsState {
  settings: ModSettings;
  storageError: string | null;
  setEnabled: (mod: SelectableMod, enabled: boolean) => void;
}

export const useModSettings = create<ModSettingsState>()((set, get) => ({
  settings: DEFAULT_MOD_SETTINGS,
  storageError: null,
  setEnabled: (mod, enabled) => {
    const current = get().settings.enabled.filter((m) => m !== mod);
    const settings = parseModSettings({ enabled: enabled ? [...current, mod] : current });
    set({ settings });
    settingsSet(MODS_KEY, settings).then(
      () => {
        set({ storageError: null });
      },
      (error: unknown) => {
        set({ storageError: errorMessage(error) });
      },
    );
  },
}));

/** 起動時と、小窓を出すたびに読む（設定はメインの設定画面で変えるため）。読めなければ既定値のまま。 */
export async function loadModSettings(): Promise<void> {
  try {
    const settings = parseModSettings(await settingsGet(MODS_KEY));
    // 小窓は出すたびに読み直す。同じ値で置き換えると、開いている本文が作り直され、検索語のハイライトなどが消える
    if (!sameMods(settings, useModSettings.getState().settings)) {
      useModSettings.setState({ settings });
    }
  } catch (error: unknown) {
    useModSettings.setState({ storageError: errorMessage(error) });
  }
}
