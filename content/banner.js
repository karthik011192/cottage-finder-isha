function showIshaBanner(paragraphs, dismissKey) {
  if (dismissKey && sessionStorage.getItem("isha-stay-dismissed") === dismissKey) return;
  let host = document.getElementById("isha-stay-helper-root");
  if (!host) {
    host = document.createElement("div");
    host.id = "isha-stay-helper-root";
    host.style.position = "fixed";
    host.style.zIndex = "2147483646";
    host.style.right = "16px";
    host.style.bottom = "16px";
    host.style.width = "min(380px, calc(100vw - 32px))";
    (document.documentElement || document.body).appendChild(host);
  }
  const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
  shadow.replaceChildren();

  const style = document.createElement("style");
  style.textContent = [
    ":host { all: initial; }",
    ".card {",
    "  display: block;",
    "  box-sizing: border-box;",
    "  background: #f7f3ec;",
    "  color: #241c16;",
    "  border: 1px solid #d9cfc2;",
    "  border-radius: 14px;",
    "  padding: 14px 14px 12px;",
    "  font: 14px/1.45 Segoe UI, sans-serif;",
    "}",
    "strong { display: block; font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; margin-bottom: 6px; }",
    "p { display: block; margin: 0 0 8px; }",
    "button {",
    "  display: inline-block;",
    "  margin-top: 4px;",
    "  border: 1px solid #7c3f28;",
    "  background: transparent;",
    "  color: #7c3f28;",
    "  border-radius: 999px;",
    "  padding: 4px 10px;",
    "  font: inherit;",
    "  cursor: pointer;",
    "}"
  ].join("\n");

  const card = document.createElement("div");
  card.className = "card";
  card.setAttribute("role", "status");
  const title = document.createElement("strong");
  title.textContent = "Cottage Finder (unofficial helper)";
  card.appendChild(title);
  for (const paragraph of paragraphs) {
    const line = document.createElement("p");
    line.textContent = paragraph;
    card.appendChild(line);
  }
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Dismiss";
  button.addEventListener("click", () => {
    if (dismissKey) sessionStorage.setItem("isha-stay-dismissed", dismissKey);
    host.remove();
  });
  card.appendChild(button);
  shadow.append(style, card);
}
