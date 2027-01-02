import type { JSX } from "react";
import { Link } from "react-router";

import { LinkButton } from "@/components/LinkButton";
import { docHref } from "@/features/library/link";
import { CopyLinkButton } from "@/features/library/viewer/CopyLinkButton";
import { headingIndent } from "@/features/library/viewer/heading-indent";
import { nestHeadings } from "@/features/library/viewer/heading-tree";
import { HeadingList } from "@/features/library/viewer/HeadingList";
import type { OutlineHeading } from "@/lib/bindings/OutlineHeading";
import { cn } from "@/lib/utils";

interface DocTocProps {
  docId: string;
  headings: readonly OutlineHeading[];
  /** 今読んでいる節の見出し */
  activeAnchor: string | null;
  /** 項目の横の「リンクをコピー」で写す URL */
  shareUrlOf: (level: number, anchor: string) => string | null;
  /** 見出しの「目次」を出すか。シートの中では、シートの表題と重なるので出さない */
  showLabel?: boolean;
  /** 項目を押したとき（シートを閉じるため） */
  onNavigate?: () => void;
}

/** 今の文書の目次。読んでいる位置を強調し、長い文書で自分がどこにいるか分かるようにする。 */
export function DocToc({
  docId,
  headings,
  activeAnchor,
  shareUrlOf,
  showLabel = true,
  onNavigate,
}: DocTocProps): JSX.Element {
  return (
    <nav aria-label="目次" className="p-3">
      {showLabel && <p className="px-2 pb-1 text-xs font-semibold text-muted-foreground">目次</p>}
      <HeadingList
        nodes={nestHeadings(headings)}
        itemKey={(h) => h.anchor}
        className="flex flex-col gap-0.5"
        nestedClassName="mt-0.5 flex flex-col gap-0.5"
        renderItem={(h) => {
          const active = h.anchor === activeAnchor;
          const url = shareUrlOf(h.level, h.anchor);
          return (
            <div className="group/link-target flex items-start">
              <LinkButton
                variant="ghost"
                size="sm"
                render={<Link to={docHref(docId, h.anchor)} onClick={onNavigate} />}
                aria-current={active ? "location" : undefined}
                className={cn(
                  // ボタンの transition-all のままだと、強調が移るたびに文字の太さまで少しずつ変わり、その間ずっと目次を配置し直す
                  "h-auto min-h-7 min-w-0 flex-1 justify-start rounded-l-none border-l-2 border-transparent py-1 text-left font-normal whitespace-normal text-muted-foreground transition-colors hover:text-foreground",
                  headingIndent(h.level),
                  active && "border-l-primary bg-muted font-semibold text-foreground",
                )}
              >
                {h.title}
              </LinkButton>
              {url !== null && (
                <CopyLinkButton
                  url={url}
                  label={`「${h.title}」`}
                  reveal="hover"
                  className="mt-0.5 shrink-0"
                />
              )}
            </div>
          );
        }}
      />
    </nav>
  );
}
