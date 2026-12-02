import { describe, expect, it } from "vitest";
import { pdfDefinition, pdfFilename } from "@/features/documents/pdf-export";

describe("PDF saved document conversion", () => {
  it("preserves bold, italic and underline text", () => {
    const result = pdfDefinition("Saved title", {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Formatted text",
              marks: [{ type: "bold" }, { type: "italic" }, { type: "underline" }],
            },
          ],
        },
      ],
    });
    expect(result.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: [
            expect.objectContaining({
              text: "Formatted text",
              bold: true,
              italics: true,
              decoration: ["underline"],
            }),
          ],
        }),
      ]),
    );
  });
  it("preserves heading level, alignment and numbered list start", () => {
    const result = pdfDefinition("Title", {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2, textAlign: "center" },
          content: [{ type: "text", text: "Heading" }],
        },
        {
          type: "orderedList",
          attrs: { start: 3 },
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Item" }] }],
            },
          ],
        },
      ],
    });
    expect(result.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fontSize: 18, alignment: "center" }),
        expect.objectContaining({ start: 3, ol: expect.any(Array) }),
      ]),
    );
  });
  it("uses a safe PDF filename", () => {
    expect(pdfFilename("Report / Q4: draft")).toBe("Report - Q4- draft.pdf");
  });
});
