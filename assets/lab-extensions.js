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

// storage-key der Übung auf der vorherigen Seite gemäss Seitennavigation.
async function previousStorageKey() {
  const pages = [...document.querySelectorAll(".sidebar-nav a[href]")]
    .map((a) => new URL(a.href))
    .map((url) => url.origin + url.pathname.replace(/index\.html$/, ""));
  const current = location.origin + location.pathname.replace(/index\.html$/, "");
  const index = pages.indexOf(current);
  if (index < 1) {
    return null;
  }
  const response = await fetch(pages[index - 1]);
  if (!response.ok) {
    return null;
  }
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  return page.querySelector("interlis-lab")?.getAttribute("storage-key") ?? null;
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
    // Die Toolbar entsteht erst, wenn die Lektion geladen ist.
    new MutationObserver(() => extend(lab, previousKey))
      .observe(lab.shadowRoot, { childList: true, subtree: true });
    extend(lab, previousKey);
  }
});
