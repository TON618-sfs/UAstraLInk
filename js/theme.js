// Переключатель темы: Liquid Glass или Material You (официальный Material Web от Google).
// Выбор хранится в браузере. Для проверки: ?theme=material или ?theme=glass
(() => {
    const KEY = "uastralink-theme";
    const root = document.documentElement;
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch { /* хранилище недоступно */ }
    const theme = new URLSearchParams(location.search).get("theme") ?? saved ?? "glass";

    for (const radio of document.querySelectorAll('[name="theme"]')) {
        radio.checked = radio.value === theme;
        radio.addEventListener("change", () => {
            const url = new URL(location.href);
            url.searchParams.delete("theme");
            try {
                localStorage.setItem(KEY, radio.value);
            } catch {
                url.searchParams.set("theme", radio.value);
            }
            url.hash = "settings";
            history.replaceState(null, "", url);
            location.reload(); // так стекло и Material не смешиваются
        });
    }

    if (theme !== "material") return;

    root.classList.add("material");
    // Убираем всё стекло до того, как запустится его библиотека
    for (const element of document.querySelectorAll("[data-glass], [data-glass-source]")) {
        element.removeAttribute("data-glass");
        element.removeAttribute("data-glass-source");
    }

    // Нижняя навигация: подсветка выбранного раздела
    const links = [...document.querySelectorAll(".nav a")];
    const mark = () => {
        const current = links.find((a) => a.hash === location.hash) ?? links[0];
        links.forEach((a) => a.classList.toggle("active", a === current));
    };
    addEventListener("hashchange", mark);
    mark();

    loadComponents();
    loadColors();

    // Пока компоненты Google не загрузились (или если не загрузятся),
    // страница работает на обычных элементах в стиле Material.
    async function loadComponents() {
        try {
            await Promise.all([
                "button/filled-button.js", "button/outlined-button.js", "iconbutton/icon-button.js",
                "switch/switch.js", "slider/slider.js", "textfield/outlined-text-field.js",
            ].map((path) => import(`@material/web/${path}`)));
        } catch {
            document.getElementById("theme-message").textContent =
                "Компоненты Material Web не загрузились, показаны обычные элементы.";
            return;
        }
        upgradeButtons();
        upgradeSwitches();
        upgradeSliders();
        upgradeFields();
        root.classList.add("md-ready");
    }

    // Родной элемент остаётся скрытым и делает всю работу, Material-компонент его «нажимает»
    function cover(original, component) {
        original.hidden = true;
        original.after(component);
    }

    function upgradeButtons() {
        for (const button of document.querySelectorAll("button.button, .dialog__close")) {
            const tag = button.matches(".dialog__close") ? "md-icon-button"
                : button.id === "reset-look" ? "md-outlined-button" : "md-filled-button";
            const md = document.createElement(tag);
            md.textContent = button.textContent.trim();
            md.className = button.matches(".dialog__close") ? "dialog__close" : "md-action";
            if (button.ariaLabel) md.setAttribute("aria-label", button.ariaLabel);
            md.addEventListener("click", () => button.click());
            cover(button, md);
        }
        const upload = document.querySelector(".upload");
        const md = document.createElement("md-filled-button");
        md.textContent = "Загрузить свой";
        md.addEventListener("click", () => document.getElementById("upload").click());
        cover(upload, md);
    }

    function upgradeSwitches() {
        for (const label of document.querySelectorAll(".switch")) {
            const input = label.querySelector("input");
            const md = document.createElement("md-switch");
            md.selected = input.checked;
            md.setAttribute("aria-label", input.ariaLabel);
            md.addEventListener("change", () => { input.checked = md.selected; });
            cover(label, md);
        }
    }

    function upgradeSliders() {
        for (const input of document.querySelectorAll('.channel input[type="range"]')) {
            const md = document.createElement("md-slider");
            md.min = Number(input.min);
            md.max = Number(input.max);
            md.value = Number(input.value);
            md.setAttribute("aria-label", input.ariaLabel);
            md.addEventListener("input", () => {
                input.value = md.value;
                input.dispatchEvent(new Event("input"));
            });
            // customize.js меняет атрибут value (готовые цвета, сброс)
            new MutationObserver(() => { md.value = Number(input.value); })
                .observe(input, { attributeFilter: ["value"] });
            cover(input, md);
        }
    }

    // Поля ввода заменяются целиком: md-поле само участвует в форме и проверке
    function upgradeFields() {
        for (const input of document.querySelectorAll(".dialog form input")) {
            const label = input.closest("label");
            const md = document.createElement("md-outlined-text-field");
            md.label = label.firstChild.textContent.trim();
            for (const { name, value } of input.attributes) md.setAttribute(name, value);
            label.replaceWith(md);
        }
    }

    // Динамические цвета Material You из выбранного акцента
    async function loadColors() {
        let mcu;
        try {
            mcu = await import("@material/material-color-utilities");
        } catch {
            return; // останутся цвета из css/material.css
        }
        const { argbFromHex, hexFromArgb, Hct, SchemeTonalSpot, MaterialDynamicColors } = mcu;
        const roles = [
            "primary", "onPrimary", "primaryContainer", "onPrimaryContainer",
            "secondaryContainer", "onSecondaryContainer", "surface", "onSurface",
            "onSurfaceVariant", "surfaceContainer", "surfaceContainerHigh",
            "surfaceContainerHighest", "outline", "outlineVariant",
        ];
        let last = "";
        const paint = () => {
            const accent = root.style.getPropertyValue("--main-focus") || "#2dd4bf";
            if (accent === last) return;
            last = accent;
            const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(accent)), true, 0);
            for (const role of roles) {
                const name = role.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
                root.style.setProperty(`--md-sys-color-${name}`,
                    hexFromArgb(MaterialDynamicColors[role].getArgb(scheme)));
            }
        };
        new MutationObserver(paint).observe(root, { attributeFilter: ["style"] });
        paint();
    }
})();
