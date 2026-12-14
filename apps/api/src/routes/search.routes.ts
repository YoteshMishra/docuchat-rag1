
import { Router, Response } from "express";
import {
  authenticateToken,
  AuthRequest,
} from "../middleware/auth.middleware.js";
import { searchRelevantChunks } from "../services/search.service.js";

const router = Router();

router.post(
  "/",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { query } = req.body ?? {};

      if (typeof query !== "string" || !query.trim()) {
        res.status(400).json({
          success: false,
          message: "A search query is required.",
        });
        return;
      }

      if (!req.userId) {
        res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
        return;
      }

      const results = await searchRelevantChunks(
        req.userId,
        query,
        5
      );

      res.status(200).json({
        success: true,
        totalResults: results.length,
        results,
      });
    } catch (error) {
      console.error("Search error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to search documents.",
      });
    }
  }
);

export default router;
