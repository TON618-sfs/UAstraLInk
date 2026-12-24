// Сколько стекла показывать. Полный набор тянет только Chromium (Chrome, Edge и т. п.).
// Chrome на iPhone называет себя "CriOS" и работает на WebKit, поэтому сюда не попадает.
// Для проверки можно принудительно: ?glass=full или ?glass=lite
const forced = new URLSearchParams(location.search).get("glass");
const isChromium = /Chrome\//.test(navigator.userAgent);
const lite = forced ? forced === "lite" : !isChromium;
const material = document.documentElement.classList.contains("material"); // там стекла нет совсем

if (lite && !material) {
    document.documentElement.classList.add("lite");
    // Стекло остаётся только на меню, основных кнопках и переключателях
    document.querySelectorAll('[data-glass="panel"], .brand, .dialog__close')
        .forEach((element) => element.removeAttribute("data-glass"));
}
