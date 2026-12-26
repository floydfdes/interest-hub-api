import mongoose from "mongoose";

const mockUserSelect = jest.fn();
const mockUserFindOne = jest.fn(() => ({ select: mockUserSelect }));
const mockContactsLimit = jest.fn();
const mockContactsSkip = jest.fn(() => ({ limit: mockContactsLimit }));
const mockContactsSort = jest.fn(() => ({ skip: mockContactsSkip }));
const mockContactsSelect = jest.fn(() => ({ sort: mockContactsSort }));
const mockUserFind = jest.fn(() => ({ select: mockContactsSelect }));
const mockNotificationCountDocuments = jest.fn();
const mockGetSuggestedUsers = jest.fn();
const mockPostPopulate = jest.fn();
const mockPostSort = jest.fn(() => ({ populate: mockPostPopulate }));
const mockPostFind = jest.fn(() => ({ sort: mockPostSort }));

jest.mock("../models/User", () => ({
  __esModule: true,
  default: {
    find: mockUserFind,
    findOne: mockUserFindOne,
  },
}));

jest.mock("../models/Notification", () => ({
  __esModule: true,
  default: {
    countDocuments: mockNotificationCountDocuments,
  },
}));

jest.mock("../models/Post", () => ({
  __esModule: true,
  default: {
    find: mockPostFind,
  },
}));

jest.mock("../services/userService", () => ({
  __esModule: true,
  getProfileCompletion: jest.fn(() => 75),
  getSuggestedUsers: mockGetSuggestedUsers,
}));

import {
  getHomeContactsService,
  getHomeStoriesService,
  getHomeSummaryService,
} from "../services/homeService";

describe("homeService", () => {
  const userId = new mongoose.Types.ObjectId("507f1f77bcf86cd799439011").toString();
  const followedId = new mongoose.Types.ObjectId("507f1f77bcf86cd799439012");
  const blockedId = new mongoose.Types.ObjectId("507f1f77bcf86cd799439013");
  const mutedId = new mongoose.Types.ObjectId("507f1f77bcf86cd799439014");

  beforeEach(() => {
    jest.clearAllMocks();
    mockNotificationCountDocuments.mockResolvedValue(3);
    mockGetSuggestedUsers.mockResolvedValue([{ _id: "suggested-1" }]);
    mockUserSelect.mockResolvedValue({
      toObject: () => ({ _id: userId, name: "Home Tester" }),
      followRequests: [new mongoose.Types.ObjectId()],
      followers: [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()],
      following: [followedId],
      hiddenPosts: [],
      blockedUsers: [blockedId],
      mutedUsers: [mutedId],
      savedPosts: [new mongoose.Types.ObjectId("507f1f77bcf86cd799439015")],
    });
    mockUserFind.mockReturnValue({ select: mockContactsSelect } as any);
    mockContactsLimit.mockResolvedValue([
      { _id: followedId, name: "Contact One", username: "contactone", profilePic: null, bio: "" },
    ]);
    mockPostFind.mockReturnValue({ sort: mockPostSort } as any);
    mockPostPopulate.mockResolvedValue([
      {
        _id: new mongoose.Types.ObjectId("507f1f77bcf86cd799439016"),
        title: "A story",
        image: "https://example.com/story.jpg",
        createdAt: new Date("2026-07-25T10:00:00.000Z"),
        author: {
          _id: followedId,
          name: "Story Author",
          username: "storyauthor",
          profilePic: "https://example.com/avatar.jpg",
        },
      },
      {
        _id: new mongoose.Types.ObjectId("507f1f77bcf86cd799439017"),
        title: "Older story",
        image: "https://example.com/story-2.jpg",
        createdAt: new Date("2026-07-24T10:00:00.000Z"),
        author: {
          _id: followedId,
          name: "Story Author",
          username: "storyauthor",
          profilePic: "https://example.com/avatar.jpg",
        },
      },
    ]);
  });

  it("builds a summary for the authenticated user", async () => {
    const result = await getHomeSummaryService(userId);

    expect(mockNotificationCountDocuments).toHaveBeenCalledWith({
      recipient: userId,
      isRead: false,
    });
    expect(result).toEqual(
      expect.objectContaining({
        user: expect.objectContaining({ name: "Home Tester", profileCompletion: 75 }),
        counts: expect.objectContaining({
          unreadNotifications: 3,
          followRequests: 1,
          followers: 2,
          following: 1,
          hiddenPosts: 0,
        }),
        suggestedUsers: [{ _id: "suggested-1" }],
      })
    );
  });

  it("returns story cards built from followed authors", async () => {
    const result = await getHomeStoriesService(userId, { page: 1, limit: 8, skip: 0 });

    expect(mockPostFind).toHaveBeenCalledWith(
      expect.objectContaining({
        author: expect.objectContaining({
          $in: expect.any(Array),
          $nin: expect.any(Array),
        }),
      })
    );
    expect(mockPostSort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
    expect(mockPostPopulate).toHaveBeenCalledWith("author", "name username profilePic");
    expect(result?.items).toHaveLength(1);
    expect(result?.items[0]).toEqual(
      expect.objectContaining({
        title: "A story",
        author: expect.objectContaining({
          name: "Story Author",
          username: "storyauthor",
        }),
      })
    );
  });

  it("returns contacts from the user's following list", async () => {
    const result = await getHomeContactsService(userId, { page: 1, limit: 10, skip: 0 });

    expect(mockUserFind).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: { $in: [followedId] },
        isDeleted: false,
      })
    );
    expect(mockContactsSort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
    expect(mockContactsSkip).toHaveBeenCalledWith(0);
    expect(mockContactsLimit).toHaveBeenCalledWith(10);
    expect(result).not.toBeNull();
    expect((result as NonNullable<typeof result>).pagination.total).toBe(1);
  });
});
