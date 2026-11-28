// --- Configuration ---------------------------------------------------------
// Fetches books.json from the repo root (one level up from scripts/).
// The JSON is an array of objects, e.g.:
// [
//   { "title": "The Hobbit", "series": "Middle-earth", "number": 1, "image": "images/hobbit.jpg" },
// ]
// "series" and "image" are optional; "image" is a path relative to the repo
// root (e.g. "images/hobbit.jpg") or a full https:// URL.
const JSON_URL = "../books.json";

// Edits made in the browser are stored here so they survive reloads
// until you export books.json and commit it to GitHub.
const STORAGE_KEY = "bookCollectionEdits";

// Fallback demo data so the page also works standalone / offline.
const DEMO_DATA = [
  { "title": "Harry Potter and the Philosopher's Stone", "series": "Harry Potter", "number": 1 },
  { "title": "Harry Potter and the Chamber of Secrets", "series": "Harry Potter", "number": 2 },
  { "title": "A Game of Thrones", "series": "A Song of Ice and Fire", "number": 1 },
  { "title": "A Clash of Kings", "series": "A Song of Ice and Fire", "number": 2 },
  { "title": "The Name of the Wind", "series": "The Kingkiller Chronicle", "number": 1 },
  { "title": "The Door", "number": 1 }
];

let BOOKS = [];
let hasLocalEdits = false;
let editIndex = null; // index into BOOKS while editing an existing book

// --- Helpers ---------------------------------------------------------------
function esc(s) {
  return String(s).replace(/[&<>"']/g,
    c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}

function saveLocal() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(BOOKS)); } catch (e) {}
  hasLocalEdits = true;
  updateManageUi();
}

function clearLocal() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data)) {
        hasLocalEdits = true;
        return data;
      }
    }
  } catch (e) {}
  return null;
}

// --- Rendering -------------------------------------------------------------
function coverHtml(book) {
  if (book.image) {
    return '<img src="' + esc(book.image) + '" alt="Cover of ' + esc(book.title) +
           '" loading="lazy" onerror="this.parentElement.textContent=\'Cover missing\';" />';
  }
  return "No cover image";
}

function card(b, i) {
  const actions = '<div class="card-actions">' +
    '<button type="button" data-edit="' + i + '">Edit</button>' +
    '<button type="button" class="del" data-del="' + i + '">Delete</button>' +
    '</div>';
  return '<article class="card"><div class="cover">' + coverHtml(b) +
    '</div><div class="info"><span class="title">' + esc(b.title || "Untitled") +
    '</span>' + (b.number != null ? '<span class="num">#' + esc(b.number) + '</span>' : '') +
    '</div>' + actions + '</article>';
}

function render() {
  const app = document.getElementById("app");
  const q = document.getElementById("search").value.trim().toLowerCase();
  const sort = document.getElementById("sort").value;

  let books = BOOKS.map((b, i) => ({ b, i })).filter(({ b }) =>
    !q || (b.title || "").toLowerCase().includes(q) ||
    (b.series || "").toLowerCase().includes(q));

  const cardOf = ({ b, i }) => card(b, i);

  if (sort === "title") {
    books.sort((x, y) => (x.b.title || "").localeCompare(y.b.title || ""));
    app.innerHTML = '<div class="books">' + books.map(cardOf).join("") + '</div>' +
                    (books.length ? '' : '<p class="empty">No books match your search.</p>');
  } else {
    const dir = sort === "series-num-desc" ? -1 : 1;
    const groups = new Map();
    books.forEach(item => {
      const key = item.b.series || "Standalone books";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });
    [...groups.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .forEach(([, list]) =>
        list.sort((x, y) => ((x.b.number ?? 0) - (y.b.number ?? 0)) * dir));
    app.innerHTML = [...groups.entries()].map(([name, list]) =>
      '<section class="series-block"><h2>' + esc(name) +
      ' <span class="count">(' + list.length + ')</span></h2>' +
      '<div class="books">' + list.map(cardOf).join("") + '</div></section>'
    ).join("") || '<p class="empty">No books match your search.</p>';
  }

  const total = BOOKS.length;
  const seriesCount = new Set(BOOKS.map(b => b.series || "")).size;
  document.getElementById("stats").textContent =
    total + " book" + (total === 1 ? "" : "s") + " · " + seriesCount + " series";
}

// --- Manage mode (add / edit / delete / export) ----------------------------
function updateManageUi() {
  const on = document.body.classList.contains("manage");
  document.getElementById("bookForm").hidden = !on;
  document.getElementById("manageBar").hidden = !on;
  document.getElementById("discardBtn").hidden = !hasLocalEdits;
  document.getElementById("toggleManage").textContent =
    on ? "✅ Done managing" : "✏️ Manage books";
}

function startEdit(i) {
  const b = BOOKS[i];
  editIndex = i;
  document.getElementById("formTitle").textContent = "Edit book";
  document.getElementById("fTitle").value = b.title || "";
  document.getElementById("fSeries").value = b.series || "";
  document.getElementById("fNumber").value = b.number ?? "";
  document.getElementById("fImage").value = b.image || "";
  document.getElementById("cancelEdit").hidden = false;
  document.getElementById("bookForm").scrollIntoView({ behavior: "smooth" });
  document.getElementById("fTitle").focus();
}

function resetForm() {
  editIndex = null;
  document.getElementById("formTitle").textContent = "Add a book";
  document.getElementById("bookForm").reset();
  document.getElementById("cancelEdit").hidden = true;
}

function exportJson() {
  const pretty = JSON.stringify(
    BOOKS.map(b => {
      const o = { title: b.title || "" };
      if (b.series) o.series = b.series;
      if (b.number != null && b.number !== "") o.number = Number(b.number);
      if (b.image) o.image = b.image;
      return o;
    }), null, 2);
  const blob = new Blob([pretty + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "books.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  alert("books.json downloaded. Replace the file in your GitHub repo and commit " +
        "to publish your changes (drag-and-drop it onto the file's page on " +
        "github.com works too).");
}

// --- Wiring ----------------------------------------------------------------
async function load() {
  const local = loadLocal();
  if (local) {
    BOOKS = local;
    const note = document.getElementById("note");
    note.hidden = false;
    note.textContent = "Showing your locally edited collection (not yet committed to GitHub). " +
      "Use “Export books.json” and commit it to publish, or “Discard local changes”.";
  } else {
    try {
      const res = await fetch(JSON_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      BOOKS = await res.json();
    } catch (e) {
      BOOKS = DEMO_DATA;
      const note = document.getElementById("note");
      note.hidden = false;
      note.textContent =
        "Could not load books.json (" + e.message + ") – showing built-in demo data. " +
        "Once the page is uploaded to GitHub Pages, your real collection will appear automatically.";
    }
  }
  render();
}

document.getElementById("search").addEventListener("input", render);
document.getElementById("sort").addEventListener("change", render);

document.getElementById("toggleManage").addEventListener("click", () => {
  document.body.classList.toggle("manage");
  if (!document.body.classList.contains("manage")) resetForm();
  updateManageUi();
});

document.getElementById("bookForm").addEventListener("submit", e => {
  e.preventDefault();
  const title = document.getElementById("fTitle").value.trim();
  if (!title) return;
  const numRaw = document.getElementById("fNumber").value;
  const book = {
    title,
    series: document.getElementById("fSeries").value.trim() || undefined,
    number: numRaw === "" ? undefined : Number(numRaw),
    image: document.getElementById("fImage").value.trim() || undefined
  };
  if (editIndex != null) BOOKS[editIndex] = book;
  else BOOKS.push(book);
  saveLocal();
  resetForm();
  render();
});

document.getElementById("cancelEdit").addEventListener("click", resetForm);

document.getElementById("app").addEventListener("click", e => {
  const editBtn = e.target.closest("[data-edit]");
  const delBtn = e.target.closest("[data-del]");
  if (editBtn) startEdit(Number(editBtn.dataset.edit));
  if (delBtn) {
    const i = Number(delBtn.dataset.del);
    if (confirm("Delete “" + (BOOKS[i].title || "Untitled") + "” from your collection?")) {
      BOOKS.splice(i, 1);
      if (editIndex === i) resetForm();
      else if (editIndex != null && editIndex > i) editIndex--;
      saveLocal();
      render();
    }
  }
});

document.getElementById("exportBtn").addEventListener("click", exportJson);

document.getElementById("discardBtn").addEventListener("click", () => {
  if (confirm("Discard all local edits and reload the collection from books.json?")) {
    clearLocal();
    hasLocalEdits = false;
    load();
  }
});

load();
