/* ML Foundations SPA-ish loader:
   - loads lessons/<pageId>.html
   - caches lessons in-memory
   - smooth GSAP transitions
   - sidebar animations + progress ring
   - depth/lang toggles re-apply after injection
*/

// =========================
// MathJax v2 re-typeset helper
// =========================
function typesetMath(el = document.body) {
    if (window.MathJax && MathJax.Hub && MathJax.Hub.Queue) {
      MathJax.Hub.Queue(["Typeset", MathJax.Hub, el]);
    }
  }
  

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];

const sidebar = $(".sidebar");
const burger = $(".burger");
const nav = $(".nav");
const pill = $(".nav__pill");
const items = $$(".nav__item");
const pageTitle = $("#pageTitle");
const crumbsText = $("#crumbsText");
const cursorBlob = $(".cursorBlob");
const cta = $(".cta");
const spark = $(".cta__spark");
const lessonRoot = $("#lessonRoot");

const bgGrid = $(".bg__grid");
const glowA = $(".bg__glow--a");
const glowB = $(".bg__glow--b");

// =========================
// Progress ring
// =========================
const ringFg = $(".ringFg");
const ringText = $(".ringText");
const r = ringFg.r.baseVal.value;         // r="18"
const C = 2 * Math.PI * r;
ringFg.style.strokeDasharray = `${C}`;
ringFg.style.strokeDashoffset = `${C}`;

function setProgress(pct) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = C * (1 - clamped / 100);
  ringText.textContent = `${Math.round(clamped)}%`;

  gsap.to(ringFg, {
    strokeDashoffset: offset,
    duration: 0.9,
    ease: "elastic.out(1, 0.55)"
  });

  gsap.fromTo(".progressRing",
    { scale: 0.96 },
    { scale: 1, duration: 0.8, ease: "elastic.out(1, 0.55)" }
  );
}

// =========================
// Ambient drift + cursor blob
// =========================
gsap.to(bgGrid, { rotation: -5, duration: 12, yoyo: true, repeat: -1, ease: "sine.inOut" });
gsap.to(glowA, { x: 60, y: 40, duration: 9, yoyo: true, repeat: -1, ease: "sine.inOut" });
gsap.to(glowB, { x: -70, y: -45, duration: 11, yoyo: true, repeat: -1, ease: "sine.inOut" });

window.addEventListener("mousemove", (e) => {
  gsap.to(cursorBlob, { opacity: 0.95, duration: 0.25, ease: "power2.out" });
  gsap.to(cursorBlob, { x: e.clientX - 17, y: e.clientY - 17, duration: 0.35, ease: "power3.out" });
});
window.addEventListener("mouseleave", () => {
  gsap.to(cursorBlob, { opacity: 0, duration: 0.25 });
});

// =========================
// Sidebar collapse / expand (Flip)
// =========================
let collapsed = false;

function setBurger(isCollapsed) {
  const [a, b, c] = $$(".burger span", burger);
  if (isCollapsed) {
    gsap.to(a, { y: 6, rotation: 45, duration: 0.25, ease: "power2.out" });
    gsap.to(b, { opacity: 0, duration: 0.15 });
    gsap.to(c, { y: -6, rotation: -45, duration: 0.25, ease: "power2.out" });
  } else {
    gsap.to(a, { y: -6, rotation: 0, duration: 0.25, ease: "power2.out" });
    gsap.to(b, { opacity: 0.9, duration: 0.15 });
    gsap.to(c, { y: 6, rotation: 0, duration: 0.25, ease: "power2.out" });
  }
}

function toggleSidebar() {
  collapsed = !collapsed;
  document.body.classList.toggle("is-collapsed", collapsed);
  burger.setAttribute("aria-expanded", String(!collapsed));
  setBurger(collapsed);

  const state = Flip.getState(".layout, .sidebar, .main, .nav__item, .nav__pill", { props: "transform,width" });
  void document.body.offsetHeight;

  Flip.from(state, {
    duration: 0.85,
    ease: "power4.inOut",
    absolute: true,
    onEnter: (els) => gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.35 })
  });

  gsap.fromTo(
    sidebar,
    { scaleX: collapsed ? 1.02 : 0.98, scaleY: collapsed ? 0.98 : 1.02 },
    { scaleX: 1, scaleY: 1, duration: 0.65, ease: "elastic.out(1, 0.55)" }
  );

  movePill($(".nav__item.is-active"));
}

burger.addEventListener("click", toggleSidebar);

// =========================
// Nav pill highlight
// =========================
function movePill(target) {
  if (!target) return;

  const navRect = nav.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();
  const y = tRect.top - navRect.top + nav.scrollTop;

  gsap.to(pill, {
    opacity: 1,
    y,
    height: tRect.height,
    duration: 0.55,
    ease: "elastic.out(1, 0.65)"
  });

  gsap.fromTo(pill, { scaleX: 0.98 }, { scaleX: 1, duration: 0.6, ease: "elastic.out(1, 0.55)" });
}

nav.addEventListener("scroll", () => movePill($(".nav__item.is-active")));

// =========================
// Magnet hover tilt
// =========================
function attachMagnet(el) {
  el.addEventListener("mousemove", (e) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const rx = (py - 0.5) * -10;
    const ry = (px - 0.5) * 10;

    gsap.to(el, {
      rotateX: rx,
      rotateY: ry,
      transformPerspective: 800,
      transformOrigin: "center",
      duration: 0.35,
      ease: "power3.out"
    });
  });

  el.addEventListener("mouseleave", () => {
    gsap.to(el, { rotateX: 0, rotateY: 0, duration: 0.5, ease: "elastic.out(1, 0.5)" });
  });
}

items.forEach(attachMagnet);

// =========================
// Lesson options: Depth + Language toggles
// =========================
const PREF_KEYS = {
  depth: "ml_pref_depth", // "easy" | "full"
  lang: "ml_pref_lang"    // "python" | "r"
};

function getPref(key, fallback) {
  const v = localStorage.getItem(key);
  return v ?? fallback;
}
function setPref(key, val) {
  localStorage.setItem(key, val);
}

function syncSegmentedUI(segmentedEl, mode, activeValue) {
  if (!segmentedEl) return;

  const buttons = $$(".segmented__btn", segmentedEl);
  const pillEl = $(".segmented__pill", segmentedEl);

  buttons.forEach(b => {
    const isActive =
      (mode === "depth" && b.dataset.depth === activeValue) ||
      (mode === "lang" && b.dataset.lang === activeValue);

    b.classList.toggle("is-on", isActive);
    b.setAttribute("aria-selected", String(isActive));
  });

  const activeBtn = buttons.find(b =>
    (mode === "depth" && b.dataset.depth === activeValue) ||
    (mode === "lang" && b.dataset.lang === activeValue)
  );

  if (activeBtn && pillEl) {
    const r = activeBtn.getBoundingClientRect();
    const parent = segmentedEl.getBoundingClientRect();
    const x = r.left - parent.left;
    const w = r.width;
    gsap.to(pillEl, { x, width: w, duration: 0.55, ease: "elastic.out(1, 0.55)" });
  }
}

function applyLessonPreferences() {
  const depth = getPref(PREF_KEYS.depth, "easy");
  const lang = getPref(PREF_KEYS.lang, "python");

  // Depth sections inside injected lesson HTML
  $$(".depth", lessonRoot).forEach(sec => {
    sec.style.display = (sec.dataset.depth === depth) ? "" : "none";
  });

  // Code panes inside injected lesson HTML
  $$(".codePane", lessonRoot).forEach(p => {
    p.style.display = (p.dataset.lang === lang) ? "" : "none";
  });

  // Sync the toggle UI (which lives outside lessonRoot)
  syncSegmentedUI($(`[data-toggle="depth"] .segmented`), "depth", depth);
  syncSegmentedUI($(`[data-toggle="lang"] .segmented`), "lang", lang);
}

function wireSegmented(segmentedEl, mode) {
  if (!segmentedEl) return;

  segmentedEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".segmented__btn");
    if (!btn) return;

    if (mode === "depth") setPref(PREF_KEYS.depth, btn.dataset.depth);
    if (mode === "lang") setPref(PREF_KEYS.lang, btn.dataset.lang);

    gsap.fromTo(segmentedEl, { scale: 0.985 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)" });

    applyLessonPreferences();

    // little pop on lesson
    gsap.fromTo(lessonRoot, { opacity: 0.94, y: 6 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" });
  });

  requestAnimationFrame(() => {
    const current = getPref(mode === "depth" ? PREF_KEYS.depth : PREF_KEYS.lang, mode === "depth" ? "easy" : "python");
    syncSegmentedUI(segmentedEl, mode, current);
  });
}

function initLessonOptions() {
  wireSegmented($(`[data-toggle="depth"] .segmented`), "depth");
  wireSegmented($(`[data-toggle="lang"] .segmented`), "lang");
}

// =========================
// Lesson loader: separate HTML files with caching + transitions
// =========================
const lessonCache = new Map();
let currentFetchController = null;

function setLoading(isLoading) {
  // purely optional hook if you want a spinner via CSS later
  document.body.classList.toggle("is-loading", isLoading);
}

async function getLessonHTML(pageId) {
  if (lessonCache.has(pageId)) return lessonCache.get(pageId);

  if (currentFetchController) currentFetchController.abort();
  currentFetchController = new AbortController();

  const url = `lessons/${pageId}.html`;
  const res = await fetch(url, { signal: currentFetchController.signal, cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);

  const html = await res.text();
  lessonCache.set(pageId, html);
  return html;
}

function prefetchLesson(pageId) {
  if (!pageId || lessonCache.has(pageId)) return;
  getLessonHTML(pageId).catch(() => {});
}

async function renderLessonFromFile(pageId, { pushHistory = true } = {}) {
  if (!lessonRoot) return;

  setLoading(true);

  // OUT transition
  await gsap.to(lessonRoot, {
    opacity: 0,
    y: 10,
    filter: "blur(8px)",
    duration: 0.22,
    ease: "power2.in"
  });

  try {
    const html = await getLessonHTML(pageId);
    lessonRoot.innerHTML = html;
    typesetMath(lessonRoot);

    // Re-apply depth/lang toggles on new content
    applyLessonPreferences();

    // URL history/hash
    if (pushHistory) {
      history.pushState({ pageId }, "", `#${pageId}`);
    }
  } catch (err) {
    if (err?.name === "AbortError") {
      setLoading(false);
      return;
    }

    lessonRoot.innerHTML = `
      <div class="lesson">
        <h2>Coming soon</h2>
        <p>Could not load <code>${pageId}</code>.</p>
        <p>Create <code>lessons/${pageId}.html</code> and try again.</p>
      </div>
    `;
  } finally {
    // IN transition
    gsap.fromTo(
      lessonRoot,
      { opacity: 0, y: 10, filter: "blur(8px)" },
      { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.5, ease: "power3.out" }
    );
    setLoading(false);
  }
}

// =========================
// Nav click: set active + progress + render
// =========================
function setActive(item, { pushHistory = true } = {}) {
  items.forEach(i => i.classList.remove("is-active"));
  item.classList.add("is-active");

  const label = $(".nav__label", item)?.textContent?.trim() || "Section";
  pageTitle.textContent = label;
  crumbsText.textContent = label;

  setProgress(item.dataset.progress);
  movePill(item);

  // Load lesson HTML
  renderLessonFromFile(item.dataset.page, { pushHistory });

  // Small feedback
  gsap.fromTo(item, { scale: 0.985 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)" });
}

items.forEach(btn => {
  btn.addEventListener("click", () => setActive(btn, { pushHistory: true }));
  btn.addEventListener("mouseenter", () => prefetchLesson(btn.dataset.page)); // optional but awesome
});

// =========================
// CTA spark + topbar chips + Cmd/Ctrl+K
// =========================
cta.addEventListener("mouseenter", () => {
  gsap.to(spark, { opacity: 1, duration: 0.2 });
  gsap.fromTo(cta, { y: 0 }, { y: -2, duration: 0.35, ease: "power3.out" });
});
cta.addEventListener("mouseleave", () => {
  gsap.to(spark, { opacity: 0, duration: 0.2 });
  gsap.to(cta, { y: 0, duration: 0.4, ease: "elastic.out(1, 0.5)" });
});

$$(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const action = chip.dataset.action;

    if (action === "focus") {
      if (!collapsed) toggleSidebar();
      gsap.fromTo(".main", { scale: 0.995 }, { scale: 1, duration: 0.7, ease: "elastic.out(1, 0.55)" });
    }

    if (action === "theme") {
      const isDim = document.body.classList.toggle("is-dimGlow");
      gsap.to(glowA, { opacity: isDim ? 0.22 : 0.55, duration: 0.6, ease: "power2.out" });
      gsap.to(glowB, { opacity: isDim ? 0.18 : 0.55, duration: 0.6, ease: "power2.out" });
    }
  });
});

window.addEventListener("keydown", (e) => {
  const isK = e.key.toLowerCase() === "k";
  const cmdk = (e.metaKey || e.ctrlKey) && isK;
  if (cmdk) {
    e.preventDefault();
    $(".search")?.focus();
    gsap.fromTo(".sidebar__search", { scale: 0.98 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)" });
  }
});

// =========================
// Startup: init toggles + initial route + popstate
// =========================
function findNavByPage(pageId) {
  return $(`.nav__item[data-page="${pageId}"]`);
}

function initialRoute() {
  const hash = (location.hash || "").replace("#", "");
  if (hash) return hash;

  return $(".nav__item.is-active")?.dataset.page || "intro";
}

function activateRoute(pageId, { pushHistory = false } = {}) {
  const btn = findNavByPage(pageId);
  if (btn) {
    setActive(btn, { pushHistory });
  } else {
    // If not in nav, still try to render (coming soon message if missing)
    renderLessonFromFile(pageId, { pushHistory });
  }
}

window.addEventListener("popstate", () => {
  const pageId = (location.hash || "").replace("#", "") || "intro";
  activateRoute(pageId, { pushHistory: false });
});

// Kick off
initLessonOptions();

requestAnimationFrame(() => {
  // initial pill + progress
  const activeBtn = $(".nav__item.is-active");
  movePill(activeBtn);
  setProgress(activeBtn?.dataset.progress || 0);

  // initial lesson load (supports direct #nn-basics)
  activateRoute(initialRoute(), { pushHistory: false });

  // ensure toggles apply even before first fetch completes
  applyLessonPreferences();
});

