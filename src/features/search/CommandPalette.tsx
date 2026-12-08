import { cn } from "cn";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { StarIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { STAR_ON_CLASS } from "@/features/prefs/star";
import { hitKey, searchKind } from "@/features/search/kinds";
import { MAX_QUERY_CHARS } from "@/features/search/limits";
import { PaletteOpenContext } from "@/features/search/palette-open";
import { toQueryFilter, useSearchFilter } from "@/features/search/search-filter";
import { SearchFilterPopover } from "@/features/search/SearchFilterPopover";
import { SnippetText } from "@/features/search/SnippetText";
import type { SearchHit } from "@/lib/bindings/SearchHit";
import { useKeyInput } from "@/lib/key-input";
import { errorMessage, searchQuery } from "@/lib/tauri";

/** 打ち終わるのを待つ時間。1 文字ごとに IPC と DB を走らせず、かつ待たされたと感じない長さ */
export const SEARCH_DEBOUNCE_MS = 100;
const RESULT_LIMIT = 30;
// Base UI のポップアップ（絞り込み）は body 直下に描かれ、パレットの DOM の外になる
const POPUP_SELECTOR = "[data-slot=popover-content]";

type ResultState =
  | { status: "idle" }
  | { status: "ok"; hits: SearchHit[] }
  | { status: "error"; message: string };

export interface CommandPaletteProps {
  /**
   * inline: 入力欄の下に一覧を常に出す（小窓で使う）。
   * dropdown: 入力欄だけを置き、フォーカスしている間だけ一覧を下に重ねて出す（メインウィンドウの上部の検索欄）
   */
  variant?: "inline" | "dropdown";
  /** 外から入力欄にフォーカスするため（Ctrl+K） */
  inputRef?: RefObject<HTMLInputElement | null>;
  /**
   * 入力を外で持つとき（小窓）。結果を開いて「戻る」でパレットが作り直されても、入力と結果を残すため。
   * 省略時はパレットの中で持つ
   */
  query?: string;
  onQueryChange?: (query: string) => void;
  /** 結果を選んだとき。開く先の URL を渡すので、置き場所（上部の検索欄、小窓）が遷移する */
  onSelect: (href: string) => void;
  /** Ctrl+Enter。お気に入りの切り替え（切り替えた後に入っていれば true）。省略時は何もしない */
  onFavorite?: (hit: SearchHit) => Promise<boolean>;
  /** 結果に星を付けるか（お気に入りに入っているもの） */
  isFavorite?: (hit: SearchHit) => boolean;
  /**
   * 入力が空のときに出す中身（お気に入りと最近見たもの）。中で usePaletteOpen() の関数で開くと、
   * 結果を選んだときと同じく欄を閉じてから onSelect を呼ぶ。省略時は使い方の案内
   */
  emptySlot?: ReactNode;
  className?: string;
}

/**
 * 横断検索のパレット。ルーターに依存せず、上部の検索欄にも小窓にも置ける。
 * 絞り込みは全体で 1 つ（保存される）なので、置き場所が違っても同じ条件で探す。
 */
export function CommandPalette({
  variant = "inline",
  inputRef,
  query: outerQuery,
  onQueryChange,
  onSelect,
  onFavorite,
  isFavorite,
  emptySlot,
  className,
}: CommandPaletteProps): JSX.Element {
  const dropdown = variant === "dropdown";
  // 小窓は、入力欄を押すまでキーが前面のアプリへ届く。その間は案内を出さない
  const keyHints = useKeyInput().receiving;
  const ownInputRef = useRef<HTMLInputElement>(null);
  const input = inputRef ?? ownInputRef;
  const rootRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [ownQuery, setOwnQuery] = useState("");
  const query = outerQuery ?? ownQuery;
  const setQuery = onQueryChange ?? setOwnQuery;
  const [result, setResult] = useState<ResultState>({ status: "idle" });
  const [selected, setSelected] = useState("");
  // Ctrl+Enter の結果。画面では星が変わるだけなので、読み上げでも伝える（失敗も含めて）
  const [favoriteNotice, setFavoriteNotice] = useState("");
  const filter = useSearchFilter((s) => s.filter);
  const queryFilter = useMemo(() => toQueryFilter(filter), [filter]);
  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed === "") {
      return undefined;
    }
    // 打ち続けている間の古い応答で、新しい結果を上書きしないため
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchQuery(trimmed, { limit: RESULT_LIMIT, filter: queryFilter }).then(
        (hits) => {
          if (!cancelled) {
            setResult({ status: "ok", hits });
            // 結果が変わったら先頭を選び直す（前の結果の項目を選んだまま Enter で開かないため）
            setSelected(hits[0] === undefined ? "" : hitKey(hits[0]));
          }
        },
        (error: unknown) => {
          if (!cancelled) {
            setResult({ status: "error", message: errorMessage(error) });
          }
        },
      );
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed, queryFilter]);

  // 一覧の外を押したら閉じる。絞り込みのポップオーバーは body 直下に出るので、その中を押しても閉じない
  useEffect(() => {
    if (!dropdown || !expanded) {
      return undefined;
    }
    function handlePointerDown(event: PointerEvent): void {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (rootRef.current?.contains(target) !== true && target.closest(POPUP_SELECTOR) === null) {
        setExpanded(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [dropdown, expanded]);

  const hits = trimmed !== "" && result.status === "ok" ? result.hits : [];
  const showList = !dropdown || expanded;

  // cmdk は入力欄に aria-expanded="true" と一覧の id の aria-controls を必ず付け、props では上書きできない。
  // 閉じている間は一覧を描かないので、そのままだと存在しない id を指す（支援技術に無い一覧を伝えてしまう）
  useLayoutEffect(() => {
    const el = input.current;
    if (!dropdown || el === null) {
      return;
    }
    el.setAttribute("aria-expanded", String(showList));
    const listId = rootRef.current?.querySelector("[cmdk-list]")?.id;
    if (showList && listId !== undefined) {
      el.setAttribute("aria-controls", listId);
    } else {
      el.removeAttribute("aria-controls");
    }
  }, [dropdown, showList, input]);

  // 空のときの中身にコンテキストで渡すので、描画のたびに作り直さない（中身の再描画を防ぐため）
  const open = useCallback(
    (href: string): void => {
      if (dropdown) {
        // 開いたあとは本文を読むので、入力欄を空にしてフォーカスを外す（キー操作を本文へ返すため）
        setQuery("");
        setExpanded(false);
        const active = document.activeElement;
        if (active instanceof HTMLElement && rootRef.current?.contains(active) === true) {
          active.blur();
        }
      }
      onSelect(href);
    },
    [dropdown, setQuery, onSelect],
  );

  function select(hit: SearchHit): void {
    open(searchKind(hit.kind).href(hit));
  }

  // Tab などでパレットの外へフォーカスが出たら閉じる。開いたままだと、重ねて出した一覧がフォーカスの移った先を隠す（WCAG 2.4.11）
  function handleBlur(event: FocusEvent<HTMLDivElement>): void {
    const next = event.relatedTarget;
    if (!dropdown || !(next instanceof Element)) {
      return;
    }
    if (rootRef.current?.contains(next) !== true && next.closest(POPUP_SELECTOR) === null) {
      setExpanded(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    // ポップオーバーの中のキーも React の木を伝ってここへ届く。一覧の操作や閉じる処理は、パレット本体のキーだけで行う
    if (!(event.target instanceof Node) || rootRef.current?.contains(event.target) !== true) {
      return;
    }
    if (event.key === "Escape" && dropdown) {
      event.preventDefault();
      // 1 回目は一覧だけを閉じ、入力欄に残る（打ち直せるように）。閉じた後の Esc でフォーカスを本文へ返す
      if (expanded) {
        setExpanded(false);
      } else {
        input.current?.blur();
      }
      return;
    }
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) {
      return;
    }
    // cmdk は修飾キーを見ずに Enter で開いてしまうので、先に止める
    event.preventDefault();
    if (event.nativeEvent.isComposing) {
      return;
    }
    const hit = hits.find((h) => hitKey(h) === selected);
    if (hit === undefined || onFavorite === undefined) {
      return;
    }
    onFavorite(hit).then(
      (on) => {
        setFavoriteNotice(
          on
            ? `「${hit.title}」をお気に入りに入れました`
            : `「${hit.title}」をお気に入りから外しました`,
        );
      },
      (error: unknown) => {
        setFavoriteNotice(`お気に入りを切り替えられませんでした: ${errorMessage(error)}`);
      },
    );
  }

  // listbox の中には選べる項目しか置けないので、案内・エラー・該当なしの文は一覧の外に出す
  const message =
    trimmed === "" ? (
      emptySlot === undefined && <EmptyHint />
    ) : result.status === "error" ? (
      <p role="alert" className="px-3 py-6 text-center text-sm text-destructive">
        検索できませんでした: {result.message}
      </p>
    ) : (
      result.status === "ok" &&
      hits.length === 0 && (
        <p className="px-3 py-6 text-center text-sm">「{trimmed}」に一致する項目はありません</p>
      )
    );
  // 一覧は入力欄から離れたところに出て、打つたびに中身が変わる。件数を読み上げて、結果が出たことと数を伝える（WCAG 4.1.3）
  const announcement =
    trimmed !== "" && result.status === "ok"
      ? hits.length === 0
        ? `「${trimmed}」に一致する項目はありません`
        : `${String(hits.length)} 件${hits.length >= RESULT_LIMIT ? "（上位のみ）" : ""}`
      : "";

  const list = (
    <>
      <p role="status" className="sr-only">
        {favoriteNotice === "" ? announcement : favoriteNotice}
      </p>
      {message}
      <CommandList
        label="検索結果"
        className={cn(
          "pt-1",
          // 上部の検索欄から重ねて出す一覧は、本文を隠しすぎないよう高さを抑える。
          // 置き場所いっぱいに出す一覧（小窓）は残りの高さに伸ばし、キーの案内の行を下端に付ける（上限があると途中に浮く）
          dropdown ? "max-h-[min(60vh,32rem)]" : "max-h-none min-h-0 flex-1",
        )}
      >
        {trimmed === "" ? (
          <PaletteOpenContext value={open}>{emptySlot}</PaletteOpenContext>
        ) : (
          hits.map((hit) => (
            <HitItem
              key={hitKey(hit)}
              hit={hit}
              favorite={isFavorite?.(hit) ?? false}
              onSelect={select}
            />
          ))
        )}
      </CommandList>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 pt-1.5 text-xs text-muted-foreground">
        {keyHints && (
          <>
            <KeyHint keys={["↑", "↓"]} label="選択" />
            <KeyHint keys={["Enter"]} label="開く" />
            {onFavorite !== undefined && <KeyHint keys={["Ctrl", "Enter"]} label="お気に入り" />}
            {/* 常に一覧を出す置き場所（小窓）では、Esc で閉じるものがない */}
            {dropdown && <KeyHint keys={["Esc"]} label="閉じる" />}
          </>
        )}
        <div className="ml-auto">
          <SearchFilterPopover />
        </div>
      </div>
    </>
  );

  return (
    <Command
      ref={rootRef}
      label="マニュアルを検索"
      // 結果は Rust の全文検索で並べ済みなので、cmdk のあいまい絞り込みと並べ替えを止める
      shouldFilter={false}
      value={selected}
      onValueChange={setSelected}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      className={cn(
        "rounded-none!",
        // 一覧を入力欄の下へはみ出させるので、生成コードの overflow-hidden と背景を外す
        dropdown && "relative size-auto overflow-visible bg-transparent p-0",
        className,
      )}
    >
      <div
        className={cn(
          "relative *:data-[slot=command-input-wrapper]:flex-1",
          dropdown && "*:data-[slot=command-input-wrapper]:p-0",
        )}
      >
        <CommandInput
          ref={input}
          value={query}
          maxLength={MAX_QUERY_CHARS}
          onValueChange={(value) => {
            setQuery(value);
            setExpanded(true);
            // 打ち直したら、読み上げを件数に戻す
            setFavoriteNotice("");
          }}
          onFocus={() => {
            setExpanded(true);
          }}
          placeholder={dropdown ? "マニュアルを検索" : "マニュアルを検索（1 文字から）"}
        />
        {dropdown && !expanded && query === "" && (
          // 押す前から、ここに打てることと Ctrl+K でも来られることを示す
          <KbdGroup className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2">
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        )}
      </div>
      {showList &&
        (dropdown ? (
          <div className="absolute top-full left-1/2 z-50 mt-2 flex w-[max(100%,36rem)] max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col rounded-xl bg-popover p-1 pb-1.5 text-popover-foreground shadow-lg ring-1 ring-foreground/10">
            {list}
          </div>
        ) : (
          list
        ))}
    </Command>
  );
}

function HitItem({
  hit,
  favorite,
  onSelect,
}: {
  hit: SearchHit;
  favorite: boolean;
  onSelect: (hit: SearchHit) => void;
}): JSX.Element {
  const kind = searchKind(hit.kind);
  const badge = kind.badge(hit);
  return (
    <CommandItem
      value={hitKey(hit)}
      onSelect={() => {
        onSelect(hit);
      }}
      // 生成コードは選択の印（チェック）を末尾に置くが、検索結果には使わないので隠す
      className="items-start gap-3 py-2 [&>svg:last-child]:hidden"
    >
      <kind.icon aria-hidden className="mt-0.5 text-muted-foreground" />
      <span className="sr-only">{kind.label}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium">{hit.title}</span>
          {favorite && (
            <StarIcon
              role="img"
              aria-label="お気に入り"
              className={`size-3.5 shrink-0 ${STAR_ON_CLASS}`}
            />
          )}
          {badge !== null && (
            <Badge variant="secondary" className="shrink-0">
              {badge}
            </Badge>
          )}
          <span className="ml-auto max-w-1/2 shrink-0 truncate text-xs text-muted-foreground">
            {kind.context(hit)}
          </span>
        </div>
        <p className="line-clamp-2">
          <SnippetText snippet={hit.snippet} />
        </p>
      </div>
    </CommandItem>
  );
}

function EmptyHint(): JSX.Element {
  return (
    <p className="px-3 py-6 text-center text-sm text-muted-foreground">
      語を入力すると、マニュアルの節・トリアージのフロー・クイック表を探します。
      空白で区切ると、すべての語を含むものに絞ります。
    </p>
  );
}

function KeyHint({ keys, label }: { keys: readonly string[]; label: string }): JSX.Element {
  return (
    <span className="flex items-center gap-1.5">
      <KbdGroup>
        {keys.map((key) => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </KbdGroup>
      {label}
    </span>
  );
}
