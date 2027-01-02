import { ChevronRightIcon } from "lucide-react";
import { memo, useId, useMemo, useState, type JSX } from "react";
import { Link } from "react-router";

import { LinkButton } from "@/components/LinkButton";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { categoryLabel, groupByCategory } from "@/features/library/doc-category";
import { docHref } from "@/features/library/link";
import { headingIndent } from "@/features/library/viewer/heading-indent";
import { nestHeadings } from "@/features/library/viewer/heading-tree";
import { HeadingList } from "@/features/library/viewer/HeadingList";
import { sectionVisibility } from "@/features/library/viewer/section-visibility";
import type { ActiveMods } from "@/features/triage/runner";
import type { DocOutline } from "@/lib/bindings/DocOutline";
import type { OutlineHeading } from "@/lib/bindings/OutlineHeading";
import { cn } from "@/lib/utils";

interface DocTreeProps {
  outline: readonly DocOutline[];
  currentId: string;
  /** 設定の「使っている MOD」。合わない見出しは出さない */
  active: ActiveMods;
  /** 今の文書で目次に出している見出し。「すべての組み合わせを表示」や直接開いた節も本文とそろえるため */
  currentVisible: ReadonlySet<string>;
}

/**
 * 全ドキュメントの見出しのツリー。別の文書の節へもここから直接移れるようにする。
 * スクロールで読んでいる節が変わるたびに文書の画面が描き直されるので、memo で、節によらないツリーは描き直さない。
 */
export const DocTree = memo(function DocTree({
  outline,
  currentId,
  active,
  currentVisible,
}: DocTreeProps): JSX.Element {
  // 開閉を触っていない文書は「今の文書だけ開く」。別の文書へ移ったときに、その文書が自動で開くようにするため
  const [expanded, setExpanded] = useState<Partial<Record<string, boolean>>>({});
  // 他の文書も本文と同じ判定で絞り、ラベルになる「〜を入れている場合」の見出しも出さない（今の文書の目次とそろえる）
  const shown = useMemo(
    () =>
      new Map(
        outline.map((doc) => {
          const visibility = sectionVisibility(doc.headings, active, false, null);
          const anchors = [...visibility.visible].filter((a) => !visibility.labeled.has(a));
          return [doc.id, new Set(anchors)];
        }),
      ),
    [outline, active],
  );

  return (
    <nav aria-label="マニュアルの見出し" className="flex flex-col gap-3 p-2">
      {groupByCategory(outline).map((group) => (
        <CategoryGroup key={group.category ?? ""} category={group.category}>
          {group.items.map((doc) => (
            <DocTreeItem
              key={doc.id}
              doc={doc}
              current={doc.id === currentId}
              isVisible={(h) =>
                doc.id === currentId
                  ? currentVisible.has(h.anchor)
                  : (shown.get(doc.id)?.has(h.anchor) ?? true)
              }
              open={expanded[doc.id] ?? doc.id === currentId}
              onOpenChange={(next) => {
                setExpanded((prev) => ({ ...prev, [doc.id]: next }));
              }}
            />
          ))}
        </CategoryGroup>
      ))}
    </nav>
  );
});

function CategoryGroup({
  category,
  children,
}: {
  category: string | null;
  children: React.ReactNode;
}): JSX.Element {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-1">
      <p id={labelId} className="px-2 text-xs font-medium text-muted-foreground">
        {categoryLabel(category)}
      </p>
      {children}
    </div>
  );
}

interface DocTreeItemProps {
  doc: DocOutline;
  current: boolean;
  isVisible: (heading: OutlineHeading) => boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function DocTreeItem({
  doc,
  current,
  isVisible,
  open,
  onOpenChange,
}: DocTreeItemProps): JSX.Element {
  // h1 は文書のタイトルと同じことが多いので、同じならツリーでは繰り返さない
  const headings = doc.headings.filter(
    (h) => !(h.level === 1 && h.title === doc.title) && isVisible(h),
  );
  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <div className="flex items-start gap-0.5">
        <CollapsibleTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              // 開閉は aria-expanded で伝わるので、名前は変えない（変えると状態が二重に読まれる）
              aria-label={`${doc.title}の見出し`}
              disabled={headings.length === 0}
            />
          }
        >
          <ChevronRightIcon className={cn("transition-transform", open && "rotate-90")} />
        </CollapsibleTrigger>
        <LinkButton
          variant="ghost"
          size="sm"
          render={<Link to={docHref(doc.id, null)} />}
          aria-current={current ? "page" : undefined}
          className={cn(
            "h-auto min-h-7 flex-1 justify-start py-1 text-left text-sm whitespace-normal",
            current && "bg-muted font-semibold",
          )}
        >
          {doc.title}
        </LinkButton>
      </div>
      <CollapsibleContent>
        <HeadingList
          nodes={nestHeadings(headings)}
          itemKey={(h) => h.anchor}
          className="ml-3.5 flex flex-col border-l py-0.5"
          nestedClassName="flex flex-col"
          renderItem={(h) => (
            <LinkButton
              variant="ghost"
              size="sm"
              render={<Link to={docHref(doc.id, h.anchor)} />}
              className={cn(
                "h-auto min-h-7 w-full justify-start rounded-l-none py-1 text-left font-normal whitespace-normal text-muted-foreground hover:text-foreground",
                headingIndent(h.level),
              )}
            >
              {h.title}
            </LinkButton>
          )}
        />
      </CollapsibleContent>
    </Collapsible>
  );
}
