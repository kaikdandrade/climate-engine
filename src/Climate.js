import {
  DEFAULTS,
  VALID_CLIMATES,
  WIND_RULES,
  normalizeClimateName,
} from "./constants.js";
import { Utils } from "./utils.js";
import { rainMethods } from "./climates/rain.js";
import { snowMethods } from "./climates/snow.js";
import { breezeMethods } from "./climates/breeze.js";
import { dailyMethods } from "./climates/daily.js";
import { sandstormMethods } from "./climates/sandstorm.js";
import { ashfallMethods } from "./climates/ashfall.js";
import { auroraMethods } from "./climates/aurora.js";
import { meteorsMethods } from "./climates/meteors.js";
import { bubblesMethods } from "./climates/bubbles.js";

// Controla todos os efeitos climáticos desenhados no canvas.
export class Climate {
  // Prepara o canvas, os limites e o estado inicial do sistema climático.
  // showFps: quando true, a própria engine desenha o FPS num canto do canvas.
  // fpsPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right".
  // transitionDuration: duração (ms) do crossfade ao trocar de clima (0 = instantâneo).
  constructor({
    canvas,
    onFlash = null,
    showFps = false,
    fpsPosition = "top-right",
    transitionDuration = 450,
  } = {}) {
    if (!canvas) throw new Error("Climate required canvas HTML reference.");

    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onFlash = typeof onFlash === "function" ? onFlash : null;
    this.spriteCache = new Map();
    this.auroraLayer = null;
    this.transitionLayer = null;
    this.transition = null;
    this.hasRenderedFrame = false;
    this.destroyed = false;
    this.rafId = null;
    this.isRunning = false;

    // Multiplicador de partículas (1 = qualidade total). Útil em celulares/tablets.
    this.quality = 1;
    this.setTransitionDuration(transitionDuration);

    // Medidor de FPS (sempre calculado; desenhado só se showFps for true).
    this.fps = 0;
    this.fpsFrames = 0;
    this.fpsLastTime = null;
    this.showFps = Boolean(showFps);
    this.fpsPosition = fpsPosition;

    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.elapsed = 0;

    this.SNOW_COL_W = 12;
    this.SNOW_EDGE_PADDING = 18;
    this.MAX_SPLASHES = 260;
    this.MAX_TUMBLEWEEDS = 5;
    this.RARE_STORM_LIGHTNING_CHANCE = 0.05; // 5% por raio criado.
    this.NIGHT_START_HOUR = 18;
    this.NIGHT_END_HOUR = 6;

    // Lista fechada de climas aceitos para evitar estados inválidos.
    this.validClimates = new Set(VALID_CLIMATES);

    // Estado mutável usado pelo loop de animação.
    this.state = {
      climate: "sunny",
      intensity: 50,
      windPower: 30,
      windDirection: "right",
      paused: false,
      particles: [],
      splashes: [],
      bolts: [],
      snowColumns: [],
      lastTime: null,
      lightningCooldown: 0,
      nextTumbleweed: 120,
      timeMode: "auto",
      stars: [],
      shootingStars: [],
      pops: [],
      tornado: null,
      nextTornado: 300,
      bubbleInteraction: true,
    };
  }

  // Troca o clima atual e reinicia partículas/efeitos temporários.
  setClimate(climate) {
    // "daily" (Ciclo diário) é o nome novo; "sunny" continua aceito por compatibilidade.
    const nextClimate = normalizeClimateName(climate);
    if (!this.validClimates.has(nextClimate)) return;

    if (
      nextClimate !== this.state.climate &&
      this.hasRenderedFrame &&
      this.transitionDuration > 0 &&
      this.width > 0 &&
      this.height > 0
    ) {
      this.captureTransitionFrame();
    } else {
      this.transition = null;
    }

    this.state.climate = nextClimate;
    // Garante o mínimo de vento dos climas que dependem dele.
    this.setWindPower(this.state.windPower);
    this.state.bolts = [];
    this.state.splashes = [];
    this.state.lightningCooldown = nextClimate === "storm" ? 120 : 9999;
    this.state.nextTumbleweed = Utils.rand(35, 130);
    this.state.shootingStars = [];
    this.state.pops = [];
    this.state.tornado = null;
    this.state.nextTornado = Utils.rand(240, 520);
    this.resetParticles();
  }

  setTransitionDuration(ms) {
    const n = Number(ms);
    this.transitionDuration = Math.max(0, Number.isFinite(n) ? n : 0);
  }

  captureTransitionFrame() {
    if (
      typeof document === "undefined" ||
      !this.canvas.width ||
      !this.canvas.height
    ) {
      return;
    }

    const w = this.canvas.width;
    const h = this.canvas.height;
    if (
      !this.transitionLayer ||
      this.transitionLayer.canvas.width !== w ||
      this.transitionLayer.canvas.height !== h
    ) {
      const offscreen = document.createElement("canvas");
      offscreen.width = w;
      offscreen.height = h;
      this.transitionLayer = {
        canvas: offscreen,
        ctx: offscreen.getContext("2d"),
      };
    }

    const tctx = this.transitionLayer.ctx;
    if (!tctx || typeof tctx.drawImage !== "function") return;
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, w, h);
    tctx.drawImage(this.canvas, 0, 0);
    this.transition = { elapsed: 0, duration: this.transitionDuration };
  }

  drawTransition(rawDtMs) {
    if (!this.transition) return;

    this.transition.elapsed += rawDtMs;
    const progress = Utils.clamp(
      this.transition.elapsed / this.transition.duration,
      0,
      1,
    );
    const alpha = 1 - progress * (2 - progress);

    if (
      alpha > 0.005 &&
      this.transitionLayer &&
      typeof this.ctx.drawImage === "function"
    ) {
      this.ctx.save();
      this.ctx.globalAlpha = alpha;
      this.ctx.drawImage(
        this.transitionLayer.canvas,
        0,
        0,
        this.width,
        this.height,
      );
      this.ctx.restore();
    }

    if (progress >= 1) {
      this.transition = null;
    }
  }

  setIntensity(value) {
    const n = Number(value);
    this.state.intensity = Utils.clamp(Number.isFinite(n) ? n : 1, 1, 100);
  }

  setWindPower(value) {
    const rule = this.getWindRule();
    const min = rule.mode === "required" ? rule.min : 0;
    const n = Number(value);
    this.state.windPower = Utils.clamp(Number.isFinite(n) ? n : 0, min, 100);
  }

  // Regra de vento do clima atual (ou do informado).
  getWindRule(climate = this.state.climate) {
    const normalized = normalizeClimateName(climate);
    return Climate.WIND_RULES[normalized] || { mode: "optional" };
  }

  // Configuração padrão de um clima: { intensity, windPower, windDirection }.
  getDefaults(climate = this.state.climate) {
    const normalized = normalizeClimateName(climate);
    return { ...(Climate.DEFAULTS[normalized] || Climate.DEFAULTS.sunny) };
  }

  // Aplica a configuração padrão do clima atual e a retorna.
  applyDefaults() {
    const defaults = this.getDefaults();
    this.setIntensity(defaults.intensity);
    this.setWindDirection(defaults.windDirection);
    this.setWindPower(defaults.windPower);
    return defaults;
  }

  // Liga/desliga o clique para estourar bolhas.
  setBubbleInteraction(enabled) {
    this.state.bubbleInteraction = Boolean(enabled);
  }

  setWindDirection(value) {
    if (
      ["right", "left", "diagonal_right", "diagonal_left", "swirl"].includes(
        value,
      )
    ) {
      this.state.windDirection = value;
    }
  }

  setPaused(paused) {
    this.state.paused = Boolean(paused);
  }

  togglePaused() {
    this.setPaused(!this.state.paused);
    return this.state.paused;
  }

  // Inicia um loop próprio via requestAnimationFrame (alternativa opcional a chamar tick manualmente).
  start() {
    if (this.destroyed || this.isRunning) return this;
    if (typeof requestAnimationFrame !== "function") return this;

    this.isRunning = true;
    const frame = (timestamp) => {
      if (!this.isRunning || this.destroyed) return;
      this.tick(timestamp);
      if (this.isRunning && !this.destroyed) {
        this.rafId = requestAnimationFrame(frame);
      }
    };
    this.rafId = requestAnimationFrame(frame);
    return this;
  }

  // Para o loop próprio iniciado por start().
  stop() {
    this.isRunning = false;
    if (this.rafId !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
    return this;
  }

  // Libera recursos, cancela animações e limpa o canvas.
  destroy() {
    this.stop();
    this.destroyed = true;

    if (this.ctx && this.width > 0 && this.height > 0) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }

    this.spriteCache.clear();
    this.auroraLayer = null;
    this.transitionLayer = null;
    this.transition = null;
    this.hasRenderedFrame = false;
    this.onFlash = null;

    this.state.particles = [];
    this.state.splashes = [];
    this.state.bolts = [];
    this.state.snowColumns = [];
    this.state.stars = [];
    this.state.shootingStars = [];
    this.state.pops = [];
    this.state.tornado = null;
  }

  dispose() {
    this.destroy();
  }

  // Ajusta o canvas ao tamanho real da tela respeitando o DPR do dispositivo.
  resize(width, height, dpr = 1) {
    if (this.destroyed) return;

    this.width = Math.max(1, Number(width) || 1);
    this.height = Math.max(1, Number(height) || 1);
    this.dpr = Math.min(Math.max(Number(dpr) || 1, 1), 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    if (this.canvas.style) {
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.createSnowColumns();
    this.createStars();
    this.spriteCache = new Map();
    this.transition = null;
    this.resetParticles();
  }

  // Cria colunas independentes para controlar o acúmulo suave de neve no chão.
  createSnowColumns() {
    const count = Math.ceil(this.width / this.SNOW_COL_W) + 3;
    this.state.snowColumns = Array.from({ length: count }, (_, index) => ({
      h: 0,
      meltDelay: Utils.rand(210, 470),
      sparkleSeed: (index * 17) % 31,
    }));
  }

  // Recria as partículas do clima ativo para preencher a cena corretamente.
  resetParticles() {
    this.state.particles = [];
    this.state.splashes = [];

    const target = this.getParticleTarget();
    for (let i = 0; i < target; i++) {
      const particle = this.makeParticle();
      particle.y = Utils.rand(0, this.height);
      this.state.particles.push(particle);
    }
  }

  // Define a qualidade (0.25 a 1): reduz a quantidade de partículas proporcionalmente.
  setQuality(value) {
    this.quality = Utils.clamp(Number(value) || 1, 0.25, 1);
    this.createStars();
  }

  // Quantidade de partículas já ajustada pela qualidade.
  getParticleTarget() {
    const base = this.getBaseParticleTarget();
    return base === 0 ? 0 : Math.max(1, Math.round(base * this.quality));
  }

  // Define a quantidade base de partículas por clima e intensidade.
  getBaseParticleTarget() {
    const intensity = this.state.intensity;

    if (this.state.climate === "rain") return Math.floor(intensity * 5);
    if (this.state.climate === "storm")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 45, 980));
    if (this.state.climate === "snow")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 115, 470));
    if (this.state.climate === "autumn")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 45, 190));
    if (this.state.climate === "petals")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 70, 270));
    if (this.state.climate === "sandstorm")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 160, 620));
    if (this.state.climate === "blizzard")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 260, 900));
    if (this.state.climate === "ashfall")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 90, 420));
    if (this.state.climate === "aurora")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 15, 70));
    if (this.state.climate === "meteors")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 3, 26));
    if (this.state.climate === "bubbles")
      return Math.floor(Utils.mapRange(intensity, 1, 100, 14, 90));

    return Math.floor(35 + intensity * 1.15);
  }

  // Mantém a quantidade de partículas compatível com a intensidade atual.
  ensureParticleCount() {
    const target = this.getParticleTarget();
    let regularCount = this.state.particles.filter(
      (particle) => particle.type !== "tumbleweed",
    ).length;

    while (regularCount < target) {
      this.state.particles.push(this.makeParticle());
      regularCount++;
    }

    if (regularCount > target) {
      for (
        let i = this.state.particles.length - 1;
        i >= 0 && regularCount > target;
        i--
      ) {
        if (this.state.particles[i].type !== "tumbleweed") {
          this.state.particles.splice(i, 1);
          regularCount--;
        }
      }
    }
  }

  // Cria a partícula correta conforme o clima selecionado.
  makeParticle() {
    switch (this.state.climate) {
      case "rain":
        return this.makeRainDrop(false);
      case "storm":
        return this.makeRainDrop(true);
      case "snow":
        return this.makeSnowFlake();
      case "autumn":
        return this.makeBreezeParticle("autumn");
      case "petals":
        return this.makeBreezeParticle("petal");
      case "sandstorm":
        return this.makeSandGrain();
      case "blizzard":
        return this.makeBlizzardFlake();
      case "ashfall":
        return this.makeAshParticle();
      case "aurora":
        return this.makeSnowFlake();
      case "meteors":
        return this.makeMeteor();
      case "bubbles":
        return this.makeBubble();
      case "sunny":
      default:
        return this.makeSunMote();
    }
  }

  // Calcula o vetor de vento usado pelo clima atual.
  getActiveWindVector() {
    const rule = this.getWindRule();
    // Snow usa o Wind Power só como velocidade dos flocos, sem empurrar para os lados.
    if (rule.mode === "none" || this.state.climate === "snow") {
      return { x: 0, y: 0, swirl: false };
    }

    if (rule.mode === "own") {
      return Utils.getWindVector("swirl", this.state.windPower);
    }

    return Utils.getWindVector(this.state.windDirection, this.state.windPower);
  }

  getHorizontalDirection() {
    return this.state.windDirection === "left" ||
      this.state.windDirection === "diagonal_left"
      ? -1
      : 1;
  }

  // Encaminha cada partícula para o desenhador específico do seu tipo.
  drawParticle(p, dt) {
    if (p.type === "rain") this.drawRain(p, dt);
    else if (p.type === "snow") this.drawSnow(p, dt);
    else if (p.type === "autumn" || p.type === "petal")
      this.drawBreezeParticle(p, dt);
    else if (p.type === "mote") this.drawSunMote(p, dt);
    else if (p.type === "sand") this.drawSandGrain(p, dt);
    else if (p.type === "tumbleweed") this.drawTumbleweed(p, dt);
    else if (p.type === "ash") this.drawAsh(p, dt);
    else if (p.type === "ember") this.drawEmber(p, dt);
    else if (p.type === "meteor") this.drawMeteor(p, dt);
    else if (p.type === "bubble") this.drawBubble(p, dt);
  }

  // Desenha camadas atmosféricas de fundo antes das partículas principais.
  drawAtmosphere(time) {
    this.drawNightSky(time);
    this.drawAuroraAtmosphere(time);
    this.drawSunnyAtmosphere(time);
    this.drawSnowAtmosphere(time);
    this.drawStormMist(time);
    this.drawBreezeAtmosphere(time);
    this.drawSandstormAtmosphere(time);
    this.drawBlizzardAtmosphere(time);
    this.drawAshAtmosphere(time);
    this.drawBubblesAtmosphere(time);
  }

  // Loop de atualização/desenho; a pausa impede qualquer avanço visual no canvas.
  tick(timestamp) {
    if (this.destroyed) return;
    if (this.state.lastTime === null) this.state.lastTime = timestamp;
    this.updateFps(timestamp);

    if (this.state.paused) {
      this.state.lastTime = timestamp;
      return;
    }

    const rawDtMs = Math.min(Math.max(0, timestamp - this.state.lastTime), 100);
    const dt = Utils.clamp(rawDtMs / 16.666, 0.35, 2.15);
    this.state.lastTime = timestamp;
    this.elapsed = timestamp;

    this.ctx.clearRect(0, 0, this.width, this.height);
    this.ensureParticleCount();
    this.drawAtmosphere(timestamp);

    for (const particle of this.state.particles) {
      this.drawParticle(particle, dt);
    }

    this.spawnTumbleweeds(dt);
    this.updateTornado(dt, timestamp);
    this.drawRainSplashes(dt);
    this.drawBubblePops(dt);
    this.drawSnowAccumulation(dt);
    this.clearSnowSlowly(dt);
    this.updateLightning(dt);
    this.drawVignette();
    this.drawTransition(rawDtMs);
    this.hasRenderedFrame = true;
    if (this.showFps) this.drawFps();
  }

  // ───────────────────────── FPS ─────────────────────────

  // Liga/desliga o FPS desenhado pela própria engine no canvas.
  setShowFps(show, position = this.fpsPosition) {
    this.showFps = Boolean(show);
    if (["top-left", "top-right", "bottom-left", "bottom-right"].includes(position)) {
      this.fpsPosition = position;
    }
  }

  // FPS atual (média dos últimos ~0,5s). Útil para quem quer mostrar no próprio HTML.
  getFps() {
    return this.fps;
  }

  updateFps(timestamp) {
    if (this.fpsLastTime === null) this.fpsLastTime = timestamp;
    this.fpsFrames++;
    const elapsed = timestamp - this.fpsLastTime;
    if (elapsed >= 500) {
      this.fps = Math.round((this.fpsFrames * 1000) / elapsed);
      this.fpsFrames = 0;
      this.fpsLastTime = timestamp;
    }
  }

  drawFps() {
    const ctx = this.ctx;
    const text = `${this.fps} FPS`;
    const pad = 12;
    ctx.save();
    ctx.font = "700 12px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif";
    const w = Math.ceil(ctx.measureText(text).width) + 18;
    const h = 24;
    const right = this.fpsPosition.endsWith("right");
    const bottom = this.fpsPosition.startsWith("bottom");
    const x = right ? this.width - w - pad : pad;
    const y = bottom ? this.height - h - pad : pad;

    ctx.fillStyle = "rgba(10, 15, 28, 0.62)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 12);
    else ctx.rect(x, y, w, h);
    ctx.fill();

    // Verde ≥ 50, amarelo ≥ 30, vermelho abaixo disso.
    ctx.fillStyle = this.fps >= 50 ? "#86efac" : this.fps >= 30 ? "#fde047" : "#fca5a5";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 9, y + h / 2 + 0.5);
    ctx.restore();
  }

  // Escurece suavemente as bordas para dar profundidade ao clima atual.
  drawVignette() {
    const ctx = this.ctx;
    const climate = this.state.climate;
    const grad = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      this.height * 0.1,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.75,
    );

    let edge = "rgba(0,0,0,0.32)";
    if (climate === "snow") edge = "rgba(8, 20, 32, 0.31)";
    if (climate === "storm") edge = "rgba(0,0,0,0.46)";
    if (climate === "sandstorm") edge = "rgba(79, 45, 18, 0.42)";
    if (climate === "blizzard") edge = "rgba(10, 22, 36, 0.4)";
    if (climate === "ashfall") edge = "rgba(25, 8, 4, 0.55)";
    if (climate === "aurora" || climate === "meteors") edge = "rgba(0, 4, 16, 0.45)";
    if (climate === "bubbles") edge = "rgba(2, 30, 50, 0.4)";
    if (climate === "sunny" && this.isNight()) edge = "rgba(0, 4, 16, 0.42)";

    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, edge);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}

Object.assign(
  Climate.prototype,
  rainMethods,
  snowMethods,
  breezeMethods,
  dailyMethods,
  sandstormMethods,
  ashfallMethods,
  auroraMethods,
  meteorsMethods,
  bubblesMethods,
);

Object.assign(Climate, Utils);
Climate.WIND_RULES = WIND_RULES;
Climate.DEFAULTS = DEFAULTS;

export default Climate;
