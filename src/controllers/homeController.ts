import { Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import { getPagination } from "../utils/pagination";
import { logError } from "../utils/logger";
import {
  getHomeContactsService,
  getHomeStoriesService,
  getHomeSummaryService,
} from "../services/homeService";

export const getHomeSummary = async (req: AuthRequest, res: Response) => {
  try {
    const summary = await getHomeSummaryService(req.userId!);
    if (!summary) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.status(200).json(summary);
  } catch (error) {
    logError("Failed to fetch home summary", error, { userId: req.userId });
    res.status(500).json({ message: "Failed to fetch home summary" });
  }
};

export const getHomeStories = async (req: AuthRequest, res: Response) => {
  try {
    const stories = await getHomeStoriesService(req.userId!, getPagination(req.query, 8, 20));
    if (!stories) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.status(200).json(stories);
  } catch (error) {
    logError("Failed to fetch home stories", error, { userId: req.userId });
    res.status(500).json({ message: "Failed to fetch home stories" });
  }
};

export const getHomeContacts = async (req: AuthRequest, res: Response) => {
  try {
    const contacts = await getHomeContactsService(req.userId!, getPagination(req.query, 10, 50));
    if (!contacts) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.status(200).json(contacts);
  } catch (error) {
    logError("Failed to fetch home contacts", error, { userId: req.userId });
    res.status(500).json({ message: "Failed to fetch home contacts" });
  }
};
