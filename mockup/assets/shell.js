// Renders the app navigation (sidebar >= 768px, bottom tabs on phones) and a theme toggle.
// Usage: <body data-page="tasks"> ... <main class="content"> ... ; ?theme=dark forces dark mode.
(function () {
  const theme = new URLSearchParams(location.search).get("theme");
  if (theme) document.documentElement.dataset.theme = theme;

  const I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    tasks: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/>',
    seating: '<circle cx="12" cy="12" r="4"/><circle cx="12" cy="3.5" r="1.5"/><circle cx="12" cy="20.5" r="1.5"/><circle cx="3.5" cy="12" r="1.5"/><circle cx="20.5" cy="12" r="1.5"/>',
    volunteers: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.2A5 5 0 0 1 21.5 19"/>',
    photoshoot: '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    projects: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  const items = [
    ["dashboard", "Dashboard", "home"], ["tasks", "Tasks", "tasks"], ["seating", "Seating", "seating"],
    ["volunteers", "Volunteers", "volunteers"], ["photoshoot", "Photoshoot", "photoshoot"], ["settings", "Settings", "settings"],
  ];
  const page = document.body.dataset.page;
  const shell = document.querySelector(".shell");
  if (shell) {
    const cur = (k) => (k === page ? ' aria-current="page"' : "");
    const side = document.createElement("aside");
    side.className = "sidebar";
    side.innerHTML =
      `<a class="brand" href="projects.html">MarryMoLu</a><p class="project">Shen An &amp; Joanne · Owner</p>` +
      items.map(([k, l, i]) => `<a class="nav-link" href="${k}.html"${cur(k)}>${svg(i)}${l}</a>`).join("") +
      `<a class="nav-link" href="projects.html">${svg("projects")}All projects</a><div class="spacer"></div>` +
      `<a class="nav-link" href="login.html" style="color:var(--muted)">${svg("logout")}Log out</a>`;
    shell.prepend(side);
    const tabs = document.createElement("nav");
    tabs.className = "bottom-nav";
    tabs.setAttribute("aria-label", "Main");
    const short = { dashboard: "Home", volunteers: "Helpers", photoshoot: "Photos" };
    tabs.innerHTML = items.filter(([k]) => k !== "settings")
      .map(([k, l, i]) => `<a class="tab" href="${k}.html"${cur(k)}>${svg(i)}${short[k] || l}</a>`).join("");
    document.body.append(tabs);
  }
  if (window.top === window) {
    const b = document.createElement("button");
    b.className = "btn ghost sm theme-toggle";
    b.style.background = "var(--surface)";
    b.textContent = "Light / dark";
    b.onclick = () => {
      const r = document.documentElement;
      const dark = r.dataset.theme ? r.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      r.dataset.theme = dark ? "light" : "dark";
    };
    document.body.append(b);
  }
})();
