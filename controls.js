window.addEventListener("DOMContentLoaded", () => {

  /* ---------- KEYBOARD SHORTCUTS ---------- */
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key.toLowerCase() === "z" && !e.shiftKey) {
      e.preventDefault();
      window.undo && window.undo();
    }

    if (
      (e.ctrlKey && e.key.toLowerCase() === "y") ||
      (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "z")
    ) {
      e.preventDefault();
      window.redo && window.redo();
    }
  });

  /* ---------- TOOLBAR ---------- */
  const toolbar = document.createElement("div");
  toolbar.id = "editor-toolbar";

  /* ---------- BUTTON FACTORY ---------- */
  function makeButton(icon, title, onClick) {
    const btn = document.createElement("button");
    btn.className = "editor-btn";
    btn.innerHTML = icon;
    btn.title = title;
    btn.onclick = onClick;
    return btn;
  }

  const undoBtn = makeButton("⟲", "Undo (Ctrl + Z)", () => window.undo());
  const redoBtn = makeButton("⟳", "Redo (Ctrl + Y)", () => window.redo());

  toolbar.appendChild(undoBtn);
  toolbar.appendChild(redoBtn);
  document.body.appendChild(toolbar);

  /* ---------- OPTIONAL: AUTO DISABLE ---------- */
  setInterval(() => {
    undoBtn.classList.toggle("disabled", !window.undoStack?.length);
    redoBtn.classList.toggle("disabled", !window.redoStack?.length);
  }, 300);
});