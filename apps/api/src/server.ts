
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pool } from "./config/database.js";
import { prisma } from "./config/prisma.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import documentRoutes from "./routes/document.routes.js";
import searchRoutes from "./routes/search.routes.js";
import chatRoutes from "./routes/chat.routes.js";

dotenv.config();
// console.log(
//   "JWT_SECRET loaded:",
//   Boolean(process.env.JWT_SECRET)
// );

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(
  cors({
    origin: "http://localhost:3000",
  })
);

app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);

// User routes
app.use("/api/users", userRoutes);

//Document routes
app.use("/api/documents", documentRoutes);

//Search routes
app.use("/api/search", searchRoutes);

//Chat routes
app.use("/api/chat", chatRoutes);

// API health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "DocuChat API is running!",
  });
});

// PostgreSQL connection health check
app.get("/api/health/db", async (_req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.status(200).json({
      success: true,
      message: "PostgreSQL connected successfully!",
      time: result.rows[0].now,
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(500).json({
      success: false,
      message: "PostgreSQL connection failed",
    });
  }
});

// Prisma connection health check
app.get("/api/health/prisma", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: "Prisma connected successfully!",
    });
  } catch (error) {
    console.error("Prisma connection failed:", error);

    res.status(500).json({
      success: false,
      message: "Prisma connection failed",
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`DocuChat API running on http://localhost:${PORT}`);
});
