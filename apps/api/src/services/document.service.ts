
import { prisma } from "../config/prisma.js";
import { extractPdfText } from "./pdf.service.js";
import { createChunks } from "./chunk.service.js";
import { generateEmbeddings } from "./embedding.service.js";

export const processDocument = async (
  documentVersionId: string,
  filePath: string
) => {
  try {
    // Step 1: Extract PDF text
    const pages = await extractPdfText(filePath);

    // Step 2: Create text chunks
    const chunks = createChunks(pages);

    if (chunks.length === 0) {
      throw new Error("No readable text found in the PDF.");
    }

    // Step 3: Generate local embeddings
    const embeddings = await generateEmbeddings(
      chunks.map((chunk) => chunk.content)
    );

    // Step 4: Save chunks and embeddings, then activate the new version
    await prisma.$transaction(async (tx) => {
      const currentVersion = await tx.documentVersion.findUnique({
        where: { id: documentVersionId },
        select: { documentId: true },
      });

      if (!currentVersion) {
        throw new Error("Document version not found.");
      }

      await tx.documentChunk.createMany({
        data: chunks.map((chunk) => ({
          documentVersionId,
          chunkIndex: chunk.chunkIndex,
          pageNumber: chunk.pageNumber,
          content: chunk.content,
        })),
      });

      const savedChunks = await tx.documentChunk.findMany({
        where: { documentVersionId },
        select: { id: true, chunkIndex: true },
      });

      for (const chunk of savedChunks) {
        const embedding = embeddings[chunk.chunkIndex];

        if (!embedding) {
          throw new Error("Missing embedding for document chunk.");
        }

        const vectorString = `[${embedding.join(",")}]`;

        await tx.$executeRaw`
          UPDATE "DocumentChunk"
          SET embedding = ${vectorString}::vector
          WHERE id = ${chunk.id}::uuid
        `;
      }

      // Supersede previous active versions only after processing succeeds
      await tx.documentVersion.updateMany({
        where: {
          documentId: currentVersion.documentId,
          id: { not: documentVersionId },
          status: "ACTIVE",
        },
        data: { status: "SUPERSEDED" },
      });

      // Activate the new version
      await tx.documentVersion.update({
        where: { id: documentVersionId },
        data: { status: "ACTIVE" },
      });
    });

    return {
      totalPages: pages.length,
      totalChunks: chunks.length,
      status: "ACTIVE",
    };
  } catch (error) {
    await prisma.documentVersion.update({
      where: { id: documentVersionId },
      data: { status: "FAILED" },
    }).catch((updateError) => {
      console.error("Failed to update document status:", updateError);
    });

    throw error;
  }
};
