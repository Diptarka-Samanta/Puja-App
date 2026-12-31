(() => {
  "use strict";
  const get = (id) => document.getElementById(id);
  const pageUrl = "https://diptarka-samanta.github.io/Puja-App/download/";
  const status = get("share-status");
  const report = (message) => {
    status.textContent = message;
    status.hidden = false;
  };
  get("apk-download").addEventListener("click", () => {
    // The browser/GitHub handles the actual file transfer. Do not claim it completed.
    get("download-notice").hidden = false;
    get("download-label").textContent = "Download again";
  });
  async function copyLink() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(pageUrl);
      get("manual-copy").hidden = true;
      report("Link copied. Paste it into any message or social post.");
    } catch {
      get("manual-copy").hidden = false;
      get("share-url").focus();
      get("share-url").select();
      report("Copy the link below to share Pandal Hopper.");
    }
  }
  get("copy-link").addEventListener("click", copyLink);
  get("share-app").addEventListener("click", async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Pandal Hopper",
          text: "Explore Bengal's festivals with Pandal Hopper!",
          url: pageUrl
        });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    await copyLink();
  });
})();
