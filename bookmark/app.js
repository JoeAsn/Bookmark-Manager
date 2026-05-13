let catagory = document.querySelector("#category-dropdown");
let readWrite = document.querySelector(".button-row");
let form = document.querySelector("#form-section");
let show = document.querySelector("#category-list");
let buttons = document.querySelector("#cancelDel");
let bookMarkShow = document.querySelector("#bookmark-list-section");
let urlInput = document.querySelector("#url");
let urlPreviewWrap = document.querySelector("#url-preview");
let urlPreviewLink = document.querySelector("#url-preview-link");

const STORAGE_KEY = "bookmark-manager-state";

function maxCounterFromBookmarks(arr) {
    let max = -1;
    for (const b of arr) {
        const m = String(b.id ?? "").match(/(\d+)$/);
        if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return max + 1;
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const data = JSON.parse(raw);
            if (Array.isArray(data)) {
                const bookMarks = data;
                return {
                    bookMarks,
                    counter: maxCounterFromBookmarks(bookMarks),
                };
            }
            const bookMarks = Array.isArray(data.bookMarks) ? data.bookMarks : [];
            let counter =
                typeof data.counter === "number"
                    ? data.counter
                    : maxCounterFromBookmarks(bookMarks);
            return { bookMarks, counter };
        }
        const legacy = localStorage.getItem("BookMarks");
        if (legacy) {
            const parsed = JSON.parse(legacy);
            const bookMarks = Array.isArray(parsed) ? parsed : [];
            return {
                bookMarks,
                counter: maxCounterFromBookmarks(bookMarks),
            };
        }
    } catch (err) {
        console.warn("Bookmark storage could not be read; starting fresh.", err);
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch {
            /* ignore */
        }
    }
    return { bookMarks: [], counter: 0 };
}

function normalizeStoredBookmark(b) {
    if (!b || typeof b !== "object") return null;
    const cat =
        b.catagory ?? b.category ?? "Work";
    const id = b.id != null && String(b.id) !== "" ? String(b.id) : "";
    const name = String(b.name ?? "").trim();
    const url = String(b.url ?? "").trim();
    return { id, name, url, catagory: cat };
}

let { bookMarks: loadedMarks, counter: loadedCounter } = loadState();
let bookMarks = loadedMarks
    .map(normalizeStoredBookmark)
    .filter(Boolean);

let counter = Math.max(
    loadedCounter,
    maxCounterFromBookmarks(bookMarks)
);

for (const b of bookMarks) {
    if (!b.id) {
        b.id = b.catagory + String(counter++);
    }
}

function persist() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ bookMarks, counter })
        );
    } catch (err) {
        console.warn("Could not save bookmarks to storage.", err);
    }
}

persist();

function normalizeUrl(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return null;
    try {
        const href = /^https?:\/\//i.test(trimmed)
            ? trimmed
            : `https://${trimmed}`;
        const u = new URL(href);
        if (u.protocol === "http:" || u.protocol === "https:") return u.href;
    } catch {
        /* invalid */
    }
    return null;
}

function updateUrlPreview() {
    if (!urlPreviewWrap || !urlPreviewLink) return;
    const href = normalizeUrl(urlInput?.value);
    if (href) {
        urlPreviewLink.href = href;
        urlPreviewWrap.classList.remove("hidden");
    } else {
        urlPreviewWrap.classList.add("hidden");
        urlPreviewLink.removeAttribute("href");
    }
}

if (urlInput) {
    urlInput.addEventListener("input", updateUrlPreview);
}

function ids() {
    let myId = catagory.value + String(counter);
    ++counter;
    return myId;
}

document.querySelector("#saveCancel").addEventListener("click", (e) => {
    let target = e.target;
    if (target.matches(".btn-primary")) {
        let formInputs = form.querySelectorAll(
            "input#name, input#url"
        );
        let notEmpty = Array.from(formInputs).every(
            (inputs) => String(inputs.value).trim() !== ""
        );
        if (notEmpty) {
            const urlValue = document.querySelector("#url").value.trim();
            const safeHref = normalizeUrl(urlValue);
            if (!safeHref) {
                alert("Please enter a valid URL (e.g. https://example.com)");
                return;
            }
            bookMarks.push({
                id: ids(),
                name: document.querySelector("#name").value.trim(),
                url: safeHref,
                catagory: catagory.value,
            });
            persist();
            document.querySelector("#name").value = "";
            document.querySelector("#url").value = "";
            updateUrlPreview();
        } else {
            alert("cannot have an empty field");
        }
    } else {
        form.style.display = "none";
    }
});

function renderBookmarkRow(books) {
    let newContainer = document.createElement("div");
    newContainer.className = "bookmark-item";

    let checkBox = document.createElement("input");
    checkBox.type = "checkbox";
    checkBox.id = books.id;

    let body = document.createElement("div");
    body.className = "bookmark-item-body";

    let label = document.createElement("label");
    label.className = "bookmark-item-title";
    label.textContent = books.name;
    label.htmlFor = books.id;

    let link = document.createElement("a");
    link.className = "bookmark-item-url";
    link.href = normalizeUrl(books.url) || "#";
    link.textContent = books.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    body.append(label, link);
    newContainer.append(checkBox, body);

    show.append(newContainer);
}

readWrite.addEventListener("click", (e) => {
    if (e.target.matches(".btn-primary")) {
        form.style.display = "flex";
        return;
    }

    show.innerHTML = "";
    bookMarkShow.classList.remove("hidden");
    bookMarkShow.style.display = "grid";
    show.style.display = "flex";

    if (bookMarks.length === 0) {
        show.textContent = "no bookmark is found";
        return;
    }

    let shown = 0;
    bookMarks.forEach((books) => {
        if (books.catagory === catagory.value) {
            renderBookmarkRow(books);
            shown++;
        }
    });

    if (shown === 0) {
        const emptyMsg = document.createElement("p");
        emptyMsg.textContent = "No bookmarks in this category.";
        show.append(emptyMsg);
    }
});

function delCancel(e) {
    const deleteBtn = e.target.closest("#delete-bookmark-button");
    const backBtn = e.target.closest("#close-list-button");
    if (!deleteBtn && !backBtn) return;

    if (deleteBtn) {
        const selected = document.querySelectorAll(
            "#category-list input[type='checkbox']"
        );
        const idsToRemove = Array.from(selected)
            .filter((el) => el.checked)
            .map((el) => el.id)
            .filter(Boolean);

        idsToRemove.forEach((id) => {
            const input = document.getElementById(id);
            const row = input?.closest("#category-list > div");
            if (row) row.remove();
        });

        const removeSet = new Set(idsToRemove);
        bookMarks = bookMarks.filter(
            (books) => !removeSet.has(String(books.id))
        );
        persist();
        return;
    }

    bookMarkShow.style.display = "none";
    bookMarkShow.classList.add("hidden");
}

buttons.addEventListener("click", delCancel);
