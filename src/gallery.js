// Revealing anything about an uncollected piece defeats the mechanic — locked
// slots get no thumbnail, no blur, no title, just a generic placeholder.
export function render(container, { manifest, collection, format, onBack, onExport, onImport, error }) {
  container.innerHTML = "";

  const header = document.createElement("div");
  header.className = "gallery-header";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.textContent = "Back";
  backBtn.addEventListener("click", onBack);

  const exportBtn = document.createElement("button");
  exportBtn.type = "button";
  exportBtn.textContent = "Export collection";
  exportBtn.addEventListener("click", onExport);

  const importLabel = document.createElement("label");
  importLabel.className = "import-label";
  importLabel.textContent = "Import collection";
  const importInput = document.createElement("input");
  importInput.type = "file";
  importInput.accept = "application/json";
  importInput.addEventListener("change", () => {
    const file = importInput.files[0];
    if (file) onImport(file);
    importInput.value = "";
  });
  importLabel.appendChild(importInput);

  header.append(backBtn, exportBtn, importLabel);
  container.appendChild(header);

  if (error) {
    const errorEl = document.createElement("p");
    errorEl.className = "label";
    errorEl.textContent = error;
    container.appendChild(errorEl);
  }

  for (const [vibeId, meta] of Object.entries(manifest.vibes)) {
    const pool = manifest.artworks.filter((a) => a.vibe === vibeId);
    const collectedCount = pool.filter((a) => collection[a.id]).length;

    const section = document.createElement("section");
    section.className = "gallery-vibe";

    const heading = document.createElement("h2");
    heading.textContent = `${meta.label} (${collectedCount}/${pool.length})`;
    section.appendChild(heading);

    const grid = document.createElement("div");
    grid.className = "gallery-grid";

    for (const art of pool) {
      const entry = collection[art.id];
      const slot = document.createElement("figure");
      slot.className = "gallery-slot";

      if (entry) {
        const img = document.createElement("img");
        img.src = art.src[format];
        img.alt = art.title;
        img.loading = "lazy";
        const caption = document.createElement("figcaption");
        caption.textContent = art.title;
        slot.append(img, caption);
      } else {
        slot.classList.add("locked");
        const caption = document.createElement("figcaption");
        caption.textContent = "Locked";
        slot.appendChild(caption);
      }

      grid.appendChild(slot);
    }

    section.appendChild(grid);
    container.appendChild(section);
  }
}
