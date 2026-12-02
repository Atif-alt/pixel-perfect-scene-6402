import { lexer, type Token, type Tokens } from "marked";
import type { JSONContent } from "@tiptap/core";

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export function validateImport(name: string, size: number) {
  if (!/\.(txt|md)$/i.test(name)) throw new Error("Choose a .txt or .md file.");
  if (size > MAX_IMPORT_BYTES) throw new Error("Files must be 2 MB or smaller.");
  if (size === 0) throw new Error("This file is empty.");
}
function inline(tokens: Token[] | undefined): JSONContent[] {
  return (tokens ?? []).flatMap((token): JSONContent[] => {
    if (token.type === "strong" || token.type === "em" || token.type === "del") {
      const children = inline((token as Tokens.Strong).tokens);
      return children.map((n) => ({
        ...n,
        marks: [
          ...(n.marks ?? []),
          { type: token.type === "strong" ? "bold" : token.type === "em" ? "italic" : "strike" },
        ],
      }));
    }
    if (token.type === "link") return inline((token as Tokens.Link).tokens);
    if (token.type === "br") return [{ type: "hardBreak" }];
    const text = "text" in token && typeof token.text === "string" ? token.text : "";
    return text ? [{ type: "text", text }] : [];
  });
}
function blocks(tokens: Token[]): JSONContent[] {
  return tokens.flatMap((token): JSONContent[] => {
    if (token.type === "heading")
      return [
        {
          type: "heading",
          attrs: { level: (token as Tokens.Heading).depth },
          content: inline((token as Tokens.Heading).tokens),
        },
      ];
    if (token.type === "paragraph" || token.type === "text")
      return [
        {
          type: "paragraph",
          content: inline(
            "tokens" in token
              ? (token.tokens as Token[])
              : [
                  {
                    type: "text",
                    raw: token.raw,
                    text: "text" in token ? String(token.text) : token.raw,
                  },
                ],
          ),
        },
      ];
    if (token.type === "list") {
      const list = token as Tokens.List;
      return [
        {
          type: list.ordered ? "orderedList" : "bulletList",
          content: list.items.map((item) => ({ type: "listItem", content: blocks(item.tokens) })),
        },
      ];
    }
    if (token.type === "blockquote")
      return [{ type: "blockquote", content: blocks((token as Tokens.Blockquote).tokens) }];
    if (token.type === "code")
      return [
        { type: "codeBlock", content: [{ type: "text", text: (token as Tokens.Code).text }] },
      ];
    if (token.type === "hr") return [{ type: "horizontalRule" }];
    return [];
  });
}
export function importText(name: string, text: string): JSONContent {
  validateImport(name, new TextEncoder().encode(text).byteLength);
  if (text.includes("\0")) throw new Error("The file does not contain valid text.");
  const content = /\.md$/i.test(name)
    ? blocks(lexer(text))
    : text
        .split(/\r?\n/)
        .map((line) => ({
          type: "paragraph",
          ...(line ? { content: [{ type: "text", text: line }] } : {}),
        }));
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}
