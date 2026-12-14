
import { prisma } from "../config/prisma.js";
import { generateEmbeddings } from "./embedding.service.js";

export interface SearchResult {
  id: string;
  content: string;
  pageNumber: number | null;
  chunkIndex: number;
  similarity: number;
  documentId: string;
  title: string;
}

export const searchRelevantChunks = async (
  userId: string,
  query: string,
  limit: number = 5
): Promise<SearchResult[]> => {
  if (!query.trim()) {
    throw new Error("Search query cannot be empty.");
  }

  // Generate an embedding for the user's question
  const [queryEmbedding] = await generateEmbeddings([query]);

  if (!queryEmbedding) {
    throw new Error("Unable to generate query embedding.");
  }

  const vectorString = `[${queryEmbedding.join(",")}]`;

  // Search only the authenticated user's active documents
  const results = await prisma.$queryRaw<SearchResult[]>`
    SELECT
      c.id,
      c.content,
      c."pageNumber",
      c."chunkIndex",
      1 - (c.embedding <=> ${vectorString}::vector) AS similarity,
      d.id AS "documentId",
      d.title
    FROM "DocumentChunk" c
    INNER JOIN "DocumentVersion" v
      ON v.id = c."documentVersionId"
    INNER JOIN "Document" d
      ON d.id = v."documentId"
    WHERE
      d."userId" = ${userId}::uuid
      AND v.status = 'ACTIVE'
      AND c.embedding IS NOT NULL
    ORDER BY c.embedding <=> ${vectorString}::vector
    LIMIT ${limit}
  `;

  return results;
};
