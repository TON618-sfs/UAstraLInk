const dialog = document.getElementById("auth");
const form = document.getElementById("auth-form");
const title = document.getElementById("auth-title");
const submit = document.getElementById("auth-submit");
const question = document.getElementById("auth-question");
const switchButton = document.getElementById("auth-switch");
const message = document.getElementById("auth-message");
let isRegister = false;

function setMode(register) {
    isRegister = register;
    title.textContent = register ? "Регистрация" : "Вход";
    submit.textContent = register ? "Создать аккаунт" : "Войти";
    question.textContent = register ? "Уже есть аккаунт?" : "Нет аккаунта?";
    switchButton.textContent = register ? "Войти" : "Зарегистрироваться";
    form.elements.password.autocomplete = register ? "new-password" : "current-password";
    message.textContent = "";
}

document.getElementById("connect-btn").addEventListener("click", () => dialog.showModal());
document.getElementById("auth-close").addEventListener("click", () => dialog.close());
switchButton.addEventListener("click", () => setMode(!isRegister));

// Сервера пока нет: данные никуда не отправляются и не сохраняются.
form.addEventListener("submit", (event) => {
    event.preventDefault();
    message.textContent = "Сервер ещё не готов, вход и регистрация пока не работают.";
});

dialog.addEventListener("close", () => {
    form.reset();
    setMode(false);
});
