
import { Router, Response } from "express";
import fs from "fs/promises";
import crypto from "crypto";
import { prisma } from "../config/prisma.js";
import {
  authenticateToken,
  AuthRequest,
} from "../middleware/auth.middleware.js";
import { uploadDocument } from "../middleware/upload.middleware.js";
import { processDocument } from "../services/document.service.js";

const router = Router();

// List documents belonging to the authenticated user
router.get(
  "/",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.userId) {
        res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
        return;
      }

      const documents = await prisma.document.findMany({
        where: { userId: req.userId },
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
            take: 1,
            select: {
              versionNumber: true,
              status: true,
              sizeBytes: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      res.status(200).json({
        success: true,
        totalDocuments: documents.length,
        documents: documents.map((document) => ({
          id: document.id,
          title: document.title,
          uploadedAt: document.createdAt,
          latestVersion: document.versions[0]
            ? {
                versionNumber: document.versions[0].versionNumber,
                status: document.versions[0].status,
                sizeBytes: Number(document.versions[0].sizeBytes),
                createdAt: document.versions[0].createdAt,
              }
            : null,
        })),
      });
    } catch (error) {
      console.error("Document listing error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to retrieve documents.",
      });
    }
  }
);

// Upload a new document or create a new version of an existing document
router.post(
  "/upload",
  authenticateToken,
  uploadDocument.single("file"),
  async (req: AuthRequest, res: Response) => {
    let uploadedFilePath: string | undefined;
    let documentVersionId: string | undefined;

    try {
      if (!req.userId) {
        res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
        return;
      }

      const file = req.file;

      if (!file) {
        res.status(400).json({
          success: false,
          message: "Please select a PDF file to upload.",
        });
        return;
      }

      uploadedFilePath = file.path;

      // Verify the actual PDF signature
      const fileBuffer = await fs.readFile(file.path);
      const fileHeader = fileBuffer.subarray(0, 5).toString();

      if (fileHeader !== "%PDF-") {
        await fs.unlink(file.path);
        uploadedFilePath = undefined;

        res.status(400).json({
          success: false,
          message: "Invalid PDF file.",
        });
        return;
      }

      // Generate SHA-256 checksum
      const checksum = crypto
        .createHash("sha256")
        .update(fileBuffer)
        .digest("hex");

      // Find an existing document with the same filename for this user.
      // If duplicate records already exist, reuse the oldest one.
      const savedDocument = await prisma.$transaction(async (tx) => {
        const existingDocument = await tx.document.findFirst({
          where: {
            userId: req.userId!,
            title: file.originalname,
          },
          orderBy: { createdAt: "asc" },
          include: {
            versions: {
              orderBy: { versionNumber: "desc" },
              take: 1,
            },
          },
        });

        if (existingDocument) {
          const nextVersionNumber =
            (existingDocument.versions[0]?.versionNumber ?? 0) + 1;

          const newVersion = await tx.documentVersion.create({
            data: {
              documentId: existingDocument.id,
              versionNumber: nextVersionNumber,
              filePath: file.path,
              mimeType: "application/pdf",
              sizeBytes: BigInt(file.size),
              checksum,
              status: "PROCESSING",
            },
          });

          return {
            documentId: existingDocument.id,
            documentTitle: existingDocument.title,
            documentCreatedAt: existingDocument.createdAt,
            versionId: newVersion.id,
            versionNumber: newVersion.versionNumber,
          };
        }

        const newDocument = await tx.document.create({
          data: {
            userId: req.userId!,
            title: file.originalname,
            versions: {
              create: {
                versionNumber: 1,
                filePath: file.path,
                mimeType: "application/pdf",
                sizeBytes: BigInt(file.size),
                checksum,
                status: "PROCESSING",
              },
            },
          },
          include: { versions: true },
        });

        return {
          documentId: newDocument.id,
          documentTitle: newDocument.title,
          documentCreatedAt: newDocument.createdAt,
          versionId: newDocument.versions[0].id,
          versionNumber: newDocument.versions[0].versionNumber,
        };
      });

      documentVersionId = savedDocument.versionId;

      // Process the PDF. The processing service activates the new version
      // and supersedes the previous active version after successful processing.
      const processingResult = await processDocument(
        documentVersionId,
        file.path
      );

      res.status(201).json({
        success: true,
        message: "Document uploaded and processed successfully!",
        document: {
          id: savedDocument.documentId,
          title: savedDocument.documentTitle,
          version: savedDocument.versionNumber,
          status: processingResult.status,
          totalPages: processingResult.totalPages,
          totalChunks: processingResult.totalChunks,
          sizeBytes: file.size,
          uploadedAt: savedDocument.documentCreatedAt,
        },
      });
    } catch (error) {
      console.error("Document upload error:", error);

      // If no version record was created, remove the uploaded file.
      if (uploadedFilePath && !documentVersionId) {
        await fs.unlink(uploadedFilePath).catch(() => {});
      }

      res.status(500).json({
        success: false,
        message: "Unable to upload or process document. Please try again.",
      });
    }
  }
);

// Delete a document and all its versions, chunks and stored PDF files
router.delete(
  "/:id",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.userId) {
        res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
        return;
      }

      const documentId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      if (!documentId) {
        res.status(400).json({
          success: false,
          message: "A valid document ID is required.",
        });
        return;
      }

      const document = await prisma.document.findFirst({
        where: {
          id: documentId,
          userId: req.userId,
        },
      });

      if (!document) {
        res.status(404).json({
          success: false,
          message: "Document not found.",
        });
        return;
      }

      const versions = await prisma.documentVersion.findMany({
        where: { documentId: document.id },
        select: { filePath: true },
      });

      await prisma.document.delete({
        where: { id: document.id },
      });

      const fileDeletionResults = await Promise.allSettled(
        versions.map((version) => fs.unlink(version.filePath))
      );

      const failedFileDeletions = fileDeletionResults.filter(
        (result) => result.status === "rejected"
      );

      if (failedFileDeletions.length > 0) {
        console.error(
          "Some document files could not be deleted:",
          failedFileDeletions
        );

        res.status(500).json({
          success: false,
          message:
            "Document records were deleted, but some stored files could not be removed.",
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Document and all associated data deleted successfully.",
      });
    } catch (error) {
      console.error("Document deletion error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to delete document.",
      });
    }
  }
);

export default router;
