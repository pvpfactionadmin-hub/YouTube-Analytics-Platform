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

app.get("/", (req, res) => {
  res.send("VYRO API is online!");
});

app.get("/api/channel", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({
        error: "YouTube API key is not configured."
      });
    }

    const query = String(req.query.q || "").trim();

    if (!query) {
      return res.status(400).json({
        error: "Please enter a channel name."
      });
    }

    // Search for the YouTube channel
    const searchUrl = new URL(
      "https://www.googleapis.com/youtube/v3/search"
    );

    searchUrl.search = new URLSearchParams({
      part: "snippet",
      type: "channel",
      maxResults: "1",
      q: query,
      key: API_KEY
    });

    const searchResponse = await fetch(searchUrl);
    const searchData = await searchResponse.json();

    if (!searchResponse.ok) {
      throw new Error(
        searchData.error?.message || "YouTube search failed."
      );
    }

    const channelId = searchData.items?.[0]?.id?.channelId;

    if (!channelId) {
      return res.status(404).json({
        error: "No YouTube channel found."
      });
    }

    // Retrieve channel statistics
    const channelUrl = new URL(
      "https://www.googleapis.com/youtube/v3/channels"
    );

    channelUrl.search = new URLSearchParams({
      part: "snippet,statistics",
      id: channelId,
      key: API_KEY
    });

    const channelResponse = await fetch(channelUrl);
    const channelData = await channelResponse.json();

    if (!channelResponse.ok) {
      throw new Error(
        channelData.error?.message || "Could not retrieve channel."
      );
    }

    const channel = channelData.items?.[0];

    if (!channel) {
      return res.status(404).json({
        error: "Channel details not found."
      });
    }

    const stats = channel.statistics;
    const thumbnails = channel.snippet.thumbnails;

    res.json({
      id: channel.id,
      title: channel.snippet.title,
      handle: channel.snippet.customUrl || "",
      thumbnail:
        thumbnails.high?.url ||
        thumbnails.medium?.url ||
        thumbnails.default?.url ||
        "",
      subscribers: stats.hiddenSubscriberCount
        ? null
        : Number(stats.subscriberCount || 0),
      views: Number(stats.viewCount || 0),
      videos: Number(stats.videoCount || 0)
    });

  } catch (error) {
    console.error("VYRO API error:", error);

    res.status(500).json({
      error: "Something went wrong while retrieving YouTube data."
    });
  }
});

app.listen(PORT, () => {
  console.log(`VYRO API running on port ${PORT}`);
});
