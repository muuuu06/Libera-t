const MAX_ATTEMPTS = 3;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutos de bloqueo guardado en localStorage
const ATTEMPTS_KEY = "liberate_login_attempts_v1";

const tabLoginBtn = document.getElementById("tabLoginBtn");
const tabRegisterBtn = document.getElementById("tabRegisterBtn");
const loginSection = document.getElementById("loginSection");
const registerSection = document.getElementById("registerSection");
const authAlert = document.getElementById("authAlert");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const loginSubmitBtn = document.getElementById("loginSubmitBtn");
const registerSubmitBtn = document.getElementById("registerSubmitBtn");
const lockoutBanner = document.getElementById("lockoutBanner");
const lockoutTimerText = document.getElementById("lockoutTimerText");
const attemptsLabel = document.getElementById("attemptsLabel");

let timerInterval = null;

document.addEventListener("DOMContentLoaded", () => {
  if (window.location.hash === "#register") {
    switchTab("register");
  } else {
    switchTab("login");
  }

  document.getElementById("toggleLoginPass")?.addEventListener("click", () => {
    const input = document.getElementById("loginPassword");
    const btn = document.getElementById("toggleLoginPass");
    const isPass = input.type === "password";
    input.type = isPass ? "text" : "password";
    btn.textContent = isPass ? "Ocultar" : "Mostrar";
  });

  syncAttemptUI();
});

function switchTab(mode) {
  hideAlert();
  const isLogin = mode === "login";
  tabLoginBtn.classList.toggle("active", isLogin);
  tabRegisterBtn.classList.toggle("active", !isLogin);
  loginSection.classList.toggle("d-none", !isLogin);
  registerSection.classList.toggle("d-none", isLogin);
  syncAttemptUI();
}

tabLoginBtn.addEventListener("click", () => switchTab("login"));
tabRegisterBtn.addEventListener("click", () => switchTab("register"));

function getAttemptState() {
  try {
    const raw = localStorage.getItem(ATTEMPTS_KEY);
    if (!raw) return { count: 0, lockedUntil: null };
    const parsed = JSON.parse(raw);
    return {
      count: Number(parsed.count) || 0,
      lockedUntil: parsed.lockedUntil ? Number(parsed.lockedUntil) : null
    };
  } catch {
    return { count: 0, lockedUntil: null };
  }
}

function saveAttemptState(state) {
  localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(state));
}

function resetAttemptState() {
  localStorage.removeItem(ATTEMPTS_KEY);
  if (timerInterval) clearInterval(timerInterval);
  syncAttemptUI();
}

function isLockedOut(state = getAttemptState()) {
  if (state.count >= MAX_ATTEMPTS) {
    if (!state.lockedUntil) return true;
    if (Date.now() < state.lockedUntil) return true;
    resetAttemptState();
    return false;
  }
  return false;
}

function syncAttemptUI() {
  const state = getAttemptState();
  const locked = isLockedOut(state);

  attemptsLabel.textContent = `Intentos fallidos: ${Math.min(state.count, MAX_ATTEMPTS)} de ${MAX_ATTEMPTS}`;

  for (let i = 1; i <= MAX_ATTEMPTS; i++) {
    const dot = document.getElementById(`dot${i}`);
    dot?.classList.toggle("used", i <= state.count);
  }

  const inputs = loginForm.querySelectorAll("input");
  inputs.forEach((inp) => {
    inp.disabled = locked;
  });
  loginSubmitBtn.disabled = locked;

  if (locked) {
    lockoutBanner.classList.remove("d-none");
    loginSubmitBtn.textContent = "Bloqueado (3/3 intentos)";
    startLockoutCountdown(state.lockedUntil);
  } else {
    lockoutBanner.classList.add("d-none");
    loginSubmitBtn.textContent = "Iniciar sesión";
    if (timerInterval) clearInterval(timerInterval);
  }
}

function startLockoutCountdown(lockedUntil) {
  if (timerInterval) clearInterval(timerInterval);

  const updateText = () => {
    if (!lockedUntil) {
      lockoutTimerText.textContent = "No puedes avanzar mientras el bloqueo esté activo.";
      return;
    }
    const remainingMs = lockedUntil - Date.now();
    if (remainingMs <= 0) {
      resetAttemptState();
      return;
    }
    const totalSec = Math.ceil(remainingMs / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    lockoutTimerText.textContent = `Tiempo restante: ${mins}m ${String(secs).padStart(2, "0")}s`;
  };

  updateText();
  timerInterval = setInterval(updateText, 1000);
}

function recordFailedAttempt() {
  const state = getAttemptState();
  const nextCount = state.count + 1;
  const nextState = {
    count: nextCount,
    lockedUntil: nextCount >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : state.lockedUntil
  };
  saveAttemptState(nextState);
  syncAttemptUI();

  if (nextCount >= MAX_ATTEMPTS) {
    showAlert(
      "Has fallado 3 veces al iniciar sesión. El acceso ha quedado bloqueado.",
      "danger"
    );
  } else {
    const left = MAX_ATTEMPTS - nextCount;
    showAlert(
      `Credenciales incorrectas. Intento ${nextCount} de ${MAX_ATTEMPTS} (te ${left === 1 ? "queda 1 intento" : `quedan ${left} intentos`}).`,
      "warning"
    );
  }
}

// ==================== ENVÍO LOGIN ====================
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isLockedOut()) {
    syncAttemptUI();
    return;
  }

  hideAlert();
  const username = document.getElementById("loginIdentifier").value.trim();
  const password = document.getElementById("loginPassword").value;

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = "Verificando...";

  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      recordFailedAttempt();
      return;
    }

    resetAttemptState();
    const token = data.access_token || data.token || "session_active";
    const userObj = data.user || {
      username: data.username || username
    };

    localStorage.setItem("access_token", token);
    localStorage.setItem("user", JSON.stringify(userObj));

    showAlert("¡Bienvenido de vuelta! Redirigiendo a Libera-te...", "success");
    setTimeout(() => {
      window.location.href = "/";
    }, 700);
  } catch {
    recordFailedAttempt();
  } finally {
    if (!isLockedOut()) {
      loginSubmitBtn.disabled = false;
      loginSubmitBtn.textContent = "Iniciar sesión";
    }
  }
});

// ==================== ENVÍO REGISTRO ====================
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert();

  const username = document.getElementById("registerUsername").value.trim();
  const emailInput = document.getElementById("registerEmail");
  const emailRaw = emailInput ? emailInput.value.trim() : "";
  const email = emailRaw !== "" ? emailRaw : null;
  const password = document.getElementById("registerPassword").value;

  registerSubmitBtn.disabled = true;
  registerSubmitBtn.textContent = "Creando cuenta...";

  try {
    const res = await fetch("/api/registro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.detail || data.message || "No se pudo completar el registro.");
    }

    resetAttemptState();
    if (data.access_token || data.token) {
      localStorage.setItem("access_token", data.access_token || data.token);
      localStorage.setItem("user", JSON.stringify(data.user || { username, email }));
      showAlert("¡Cuenta creada! Entrando a Libera-te...", "success");
      setTimeout(() => {
        window.location.href = "/";
      }, 800);
    } else {
      showAlert("¡Cuenta creada con éxito! Ahora puedes iniciar sesión.", "success");
      switchTab("login");
      document.getElementById("loginIdentifier").value = username;
    }
  } catch (err) {
    showAlert(err.message || "Error al registrarse.", "danger");
  } finally {
    registerSubmitBtn.disabled = false;
    registerSubmitBtn.textContent = "Crear mi cuenta";
  }
});

function showAlert(message, type) {
  authAlert.textContent = message;
  authAlert.className = `alert alert-${type} small rounded-3`;
}

function hideAlert() {
  authAlert.classList.add("d-none");
}