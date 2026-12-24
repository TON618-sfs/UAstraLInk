// Оформление: акцентный цвет и фон. Всё хранится только в этом браузере (localStorage).
const KEY = "uastralink-look";
const DEFAULTS = { accent: "#2dd4bf", wallpaper: "space", custom: null };
const PRESETS = {
    space: "assets/images/space.webp",
    sunset: "assets/wallpapers/sunset.webp",
    ocean: "assets/wallpapers/ocean.webp",
    bloom: "assets/wallpapers/bloom.webp",
    ribbons: "assets/wallpapers/ribbons.webp",
};

const root = document.documentElement;
const picture = document.getElementById("wallpaper");
const message = document.getElementById("custom-message");
const customThumb = document.getElementById("custom-thumb");
const sliders = ["r", "g", "b"].map((c) => document.getElementById(`accent-${c}`));

let look = load();

function load() {
    try {
        return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch {
        return { ...DEFAULTS };
    }
}

function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify(look));
        return true;
    } catch {
        message.textContent = "Браузер не дал сохранить настройки: после перезагрузки они пропадут.";
        return false;
    }
}

function applyAccent() {
    const rgb = [1, 3, 5].map((i) => parseInt(look.accent.slice(i, i + 2), 16));
    const [r, g, b] = rgb;
    // Тёмный или белый текст на кнопке: что контрастнее
    const lum = rgb
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

    root.style.setProperty("--main-focus", look.accent);
    root.style.setProperty("--hover-main-focus", `rgb(${r * 0.85} ${g * 0.85} ${b * 0.85})`);
    root.style.setProperty("--on-accent", lum > 0.18 ? "#04121a" : "#ffffff");

    sliders.forEach((slider, i) => {
        if (Number(slider.value) !== rgb[i]) {
            slider.value = rgb[i];
            slider.setAttribute("value", rgb[i]); // так стеклянный ползунок замечает изменение
        }
        document.getElementById(`${slider.id}-out`).textContent = rgb[i];
    });
}

function applyWallpaper() {
    if (look.custom) {
        customThumb.hidden = false;
        customThumb.querySelector("img").src = look.custom;
    }
    if (look.wallpaper === "custom" && !look.custom) look.wallpaper = "space";

    const source = look.wallpaper === "custom" ? look.custom : PRESETS[look.wallpaper] ?? PRESETS.space;
    if (picture.getAttribute("src") !== source) picture.src = source;
    root.style.setProperty("--wallpaper", `url("${new URL(source, location.href).href}")`);
    const radio = document.querySelector(`[name="wallpaper"][value="${look.wallpaper}"]`);
    if (radio) radio.checked = true;
}

// Уменьшаем фото перед сохранением, иначе оно не влезет в localStorage
async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", 0.82);
    } finally {
        URL.revokeObjectURL(url);
    }
}

function setAccent(value) {
    look.accent = value;
    applyAccent();
    save();
}

sliders.forEach((slider) =>
    slider.addEventListener("input", () =>
        setAccent("#" + sliders.map((s) => Number(s.value).toString(16).padStart(2, "0")).join(""))));

document.querySelectorAll("[data-accent]").forEach((dot) =>
    dot.addEventListener("click", () => setAccent(dot.dataset.accent)));

document.querySelectorAll('[name="wallpaper"]').forEach((radio) =>
    radio.addEventListener("change", () => {
        look.wallpaper = radio.value;
        message.textContent = "";
        applyWallpaper();
        save();
    }));

document.getElementById("upload").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    message.textContent = "Обрабатываю картинку…";
    try {
        look.custom = await shrink(file);
    } catch {
        message.textContent = "Не получилось открыть этот файл. Попробуй JPG, PNG или WebP.";
        return;
    }
    look.wallpaper = "custom";
    message.textContent = "";
    applyWallpaper();
    save();
});

document.getElementById("reset-look").addEventListener("click", () => {
    look = { ...DEFAULTS };
    customThumb.hidden = true;
    message.textContent = "";
    applyAccent();
    applyWallpaper();
    save();
});

applyAccent();
applyWallpaper();
