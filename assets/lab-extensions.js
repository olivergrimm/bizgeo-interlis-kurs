// Ergänzt die Toolbar von <interlis-lab> um zwei Aktionen:
// "Vorherige Übung übernehmen" und "Export (.ili)".
//
// Achtung: nutzt die internen Felder labState, activeLesson und editorView der
// Komponente. Nach einem Update von thoth-biblios prüfen.

// Der Code, der gerade im Editor sichtbar ist (eigene Lösung oder Musterlösung).
function visibleCode(lab) {
  const lesson = lab.activeLesson;
  if (lab.editorView === "solution" && lesson.solution) {
    return lesson.solution;
  }
  return lab.labState.code;
}

function exportIli(lab) {
  const code = visibleCode(lab);
  const model = code.replace(/!!.*$/gm, "").match(/\bMODEL\s+([A-Za-z]\w*)/);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([code], { type: "text/plain;charset=utf-8" }));
  link.download = `${model ? model[1] : lab.activeLesson.id}.ili`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}

function sidebarPages() {
  return [...document.querySelectorAll(".sidebar-nav a[href]")]
    .map((a) => new URL(a.href))
    .map((url) => url.origin + url.pathname.replace(/index\.html$/, ""));
}

function currentPage() {
  return location.origin + location.pathname.replace(/index\.html$/, "");
}

async function storageKeyOf(url) {
  const response = await fetch(url);
  if (!response.ok) {
    return null;
  }
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  return page.querySelector("interlis-lab")?.getAttribute("storage-key") ?? null;
}

// storage-key der Übung auf der vorherigen Seite gemäss Seitennavigation.
async function previousStorageKey() {
  const pages = sidebarPages();
  const index = pages.indexOf(currentPage());
  return index < 1 ? null : storageKeyOf(pages[index - 1]);
}

function adoptPrevious(lab, storageKey) {
  const code = localStorage.getItem(storageKey);
  if (code === null) {
    alert("In der vorherigen Übung ist noch keine eigene Lösung gespeichert.");
    return;
  }
  if (lab.labState.code !== lab.activeLesson.initialCode
      && !confirm("Dein Code in dieser Übung wird überschrieben. Fortfahren?")) {
    return;
  }
  lab.editorView = "exercise";
  lab.labState = { ...lab.labState, code, dirty: code !== lab.activeLesson.initialCode };
  localStorage.setItem(lab.storageKey, code);
}

function button(label, onClick) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.addEventListener("click", onClick);
  return element;
}

// Status "Bereit": Hinweis, solange die vorherige Übung noch nicht erfolgreich
// kompiliert wurde. Gesperrt wird nichts. Gemerkt wird das im Browser.
const EXERCISE = /^bizgeo-ue\d/;
const doneKey = (storageKey) => `done:${storageKey}`;

// storage-key der letzten Übung mit Compiler vor dieser Seite (Seiten ohne Lab
// werden übersprungen). Zusatzübungen und Miniprojekt haben keine Vorbedingung.
async function requiredStorageKey(ownKey) {
  if (!EXERCISE.test(ownKey ?? "")) {
    return null;
  }
  const pages = sidebarPages();
  for (let i = pages.indexOf(currentPage()) - 1; i >= 0; i--) {
    const key = await storageKeyOf(pages[i]);
    if (EXERCISE.test(key ?? "")) {
      return key;
    }
  }
  return null;
}

// Die Komponente wertet die "checks" einer Übung nicht selbst aus. Kommentare
// zählen nicht, Leerzeichen und Einrückung dürfen abweichen.
function normalize(code) {
  return "\n" + code.replace(/!!.*$/gm, "").split("\n")
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("\n");
}

function checksPass(lab, code) {
  const source = normalize(code);
  return (lab.activeLesson.checks ?? []).every((check) => {
    if (check.type !== "contains-text") {
      return true;
    }
    // Eingerückte Prüftexte müssen am Zeilenanfang stehen.
    const text = normalize(check.text).slice(/^\s/.test(check.text) ? 0 : 1);
    return source.includes(text);
  });
}

// Ergebnis je Compiler-Lauf, bezogen auf den damals kompilierten Code.
const verdicts = new WeakMap();

// Nur den Text ändern, damit die Komponente ihren Knoten behält.
function replaceBadge(lab, from, to) {
  const walker = document.createTreeWalker(lab.shadowRoot, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.data.trim() === from) {
      node.data = to;
    }
  }
}

function trackStatus(lab, requiredKey) {
  const ownKey = lab.getAttribute("storage-key");
  const run = lab.viewRunStates?.exercise;
  if (EXERCISE.test(ownKey ?? "") && run?.status === "success" && run.lastResult) {
    if (!verdicts.has(run.lastResult)) {
      verdicts.set(run.lastResult, checksPass(lab, lab.labState.code));
    }
    if (verdicts.get(run.lastResult)) {
      localStorage.setItem(doneKey(ownKey), "1");
    } else if (lab.editorView === "exercise") {
      replaceBadge(lab, "Modell kompiliert erfolgreich", "Kompiliert, Aufgabe noch offen");
    }
  }
  if (requiredKey && !localStorage.getItem(doneKey(requiredKey))) {
    replaceBadge(lab, "Bereit", "Vorherige Übung offen");
  }
}

// Farben der Statusanzeige und des Toasts. Andere Texte ("Prüft...") bleiben neutral.
const STATUS_COLORS = {
  "Vorherige Übung offen": "red",
  "Modell kompiliert noch nicht": "red",
  "Fehler": "red",
  "Bereit": "orange",
  "Kompiliert, Aufgabe noch offen": "orange",
  "Modell kompiliert erfolgreich": "green",
};

const COLORS = {
  red: { background: "#c62828", text: "#ffffff" },
  orange: { background: "#ffa000", text: "#1f1300" },
  green: { background: "#2e7d32", text: "#ffffff" },
};

const BADGE_CSS = Object.entries(COLORS).map(([name, c]) => `
  .status-line[data-color="${name}"] {
    background: ${c.background}; border-color: ${c.background}; color: ${c.text};
    padding: 0.4rem 0.8rem; border-radius: 999px; font-weight: 600;
  }
  .status-line[data-color="${name}"] span:not(.status-dot) { color: ${c.text}; }
  .status-line[data-color="${name}"] .status-dot { background: ${c.text}; }`).join("");

let toast;
let toastTimer;

function showToast(message, color) {
  if (!toast) {
    toast = document.createElement("div");
    toast.setAttribute("role", "status");
    toast.style.cssText = "position:fixed;top:1rem;right:1rem;z-index:1000;max-width:22rem;"
      + "padding:0.8rem 1.2rem;border-radius:0.5rem;font-weight:600;cursor:pointer;"
      + "box-shadow:0 6px 20px rgba(0,0,0,0.25);transition:opacity 0.3s,transform 0.3s;";
    toast.addEventListener("click", hideToast);
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.style.background = COLORS[color].background;
  toast.style.color = COLORS[color].text;
  toast.style.opacity = "1";
  toast.style.transform = "none";
  toast.style.pointerEvents = "auto";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 4000);
}

function hideToast() {
  toast.style.opacity = "0";
  toast.style.transform = "translateY(-0.5rem)";
  toast.style.pointerEvents = "none";
}

const shownStatus = new WeakMap();

// Toasts erst, wenn die Vorbedingung bekannt ist, sonst blitzt "Bereit" auf.
function colorStatus(lab, announce) {
  const line = lab.shadowRoot.querySelector(".status-line");
  if (!line) {
    return;
  }
  if (!lab.shadowRoot.querySelector("style[data-status-colors]")) {
    const style = document.createElement("style");
    style.dataset.statusColors = "";
    style.textContent = BADGE_CSS;
    lab.shadowRoot.append(style);
  }
  const label = line.textContent.trim();
  const color = STATUS_COLORS[label];
  if (color) {
    line.dataset.color = color;
  } else {
    delete line.dataset.color;
  }
  if (announce && shownStatus.get(lab) !== label) {
    shownStatus.set(lab, label);
    if (color) {
      showToast(label, color);
    }
  }
}

function extend(lab, previousKey) {
  const toolbar = lab.shadowRoot.querySelector(".toolbar");
  if (!toolbar || toolbar.querySelector("[data-extension]")) {
    return;
  }
  const exportButton = button("Export (.ili)", () => exportIli(lab));
  exportButton.dataset.extension = "export";
  toolbar.append(exportButton);

  previousKey.then((key) => {
    // Im Miniprojekt würde "Übernehmen" die Arbeit des Teams überschreiben.
    if (key && lab.getAttribute("storage-key") !== "bizgeo-miniprojekt") {
      toolbar.append(button("Vorherige Übung übernehmen", () => adoptPrevious(lab, key)));
    }
  });
}

customElements.whenDefined("interlis-lab").then(() => {
  const previousKey = previousStorageKey().catch(() => null);
  for (const lab of document.querySelectorAll("interlis-lab")) {
    let requiredKey = null;
    let resolved = false;
    const update = () => {
      extend(lab, previousKey);
      trackStatus(lab, requiredKey);
      colorStatus(lab, resolved);
    };
    // Die Toolbar entsteht erst, wenn die Lektion geladen ist.
    new MutationObserver(update)
      .observe(lab.shadowRoot, { childList: true, subtree: true, characterData: true });
    update();
    requiredStorageKey(lab.getAttribute("storage-key"))
      .catch(() => null)
      .then((key) => {
        requiredKey = key;
        resolved = true;
        update();
      });
  }
});
