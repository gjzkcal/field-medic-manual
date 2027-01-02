import type { JSX } from "react";

import { ChoiceToggle } from "@/components/ChoiceToggle";
import { SettingsSaveError } from "@/features/settings/SettingsSaveError";
import {
  FONT_SIZE_LABEL,
  FONT_SIZES,
  LINE_HEIGHT_LABEL,
  LINE_HEIGHTS,
  THEME_LABEL,
  THEMES,
  useViewerSettings,
} from "@/features/settings/viewer-settings";

/**
 * テーマ・文字サイズ・行間の操作。変えるとすぐ本文に反映し、settings テーブルに保存する。
 * 設定画面とビューアの「表示」ボタンの両方で使う（読みながらでも変えられるように）。
 */
export function ViewerSettingsFields(): JSX.Element {
  const settings = useViewerSettings((s) => s.settings);
  const update = useViewerSettings((s) => s.update);
  const storageError = useViewerSettings((s) => s.storageError);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">テーマ</span>
        <ChoiceToggle
          aria-label="テーマ"
          options={THEMES}
          value={settings.theme}
          onValueChange={(theme) => {
            update({ theme });
          }}
          labelOf={(v) => THEME_LABEL[v]}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">文字サイズ</span>
        <ChoiceToggle
          aria-label="文字サイズ"
          options={FONT_SIZES}
          value={settings.fontSize}
          onValueChange={(fontSize) => {
            update({ fontSize });
          }}
          labelOf={(v) => FONT_SIZE_LABEL[v]}
          itemClassName="min-w-10"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">行間</span>
        <ChoiceToggle
          aria-label="行間"
          options={LINE_HEIGHTS}
          value={settings.lineHeight}
          onValueChange={(lineHeight) => {
            update({ lineHeight });
          }}
          labelOf={(v) => LINE_HEIGHT_LABEL[v]}
        />
      </div>
      <SettingsSaveError error={storageError} className="text-xs" />
    </div>
  );
}
