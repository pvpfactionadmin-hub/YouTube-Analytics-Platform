
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.YOUTUBE_API_KEY;

const allowedOrigins = [
  "https://pvpfactionadmin-hub.github.io",
  "http://localhost:5500",
  "http://127.0.0.1:5500"
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error("Origin not allowed by CORS"));
  }
}));

app.use(express.json());

const YT = "https://www.googleapis.com/youtube/v3";

async function youtube(endpoint, params = {}) {
  if (!API_KEY) throw new Error("YouTube API key is missing.");

  const url = new URL(`${YT}/${endpoint}`);

  Object.entries({
    ...params,
    key: API_KEY
  }).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "YouTube API request failed."
    );
  }

  return data;
}

function handleError(res, error) {
  console.error("VYRO API:", error.message);
  res.status(500).json({
    error: error.message || "Internal server error."
  });
}

app.get("/", (req, res) => {
  res.send("VYRO API is online!");
});

// SEARCH CHANNEL
app.get("/api/channel", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();

    if (!query) {
      return res.status(400).json({
        error: "Enter a channel name."
      });
    }

    let channelId;

    // Direct channel ID
    if (/^UC[\w-]{22}$/.test(query)) {
      channelId = query;
    }

    // Direct handle lookup
    else if (query.startsWith("@")) {
      const result = await youtube("channels", {
        part: "snippet,statistics,contentDetails",
        forHandle: query.slice(1)
      });

      channelId = result.items?.[0]?.id;
    }

    // Search by channel name
    else {
      const result = await youtube("search", {
        part: "snippet",
        type: "channel",
        maxResults: 1,
        q: query
      });

      channelId = result.items?.[0]?.id?.channelId;
    }

    if (!channelId) {
      return res.status(404).json({
        error: "Channel not found."
      });
    }

    const result = await youtube("channels", {
      part: "snippet,statistics,contentDetails",
      id: channelId
    });

    const channel = result.items?.[0];

    if (!channel) {
      return res.status(404).json({
        error: "Channel details not found."
      });
    }

    const stats = channel.statistics;
    const snippet = channel.snippet;

    res.json({
      id: channel.id,
      title: snippet.title,
      description: snippet.description,
      handle: snippet.customUrl || "",
      publishedAt: snippet.publishedAt,
      country: snippet.country || null,

      thumbnail:
        snippet.thumbnails.high?.url ||
        snippet.thumbnails.medium?.url ||
        snippet.thumbnails.default?.url ||
        "",

      subscribers: stats.hiddenSubscriberCount
        ? null
        : Number(stats.subscriberCount || 0),

      hiddenSubscriberCount: stats.hiddenSubscriberCount,
      views: Number(stats.viewCount || 0),
      videos: Number(stats.videoCount || 0),

      uploadsPlaylist:
        channel.contentDetails.relatedPlaylists.uploads
    });

  } catch (error) {
    handleError(res, error);
  }
});

// CHANNEL VIDEOS
app.get("/api/channel/:id/videos", async (req, res) => {
  try {
    const channelId = req.params.id;
    const maxResults = Math.min(
      Math.max(Number(req.query.limit) || 20, 1),
      50
    );

    const channelResult = await youtube("channels", {
      part: "contentDetails",
      id: channelId
    });

    const playlistId =
      channelResult.items?.[0]?.contentDetails
        ?.relatedPlaylists?.uploads;

    if (!playlistId) {
      return res.status(404).json({
        error: "Uploads playlist not found."
      });
    }

    const playlist = await youtube("playlistItems", {
      part: "snippet,contentDetails",
      playlistId,
      maxResults
    });

    const ids = (playlist.items || [])
      .map(item => item.contentDetails.videoId)
      .filter(Boolean);

    if (!ids.length) {
      return res.json({ videos: [] });
    }

    const details = await youtube("videos", {
      part: "snippet,statistics,contentDetails",
      id: ids.join(",")
    });

    const videos = (details.items || []).map(video => ({
      id: video.id,
      title: video.snippet.title,
      description: video.snippet.description,
      thumbnail:
        video.snippet.thumbnails.high?.url ||
        video.snippet.thumbnails.medium?.url ||
        video.snippet.thumbnails.default?.url ||
        "",
      publishedAt: video.snippet.publishedAt,
      duration: video.contentDetails.duration,
      views: Number(video.statistics.viewCount || 0),
      likes: Number(video.statistics.likeCount || 0),
      comments: Number(video.statistics.commentCount || 0)
    }));

    res.json({ videos });

  } catch (error) {
    handleError(res, error);
  }
});

// SINGLE VIDEO
app.get("/api/video/:id", async (req, res) => {
  try {
    const result = await youtube("videos", {
      part: "snippet,statistics,contentDetails",
      id: req.params.id
    });

    const video = result.items?.[0];

    if (!video) {
      return res.status(404).json({
        error: "Video not found."
      });
    }

    const stats = video.statistics;

    res.json({
      id: video.id,
      title: video.snippet.title,
      description: video.snippet.description,
      thumbnail:
        video.snippet.thumbnails.maxres?.url ||
        video.snippet.thumbnails.high?.url ||
        video.snippet.thumbnails.medium?.url ||
        "",
      publishedAt: video.snippet.publishedAt,
      duration: video.contentDetails.duration,
      views: Number(stats.viewCount || 0),
      likes: Number(stats.likeCount || 0),
      comments: Number(stats.commentCount || 0),
      tags: video.snippet.tags || []
    });

  } catch (error) {
    handleError(res, error);
  }
});

// HEALTH CHECK
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    service: "VYRO API"
  });
});

app.listen(PORT, () => {
  console.log(`VYRO API running on port ${PORT}`);
});
