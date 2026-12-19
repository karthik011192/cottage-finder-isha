chrome.runtime.onMessage.addListener((message) => {
  if (!message || message.type !== "play-chime") return;
  const audio = new Audio(chrome.runtime.getURL("sounds/chime.wav"));
  const close = () => {
    chrome.offscreen.closeDocument().catch(() => {});
  };
  audio.addEventListener("ended", close);
  audio.addEventListener("error", close);
  audio.play().catch(close);
});
