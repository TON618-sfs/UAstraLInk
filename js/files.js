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

// Анимации строк. Двигаются только сами карточки (scale, translate): прозрачность
// или обрезка на всём списке заставляют стекло мерцать.
const EASE = "cubic-bezier(.32, .72, 0, 1)";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Увеличение из центра. Прозрачность меняется только у содержимого, не у стекла.
function grow(li, delay = 0) {
    if (calm()) return;
    const timing = { duration: 450, delay, easing: EASE, fill: "backwards" };
    li.animate([{ scale: .82 }, { scale: 1 }], timing);
    li.firstElementChild?.animate([{ opacity: 0 }, { opacity: 1 }], timing);
}

// Строки ниже экрана вырастают, когда до них долистали
const onScroll = new IntersectionObserver((seen) => {
    for (const { isIntersecting, target } of seen) {
        if (!isIntersecting) continue;
        onScroll.unobserve(target);
        grow(target);
    }
});

// Новые строки: видимые растут по очереди сразу, остальные при прокрутке
function reveal(target) {
    let order = 0;
    for (const li of target.children) {
        const { top, height } = li.getBoundingClientRect();
        if (height && top < innerHeight && top + height > 0) grow(li, order++ * 40);
        else onScroll.observe(li);
    }
}

// Имена файлов вставляются только через textContent, чтобы они не стали разметкой
function addRow(target, control, icon, name, info) {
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
    control.type = "button";
    control.className = "files__row";
    control.append(...parts);
    li.append(control);
    target.append(li);
    return li;
}

// Два способа открывать папки, выбираются в настройках:
// "into": папка разворачивается на весь блок (переход внутрь);
// "tree": папка раздвигается прямо в списке.
const MODE_KEY = "uastralink-folders";
let mode = "into";
try {
    if (localStorage.getItem(MODE_KEY) === "tree") mode = "tree";
} catch { /* хранилище недоступно: остаётся режим по умолчанию */ }

let current = ""; // открытая папка в режиме "into", пустая строка означает корень
let moving = false; // пока идёт переход, новые нажатия не принимаются

function addFolder(target, path, name) {
    const button = document.createElement("button");
    if (mode === "into") {
        const row = addRow(target, button, "📁", name, "папка");
        button.addEventListener("click", () => enter(path, row));
        return;
    }
    button.setAttribute("aria-expanded", "false");
    const li = addRow(target, button, "📁", name, "папка");
    li.className = "folder";

    const body = document.createElement("div");
    body.className = "folder__body";
    const clip = document.createElement("div");
    clip.className = "folder__clip";
    const inner = document.createElement("ul");
    inner.className = "files";
    clip.append(inner);
    body.append(clip);
    li.append(body);

    button.addEventListener("click", () => {
        const fresh = !inner.childElementCount;
        if (fresh) renderFolder(inner, path);
        body.offsetHeight; // браузер должен увидеть свёрнутое состояние, иначе анимации не будет
        const open = li.classList.toggle("is-open");
        button.setAttribute("aria-expanded", open);
        if (open) reveal(inner);
    });
}

const parentOf = (path) => path.slice(0, Math.max(path.lastIndexOf("/"), 0));
const childrenOf = (folder) => entries
    .filter((entry) => parentOf(entry.path) === folder)
    .sort((a, b) => (a.type === b.type ? a.path.localeCompare(b.path) : a.type === "dir" ? -1 : 1));

function renderFolder(target, folder) {
    childrenOf(folder)
        .forEach(({ path, type, size, url }) => {
            const name = path.slice(path.lastIndexOf("/") + 1);
            if (type === "dir") {
                addFolder(target, path, name);
                return;
            }
            const button = document.createElement("button");
            button.addEventListener("click", () => openFile({ name, size, url }));
            addRow(target, button, "📄", name, formatSize(size));
        });
}

// Показывает содержимое одной папки (режим "into")
function show(folder) {
    current = folder;
    list.replaceChildren();
    if (folder) {
        const back = document.createElement("button");
        addRow(list, back, "↩", "Назад", folder);
        back.addEventListener("click", leave);
    }
    renderFolder(list, folder);
}

// Высота блока меняется плавно вместе с переходом
function resize(from, to) {
    if (!calm()) list.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 450, easing: EASE });
}

// Строки новой папки выезжают из карточки, на которую нажали
async function enter(folder, row) {
    if (moving) return;
    moving = true;
    const start = row.offsetTop;
    const before = list.offsetHeight;
    list.classList.add("files--into");
    onScroll.disconnect();
    show(folder);
    resize(before, list.offsetHeight);
    if (!calm()) {
        const animations = [...list.children].map((li) => {
            li.firstElementChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: EASE });
            return li.animate(
                [{ translate: `0 ${start - li.offsetTop}px`, scale: .9 }, { translate: "0 0", scale: 1 }],
                { duration: 450, easing: EASE },
            );
        });
        await Promise.allSettled(animations.map((animation) => animation.finished));
    }
    list.querySelector(".files__row")?.focus({ preventScroll: true });
    moving = false;
}

// Обратно: строки складываются в место папки, из которой вышли
async function leave() {
    if (moving) return;
    moving = true;
    const from = current;
    const parent = parentOf(from);
    const first = list.firstElementChild;
    const index = childrenOf(parent).findIndex((entry) => entry.path === from) + (parent ? 1 : 0);
    const end = first.offsetTop + index * (first.offsetHeight + 8);
    if (!calm()) {
        const animations = [...list.children].map((li) => {
            li.firstElementChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" });
            return li.animate(
                [{ translate: "0 0", scale: 1 }, { translate: `0 ${end - li.offsetTop}px`, scale: .9 }],
                { duration: 250, easing: "ease-in", fill: "forwards" },
            );
        });
        await Promise.allSettled(animations.map((animation) => animation.finished));
    }
    const before = list.offsetHeight;
    onScroll.disconnect();
    show(parent);
    resize(before, list.offsetHeight);
    reveal(list);
    list.children[index]?.querySelector(".files__row")?.focus({ preventScroll: true });
    moving = false;
}

// Переключатель в настройках
for (const radio of document.querySelectorAll('[name="folders"]')) {
    radio.checked = radio.value === mode;
    radio.addEventListener("change", () => {
        mode = radio.value;
        try { localStorage.setItem(MODE_KEY, mode); } catch { /* не запомнится, не страшно */ }
        list.classList.remove("files--into");
        if (entries.length) {
            show("");
            reveal(list);
        }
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
        show("");
        reveal(list);
    })
    .catch((error) => showMessage(`Не удалось загрузить файлы: ${error.message}`));
