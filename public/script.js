// Remplace cette adresse par l'URL de ton service Render.
const API_BASE = "https://TON-SERVICE.onrender.com";

const form = document.getElementById("searchForm");
const input = document.getElementById("channelInput");
const button = document.getElementById("searchButton");
const message = document.getElementById("message");
const results = document.getElementById("results");

const formatNumber = (number) => {
  return new Intl.NumberFormat("fr-FR").format(number);
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const query = input.value.trim();
  if (!query) return;

  button.disabled = true;
  button.textContent = "Searching...";
  message.textContent = "";
  message.className = "message";
  results.classList.add("hidden");

  try {
    const response = await fetch(
      `${API_BASE}/api/channel?q=${encodeURIComponent(query)}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to find this channel.");
    }

    document.getElementById("channelImage").src =
      data.thumbnail || "";

    document.getElementById("channelName").textContent =
      data.title;

    document.getElementById("channelHandle").textContent =
      data.handle || "YouTube channel";

    document.getElementById("subscribers").textContent =
      data.subscribers === null
        ? "Hidden"
        : formatNumber(data.subscribers);

    document.getElementById("views").textContent =
      formatNumber(data.views);

    document.getElementById("videos").textContent =
      formatNumber(data.videos);

    results.classList.remove("hidden");

    message.textContent = "Channel successfully found!";
    message.classList.add("success");
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("error");
  } finally {
    button.disabled = false;
    button.innerHTML = 'Search <span>→</span>';
  }
});
