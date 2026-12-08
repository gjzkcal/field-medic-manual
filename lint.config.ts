import type { OxlintConfig } from "vite-plus/lint";

// overrides の no-restricted-imports は後に書いたものが前を置き換えるので、どの範囲にも同じものを入れる
const REACT_DOM_REMOVED_APIS = {
  name: "react-dom",
  importNames: ["render", "hydrate", "flushSync", "useFormState"],
  message:
    "React 19 では createRoot / hydrateRoot / useActionState を使う。flushSync は描画を同期させて遅くするので使わない",
};

export const lintConfig = {
  plugins: ["typescript", "react", "import", "unicorn", "promise", "vitest", "oxc", "jsx-a11y"],
  // restriction と style は、プロジェクトの書き方とぶつかるもの（ES の版の制限、好みの書き方、大きさの制限）が
  // 大半なので、カテゴリでは入れず、下の rules で選んで入れる。nursery は挙動が固まっていないので入れない
  categories: {
    correctness: "error",
    suspicious: "error",
    pedantic: "error",
    perf: "error",
  },
  options: {
    typeAware: true,
    // 型の誤りは tsc -b（package.json の @typescript/native）で止める。型を使う lint の部品は vite-plus が同梱する
    // tsrs-lint で、TypeScript の版が tsc と違う（ベータ）ため、型の検査まで任せると正が二つになり、食い違ったときに迷う
    typeCheck: false,
  },
  // 下の vite-plus/prefer-vite-plus-imports を読むための JS プラグイン
  jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
  env: {
    builtin: true,
  },
  // bindings は ts-rs の生成物。手で直さないので対象外にする。
  // dev-docs は .gitignore 済みの非公開の資料置き場で、他のプロジェクトのソースや設定ファイルも置く
  ignorePatterns: [
    "dist",
    "dist-web",
    "src-tauri/target",
    "src-tauri/gen",
    "src/lib/bindings",
    "dev-docs",
  ],
  rules: {
    "constructor-super": "error",
    "for-direction": "error",
    "getter-return": "error",
    "no-async-promise-executor": "error",
    "no-case-declarations": "error",
    "no-class-assign": "error",
    "no-compare-neg-zero": "error",
    "no-cond-assign": "error",
    "no-const-assign": "error",
    "no-constant-binary-expression": "error",
    "no-constant-condition": "error",
    "no-control-regex": "error",
    "no-debugger": "error",
    "no-delete-var": "error",
    "no-dupe-class-members": "error",
    "no-dupe-else-if": "error",
    "no-dupe-keys": "error",
    "no-duplicate-case": "error",
    "no-empty": "error",
    "no-empty-character-class": "error",
    "no-empty-pattern": "error",
    "no-empty-static-block": "error",
    "no-ex-assign": "error",
    "no-extra-boolean-cast": "error",
    "no-fallthrough": "error",
    "no-func-assign": "error",
    "no-global-assign": "error",
    "no-import-assign": "error",
    "no-invalid-regexp": "error",
    "no-irregular-whitespace": "error",
    "no-loss-of-precision": "error",
    "no-misleading-character-class": "error",
    "no-new-native-nonconstructor": "error",
    "no-nonoctal-decimal-escape": "error",
    "no-obj-calls": "error",
    "no-prototype-builtins": "error",
    "no-redeclare": "error",
    "no-regex-spaces": "error",
    "no-self-assign": "error",
    "no-setter-return": "error",
    "no-shadow-restricted-names": "error",
    "no-sparse-arrays": "error",
    "no-this-before-super": "error",
    "no-unassigned-vars": "error",
    "no-unreachable": "error",
    "no-unsafe-finally": "error",
    "no-unsafe-negation": "error",
    "no-unsafe-optional-chaining": "error",
    "no-unused-labels": "error",
    "no-unused-private-class-members": "error",
    "no-unused-vars": "error",
    "no-useless-backreference": "error",
    "no-useless-catch": "error",
    "no-useless-escape": "error",
    "no-with": "error",
    "preserve-caught-error": "error",
    "require-yield": "error",
    "use-isnan": "error",
    "valid-typeof": "error",
    "no-array-constructor": "error",
    "no-unused-expressions": "error",
    "no-useless-constructor": "error",
    "no-empty-function": "error",
    eqeqeq: ["error", "always"],
    "no-console": "error",
    "typescript/await-thenable": "error",
    "typescript/ban-ts-comment": ["error", { minimumDescriptionLength: 10 }],
    "typescript/no-array-delete": "error",
    "typescript/no-base-to-string": "error",
    "typescript/no-confusing-void-expression": "error",
    "typescript/no-deprecated": "error",
    "typescript/no-duplicate-enum-values": "error",
    "typescript/no-duplicate-type-constituents": "error",
    "typescript/no-dynamic-delete": "error",
    "typescript/no-empty-object-type": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-extra-non-null-assertion": "error",
    "typescript/no-extraneous-class": "error",
    "typescript/no-floating-promises": "error",
    "typescript/no-for-in-array": "error",
    "typescript/no-generated-empty-object-type": "error",
    "typescript/no-implied-eval": "error",
    "typescript/no-invalid-void-type": "error",
    "typescript/no-meaningless-void-operator": "error",
    "typescript/no-misused-new": "error",
    "typescript/no-misused-promises": "error",
    "typescript/no-misused-spread": "error",
    "typescript/no-mixed-enums": "error",
    "typescript/no-namespace": "error",
    "typescript/no-non-null-asserted-nullish-coalescing": "error",
    "typescript/no-non-null-asserted-optional-chain": "error",
    "typescript/no-non-null-assertion": "error",
    "typescript/no-redundant-type-constituents": "error",
    "typescript/no-require-imports": "error",
    "typescript/no-this-alias": "error",
    "typescript/no-unnecessary-boolean-literal-compare": "error",
    // oxlint では nursery の扱いだが、typescript-eslint の strictTypeChecked で効かせていたので個別に有効にする
    "typescript/no-unnecessary-condition": "error",
    "typescript/no-unnecessary-template-expression": "error",
    "typescript/no-unnecessary-type-arguments": "error",
    "typescript/no-unnecessary-type-assertion": "error",
    "typescript/no-unnecessary-type-constraint": "error",
    "typescript/no-unnecessary-type-conversion": "error",
    "typescript/no-unnecessary-type-parameters": "error",
    "typescript/no-unsafe-argument": "error",
    "typescript/no-unsafe-assignment": "error",
    "typescript/no-unsafe-call": "error",
    "typescript/no-unsafe-declaration-merging": "error",
    "typescript/no-unsafe-enum-assignment": "error",
    "typescript/no-unsafe-enum-comparison": "error",
    "typescript/no-unsafe-function-type": "error",
    "typescript/no-unsafe-member-access": "error",
    "typescript/no-unsafe-return": "error",
    "typescript/no-unsafe-unary-minus": "error",
    "typescript/no-useless-default-assignment": "error",
    "typescript/no-wrapper-object-types": "error",
    "typescript/only-throw-error": "error",
    "typescript/prefer-as-const": "error",
    "typescript/prefer-literal-enum-member": "error",
    "typescript/prefer-namespace-keyword": "error",
    "typescript/prefer-promise-reject-errors": "error",
    "typescript/prefer-reduce-type-parameter": "error",
    "typescript/prefer-return-this-type": "error",
    "typescript/related-getter-setter-pairs": "error",
    "typescript/require-await": "error",
    "typescript/restrict-plus-operands": [
      "error",
      {
        allowAny: false,
        allowBoolean: false,
        allowNullish: false,
        allowNumberAndString: false,
        allowRegExp: false,
      },
    ],
    "typescript/restrict-template-expressions": [
      "error",
      {
        allowAny: false,
        allowBoolean: false,
        allowNever: false,
        allowNullish: false,
        allowNumber: false,
        allowRegExp: false,
      },
    ],
    "typescript/return-await": ["error", "error-handling-correctness-only"],
    "typescript/triple-slash-reference": "error",
    "typescript/unbound-method": "error",
    "typescript/unified-signatures": "error",
    "typescript/use-unknown-in-catch-callback-variable": "error",
    "typescript/adjacent-overload-signatures": "error",
    "typescript/array-type": "error",
    "typescript/ban-tslint-comment": "error",
    "typescript/class-literal-property-style": "error",
    "typescript/consistent-generic-constructors": "error",
    "typescript/consistent-indexed-object-style": "error",
    "typescript/consistent-type-assertions": [
      "error",
      { assertionStyle: "as", objectLiteralTypeAssertions: "never" },
    ],
    "typescript/consistent-type-definitions": "error",
    "typescript/dot-notation": "error",
    "typescript/no-confusing-non-null-assertion": "error",
    "typescript/no-inferrable-types": "error",
    "typescript/non-nullable-type-assertion-style": "error",
    "typescript/prefer-find": "error",
    "typescript/prefer-for-of": "error",
    "typescript/prefer-function-type": "error",
    "typescript/prefer-includes": "error",
    "typescript/prefer-nullish-coalescing": "error",
    // oxlint では nursery の扱いだが、typescript-eslint の stylisticTypeChecked で効かせていたので個別に有効にする
    "typescript/prefer-optional-chain": "error",
    "typescript/prefer-regexp-exec": "error",
    "typescript/prefer-string-starts-ends-with": "error",
    "typescript/consistent-type-imports": [
      "error",
      { prefer: "type-imports", fixStyle: "inline-type-imports" },
    ],
    "typescript/explicit-module-boundary-types": "error",
    "typescript/prefer-readonly": "error",
    "typescript/strict-boolean-expressions": [
      "error",
      { allowString: false, allowNumber: false, allowNullableObject: false },
    ],
    "typescript/switch-exhaustiveness-check": [
      "error",
      { considerDefaultExhaustiveForUnions: false, requireDefaultForNonUnion: true },
    ],

    // restriction と style から選んで入れるもの
    "import/no-unassigned-import": ["error", { allow: ["**/*.css", "@/index.css", "react"] }],
    "logical-assignment-operators": "error",
    "no-duplicate-imports": "error",
    "no-param-reassign": "error",
    "no-script-url": "error",
    "object-shorthand": "error",
    "prefer-template": "error",
    "react/jsx-curly-brace-presence": "error",
    "typescript/no-import-type-side-effects": "error",
    "unicorn/consistent-existence-index-check": "error",
    "unicorn/no-array-for-each": "error",
    "unicorn/prefer-export-from": "error",
    "unicorn/prefer-structured-clone": "error",
    "vitest/prefer-called-once": "error",
    "vitest/prefer-called-with": "error",
    "vitest/prefer-comparison-matcher": "error",
    "vitest/prefer-import-in-mock": "error",
    "vitest/prefer-mock-return-shorthand": "error",
    "vitest/prefer-strict-equal": "error",
    // vitest は依存から外し、vite-plus が同梱する版を vite-plus/test から読む。
    // 直接読むと、package.json に無いパッケージを vite-plus の依存づたいに読むことになる
    "vite-plus/prefer-vite-plus-imports": "error",

    // 有効にしたカテゴリのうち、プロジェクトの書き方とぶつかるもの・ほかのルールと重なるもの
    // React の props や DOM の型は readonly にできず、ほぼすべての関数で外すことになる
    "typescript/prefer-readonly-parameter-types": "off",
    // 型を使う typescript/require-await がある。こちらは Promise を返す関数まで誤って指摘する
    "require-await": "off",
    // unicorn/no-negated-condition と同じものを指摘する
    "no-negated-condition": "off",
    // getElementById は、動的な id を CSS のセレクタとしてエスケープせずに引ける
    "unicorn/prefer-query-selector": "off",
    // 網羅した switch（switch-exhaustiveness-check で確かめている）の後ろにも return を求める
    "typescript/consistent-return": "off",
    // 新しい JSX の変換では React を読み込まなくてよい
    "react/react-in-jsx-scope": "off",
    // zustand のストア（フック）を引数で渡し、受けた側で呼ぶ書き方まで止める
    "react/hooks": "off",
    // 読み直しのきっかけとして、わざと足した依存まで「余分」と指摘する
    "react/exhaustive-effect-dependencies": "off",
    // then の中で state を書くだけのときにも値を返すよう求める。返し忘れは no-floating-promises などで止まる
    "promise/always-return": "off",
    // DB への書き込みや段階を追う読み込みは、順番に待つ必要がある
    "no-await-in-loop": "off",
    // 直すと map の中で元のオブジェクトを書き換えることになる。件数の少ない配列で、不変性を崩してまで速くしない
    "oxc/no-map-spread": "off",
    // 表で回すテストや、結果の形で分けて確かめるテストでは条件分岐が要る
    "vitest/no-conditional-in-test": "off",
    // exactOptionalPropertyTypes の下では、undefined を明示しないと型が合わない箇所がある
    "unicorn/no-useless-undefined": "off",
    // jsx-a11y: label で囲む shadcn の Switch（Base UI）も入力の部品として数える。
    // 設定の画面は、表題と説明を span で 2 段に組んだ中に文字を置くので、3 段下まで探す
    "jsx-a11y/label-has-associated-control": ["error", { controlComponents: ["Switch"], depth: 3 }],
    // role="status" を output（計算結果のための要素）に、role="group" を fieldset（フォームの部品の囲み）に
    // 置き換えるよう求めるが、どちらも用途が合わない
    "jsx-a11y/prefer-tag-over-role": "off",
    // Base UI の render に空の <a> を渡し、文字は外の部品の子で与える書き方を、名前のないリンクと誤って指摘する
    "jsx-a11y/control-has-associated-label": "off",
    // 行数・依存の数・クラスの数の上限は、分け方の判断を機械的に縛るだけなので入れない
    "max-lines": "off",
    "max-lines-per-function": "off",
    "max-classes-per-file": "off",
    "import/max-dependencies": "off",
  },
  overrides: [
    {
      // 型の検査（tsc）が同じ誤りを止めるので、TS のファイルでは重ねない
      files: ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"],
      rules: {
        "constructor-super": "off",
        "getter-return": "off",
        "no-class-assign": "off",
        "no-const-assign": "off",
        "no-dupe-class-members": "off",
        "no-dupe-keys": "off",
        "no-func-assign": "off",
        "no-import-assign": "off",
        "no-new-native-nonconstructor": "off",
        "no-obj-calls": "off",
        "no-redeclare": "off",
        "no-setter-return": "off",
        "no-this-before-super": "off",
        "no-unreachable": "off",
        "no-unsafe-negation": "off",
        "no-var": "error",
        "no-with": "off",
        "prefer-const": "error",
        "prefer-rest-params": "error",
        "prefer-spread": "error",
      },
    },
    {
      files: ["src/**/*.{ts,tsx}"],
      plugins: ["react"],
      // oxlint の react/* にないものだけ、@eslint-react を JS プラグインとして読んで足す。
      // @eslint-react は TypeScript の JS の API を使うので、package.json の typescript は 6.0 の API の
      // @typescript/typescript6 にしてある（tsc は @typescript/native の 7.0）。
      // 型を使う no-leaked-conditional-rendering・no-unused-props は JS プラグインでは動かない
      jsPlugins: ["@eslint-react/eslint-plugin"],
      env: {
        browser: true,
      },
      rules: {
        "react/rules-of-hooks": "error",
        "react/exhaustive-deps": "error",
        "react/static-components": "error",
        "react/use-memo": "error",
        "react/void-use-memo": "error",
        "react/preserve-manual-memoization": "error",
        "react/incompatible-library": "error",
        "react/immutability": "error",
        "react/globals": "error",
        "react/refs": "error",
        "react/set-state-in-effect": "error",
        "react/error-boundaries": "error",
        "react/purity": "error",
        "react/set-state-in-render": "error",
        "react/unsupported-syntax": "error",
        "react/only-export-components": [
          "error",
          { allowConstantExport: true, allowCompoundComponents: true },
        ],
        "react/no-array-index-key": "error",
        "react/no-react-children": "error",
        "react/no-clone-element": "error",
        "react/no-unsafe": "error",
        "react/prefer-function-component": "error",
        "react/no-direct-mutation-state": "error",
        "react/jsx-key": "error",
        "react/no-unstable-nested-components": "error",
        "react/no-did-mount-set-state": "error",
        "react/no-did-update-set-state": "error",
        "react/no-will-update-set-state": "error",
        "react/no-children-prop": "error",
        "react/jsx-no-comment-textnodes": "error",
        "react/no-namespace": "error",
        "react/no-danger": "error",
        "react/no-danger-with-children": "error",
        "react/no-find-dom-node": "error",
        "react/no-render-return-value": "error",
        "react/jsx-no-script-url": "error",
        "react/iframe-missing-sandbox": "error",
        "react/void-dom-elements-no-children": "error",
        "react/jsx-no-constructed-context-values": "error",
        "react/no-object-type-as-default-prop": "error",
        "react/jsx-no-useless-fragment": "error",
        "react/button-has-type": "error",
        "react/jsx-no-target-blank": "error",
        "@eslint-react/jsx-no-children-prop-with-children": "error",
        "@eslint-react/jsx-no-key-after-spread": "error",
        "@eslint-react/jsx-no-leaked-dollar": "error",
        "@eslint-react/jsx-no-leaked-semicolon": "error",
        "@eslint-react/naming-convention-context-name": "error",
        "@eslint-react/naming-convention-id-name": "error",
        "@eslint-react/naming-convention-ref-name": "error",
        "@eslint-react/no-context-provider": "error",
        "@eslint-react/no-forward-ref": "error",
        "@eslint-react/no-misused-capture-owner-stack": "error",
        "@eslint-react/no-nested-lazy-component-declarations": "error",
        "@eslint-react/no-unnecessary-use-prefix": "error",
        "@eslint-react/no-use-context": "error",
        "@eslint-react/use-state": "error",
        "@eslint-react/web-api-no-leaked-event-listener": "error",
        "@eslint-react/web-api-no-leaked-fetch": "error",
        "@eslint-react/web-api-no-leaked-intersection-observer": "error",
        "@eslint-react/web-api-no-leaked-interval": "error",
        "@eslint-react/web-api-no-leaked-resize-observer": "error",
        "@eslint-react/web-api-no-leaked-timeout": "error",
      },
    },
    {
      // shadcn はコンポーネントと variants / hook（buttonVariants, useSidebar）を同じファイルから export する構成。
      // ファイルを分けると `shadcn add` で更新したときの差分が大きくなるため、生成部品に限り Fast Refresh の制約を外す
      files: ["src/components/ui/**/*.tsx"],
      plugins: ["react"],
      rules: {
        "react/only-export-components": "off",
      },
    },
    // デスクトップ版と Web 版（vite --mode web）で混ざってはいけないものを import の段階で止める。
    // Tauri の API は src/lib/tauri.ts だけが触る（Web 版ではこのファイルを tauri.web.ts に差し替えるので、
    // ほかから直接読むと Web のバンドルに入り、ブラウザで落ちる）。
    // Web 版だけの実装（検索・原稿の読み込み）は、デスクトップ版の画面から読まない（デスクトップのバンドルを太らせない）。
    // テストは IPC のモックと、両方の実装の突き合わせのために両方を読む。
    // oxlint の overrides には除外の指定がなく、後に書いたものが前の設定を置き換えるので、広い範囲から順に書く。
    // React 19 で置き換わった react-dom の API（paths）は、どのファイルでも止める。
    // react の forwardRef・useContext は、shadcn の部品の `import * as React` まで引っかかるので、ここでは止めない
    {
      files: ["src/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [REACT_DOM_REMOVED_APIS],
            patterns: [
              {
                group: ["@tauri-apps/**"],
                message: "Tauri の API は src/lib/tauri.ts の型付きラッパを経由して呼ぶ",
              },
              {
                group: ["@/web/**", "@/lib/tauri.web"],
                message: "Web 版だけの実装は、デスクトップ版と共有する画面から読まない",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/web/**/*.{ts,tsx}", "src/lib/tauri.web.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [REACT_DOM_REMOVED_APIS],
            patterns: [
              {
                group: ["@tauri-apps/**"],
                message: "Web 版には Tauri がない",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/lib/tauri.ts", "src/**/*.test.{ts,tsx}", "src/test/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [REACT_DOM_REMOVED_APIS],
          },
        ],
      },
    },
    {
      files: ["*.{js,ts}", "scripts/**/*.ts"],
      env: {
        node: true,
      },
    },
    {
      // サニタイザやリンクの試験では、止めるべき javascript: の URL をわざと書く
      files: ["src/**/*.test.{ts,tsx}"],
      rules: {
        "no-script-url": "off",
      },
    },
  ],
} satisfies OxlintConfig;
