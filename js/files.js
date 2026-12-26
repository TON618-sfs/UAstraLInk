// Список файлов. Сейчас источник: этот репозиторий на GitHub.
// Когда появится сервер, меняется только loadTree(): она должна вернуть
// массив { path, type: "dir" | "file", size, url }, где url отдаёт само содержимое файла.
const REPO = "TON618-sfs/UAstraLInk";

async function loadTree() {
    const response = await fetch(`https://api.github.com/repos/${REPO}/git/trees/main?recursive=1`);
    if (!response.ok) throw new Error(`GitHub ответил ${response.status}`);
    const { tree } = await response.json();
    return tree.map(({ path, type, size }) => ({
        path,
        size,
        type: type === "tree" ? "dir" : "file",
        url: `https://raw.githubusercontent.com/${REPO}/main/${path.split("/").map(encodeURIComponent).join("/")}`,
    }));
}

const list = document.querySelector("#files .files");
const viewer = document.getElementById("viewer");
const viewerName = document.getElementById("viewer-name");
const viewerContent = document.getElementById("viewer-content");
const viewerDownload = document.getElementById("viewer-raw");
let entries = [];
let folder = ""; // пустая строка означает корень

function formatSize(bytes) {
    if (bytes < 1024) return `${bytes} Б`;
    if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} КБ`;
    return `${(bytes / 1024 ** 2).toFixed(1)} МБ`;
}

const KINDS = {
    img: /\.(png|jpe?g|gif|webp|avif|svg|ico|bmp)$/i,
    video: /\.(mp4|webm|ogv|mov|m4v)$/i,
    audio: /\.(mp3|wav|ogg|m4a|flac)$/i,
};
const TEXT_LIMIT = 300 * 1024; // большие тексты подвешивают телефон
let opened = 0; // номер последнего открытого файла, чтобы не показать опоздавший ответ

function note(text) {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = text;
    return p;
}

async function openFile({ name, size, url }) {
    const current = ++opened;
    viewerName.textContent = name;
    viewerDownload.href = url;
    viewerContent.replaceChildren(note("Открываю…"));
    viewer.showPopover();
    viewerContent.scrollTop = 0;

    const kind = Object.keys(KINDS).find((key) => KINDS[key].test(name));
    if (kind) {
        const media = document.createElement(kind);
        media.src = url;
        if (kind === "img") media.alt = name;
        else media.controls = true;
        media.playsInline = true;
        viewerContent.replaceChildren(media);
        return;
    }
    if (size > TEXT_LIMIT) {
        viewerContent.replaceChildren(note("Файл слишком большой для просмотра."));
        return;
    }
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`ответ ${response.status}`);
        const text = await response.text();
        if (current !== opened) return;
        if (text.includes("\0")) {
            viewerContent.replaceChildren(note("Такой тип файла здесь не показать."));
            return;
        }
        const pre = document.createElement("pre");
        pre.textContent = text; // только как текст: HTML из файла не выполняется
        viewerContent.replaceChildren(pre);
    } catch (error) {
        if (current === opened) viewerContent.replaceChildren(note(`Не удалось открыть: ${error.message}`));
    }
}

// Закрыли окно: останавливаем видео и музыку
viewer.addEventListener("toggle", (event) => {
    if (event.newState !== "closed") return;
    opened++;
    viewerContent.replaceChildren();
});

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
            const button = document.createElement("button");
            button.type = "button";
            button.addEventListener("click", () => openFile({ name, size, url }));
            addRow(button, "📄", name, formatSize(size));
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
