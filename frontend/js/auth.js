const SESSION_KEY = "confesiones_user";

export function getCurrentUser() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function setCurrentUser(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function logoutUser() {
  localStorage.removeItem(SESSION_KEY);
}

export function initAuthPage(apiClient, onAuthSuccess) {
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const authMessage = document.getElementById("authMessage");

  const showMessage = (msg, isError = false) => {
    if (!authMessage) return;
    authMessage.textContent = msg;
    authMessage.className = isError
      ? "small mt-3 text-danger"
      : "small mt-3 text-success";
  };

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = loginForm.username.value.trim();
      const password = loginForm.password.value;
      try {
        const res = await apiClient.login(username, password);
        setCurrentUser(res.user);
        showMessage("Sesión iniciada. Redirigiendo...");
        if (onAuthSuccess) onAuthSuccess(res.user);
      } catch (err) {
        showMessage(err.message, true);
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = registerForm.username.value.trim();
      const password = registerForm.password.value;
      try {
        const res = await apiClient.register(username, password);
        setCurrentUser(res.user);
        showMessage("Cuenta creada. Redirigiendo...");
        if (onAuthSuccess) onAuthSuccess(res.user);
      } catch (err) {
        showMessage(err.message, true);
      }
    });
  }
}