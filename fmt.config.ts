import type { OxfmtConfig } from "vite-plus/fmt";

export const fmtConfig = {
  printWidth: 100,
  // Prettier は package.json のキーを並べ替えなかった。並べ替えると、依存の更新の差分にキーの移動が混ざる
  sortPackageJson: false,
  // Tailwind v4 は設定ファイルを持たないため、クラス順の基準になる CSS を明示する
  sortTailwindcss: {
    stylesheet: "./src/index.css",
  },
  ignorePatterns: [
    "dist/",
    "dist-web/",
    "src-tauri/target/",
    "src-tauri/gen/",
    "pnpm-lock.yaml",
    "dev-docs/",
    // ts-rs の生成物。整形すると `cargo test` のたびに差分が出る
    "src/lib/bindings/",
    // 作者が書いてアプリに同梱する原稿。整形ツールの都合で書き方を縛らないため
    "content",
    // Cargo の設定は Rust の道具（cargo、Renovate の cargo の更新）が書き換える。Prettier も整形していなかった
    "**/*.toml",
  ],
} satisfies OxfmtConfig;
