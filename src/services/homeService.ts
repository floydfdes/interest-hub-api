import Notification from "../models/Notification";
import Post, { Visibility } from "../models/Post";
import User from "../models/User";
import { formatPostListResponse } from "../utils/postResponse";
import { paginatedResponse, PaginationParams } from "../utils/pagination";
import { getProfileCompletion, getSuggestedUsers } from "./userService";

const publiclyVisible = {
  status: { $ne: "draft" as const },
  isArchived: { $ne: true },
  isModerationHidden: { $ne: true },
};

export const getHomeSummaryService = async (userId: string) => {
  const user = await User.findOne({ _id: userId, isDeleted: false }).select(
    "name username email role profilePic bio interests followers following followRequests blockedUsers mutedUsers hiddenPosts createdAt updatedAt isPrivate"
  );
  if (!user) return null;

  const [unreadNotifications, suggestedUsers] = await Promise.all([
    Notification.countDocuments({ recipient: userId, isRead: false }),
    getSuggestedUsers(userId, 5),
  ]);

  return {
    user: {
      ...user.toObject(),
      profileCompletion: getProfileCompletion(user),
    },
    counts: {
      unreadNotifications,
      followRequests: user.followRequests?.length ?? 0,
      followers: user.followers?.length ?? 0,
      following: user.following?.length ?? 0,
      hiddenPosts: user.hiddenPosts?.length ?? 0,
    },
    suggestedUsers: suggestedUsers ?? [],
  };
};

export const getHomeStoriesService = async (userId: string, pagination: PaginationParams) => {
  const user = await User.findOne({ _id: userId, isDeleted: false }).select(
    "following blockedUsers mutedUsers hiddenPosts savedPosts"
  );
  if (!user) return null;

  const blockedAndMuted = [...(user.blockedUsers ?? []), ...(user.mutedUsers ?? [])];
  const filter = {
    _id: { $nin: user.hiddenPosts ?? [] },
    author: {
      $in: user.following ?? [],
      $nin: blockedAndMuted,
    },
    visibility: { $in: ["public", "followersOnly"] as Visibility[] },
    ...publiclyVisible,
  };

  const posts = await Post.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .populate("author", "name username profilePic");

  const uniqueStories = new Map<string, (typeof posts)[number]>();
  for (const post of posts) {
    const authorValue = post.author as { _id?: unknown } | unknown;
    const authorId =
      authorValue && typeof authorValue === "object" && "_id" in authorValue
        ? String((authorValue as { _id?: unknown })._id ?? "")
        : String(authorValue ?? "");
    if (!authorId || uniqueStories.has(authorId)) continue;
    uniqueStories.set(authorId, post);
  }

  const stories = Array.from(uniqueStories.values());
  const pagedStories = stories.slice(pagination.skip, pagination.skip + pagination.limit);

  return paginatedResponse(
    formatPostListResponse(pagedStories, userId, user.savedPosts ?? []),
    stories.length,
    pagination
  );
};

export const getHomeContactsService = async (userId: string, pagination: PaginationParams) => {
  const user = await User.findOne({ _id: userId, isDeleted: false }).select("following");
  if (!user) return null;

  const total = user.following?.length ?? 0;
  const contacts = await User.find({
    _id: { $in: user.following ?? [] },
    isDeleted: false,
  })
    .select("name username profilePic bio")
    .sort({ createdAt: -1, _id: -1 })
    .skip(pagination.skip)
    .limit(pagination.limit);

  return paginatedResponse(contacts, total, pagination);
};
