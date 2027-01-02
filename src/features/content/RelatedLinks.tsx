import { ExternalLinkIcon, FileTextIcon, TableIcon, WorkflowIcon } from "lucide-react";
import { useState, type JSX } from "react";
import { useNavigate } from "react-router";

import { Button } from "@/components/ui/button";
import { findDocByFile } from "@/features/content/link-target";
import { docHref } from "@/features/library/link";
import { useOutline } from "@/features/library/viewer/use-doc-data";
import { quickrefHref } from "@/features/quickref/link";
import { useQuickrefTable } from "@/features/quickref/use-quickref";
import { parseFlowLink, type FlowLink } from "@/features/triage/links";
import type { DocOutline } from "@/lib/bindings/DocOutline";
import type { QuickrefRow } from "@/lib/bindings/QuickrefRow";
import { errorMessage, openExternal } from "@/lib/tauri";

interface RelatedLinksProps {
  /** `doc:` / `flow:` / `quickref:` / `https://` の書式（解釈は triage/links.ts） */
  links: readonly string[];
  /** flow: のリンクの名前を引く。引けなければ id で出す */
  flowTitle?: ((flowId: string) => string | undefined) | undefined;
}

interface RelatedLinkListProps extends RelatedLinksProps {
  /** マニュアルのリンクの名前と移り先を引く */
  outline: readonly DocOutline[];
  /** クイック表のリンクの名前を引く */
  quickrefRows: readonly QuickrefRow[];
}

/** 関連リンク。名前を引くのに要る目次とクイック表を、自分で読む。 */
export function RelatedLinks({ links, flowTitle }: RelatedLinksProps): JSX.Element {
  const outline = useOutline();
  // クイック表の症状はリンクがあるときだけ読む（フローの多くはクイック表を指さないため）
  const quickref = useQuickrefTable(links.some((text) => parseFlowLink(text)?.kind === "quickref"));
  return (
    <RelatedLinkList
      links={links}
      flowTitle={flowTitle}
      outline={outline}
      quickrefRows={quickref.status === "ready" ? quickref.table.rows : []}
    />
  );
}

/**
 * 原稿（フローの action / end、クイック表の行）の関連リンク。
 * マニュアルはビューアへ、フローは実行画面へ、クイック表は該当の行へ、外部は既定のブラウザで開く。
 * いくつも並べる画面では、目次を並べた数だけ読まないよう、画面で 1 回読んで渡す。
 */
export function RelatedLinkList({
  links,
  flowTitle,
  outline,
  quickrefRows,
}: RelatedLinkListProps): JSX.Element | null {
  const navigate = useNavigate();
  const [notice, setNotice] = useState<string | null>(null);
  const parsed = links.flatMap((text) => {
    const link = parseFlowLink(text);
    return link === null ? [] : [{ text, link }];
  });
  if (parsed.length === 0) {
    return null;
  }

  function open(link: FlowLink): void {
    setNotice(null);
    switch (link.kind) {
      case "doc": {
        const doc = findDocByFile(outline, link.fileName);
        if (doc === undefined) {
          setNotice(`リンク先のマニュアルが見つかりません: ${link.fileName}`);
          return;
        }
        void navigate(docHref(doc.id, link.anchor));
        return;
      }
      case "flow":
        void navigate(`/triage/${encodeURIComponent(link.flowId)}`);
        return;
      case "quickref":
        void navigate(quickrefHref(link.rowId));
        return;
      case "external":
        openExternal(link.url).catch((error: unknown) => {
          setNotice(`リンクを開けませんでした: ${errorMessage(error)}`);
        });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-muted-foreground">関連ページ</h3>
      <ul className="flex flex-col gap-1.5">
        {parsed.map(({ text, link }) => (
          <li key={text}>
            <Button
              variant="outline"
              className="h-auto min-h-9 w-full justify-start py-1.5 text-left whitespace-normal"
              onClick={() => {
                open(link);
              }}
            >
              <LinkIcon link={link} />
              {linkLabel(link, outline, flowTitle, quickrefRows)}
            </Button>
          </li>
        ))}
      </ul>
      {notice !== null && (
        <p role="alert" className="text-sm text-destructive">
          {notice}
        </p>
      )}
    </div>
  );
}

function linkLabel(
  link: FlowLink,
  outline: readonly DocOutline[],
  flowTitle: ((flowId: string) => string | undefined) | undefined,
  quickrefRows: readonly QuickrefRow[],
): string {
  switch (link.kind) {
    case "doc": {
      const doc = findDocByFile(outline, link.fileName);
      if (doc === undefined) {
        return link.fileName;
      }
      const heading = doc.headings.find((h) => h.anchor === link.anchor);
      return heading === undefined || heading.title === doc.title
        ? doc.title
        : `${doc.title} › ${heading.title}`;
    }
    case "flow":
      return `フロー: ${flowTitle?.(link.flowId) ?? link.flowId}`;
    case "quickref":
      return `クイック表: ${quickrefRows.find((r) => r.id === link.rowId)?.symptom ?? link.rowId}`;
    case "external":
      return link.url;
  }
}

function LinkIcon({ link }: { link: FlowLink }): JSX.Element {
  switch (link.kind) {
    case "doc":
      return <FileTextIcon />;
    case "flow":
      return <WorkflowIcon />;
    case "quickref":
      return <TableIcon />;
    case "external":
      return <ExternalLinkIcon />;
  }
}
