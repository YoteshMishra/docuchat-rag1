
import { Router, Response } from "express";
import { prisma } from "../config/prisma.js";
import {
  authenticateToken,
  AuthRequest,
} from "../middleware/auth.middleware.js";

const router = Router();

// Get authenticated user's profile
router.get(
  "/profile",
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const user = await prisma.user.findUnique({
        where: {
          id: req.userId,
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
        },
      });

      if (!user) {
        res.status(404).json({
          success: false,
          message: "User not found.",
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "User profile retrieved successfully!",
        user,
      });
    } catch (error) {
      console.error("Profile error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to retrieve user profile.",
      });
    }
  }
);

export default router;
