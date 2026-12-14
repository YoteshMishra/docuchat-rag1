
import type { ExtractedPage } from "./pdf.service.js";

export interface DocumentChunk {
  chunkIndex: number;
  pageNumber: number;
  content: string;
}

const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;

// Detect headings even when PDF extraction places everything on one line.
const SECTION_HEADING_PATTERN =
  /\b(PROFESSIONAL SUMMARY|TECHNICAL SKILLS|PROFESSIONAL EXPERIENCE|KEY PROJECTS|EDUCATION\s*&\s*CERTIFICATIONS)\b/gi;

export const createChunks = (
  pages: ExtractedPage[]
): DocumentChunk[] => {
  const chunks: DocumentChunk[] = [];

  const addChunks = (
    text: string,
    section: string,
    pageNumber: number
  ) => {
    const contentText = text.trim();

    if (!contentText) return;

    let start = 0;

    while (start < contentText.length) {
      let end = Math.min(start + CHUNK_SIZE, contentText.length);

      if (end < contentText.length) {
        const lastSpace = contentText.lastIndexOf(" ", end);

        if (lastSpace > start) {
          end = lastSpace;
        }
      }

      const content = contentText.slice(start, end).trim();

      if (content) {
        chunks.push({
          chunkIndex: chunks.length,
          pageNumber,
          content: `Resume section: ${section}\n\n${content}`,
        });
      }

      if (end >= contentText.length) break;

      start = Math.max(end - CHUNK_OVERLAP, start + 1);
    }
  };

  for (const page of pages) {
    const text = page.text.trim();

    if (!text) continue;

    const matches = Array.from(
      text.matchAll(SECTION_HEADING_PATTERN)
    );

    let cursor = 0;
    let currentSection = "Document";

    for (const match of matches) {
      const headingStart = match.index ?? cursor;

      // Store the text before the next heading under the previous section.
      addChunks(
        text.slice(cursor, headingStart),
        currentSection,
        page.pageNumber
      );

      currentSection = match[0].replace(/\s+/g, " ").trim();

      cursor = headingStart + match[0].length;

      // Remove an optional colon after the heading.
      const remaining = text.slice(cursor);
      const colonMatch = remaining.match(/^\s*:\s*/);

      if (colonMatch) {
        cursor += colonMatch[0].length;
      }
    }

    // Store the final section on the page.
    addChunks(
      text.slice(cursor),
      currentSection,
      page.pageNumber
    );
  }

  return chunks;
};
