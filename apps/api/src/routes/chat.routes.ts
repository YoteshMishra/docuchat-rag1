
import { Router, Response } from "express";
import {
  authenticateToken,
  AuthRequest,
} from "../middleware/auth.middleware.js";
import { generateChatAnswer } from "../services/chat.service.js";

const router = Router();

router.post(
  "/",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { question } = req.body ?? {};

      if (typeof question !== "string" || !question.trim()) {
        res.status(400).json({
          success: false,
          message: "A question is required.",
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

      const result = await generateChatAnswer(
        req.userId,
        question.trim()
      );

      res.status(200).json({
        success: true,
        answer: result.answer,
        sources: result.sources,
      });
    } catch (error) {
      console.error("Chat error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to generate an answer.",
      });
    }
  }
);

export default router;
