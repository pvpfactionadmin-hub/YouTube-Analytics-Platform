
const API_BASE = "https://youtube-analytics-platform-1.onrender.com";

const $ = id => document.getElementById(id);

let currentChannel = null;
let currentVideos = [];

const number = value =>
  new Intl.NumberFormat("fr-FR").format(value || 0);

const money = value =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2
  }).format(value || 0);

const date = value =>
  new Date(value).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });

const escapeHTML = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

async function api(path) {
  const response = await fetch(API_BASE + path);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "API request failed.");
  }

  return data;
}

// SEARCH CHANNEL
$("searchForm").addEventListener("submit", async event => {
  event.preventDefault();

  const query = $("channelInput").value.trim();
  if (!query) return;

  const button = $("searchButton");

  button.disabled = true;
  button.textContent = "Searching...";
  $("message").textContent = "";
  $("dashboard").classList.add("hidden");
  $("videoDetails").classList.add("hidden");

  try {
    const channel = await api(
      `/api/channel?q=${encodeURIComponent(query)}`
    );

    currentChannel = channel;

    renderChannel(channel);

    const result = await api(
      `/api/channel/${encodeURIComponent(channel.id)}/videos?limit=20`
    );

    currentVideos = result.videos || [];

    renderVideos();
    updateChannelRevenue();

    $("dashboard").classList.remove("hidden");

    $("message").textContent = "Channel successfully found!";
    $("message").className = "message success";

    $("dashboard").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    $("message").textContent = error.message;
    $("message").className = "message error";

  } finally {
    button.disabled = false;
    button.textContent = "Search →";
  }
});

// CHANNEL DISPLAY
function renderChannel(channel) {
  $("channelImage").src = channel.thumbnail || "";
  $("channelName").textContent = channel.title;
  $("channelHandle").textContent = channel.handle || channel.id;
  $("channelDescription").textContent =
    channel.description || "No channel description available.";

  $("channelDate").textContent =
    `Created ${date(channel.publishedAt)}`;

  $("subscribers").textContent =
    channel.subscribers === null
      ? "Hidden"
      : number(channel.subscribers);

  $("views").textContent = number(channel.views);
  $("videosCount").textContent = number(channel.videos);

  const average = channel.videos
    ? channel.views / channel.videos
    : 0;

  $("averageViews").textContent = number(average);
}

// REVENUE ESTIMATOR
function estimateRevenue(views, rpm) {
  const low = views * rpm * 0.5 / 1000;
  const high = views * rpm * 1.5 / 1000;

  return { low, high };
}

function updateChannelRevenue() {
  if (!currentChannel) return;

  const rpm = Math.max(
    0,
    Math.min(100, Number($("rpm").value) || 0)
  );

  const estimate = estimateRevenue(
    currentChannel.views,
    rpm
  );

  $("revenueLow").textContent = money(estimate.low);
  $("revenueHigh").textContent = money(estimate.high);
}

$("rpm").addEventListener("input", updateChannelRevenue);

// VIDEO DURATION
function formatDuration(duration) {
  const match = duration.match(
    /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/
  );

  if (!match) return duration;

  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);

  return [
    ...(hours ? [hours] : []),
    String(minutes).padStart(hours ? 2 : 1, "0"),
    String(seconds).padStart(2, "0")
  ].join(":");
}

// VIDEO LIST
function renderVideos() {
  const filter = $("videoFilter").value.toLowerCase();
  const sort = $("videoSort").value;

  let videos = currentVideos.filter(video =>
    video.title.toLowerCase().includes(filter)
  );

  videos.sort((a, b) => {
    if (sort === "views") return b.views - a.views;
    if (sort === "likes") return b.likes - a.likes;
    if (sort === "comments") return b.comments - a.comments;

    return new Date(b.publishedAt) -
      new Date(a.publishedAt);
  });

  $("videoCountLabel").textContent =
    `${videos.length} videos`;

  if (!videos.length) {
    $("videoGrid").innerHTML =
      '<p class="muted">No videos found.</p>';
    return;
  }

  $("videoGrid").innerHTML = videos.map(video => `
    <article class="video-card" data-video-id="${escapeHTML(video.id)}">
      <img
        src="${escapeHTML(video.thumbnail)}"
        alt=""
        loading="lazy"
      >
      <div class="video-card-content">
        <h3>${escapeHTML(video.title)}</h3>
        <div class="video-meta">
          <span>◉ ${number(video.views)}</span>
          <span>♥ ${number(video.likes)}</span>
          <span>▤ ${number(video.comments)}</span>
        </div>
        <div class="video-meta" style="margin-top:10px">
          <span>${date(video.publishedAt)}</span>
          <span>${formatDuration(video.duration)}</span>
        </div>
      </div>
    </article>
  `).join("");

  $("videoGrid").querySelectorAll(".video-card").forEach(card => {
    card.addEventListener("click", () => {
      openVideo(card.dataset.videoId);
    });
  });
}

$("videoFilter").addEventListener("input", renderVideos);
$("videoSort").addEventListener("change", renderVideos);

// SINGLE VIDEO DETAILS
async function openVideo(id) {
  try {
    $("videoDetails").classList.add("hidden");

    const video = await api(
      `/api/video/${encodeURIComponent(id)}`
    );

    $("detailThumbnail").src = video.thumbnail;
    $("detailTitle").textContent = video.title;
    $("detailDate").textContent = date(video.publishedAt);

    $("detailYoutubeLink").href =
      `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;

    $("detailViews").textContent = number(video.views);
    $("detailLikes").textContent = number(video.likes);
    $("detailComments").textContent = number(video.comments);

    const engagement = video.views
      ? ((video.likes + video.comments) / video.views) * 100
      : 0;

    $("detailEngagement").textContent =
      `${engagement.toFixed(2)}%`;

    $("detailDescription").textContent =
      video.description || "No description available.";

    $("videoRpm").value = $("rpm").value;

    updateVideoRevenue(video.views);

    $("videoDetails").classList.remove("hidden");

    $("videoDetails").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    $("videoRpm").dataset.views = video.views;

  } catch (error) {
    alert(error.message);
  }
}

// VIDEO REVENUE
function updateVideoRevenue(views) {
  const rpm = Math.max(
    0,
    Math.min(100, Number($("videoRpm").value) || 0)
  );

  const estimate = estimateRevenue(views, rpm);

  $("videoRevenueLow").textContent = money(estimate.low);
  $("videoRevenueHigh").textContent = money(estimate.high);
}

$("videoRpm").addEventListener("input", () => {
  updateVideoRevenue(
    Number($("videoRpm").dataset.views || 0)
  );
});

// BACK TO CHANNEL
$("closeVideo").addEventListener("click", () => {
  $("videoDetails").classList.add("hidden");

  $("dashboard").scrollIntoView({
    behavior: "smooth"
  });
});
