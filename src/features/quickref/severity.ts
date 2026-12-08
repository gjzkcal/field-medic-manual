// クイック表の重症度。原稿には言葉で書き、DB には 1〜4 で入れる。
// 色だけで伝えないよう、画面では色と言葉を並べて出す。

/** 1 = 軽度 … 4 = 致命的 の順 */
export const SEVERITY_NAMES = ["軽度", "中等度", "重度", "致命的"] as const;
export type SeverityName = (typeof SEVERITY_NAMES)[number];
export type Severity = 1 | 2 | 3 | 4;
export const SEVERITIES: readonly Severity[] = [1, 2, 3, 4];

export function severityOfName(name: SeverityName): Severity {
  switch (name) {
    case "軽度":
      return 1;
    case "中等度":
      return 2;
    case "重度":
      return 3;
    case "致命的":
      return 4;
  }
}

/** DB の値を重症度にする。範囲外は Rust の CHECK で入らないが、型を絞るために最も近い値に丸める */
export function toSeverity(value: number): Severity {
  if (value <= 1) {
    return 1;
  }
  if (value >= 4) {
    return 4;
  }
  return value < 2.5 ? 2 : 3;
}

export function severityName(severity: Severity): SeverityName {
  return SEVERITY_NAMES[severity - 1] ?? "致命的";
}

// 枠と点の色（1 = 緑、2 = 黄、3 = 橙、4 = 赤）は、地と 3:1 で見分けられる濃さにする（WCAG 2.2 の 1.4.11）。
// 500 はダークの地では十分に濃いが、ライトの地では 1.9〜2.8:1 しかないので、ライトだけ濃い番号にする。
// 橙だけ 600 なのは、700 にすると赤の 700 と近すぎて、一覧を流し見たときに見分けにくいため。
// 組み合わせは src/test/contrast.test.ts で確かめている

/** バッジの色 */
export const SEVERITY_BADGE_CLASSES: Record<Severity, string> = {
  1: "border-emerald-700 bg-emerald-500/15 text-emerald-700 dark:border-emerald-500 dark:text-emerald-300",
  2: "border-yellow-700 bg-yellow-500/15 text-yellow-800 dark:border-yellow-500 dark:text-yellow-300",
  3: "border-orange-600 bg-orange-500/15 text-orange-800 dark:border-orange-500 dark:text-orange-300",
  4: "border-red-700 bg-red-500/15 text-red-700 dark:border-red-500 dark:text-red-300",
};

/** カードの左の太線の色 */
export const SEVERITY_BORDER_CLASSES: Record<Severity, string> = {
  1: "border-l-emerald-700 dark:border-l-emerald-500",
  2: "border-l-yellow-700 dark:border-l-yellow-500",
  3: "border-l-orange-600 dark:border-l-orange-500",
  4: "border-l-red-700 dark:border-l-red-500",
};

/**
 * 絞り込みのボタンの点の色。押したボタンは地が反転する（ライトは暗く、ダークは明るい）ので、押した間は濃さを入れ替える。
 * 押していないボタンはマウスを載せると地が muted になり、橙の 600 では 3:1 に届かないので、点の橙は 700 にする。
 * 押してマウスを載せると地が primary の 85% になって反転が弱まり、ライトの赤の 500 とダークの黄の 700 では
 * 3:1 に届かないので、その 2 色だけさらに 1 段ずらす
 */
export const SEVERITY_DOT_CLASSES: Record<Severity, string> = {
  1: "bg-emerald-700 dark:bg-emerald-500 in-aria-pressed:bg-emerald-500 dark:in-aria-pressed:bg-emerald-700",
  2: "bg-yellow-700 dark:bg-yellow-500 in-aria-pressed:bg-yellow-500 dark:in-aria-pressed:bg-yellow-800",
  3: "bg-orange-700 dark:bg-orange-500 in-aria-pressed:bg-orange-500 dark:in-aria-pressed:bg-orange-700",
  4: "bg-red-700 dark:bg-red-500 in-aria-pressed:bg-red-400 dark:in-aria-pressed:bg-red-700",
};
