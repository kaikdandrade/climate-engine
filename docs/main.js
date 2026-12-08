window.addEventListener("DOMContentLoaded", async () => {
  if (window.ClimateReady) await window.ClimateReady;
  // O main.js é a ponte entre HTML e Climate: a classe não acessa o DOM.
  const $ = (id) => document.getElementById(id);
  const canvas = $("climateCanvas");
  const flash = $("flash");

  const ui = {
    panel: $("panel"),
    panelBody: $("panelBody"),
    panelGrip: $("panelGrip"),
    collapseBtn: $("collapseBtn"),
    pauseBtn: $("pauseBtn"),
    pauseIcon: $("pauseIcon"),
    brandIcon: $("brandIcon"),
    currentName: $("currentName"),
    climateGrid: $("climateGrid"),
    timeSection: $("timeSection"),
    timeOfDay: $("timeOfDay"),
    timeState: $("timeState"),
    intensity: $("intensity"),
    intensityValue: $("intensityValue"),
    windPower: $("windPower"),
    windPowerControl: $("windPowerControl"),
    windPowerValue: $("windPowerValue"),
    windHint: $("windHint"),
    windDirection: $("windDirection"),
    windDirectionControl: $("windDirectionControl"),
    windDirectionName: $("windDirectionName"),
    bubbleClick: $("bubbleClick"),
    bubbleClickControl: $("bubbleClickControl"),
    languageSwitch: $("languageSwitch"),
    qualitySwitch: $("qualitySwitch"),
    resetBtn: $("resetBtn"),
    fullscreenBtn: $("fullscreenBtn"),
    hideBtn: $("hideBtn"),
    showUiBtn: $("showUiBtn"),
    fpsChip: $("fpsChip"),
    fpsFloat: $("fpsFloat"),
    fpsSwitch: $("fpsSwitch"),
  };

  // Ordem e ícones dos climas no painel.
  const CLIMATES = [
    ["sunny", "☀️"],
    ["rain", "🌧️"],
    ["storm", "⛈️"],
    ["snow", "❄️"],
    ["blizzard", "🌨️"],
    ["autumn", "🍂"],
    ["petals", "🌸"],
    ["sandstorm", "🏜️"],
    ["ashfall", "🌋"],
    ["aurora", "🌌"],
    ["meteors", "☄️"],
    ["bubbles", "🫧"],
  ];
  const ICONS = Object.fromEntries(CLIMATES);

  const BACKGROUNDS = {
    sunny: `radial-gradient(circle at 18% 18%, rgba(255,255,255,0.36), transparent 22%),
radial-gradient(circle at 70% 8%, rgba(125,211,252,0.36), transparent 28%),
linear-gradient(180deg, #5fa8d8, #9ed8f5 50%, #d7f4ff)`,
    night: `radial-gradient(circle at 76% 17%, rgba(180, 200, 255, 0.10), transparent 26%),
radial-gradient(ellipse at 50% 120%, rgba(60, 80, 140, 0.25), transparent 50%),
linear-gradient(180deg, #02040d 0%, #070d24 45%, #111a3a 80%, #1b2448 100%)`,
    rain: `radial-gradient(circle at 20% 20%, rgba(125, 211, 252, 0.12), transparent 28%),
radial-gradient(circle at 80% 10%, rgba(251, 191, 36, 0.05), transparent 30%),
linear-gradient(180deg, #08111f 0%, #111a2b 58%, #101722 100%)`,
    storm: `radial-gradient(circle at 26% 12%, rgba(145, 163, 184, 0.16), transparent 26%),
radial-gradient(circle at 76% 16%, rgba(96, 165, 250, 0.09), transparent 31%),
linear-gradient(180deg, #050816 0%, #0b1221 42%, #111827 100%)`,
    snow: `radial-gradient(ellipse at 50% 112%, rgba(226, 242, 250, 0.34), transparent 46%),
radial-gradient(circle at 18% 16%, rgba(196, 220, 232, 0.18), transparent 32%),
radial-gradient(circle at 82% 11%, rgba(255, 255, 255, 0.10), transparent 28%),
linear-gradient(180deg, #0e1825 0%, #172535 38%, #334858 72%, #7f929c 100%)`,
    autumn: `radial-gradient(circle at 75% 20%, rgba(255, 238, 186, 0.48), transparent 22%),
radial-gradient(circle at 35% 25%, rgba(251, 146, 60, 0.20), transparent 34%),
linear-gradient(180deg, #3b2d63, #c56a5a 52%, #f5c47a)`,
    petals: `radial-gradient(circle at 28% 15%, rgba(244, 114, 182, 0.14), transparent 25%),
radial-gradient(circle at 76% 12%, rgba(168, 85, 247, 0.12), transparent 30%),
linear-gradient(180deg, #0b1025 0%, #1d1538 52%, #2f1f4a 100%)`,
    sandstorm: `radial-gradient(circle at 73% 13%, rgba(255, 231, 173, 0.32), transparent 24%),
radial-gradient(circle at 18% 18%, rgba(146, 64, 14, 0.20), transparent 32%),
linear-gradient(180deg, #80522b 0%, #c48a47 48%, #d8a65c 75%, #8a5428 100%)`,
    blizzard: `radial-gradient(ellipse at 50% 112%, rgba(235, 245, 252, 0.40), transparent 50%),
linear-gradient(180deg, #1a2a3a 0%, #3a4f62 45%, #7b8f9d 80%, #b3c2cb 100%)`,
    ashfall: `radial-gradient(ellipse at 50% 115%, rgba(255, 90, 20, 0.45), transparent 45%),
radial-gradient(circle at 20% 10%, rgba(60, 50, 48, 0.4), transparent 35%),
linear-gradient(180deg, #120c0b 0%, #2a1a16 45%, #4a2316 80%, #6e2a10 100%)`,
    aurora: `radial-gradient(ellipse at 50% 35%, rgba(40, 200, 150, 0.16), transparent 60%),
radial-gradient(ellipse at 70% 10%, rgba(120, 70, 220, 0.14), transparent 50%),
linear-gradient(180deg, #010409 0%, #03101d 45%, #0a1c2c 80%, #16303a 100%)`,
    meteors: `radial-gradient(circle at 30% 20%, rgba(120, 90, 200, 0.10), transparent 35%),
linear-gradient(180deg, #01020a 0%, #080a22 50%, #161538 100%)`,
    bubbles: `radial-gradient(circle at 50% -10%, rgba(160, 235, 255, 0.35), transparent 45%),
linear-gradient(180deg, #0f6f8f 0%, #0a4c6d 50%, #062a45 100%)`,
  };

  const THEME_COLORS = {
    sunny: "#5fa8d8",
    night: "#02040d",
    rain: "#08111f",
    storm: "#050816",
    snow: "#0e1825",
    autumn: "#3b2d63",
    petals: "#0b1025",
    sandstorm: "#80522b",
    blizzard: "#1a2a3a",
    ashfall: "#120c0b",
    aurora: "#010409",
    meteors: "#01020a",
    bubbles: "#0f6f8f",
  };

  const LANGUAGE_NAMES = { en: "EN", pt: "PT", es: "ES" };
  const EXTRA_BODY_CLASSES = { blizzard: ["snow"] };
  const BODY_CLASSES = [...Object.keys(Climate.DEFAULTS), "night"];
  const STORAGE_KEY = "climate-engine-ui";

  // ── Detecção de dispositivo ──
  const media = {
    mobile: window.matchMedia("(max-width: 640px), (max-height: 500px) and (pointer: coarse)"),
    coarse: window.matchMedia("(pointer: coarse)"),
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)"),
  };

  // Qualidade automática: menos partículas em telas pequenas/touch e com pouca CPU.
  function autoQuality() {
    const cores = navigator.hardwareConcurrency || 4;
    const area = window.innerWidth * window.innerHeight;
    let q = 1;
    if (media.coarse.matches) q = 0.7;
    if (media.mobile.matches || area < 500 * 900) q = 0.55;
    if (cores <= 4) q -= 0.1;
    if (media.reducedMotion.matches) q = Math.min(q, 0.4);
    return Math.max(0.3, q);
  }

  // ── Preferências salvas (só da interface) ──
  const prefs = (() => {
    try {
      return { quality: "auto", collapsed: false, fps: "html", ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
    } catch {
      return { quality: "auto", collapsed: false, fps: "html" };
    }
  })();
  const savePrefs = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* armazenamento indisponível: ignora */
    }
  };

  // ── Idiomas ──
  // Se o LanguageController não carregar (offline), a página segue em inglês.
  const i18n =
    typeof LanguageController === "function"
      ? new LanguageController(window.CLIMATE_DICTIONARY)
      : null;
  const FALLBACK = window.CLIMATE_DICTIONARY.languages.en;
  const t = (path, params) => {
    if (i18n) return i18n.t(path, params);
    let text = path.split("/").reduce((o, k) => (o ? o[k] : undefined), FALLBACK) ?? path;
    for (const [k, v] of Object.entries(params || {})) text = String(text).replace(`{${k}}`, v);
    return text;
  };

  const app = new Climate({
    canvas,
    onFlash: ({ color, opacity, duration }) => {
      if (media.reducedMotion.matches) opacity *= 0.35;
      flash.style.transition = "none";
      flash.style.background = color;
      flash.style.opacity = String(opacity);
      requestAnimationFrame(() => {
        flash.style.transition = `opacity ${duration}ms ease-out`;
        flash.style.opacity = "0";
      });
    },
  });

  let activeClimate = "sunny";

  // ── Componentes ──

  // Grade de climas (cards).
  for (const [id, icon] of CLIMATES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "climate-card";
    btn.dataset.value = id;
    btn.setAttribute("role", "radio");
    btn.innerHTML = `<span class="climate-icon" aria-hidden="true">${icon}</span><span class="climate-name" data-lang="climates/${id}"></span>`;
    ui.climateGrid.append(btn);
  }

  // Botões segmentados genéricos.
  function setSegmented(group, value) {
    for (const btn of group.querySelectorAll("button")) {
      const on = btn.dataset.value === value;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-checked", String(on));
      btn.setAttribute("role", "radio");
    }
  }
  function onSegmented(group, handler) {
    group.addEventListener("click", (event) => {
      const btn = event.target.closest("button");
      if (!btn || btn.disabled) return;
      handler(btn.dataset.value);
    });
  }

  // Preenche a cor da trilha do slider até o valor atual.
  function paintRange(input) {
    const min = Number(input.min);
    const max = Number(input.max);
    const pct = ((Number(input.value) - min) / (max - min)) * 100;
    input.style.setProperty("--fill", `${pct}%`);
  }

  function setDisabled(container, disabled) {
    container.classList.toggle("is-disabled", disabled);
    for (const el of container.querySelectorAll("input, button")) el.disabled = disabled;
  }

  // ── Cena ──

  function setBodyClimate(climate) {
    document.body.classList.remove(...BODY_CLASSES);
    document.body.classList.add(climate, ...(EXTRA_BODY_CLASSES[climate] || []));
    const night = climate === "sunny" && app.isNight();
    document.body.classList.toggle("night", night);
    const key = night ? "night" : climate;
    document.body.style.background = BACKGROUNDS[key];
    // Cor da barra do navegador no celular acompanha o clima.
    document.querySelector('meta[name="theme-color"]').setAttribute("content", THEME_COLORS[key] || "#0b1220");
  }

  function renderLabels() {
    const climate = activeClimate;
    const rule = app.getWindRule(climate);
    const night = app.isNight();

    ui.currentName.textContent =
      climate === "sunny" ? t(night ? "badge/night" : "badge/day") : t(`climates/${climate}`);
    ui.brandIcon.textContent = climate === "sunny" && night ? "🌙" : ICONS[climate];
    document.title = `${ui.currentName.textContent} · Climate Engine`;

    ui.intensityValue.textContent = `${ui.intensity.value}%`;
    ui.windPowerValue.textContent = `${ui.windPower.value}%`;

    ui.timeState.textContent = t(night ? "time/night" : "time/day");

    let directionLabel = t(`wind/${app.state.windDirection}`);
    let hint = t("wind/tipOptional");
    if (rule.mode === "none") {
      directionLabel = climate === "meteors" ? t("wind/meteors") : t("wind/noWind");
      hint = t("wind/tipNone");
    } else if (rule.mode === "own") {
      directionLabel = t("wind/ownSwirl");
      hint = t("wind/tipOwn");
    } else if (climate === "snow") {
      directionLabel = t("wind/speedOnly");
      hint = t("wind/tipSnow");
    } else if (rule.mode === "required") {
      hint = t("wind/tipRequired", { min: rule.min });
    }
    ui.windDirectionName.textContent = directionLabel;
    ui.windHint.textContent = hint;

    const paused = app.state.paused;
    const pauseLabel = t(paused ? "panel/resume" : "panel/pause");
    ui.pauseIcon.textContent = paused ? "▶" : "❚❚";
    ui.pauseBtn.setAttribute("aria-label", pauseLabel);
    ui.pauseBtn.title = pauseLabel;
    ui.pauseBtn.classList.toggle("is-active", paused);

    const fs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    ui.fullscreenBtn.querySelector("[data-lang]").textContent = t(fs ? "panel/exitFullscreen" : "panel/fullscreen");
  }

  function applyControlRules(climate) {
    const rule = app.getWindRule(climate);
    const powerLocked = rule.mode === "none" || rule.mode === "own";
    const directionLocked = (powerLocked && climate !== "meteors") || climate === "snow";

    ui.windPower.min = rule.mode === "required" ? rule.min : 0;
    ui.windPowerControl.style.setProperty("--min", `${rule.mode === "required" ? rule.min : 0}%`);
    ui.windPowerControl.classList.toggle("has-min", rule.mode === "required");
    setDisabled(ui.windPowerControl, powerLocked);
    setDisabled(ui.windDirectionControl, directionLocked);

    ui.timeSection.hidden = climate !== "sunny";
    ui.bubbleClickControl.hidden = climate !== "bubbles";

    for (const card of ui.climateGrid.children) {
      const on = card.dataset.value === climate;
      card.classList.toggle("is-active", on);
      card.setAttribute("aria-checked", String(on));
      card.tabIndex = on ? 0 : -1;
      // Na faixa horizontal do celular, rola até o clima selecionado.
      if (on && media.mobile.matches) card.scrollIntoView({ block: "nearest", inline: "center" });
    }
  }

  function syncInputs() {
    ui.intensity.value = app.state.intensity;
    ui.windPower.value = app.state.windPower;
    paintRange(ui.intensity);
    paintRange(ui.windPower);
    setSegmented(ui.windDirection, app.state.windDirection);
    setSegmented(ui.timeOfDay, app.state.timeMode);
    ui.bubbleClick.checked = app.state.bubbleInteraction;
  }

  // Ao trocar de clima, tudo volta para a configuração padrão dele.
  function setClimate(climate) {
    activeClimate = climate;
    app.setClimate(climate);
    applyControlRules(climate);
    app.applyDefaults();
    app.setTimeOfDay("auto");
    app.setBubbleInteraction(true);
    document.body.style.cursor = "";

    syncInputs();
    setBodyClimate(climate);
    renderLabels();
  }

  // ── Eventos dos controles ──

  ui.climateGrid.addEventListener("click", (event) => {
    const card = event.target.closest(".climate-card");
    if (card && card.dataset.value !== activeClimate) setClimate(card.dataset.value);
  });

  // Setas do teclado navegam entre os climas (padrão de radiogroup).
  ui.climateGrid.addEventListener("keydown", (event) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const index = CLIMATES.findIndex(([id]) => id === activeClimate);
    const next = CLIMATES[(index + keys[event.key] + CLIMATES.length) % CLIMATES.length][0];
    setClimate(next);
    ui.climateGrid.querySelector(`[data-value="${next}"]`).focus();
  });

  ui.intensity.addEventListener("input", () => {
    app.setIntensity(ui.intensity.value);
    paintRange(ui.intensity);
    renderLabels();
  });

  ui.windPower.addEventListener("input", () => {
    app.setWindPower(ui.windPower.value);
    ui.windPower.value = app.state.windPower;
    paintRange(ui.windPower);
    renderLabels();
  });

  onSegmented(ui.windDirection, (value) => {
    app.setWindDirection(value);
    setSegmented(ui.windDirection, value);
    renderLabels();
  });

  onSegmented(ui.timeOfDay, (value) => {
    app.setTimeOfDay(value);
    setSegmented(ui.timeOfDay, value);
    setBodyClimate(activeClimate);
    renderLabels();
  });

  ui.bubbleClick.addEventListener("change", () => {
    app.setBubbleInteraction(ui.bubbleClick.checked);
    document.body.style.cursor = "";
  });

  function applyQuality() {
    const q = prefs.quality === "low" ? 0.45 : prefs.quality === "high" ? 1 : autoQuality();
    app.setQuality(q);
    setSegmented(ui.qualitySwitch, prefs.quality);
  }
  onSegmented(ui.qualitySwitch, (value) => {
    prefs.quality = value;
    savePrefs();
    applyQuality();
    resize();
  });

  // FPS: "html" = o painel mostra (e um selo no canto quando a UI está oculta);
  // "canvas" = a própria classe Climate desenha no canvas; "off" = nada.
  function fpsCorner() {
    // Celular deitado: o painel fica à direita, então o FPS vai para a esquerda.
    return window.matchMedia("(max-height: 500px) and (pointer: coarse) and (orientation: landscape)").matches
      ? "top-left"
      : "top-right";
  }
  function applyFpsMode() {
    const mode = prefs.fps;
    app.setShowFps(mode === "canvas", fpsCorner());
    document.body.dataset.fps = mode;
    setSegmented(ui.fpsSwitch, mode);
  }
  onSegmented(ui.fpsSwitch, (value) => {
    prefs.fps = value;
    savePrefs();
    applyFpsMode();
  });

  ui.resetBtn.addEventListener("click", () => setClimate(activeClimate));

  function togglePause() {
    const paused = app.togglePaused();
    document.body.classList.toggle("is-paused", paused);
    renderLabels();
  }
  ui.pauseBtn.addEventListener("click", togglePause);

  // Fullscreen (com prefixo para Safari antigo; iPhone não suporta e o botão some).
  const root = document.documentElement;
  const requestFs = root.requestFullscreen || root.webkitRequestFullscreen;
  const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
  if (!requestFs) ui.fullscreenBtn.hidden = true;
  ui.fullscreenBtn.addEventListener("click", () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) exitFs.call(document);
    else requestFs.call(root);
  });
  document.addEventListener("fullscreenchange", renderLabels);
  document.addEventListener("webkitfullscreenchange", renderLabels);

  // Recolher/expandir painel.
  function setCollapsed(collapsed) {
    prefs.collapsed = collapsed;
    savePrefs();
    ui.panel.classList.toggle("is-collapsed", collapsed);
    ui.collapseBtn.setAttribute("aria-expanded", String(!collapsed));
    ui.panelGrip.setAttribute("aria-expanded", String(!collapsed));
  }
  ui.collapseBtn.addEventListener("click", () => setCollapsed(!ui.panel.classList.contains("is-collapsed")));
  ui.panelGrip.addEventListener("click", () => setCollapsed(!ui.panel.classList.contains("is-collapsed")));

  // Arrastar o "puxador" no celular abre/fecha o painel.
  let dragStartY = null;
  ui.panelGrip.addEventListener("pointerdown", (event) => {
    dragStartY = event.clientY;
  });
  window.addEventListener("pointerup", (event) => {
    if (dragStartY === null) return;
    const delta = event.clientY - dragStartY;
    dragStartY = null;
    if (Math.abs(delta) > 30) setCollapsed(delta > 0);
  });

  // Ocultar toda a interface.
  function setUiHidden(hidden) {
    document.body.classList.toggle("ui-hidden", hidden);
    if (!hidden) ui.collapseBtn.focus({ preventScroll: true });
  }
  ui.hideBtn.addEventListener("click", () => setUiHidden(true));
  ui.showUiBtn.addEventListener("click", () => setUiHidden(false));

  // Atalhos de teclado (ignorados enquanto digita/usa um slider).
  window.addEventListener("keydown", (event) => {
    if (event.target.matches("input, textarea, select") && event.key !== "Escape") return;
    if (event.key === "h" || event.key === "H") setUiHidden(!document.body.classList.contains("ui-hidden"));
    else if (event.key === " " && !event.target.closest("button")) {
      event.preventDefault();
      togglePause();
    } else if (event.key === "Escape") setUiHidden(false);
  });

  // Bolhas: clique/toque estoura e o cursor vira "mãozinha" sobre uma bolha.
  const isOnUi = (event) => Boolean(event.target.closest && event.target.closest(".panel, .show-ui"));
  window.addEventListener("pointerdown", (event) => {
    if (activeClimate !== "bubbles" || isOnUi(event)) return;
    app.popBubbleAt(event.clientX, event.clientY);
  });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    if (activeClimate !== "bubbles" || isOnUi(event)) {
      document.body.style.cursor = "";
      return;
    }
    document.body.style.cursor = app.getBubbleAt(event.clientX, event.clientY) ? "pointer" : "";
  });

  // Idioma.
  const languages = i18n ? i18n.getLanguages() : ["en"];
  for (const code of languages) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.value = code;
    btn.textContent = LANGUAGE_NAMES[code] || code.toUpperCase();
    ui.languageSwitch.append(btn);
  }
  onSegmented(ui.languageSwitch, (code) => i18n && i18n.setLanguage(code));

  function translateStatic() {
    // Sem a biblioteca, aplica o inglês direto nos data-lang.
    if (i18n) return;
    for (const el of document.querySelectorAll("[data-lang]")) el.innerHTML = t(el.dataset.lang);
  }

  if (i18n) {
    i18n.onChange(({ language }) => {
      setSegmented(ui.languageSwitch, language);
      renderLabels();
    });
  }

  // No modo automático, confere o relógio a cada 30s para virar dia/noite.
  let lastNight = app.isNight();
  setInterval(() => {
    const night = app.isNight();
    if (night !== lastNight) {
      lastNight = night;
      setBodyClimate(activeClimate);
      renderLabels();
    }
  }, 30000);

  // ── Tamanho da tela ──
  // visualViewport acompanha a barra de endereço do celular e o zoom.
  function resize() {
    const vv = window.visualViewport;
    const width = Math.round(vv ? vv.width : window.innerWidth);
    const height = Math.round(vv ? vv.height : window.innerHeight);
    const maxDpr = media.mobile.matches || prefs.quality === "low" ? 1.5 : 2;
    app.resize(width, height, Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  let resizeTimer = 0;
  const scheduleResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (prefs.quality === "auto") applyQuality();
      applyFpsMode();
      resize();
    }, 120);
  };
  window.addEventListener("resize", scheduleResize);
  window.addEventListener("orientationchange", scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleResize);

  // Pausa a animação quando a aba fica oculta (economiza bateria).
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) app.setPaused(true);
    else app.setPaused(document.body.classList.contains("is-paused"));
  });

  // ── Loop ──
  // O FPS vem da engine (app.getFps()); o HTML só o exibe no modo "Painel".
  let shownFps = -1;
  function loop(timestamp) {
    app.tick(timestamp);
    const fps = app.getFps();
    if (fps !== shownFps && prefs.fps === "html") {
      shownFps = fps;
      const text = `${fps} FPS`;
      const level = fps >= 50 ? "good" : fps >= 30 ? "ok" : "bad";
      ui.fpsChip.textContent = text;
      ui.fpsFloat.textContent = text;
      ui.fpsChip.dataset.level = level;
      ui.fpsFloat.dataset.level = level;
    }
    requestAnimationFrame(loop);
  }

  // ── Início ──
  translateStatic();
  applyQuality();
  applyFpsMode();
  resize();
  // No celular o painel começa recolhido para mostrar a cena.
  setCollapsed(media.mobile.matches ? true : Boolean(prefs.collapsed));
  setClimate(activeClimate);
  if (i18n) i18n.init();
  else setSegmented(ui.languageSwitch, "en");
  requestAnimationFrame(loop);
});
