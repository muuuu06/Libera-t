const SAMPLE_CONFESSIONS = [
  {
    id: "sample-1",
    title: "Cerré el turno de almacén sin un solo error",
    category: "Trabajo",
    author: "Anónimo #104",
    content:
      "Hoy cerré mi turno en el almacén sin un solo error de inventario después de una semana súper pesada. Nadie me felicitó en voz alta, pero me fui a casa orgulloso de mí mismo.",
    created_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    is_sample: true,
    comments: [
      { author: "Anónimo #218", content: "Ese esfuerzo silencioso vale oro. ¡Sigue así!" },
      { author: "Anónimo #309", content: "Trabajar en logística exige bastante cabeza fría, bien ahí." }
    ]
  },
  {
    id: "sample-2",
    title: "Volví a correr mis primeros 3 km sin parar",
    category: "Deporte",
    author: "Anónimo #187",
    content:
      "Llevaba meses postergando volver a correr porque me daba vergüenza mi estado físico actual. Hoy hice mis primeros 3 km sin parar y siento que me quité un peso gigante de encima.",
    created_at: new Date(Date.now() - 1000 * 60 * 75).toISOString(),
    is_sample: true,
    comments: [
      { author: "Anónimo #412", content: "Lo más difícil siempre es volver a empezar. ¡Crack!" }
    ]
  },
  {
    id: "sample-3",
    title: "Mi proyecto corrió sin errores trabajando y estudiando",
    category: "Estudios",
    author: "Anónimo #251",
    content:
      "Estudio software y trabajo al mismo tiempo. Hay días en los que siento que no avanzo tan rápido como mis compañeros, pero hoy por fin me corrió un proyecto completo sin errores.",
    created_at: new Date(Date.now() - 1000 * 60 * 160).toISOString(),
    is_sample: true,
    comments: [
      { author: "Anónimo #501", content: "Estudiar y trabajar a la vez ya es mérito doble. No te compares." }
    ]
  },
  {
    id: "sample-4",
    title: "Aprendí a decir que no sin culpa",
    category: "Relaciones",
    author: "Anónimo #330",
    content:
      "Aprendí a decir que no sin sentirme culpable. Perdí a un par de personas que solo me buscaban cuando necesitaban favores, pero gané muchísima paz mental.",
    created_at: new Date(Date.now() - 1000 * 60 * 290).toISOString(),
    is_sample: true,
    comments: []
  },
  {
    id: "sample-5",
    title: "Un respiro de 10 minutos al llegar a casa",
    category: "Desahogo",
    author: "Anónimo #409",
    content:
      "A veces uno solo quiere llegar a casa, dejar el celular en silencio y respirar 10 minutos sin tener que resolverle nada a nadie. Hoy me di ese espacio y lo necesitaba.",
    created_at: new Date(Date.now() - 1000 * 60 * 420).toISOString(),
    is_sample: true,
    comments: [
      { author: "Anónimo #119", content: "Totalmente necesario desconectar un rato para recargar." }
    ]
  }
];

let allConfessions = [];
let activeTopic = "Todos";
let searchQuery = "";
let currentUser = null;
let userEditedTitle = false;

function buildSuggestedTitle(text = "") {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const firstSentence = clean.split(/[.!?]/)[0].trim();
  const base = firstSentence.length >= 8 ? firstSentence : clean;
  return base.length > 70 ? `${base.slice(0, 70).trim()}...` : base;
}

document.addEventListener("DOMContentLoaded", async () => {
  await checkAuthState();
  setupEventListeners();
  await loadConfessions();
});

function getStoredToken() {
  return (
    localStorage.getItem("access_token") ||
    localStorage.getItem("token") ||
    sessionStorage.getItem("access_token") ||
    null
  );
}

async function checkAuthState() {
  const token = getStoredToken();
  const savedUserRaw = localStorage.getItem("user");

  if (savedUserRaw) {
    try {
      currentUser = JSON.parse(savedUserRaw);
    } catch {
      currentUser = { email: savedUserRaw };
    }
  }

  if (token && !currentUser) {
    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        currentUser = await res.json();
      } else {
        localStorage.removeItem("access_token");
        localStorage.removeItem("token");
      }
    } catch {
      currentUser = { username: "Miembro Libera-te" };
    }
  }

  updateAuthUI(Boolean(token || currentUser));
}

function updateAuthUI(isLoggedIn) {
  const authGateBox = document.getElementById("authGateBox");
  const formWrap = document.getElementById("authenticatedFormWrap");
  const statusBadge = document.getElementById("sessionStatusBadge");
  const userNameEl = document.getElementById("currentUserName");
  const navAuthActions = document.getElementById("navAuthActions");

  if (isLoggedIn) {
    const displayName =
      currentUser?.username ||
      currentUser?.name ||
      currentUser?.email?.split("@")[0] ||
      "Miembro";

    authGateBox.classList.add("d-none");
    formWrap.classList.remove("d-none");
    statusBadge.textContent = "Conectado";
    statusBadge.className = "badge rounded-pill bg-success-subtle text-success";
    userNameEl.textContent = displayName;

    navAuthActions.innerHTML = `
      <span class="small fw-bold text-dark d-none d-md-inline">Hola, ${escapeHtml(displayName)}</span>
      <button type="button" id="logoutBtn" class="btn btn-sm btn-outline-secondary rounded-pill px-3 fw-semibold">
        Salir
      </button>
      <a href="#publicar-confesion" class="btn btn-cta-outline rounded-pill px-3 py-2 fw-bold text-uppercase">
        LIBERARME
      </a>
    `;

    document.getElementById("logoutBtn")?.addEventListener("click", () => {
      localStorage.removeItem("access_token");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      sessionStorage.removeItem("access_token");
      window.location.reload();
    });
  } else {
    authGateBox.classList.remove("d-none");
    formWrap.classList.add("d-none");
    statusBadge.textContent = "Invitado";
    statusBadge.className = "badge rounded-pill bg-light text-dark border";
  }
}

function syncTitleHelpers() {
  const titleInput = document.getElementById("confessionTitle");
  const titleCounter = document.getElementById("titleCounter");
  const titleHint = document.getElementById("titleHint");

  if (titleInput && titleCounter) {
    titleCounter.textContent = `${titleInput.value.length} / ${titleInput.maxLength || 160}`;
  }
  if (titleHint) {
    titleHint.textContent = userEditedTitle
      ? "Título personalizado (no se sobrescribirá)."
      : "Sugerencia automática activa mientras escribes.";
  }
}

function setupEventListeners() {
  const titleInput = document.getElementById("confessionTitle");
  const btnResetAuto = document.getElementById("btnResetTitleAuto");
  const textarea = document.getElementById("confessionText");
  const charCounter = document.getElementById("charCounter");

  titleInput?.addEventListener("input", () => {
    const trimmed = titleInput.value.trim();
    if (!trimmed) {
      userEditedTitle = false;
      titleInput.value = buildSuggestedTitle(textarea?.value || "");
    } else {
      userEditedTitle = true;
    }
    syncTitleHelpers();
  });

  btnResetAuto?.addEventListener("click", () => {
    userEditedTitle = false;
    if (titleInput && textarea) {
      titleInput.value = buildSuggestedTitle(textarea.value);
      titleInput.focus();
    }
    syncTitleHelpers();
  });

  textarea?.addEventListener("input", () => {
    charCounter.textContent = `${textarea.value.length} / 800`;
    if (titleInput && !userEditedTitle) {
      titleInput.value = buildSuggestedTitle(textarea.value);
      syncTitleHelpers();
    }
  });

  // Filtros por tema
  document.querySelectorAll("#topicPills .topic-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#topicPills .topic-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeTopic = btn.dataset.topic;
      renderConfessions();
    });
  });

  // Buscadores (navbar y hero)
  document.getElementById("navbarSearchForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    searchQuery = document.getElementById("navbarSearchInput").value.trim();
    document.getElementById("heroSearchInput").value = searchQuery;
    renderConfessions();
  });

  document.getElementById("heroSearchForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    searchQuery = document.getElementById("heroSearchInput").value.trim();
    document.getElementById("navbarSearchInput").value = searchQuery;
    renderConfessions();
    document.getElementById("confessionsFeed")?.scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("clearSearchBtn")?.addEventListener("click", () => {
    searchQuery = "";
    activeTopic = "Todos";
    document.getElementById("navbarSearchInput").value = "";
    document.getElementById("heroSearchInput").value = "";
    document.querySelectorAll("#topicPills .topic-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.topic === "Todos");
    });
    renderConfessions();
  });

  document.getElementById("sortFilter")?.addEventListener("change", renderConfessions);

  // Envío de nueva confesión
  document.getElementById("confessionForm")?.addEventListener("submit", handleCreateConfession);

  syncTitleHelpers();
}

async function loadConfessions() {
  let apiItems = [];
  try {
    const res = await fetch("/api/confessions");
    if (res.ok) {
      const data = await res.json();
      const rawList = Array.isArray(data) ? data : data.confessions || data.items || [];

      apiItems = await Promise.all(
        rawList.map(async (item) => {
          const content = item.contenido || item.content || item.text || item.body || "";
          const category = item.tema || item.category || "Desahogo";
          let comments = Array.isArray(item.comments) ? item.comments : [];

          if (comments.length === 0 && item.id != null) {
            try {
              const cRes = await fetch(`/api/confessions/${item.id}/comments`);
              if (cRes.ok) {
                const cData = await cRes.json();
                comments = Array.isArray(cData) ? cData : cData.comments || cData.items || [];
              }
            } catch {
              comments = [];
            }
          }

          return {
            id: item.id,
            title: item.titulo || item.title || buildSuggestedTitle(content) || "Historia compartida",
            category,
            author: item.author || item.username || `Usuario #${item.user_id ?? "Anónimo"}`,
            content,
            created_at: item.created_at || new Date().toISOString(),
            is_sample: false,
            comments
          };
        })
      );
    }
  } catch {
    // Si falla la red, se conservan las muestras
  }

  allConfessions = [...apiItems, ...SAMPLE_CONFESSIONS];
  renderConfessions();
}

const TOXIC_KEYWORDS_UI = [
  "idiota", "imbecil", "estupido", "estupida", "patetico", "patetica",
  "inutil", "basura", "asco", "mierda", "ridiculo", "ridicula", "callate",
  "fracasado", "fracasada", "perdedor", "perdedora", "matate", "muere",
  "largate", "mediocre", "tonto", "tonta", "carajo"
];

function isCommentHiddenByModeration(cm) {
  if (Boolean(cm?.is_hidden)) return true;

  const rawText = String(cm?.content || cm?.contenido || cm?.text || "");
  const normalized = rawText
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const tokens = normalized.split(/[^a-z0-9]+/).filter(Boolean);
  return tokens.some((tok) => TOXIC_KEYWORDS_UI.includes(tok));
}

function renderCommentRowHtml(cm) {
  const author = escapeHtml(cm?.author || cm?.username || "Comunidad");
  const rawText = cm?.content || cm?.contenido || cm?.text || "";
  const safeText = escapeHtml(rawText);

  if (isCommentHiddenByModeration(cm)) {
    return `
      <div class="bg-white rounded-3 p-2 px-3 border small js-comment-item">
        <div class="d-flex justify-content-between align-items-center gap-2">
          <span class="text-warning-emphasis fw-semibold">
            ⚠️ Comentario oculto.
          </span>
          <button type="button" class="btn btn-sm btn-link p-0 text-decoration-none js-toggle-comment">
            Mostrar
          </button>
        </div>
        <div class="mt-1 text-secondary d-none js-comment-reveal">
          <strong class="text-dark">${author}:</strong> ${safeText}
        </div>
      </div>
    `;
  }

  return `
    <div class="bg-white rounded-3 p-2 px-3 border small js-comment-item">
      <strong class="text-dark">${author}:</strong>
      <span class="text-secondary">${safeText}</span>
    </div>
  `;
}


function renderConfessions() {
  const feed = document.getElementById("confessionsFeed");
  const countLabel = document.getElementById("feedCountLabel");
  const clearBtn = document.getElementById("clearSearchBtn");
  const sortOrder = document.getElementById("sortFilter").value;
  const isLoggedIn = Boolean(getStoredToken() || currentUser);

  let filtered = [...allConfessions];

  if (activeTopic !== "Todos") {
    filtered = filtered.filter(
      (c) => (c.category || "").toLowerCase() === activeTopic.toLowerCase()
    );
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter(
      (c) =>
        (c.title || "").toLowerCase().includes(q) ||
        c.content.toLowerCase().includes(q) ||
        (c.category || "").toLowerCase().includes(q)
    );
  }

  filtered.sort((a, b) => {
    const da = new Date(a.created_at).getTime();
    const db = new Date(b.created_at).getTime();
    return sortOrder === "oldest" ? da - db : db - da;
  });

  const hasFilters = activeTopic !== "Todos" || Boolean(searchQuery);
  clearBtn.classList.toggle("d-none", !hasFilters);

  countLabel.textContent = `${filtered.length} historia${filtered.length === 1 ? "" : "s"} disponibles`;

  if (filtered.length === 0) {
    feed.innerHTML = `
      <div class="card border-0 shadow-sm rounded-4 p-5 text-center">
        <p class="fw-bold mb-1">No encontramos historias con ese filtro</p>
        <p class="text-muted small mb-0">Prueba con otro tema o limpia la búsqueda para ver todas.</p>
      </div>
    `;
    return;
  }

  feed.innerHTML = filtered
    .map((item) => {
      const badgeStyle = getCategoryBadge(item.category);
      const commentsHtml = (item.comments || [])
        .map((cm) => renderCommentRowHtml(cm))
        .join("");

      const commentActionHtml = isLoggedIn
        ? `
          <form class="d-flex gap-2 mt-2 comment-form" data-id="${item.id}" data-sample="${item.is_sample}">
            <input type="text" class="form-control form-control-sm rounded-pill px-3" placeholder="Escribe un comentario de apoyo..." required />
            <button type="submit" class="btn btn-sm btn-primary rounded-pill px-3 fw-semibold">Enviar</button>
          </form>
        `
        : `
          <div class="small text-muted mt-2">
            <a href="login.html" class="fw-semibold text-decoration-none">Inicia sesión</a> para dejar un comentario.
          </div>
        `;

      return `
        <article class="confession-card shadow-sm">
          <div class="p-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div class="d-flex align-items-center gap-2">
                <span class="badge rounded-pill ${badgeStyle.cls}">${badgeStyle.icon} ${escapeHtml(item.category)}</span>
                <span class="small fw-semibold text-muted">${escapeHtml(item.author)}</span>
                ${item.is_sample ? '<span class="badge rounded-pill bg-light text-secondary border">Destacada</span>' : ""}
              </div>
              <small class="text-muted">${formatRelativeDate(item.created_at)}</small>
            </div>

            ${item.title ? `<h3 class="h6 fw-bold mb-2">${escapeHtml(item.title)}</h3>` : ""}
            <p class="confession-body mb-0">${escapeHtml(item.content)}</p>
          </div>

          <div class="comments-panel px-4 py-3">
            <div class="small fw-semibold text-muted mb-2">
              💬 Comentarios (${(item.comments || []).length})
            </div>
            <div class="d-flex flex-column gap-2">
              ${commentsHtml || '<span class="small text-muted">Aún no hay comentarios. Sé el primero en responder.</span>'}
            </div>
            ${commentActionHtml}
          </div>
        </article>
      `;
    })
    .join("");

  document.querySelectorAll(".comment-form").forEach((form) => {
    form.addEventListener("submit", handleCreateComment);
  });

  document.querySelectorAll(".js-toggle-comment").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".js-comment-item");
      const revealBox = card?.querySelector(".js-comment-reveal");
      if (!revealBox) return;
      const hiddenNow = revealBox.classList.toggle("d-none");
      btn.textContent = hiddenNow ? "Mostrar" : "Ocultar";
    });
  });
}

async function handleCreateConfession(e) {
  e.preventDefault();
  const token = getStoredToken();
  if (!token && !currentUser) {
    window.location.href = "login.html";
    return;
  }

  const category = document.getElementById("confessionCategory").value;
  const titleInput = document.getElementById("confessionTitle");
  const textarea = document.getElementById("confessionText");
  const content = textarea.value.trim();
  const rawTitle = (titleInput?.value || "").trim();
  const title = rawTitle.length >= 2 ? rawTitle : buildSuggestedTitle(content) || "Historia compartida";
  const btn = document.getElementById("submitConfessionBtn");

  if (!content) return;

  btn.disabled = true;
  btn.textContent = "Publicando...";

  try {
    const res = await fetch("/api/confessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({
        titulo: title,
        title,
        tema: category,
        category,
        contenido: content,
        content
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || "No se pudo guardar la publicación en el servidor.");
    }

    textarea.value = "";
    if (titleInput) titleInput.value = "";
    userEditedTitle = false;
    document.getElementById("charCounter").textContent = "0 / 800";
    syncTitleHelpers();
    showFormAlert("¡Tu historia ya está publicada en Libera-te!", "success");
    await loadConfessions();
  } catch (err) {
    showFormAlert(err.message || "Error al publicar. Revisa tu sesión.", "danger");
  } finally {
    btn.disabled = false;
    btn.textContent = "Publicar en Libera-te";
  }
}

async function handleCreateComment(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const confessionId = form.dataset.id;
  const isSample = form.dataset.sample === "true";
  const input = form.querySelector("input");
  const text = input.value.trim();
  if (!text) return;

  if (isSample) {
    const target = allConfessions.find((c) => String(c.id) === String(confessionId));
    if (target) {
      target.comments.push({
        author: currentUser?.username || "Tú",
        content: text
      });
      renderConfessions();
    }
    return;
  }

  const token = getStoredToken();
  try {
    const res = await fetch(`/api/confessions/${confessionId}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ content: text, contenido: text })
    });
    if (res.ok) {
      input.value = "";
      await loadConfessions();
    }
  } catch {
    // Manejo silencioso si falla red
  }
}

function showFormAlert(message, type) {
  const alertEl = document.getElementById("formAlert");
  alertEl.textContent = message;
  alertEl.className = `alert alert-${type} small`;
  setTimeout(() => {
    alertEl.classList.add("d-none");
  }, 4000);
}

function getCategoryBadge(category) {
  const map = {
    Trabajo: { icon: "💼", cls: "bg-primary-subtle text-primary" },
    Deporte: { icon: "⚽", cls: "bg-success-subtle text-success" },
    Estudios: { icon: "📚", cls: "bg-info-subtle text-info-emphasis" },
    Relaciones: { icon: "💬", cls: "bg-warning-subtle text-warning-emphasis" },
    Desahogo: { icon: "🌿", cls: "bg-secondary-subtle text-secondary" }
  };
  return map[category] || { icon: "✨", cls: "bg-light text-dark border" };
}

function formatRelativeDate(iso) {
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Hace ${diffHr} h`;
  return new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "short" });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}