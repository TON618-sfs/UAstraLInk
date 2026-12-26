// Список файлов. Сейчас источник: этот репозиторий на GitHub.
// Когда появится сервер, меняется только loadTree(): она должна вернуть
// массив { path, type: "dir" | "file", size, url }.
const REPO = "TON618-sfs/UAstraLInk";

async function loadTree() {
    const response = await fetch(`https://api.github.com/repos/${REPO}/git/trees/main?recursive=1`);
    if (!response.ok) throw new Error(`GitHub ответил ${response.status}`);
    const { tree } = await response.json();
    return tree.map(({ path, type, size }) => ({
        path,
        size,
        type: type === "tree" ? "dir" : "file",
        url: `https://github.com/${REPO}/blob/main/${path.split("/").map(encodeURIComponent).join("/")}`,
    }));
}

const list = document.querySelector("#files .files");
let entries = [];
let folder = ""; // пустая строка означает корень

function formatSize(bytes) {
    if (bytes < 1024) return `${bytes} Б`;
    if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} КБ`;
    return `${(bytes / 1024 ** 2).toFixed(1)} МБ`;
}

// Имена файлов вставляются только через textContent, чтобы они не стали разметкой
function addRow(control, icon, name, info = "") {
    const li = document.createElement("li");
    if (!document.documentElement.classList.contains("lite")) li.dataset.glass = "panel";
    const parts = [icon, name, info].map((text) => {
        const span = document.createElement("span");
        span.textContent = text;
        return span;
    });
    parts[0].setAttribute("aria-hidden", "true");
    parts[1].className = "files__name";
    parts[2].className = "muted";
    control.className = "files__row";
    control.append(...parts);
    li.append(control);
    list.append(li);
}

function folderButton(path) {
    const button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", () => {
        folder = path;
        render();
        list.querySelector(".files__row")?.focus();
    });
    return button;
}

const parentOf = (path) => path.slice(0, Math.max(path.lastIndexOf("/"), 0));

function render() {
    list.replaceChildren();
    if (folder) addRow(folderButton(parentOf(folder)), "↩", "Назад", folder);

    entries
        .filter((entry) => parentOf(entry.path) === folder)
        .sort((a, b) => (a.type === b.type ? a.path.localeCompare(b.path) : a.type === "dir" ? -1 : 1))
        .forEach(({ path, type, size, url }) => {
            const name = path.slice(path.lastIndexOf("/") + 1);
            if (type === "dir") {
                addRow(folderButton(path), "📁", name, "папка");
                return;
            }
            const link = document.createElement("a");
            link.href = url;
            link.target = "_blank";
            link.rel = "noopener";
            addRow(link, "📄", name, formatSize(size));
        });
}

function showMessage(text) {
    const li = document.createElement("li");
    li.textContent = text;
    list.replaceChildren(li);
}

showMessage("Загружаю…");
loadTree()
    .then((result) => {
        entries = result;
        render();
    })
    .catch((error) => showMessage(`Не удалось загрузить файлы: ${error.message}`));
