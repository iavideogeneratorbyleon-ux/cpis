
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDatabase } from "./config/database.js";

import projectDecisionRoutes from "./routes/projectDecision.routes.js";

import { errorMiddleware } from "./middleware/error.middleware.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
app.use(
  cors({
    origin: "http://localhost:5174",
  })
);app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "CPIS API is running",
    service: "CPIS Backend",
    status: "healthy",
  });
});
app.use(
  "/api/decisions",
  projectDecisionRoutes
);

app.use(errorMiddleware);

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();

    app.listen(PORT, "127.0.0.1", () => {
      console.log(`CPIS API running on port ${PORT}`);
    });
  } catch {
    console.error(
      "CPIS startup failed. Check MongoDB configuration and network access."
    );

    process.exit(1);
  }
};

void startServer();
