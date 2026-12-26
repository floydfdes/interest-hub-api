import express from "express";
import authMiddleware from "../middleware/authMiddleware";
import { getHomeContacts, getHomeStories, getHomeSummary } from "../controllers/homeController";

const router = express.Router();

router.get("/summary", authMiddleware, getHomeSummary);
router.get("/stories", authMiddleware, getHomeStories);
router.get("/contacts", authMiddleware, getHomeContacts);

export default router;
