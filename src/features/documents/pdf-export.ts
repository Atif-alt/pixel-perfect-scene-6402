import type { JSONContent } from "@tiptap/core";
import type { Content, ContentText, TDocumentDefinitions } from "pdfmake/interfaces";

function runs(node: JSONContent): ContentText[] {
  if (node.type === "hardBreak") return [{ text: "\n" }];
  if (node.text !== undefined) {
    const marks = node.marks ?? [];
    const decoration: ("underline" | "lineThrough")[] = [];
    if (marks.some((m) => m.type === "underline")) decoration.push("underline");
    if (marks.some((m) => m.type === "strike")) decoration.push("lineThrough");
    return [
      {
        text: node.text,
        ...(marks.some((m) => m.type === "bold") ? { bold: true } : {}),
        ...(marks.some((m) => m.type === "italic") ? { italics: true } : {}),
        decoration,
      },
    ];
  }
  return (node.content ?? []).flatMap(runs);
}
function blocks(nodes: JSONContent[]): Content[] {
  return nodes.map((node): Content => {
    if (node.type === "bulletList" || node.type === "orderedList") {
      const items: Content[] = (node.content ?? []).map((item) => ({
        stack: blocks(item.content ?? []),
      }));
      return node.type === "orderedList"
        ? { ol: items, start: Number(node.attrs?.["start"] ?? 1), margin: [0, 0, 0, 12] }
        : { ul: items, margin: [0, 0, 0, 12] };
    }
    if (node.type === "blockquote")
      return { stack: blocks(node.content ?? []), margin: [18, 5, 0, 12], italics: true };
    if (node.type === "horizontalRule")
      return { text: "____________________________", margin: [0, 8, 0, 12] };
    const align = node.attrs?.["textAlign"];
    const alignment =
      align === "center" || align === "right" || align === "justify" ? align : "left";
    const heading = node.type === "heading";
    const level = Number(node.attrs?.["level"] ?? 1);
    return {
      text: runs(node).length ? runs(node) : " ",
      alignment,
      fontSize: heading ? (level === 1 ? 24 : level === 2 ? 18 : 14) : 11,
      bold: heading,
      lineHeight: 1.35,
      margin: [0, heading ? 12 : 0, 0, 12],
      preserveLeadingSpaces: node.type === "codeBlock",
    };
  });
}
export function pdfDefinition(title: string, document: JSONContent): TDocumentDefinitions {
  const first = document.content?.[0];
  const beginsWithTitle =
    first?.type === "heading" &&
    runs(first)
      .map((run) => run.text)
      .join("")
      .trim() === title.trim();
  return {
    info: { title, author: "DocSpace", subject: "Saved document export" },
    pageSize: "A4",
    pageMargins: [54, 54, 54, 54],
    defaultStyle: { font: "Roboto", fontSize: 11 },
    content: [
      ...(beginsWithTitle
        ? []
        : [{ text: title, fontSize: 25, bold: true, margin: [0, 0, 0, 22] } as Content]),
      ...blocks(document.content ?? []),
    ],
  };
}
export function pdfFilename(title: string) {
  return `${
    title
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
      .trim()
      .slice(0, 120) || "Document"
  }.pdf`;
}
export async function generatePdf(title: string, document: JSONContent): Promise<Blob> {
  const [pdfModule, fonts] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  const pdf = pdfModule.default;
  const virtualFonts = fonts.default as unknown as Record<string, string>;
  return new Promise((resolve, reject) => {
    try {
      pdf
        .createPdf(pdfDefinition(title, document), undefined, undefined, virtualFonts)
        .getBlob(resolve);
    } catch (error) {
      reject(error);
    }
  });
}
export async function deliverPdf(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: "application/pdf" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
