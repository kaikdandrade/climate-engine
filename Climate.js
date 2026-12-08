/*! Climate Engine | MIT License | https://github.com/kaikdandrade/climate-engine */
(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Climate = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // ── src/constants.js ──
  const VALID_CLIMATES = new Set([
    "sunny",
    "rain",
    "storm",
    "snow",
    "autumn",
    "petals",
    "sandstorm",
    "blizzard",
    "ashfall",
    "aurora",
    "meteors",
    "bubbles",
  ]);

  function normalizeClimateName(climate) {
    return climate === "daily" ? "sunny" : climate;
  }

  // Como cada clima usa o vento:
  // - none: sem vento.
  // - own: o próprio efeito controla o vendaval (Wind Power travado).
  // - optional: o vento é opcional; 0% deixa o clima totalmente calmo.
  // - required: o clima precisa de vento; Wind Power não desce abaixo de `min`.
  const WIND_RULES = {
    sunny: { mode: "none" },
    rain: { mode: "optional" },
    storm: { mode: "optional" },
    snow: { mode: "optional" },
    autumn: { mode: "own" },
    petals: { mode: "own" },
    sandstorm: { mode: "required", min: 25 },
    blizzard: { mode: "required", min: 35 },
    ashfall: { mode: "optional" },
    aurora: { mode: "none" },
    meteors: { mode: "none" },
    bubbles: { mode: "optional" },
  };

  // Configuração padrão aplicada ao trocar de clima.
  const DEFAULTS = {
    sunny: { intensity: 50, windPower: 0, windDirection: "right" },
    rain: { intensity: 55, windPower: 15, windDirection: "right" },
    storm: { intensity: 75, windPower: 40, windDirection: "right" },
    snow: { intensity: 50, windPower: 20, windDirection: "right" },
    autumn: { intensity: 60, windPower: 0, windDirection: "right" },
    petals: { intensity: 60, windPower: 0, windDirection: "right" },
    sandstorm: { intensity: 60, windPower: 55, windDirection: "right" },
    blizzard: { intensity: 70, windPower: 65, windDirection: "right" },
    ashfall: { intensity: 50, windPower: 10, windDirection: "right" },
    aurora: { intensity: 60, windPower: 0, windDirection: "right" },
    meteors: { intensity: 50, windPower: 0, windDirection: "right" },
    bubbles: { intensity: 50, windPower: 0, windDirection: "right" },
  };

  // ── src/utils.js ──
  // Utilitários internos: números aleatórios, interpolação e cálculos auxiliares.
  const Utils = {
    rand(min, max) {
      return Math.random() * (max - min) + min;
    },

    // Retorna um inteiro aleatório dentro do intervalo informado.
    randInt(min, max) {
      return Math.floor(Utils.rand(min, max + 1));
    },

    // Testa uma probabilidade entre 0 e 1.
    chance(probability) {
      return Math.random() < probability;
    },

    // Sorteia um item de uma lista.
    pick(items) {
      return items[Math.floor(Math.random() * items.length)];
    },

    // Limita um valor entre mínimo e máximo.
    clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    },

    // Interpola suavemente entre dois valores.
    lerp(a, b, t) {
      return a + (b - a) * Utils.clamp(t, 0, 1);
    },

    // Converte um valor de uma escala para outra.
    mapRange(value, inMin, inMax, outMin, outMax) {
      if (inMax === inMin) return outMin;
      const t = (value - inMin) / (inMax - inMin);
      return Utils.lerp(outMin, outMax, t);
    },

    // Formata textos técnicos para exibição em labels.
    formatLabel(value) {
      return String(value || "")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
    },

    // Traduz direção e força do vento em um vetor usado pelas partículas.
    getWindVector(windDirection, windPower) {
      const p = Utils.clamp(windPower, 0, 100) / 100;

      const vectors = {
        right: { x: 7 * p, y: 0, swirl: false },
        left: { x: -7 * p, y: 0, swirl: false },
        diagonal_right: { x: 6 * p, y: 2.2 * p, swirl: false },
        diagonal_left: { x: -6 * p, y: 2.2 * p, swirl: false },
        swirl: { x: 4.5 * p, y: 0, swirl: true },
      };

      return vectors[windDirection] || { x: 0, y: 0, swirl: false };
    },

    // Faz um valor circular dentro de um intervalo, útil para reposicionamentos.
    wrap(value, min, max) {
      const size = max - min;
      return ((((value - min) % size) + size) % size) + min;
    },
  };

  // ── src/climates/rain.js ──
  const rainMethods = {
    // Gera uma gota de chuva comum ou de tempestade.
    makeRainDrop(storm = false) {
      const startVy = storm ? Utils.rand(10, 17) : Utils.rand(6, 11);

      return {
        type: "rain",
        x: Utils.rand(-this.width * 0.2, this.width * 1.2),
        y: Utils.rand(-this.height * 0.75, -12),
        baseVx: Utils.rand(-0.55, 0.55),
        startVy,
        vy: startVy,
        gravity: storm ? Utils.rand(0.48, 0.74) : Utils.rand(0.28, 0.46),
        baseLen: storm ? Utils.rand(17, 24) : Utils.rand(11, 17),
        maxLen: storm ? Utils.rand(46, 68) : Utils.rand(28, 42),
        w: storm ? Utils.rand(1.15, 2.2) : Utils.rand(0.72, 1.35),
        alpha: storm ? Utils.rand(0.48, 0.88) : Utils.rand(0.28, 0.58),
      };
    },

    createRainSplash(x, y, horizontalSpeed, storm) {
      const count = storm ? 5 : 3;

      for (let i = 0; i < count; i++) {
        if (this.state.splashes.length > this.MAX_SPLASHES)
          this.state.splashes.shift();

        const side = i % 2 === 0 ? 1 : -1;
        const spread = Utils.rand(1.1, storm ? 3.8 : 2.4);

        this.state.splashes.push({
          x: x + Utils.rand(-2, 2),
          y: y - Utils.rand(1, 4),
          vx: horizontalSpeed * 0.08 + side * spread,
          vy: -Utils.rand(1.4, storm ? 4.4 : 3.0),
          len: Utils.rand(2.5, storm ? 7 : 4.8),
          life: storm ? Utils.rand(16, 25) : Utils.rand(12, 20),
          maxLife: storm ? 25 : 20,
          alpha: storm ? Utils.rand(0.32, 0.68) : Utils.rand(0.22, 0.5),
        });
      }
    },

    drawRainSplashes(dt) {
      const ctx = this.ctx;

      for (let i = this.state.splashes.length - 1; i >= 0; i--) {
        const splash = this.state.splashes[i];

        splash.life -= dt;
        splash.vy += 0.22 * dt;
        splash.x += splash.vx * dt;
        splash.y += splash.vy * dt;

        const alpha =
          Utils.clamp(splash.life / splash.maxLife, 0, 1) * splash.alpha;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(205, 235, 255, 0.92)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(splash.x, splash.y);
        ctx.lineTo(
          splash.x - splash.vx * 0.8,
          splash.y - splash.vy * 0.45 - splash.len,
        );
        ctx.stroke();
        ctx.restore();

        if (splash.life <= 0 || splash.y > this.height + 10) {
          this.state.splashes.splice(i, 1);
        }
      }
    },

    // Rain está preservado: gota acelera, estica e respinga no impacto.
    drawRain(p, dt) {
      const ctx = this.ctx;
      const wind = this.getActiveWindVector();
      const storm = this.state.climate === "storm";
      const windFactor = storm ? 1.35 : 0.82;
      const calm = Utils.clamp(this.state.windPower / 15, 0, 1);
      const horizontalSpeed = p.baseVx * calm + wind.x * windFactor;

      p.vy += p.gravity * dt;
      p.x += horizontalSpeed * dt;
      p.y += (p.vy + wind.y * 0.06) * dt;

      const stretch = Utils.clamp((p.vy - p.startVy) / (storm ? 18 : 13), 0, 1);
      const len = p.baseLen + (p.maxLen - p.baseLen) * stretch;
      const tailX = horizontalSpeed * (storm ? 2.0 : 1.55);

      const groundY = this.height - 13;
      if (p.y >= groundY || p.x > this.width + 150 || p.x < -150) {
        if (p.y >= groundY)
          this.createRainSplash(p.x, groundY, horizontalSpeed, storm);
        Object.assign(p, this.makeRainDrop(storm));
        return;
      }

      const dropGrad = ctx.createLinearGradient(p.x, p.y - len, p.x, p.y);
      dropGrad.addColorStop(0, `rgba(190, 225, 255, ${p.alpha * 0.18})`);
      dropGrad.addColorStop(0.4, `rgba(190, 225, 255, ${p.alpha})`);
      dropGrad.addColorStop(1, `rgba(225, 244, 255, ${p.alpha * 0.9})`);

      ctx.beginPath();
      ctx.strokeStyle = dropGrad;
      ctx.lineWidth = p.w;
      ctx.lineCap = "round";
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - tailX, p.y - len);
      ctx.stroke();
    },

    drawStormMist(time) {
      if (this.state.climate !== "storm") return;

      const ctx = this.ctx;
      const power = this.state.intensity / 100;

      ctx.save();
      ctx.globalAlpha = 0.035 + power * 0.12;

      for (let i = 0; i < 7; i++) {
        const drift = 0.004 + (this.state.windPower / 100) * 0.03;
        const x = ((time * drift * (i + 1) + i * 260) % (this.width + 420)) - 210;
        const y = 75 + Math.sin(time * 0.0012 + i) * 30;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, 260);
        grad.addColorStop(0, "rgba(220,235,255,0.48)");
        grad.addColorStop(1, "rgba(220,235,255,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, 260, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    },

    // Monta o caminho ramificado do raio e dispara o flash externo, se existir.
    createLightning() {
      const rare = Utils.chance(this.RARE_STORM_LIGHTNING_CHANCE);
      const rareColor = rare ? Utils.pick(["red", "violet"]) : null;
      const startX = Utils.rand(this.width * 0.12, this.width * 0.88);
      const endY = this.height + Utils.rand(20, 160);
      const segments = [];
      let x = startX;
      let y = 0;

      while (y < endY) {
        const nextX = Utils.clamp(x + Utils.rand(-42, 42), -60, this.width + 60);
        const nextY = Math.min(endY, y + Utils.rand(34, 76));
        segments.push({ x1: x, y1: y, x2: nextX, y2: nextY });

        if (Utils.chance(0.22) && nextY < this.height * 0.9) {
          segments.push({
            x1: nextX,
            y1: nextY,
            x2: nextX + Utils.rand(-120, 120),
            y2: nextY + Utils.rand(32, 120),
          });
        }

        x = nextX;
        y = nextY;
      }

      const palette =
        rareColor === "red"
          ? {
              glow: "rgba(255, 40, 80, 0.98)",
              outer: "rgba(255, 60, 96, ALPHA)",
              inner: "rgba(255, 215, 225, ALPHA)",
              flash: "rgba(255, 48, 96, 0.84)",
            }
          : rareColor === "violet"
            ? {
                glow: "rgba(190, 88, 255, 0.98)",
                outer: "rgba(190, 88, 255, ALPHA)",
                inner: "rgba(245, 220, 255, ALPHA)",
                flash: "rgba(177, 92, 255, 0.82)",
              }
            : {
                glow: "rgba(190, 225, 255, 0.95)",
                outer: "rgba(220, 245, 255, ALPHA)",
                inner: "rgba(255, 255, 255, ALPHA)",
                flash: "rgba(220, 238, 255, 0.95)",
              };

      this.state.bolts.push({
        life: rare ? 19 : 14,
        maxLife: rare ? 19 : 14,
        segments,
        palette,
        rare,
      });

      if (this.onFlash) {
        this.onFlash({
          color: palette.flash,
          opacity: rare ? 0.94 : 0.68,
          duration: rare ? 450 : 360,
        });
      }
    },

    // Controla chance, duração e desenho dos raios durante tempestades.
    updateLightning(dt) {
      if (this.state.climate !== "storm") {
        this.state.bolts = [];
        return;
      }

      const ctx = this.ctx;
      const power = this.state.intensity / 100;
      this.state.lightningCooldown -= dt;

      const lightningChance = Math.pow(power, 3.25) * 0.033;
      if (
        power > 0.055 &&
        this.state.lightningCooldown <= 0 &&
        Utils.chance(lightningChance)
      ) {
        this.createLightning();
        this.state.lightningCooldown = Utils.rand(
          Utils.lerp(260, 20, power),
          Utils.lerp(520, 72, power),
        );
      }

      for (let i = this.state.bolts.length - 1; i >= 0; i--) {
        const bolt = this.state.bolts[i];
        bolt.life -= dt;

        const alpha = Utils.clamp(bolt.life / bolt.maxLife, 0, 1);
        const outer = bolt.palette.outer.replace("ALPHA", alpha);
        const inner = bolt.palette.inner.replace("ALPHA", alpha);

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowBlur = bolt.rare ? 34 : 24;
        ctx.shadowColor = bolt.palette.glow;
        ctx.strokeStyle = outer;
        ctx.lineWidth = bolt.rare ? 4.4 : 3.4;
        ctx.beginPath();
        for (const s of bolt.segments) {
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
        }
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = inner;
        ctx.lineWidth = bolt.rare ? 1.5 : 1.15;
        ctx.beginPath();
        for (const s of bolt.segments) {
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
        }
        ctx.stroke();
        ctx.restore();

        if (bolt.life <= 0) this.state.bolts.splice(i, 1);
      }
    },
  };

  // ── src/climates/snow.js ──
  const snowMethods = {
    // Gera um floco com variações de tamanho, rotação e profundidade.
    makeSnowFlake() {
      const depth = Utils.rand(0.58, 1.26);

      return {
        type: "snow",
        x: Utils.rand(-90, this.width + 90),
        y: Utils.rand(-this.height * 0.85, -16),
        vx: Utils.rand(-0.5, 0.5) * depth,
        vy: Utils.rand(0.76, 1.95) * depth + this.state.intensity * 0.004,
        r: Utils.rand(2.4, 6.4) * depth,
        alpha: Utils.rand(0.5, 0.95),
        phase: Utils.rand(0, Math.PI * 2),
        wave: Utils.rand(0.8, 3.4) * depth,
        jitter: Utils.rand(0.45, 2.1),
        seed: Utils.rand(0, 1000),
        depth,
        rot: Utils.rand(0, Math.PI * 2),
        rotSpeed: Utils.rand(-0.018, 0.018),
      };
    },

    makeBlizzardFlake() {
      const flake = this.makeSnowFlake();
      const direction = this.getHorizontalDirection();
      flake.blizzard = true;
      flake.r *= 0.72;
      flake.vy *= 1.25;
      flake.x =
        direction > 0
          ? Utils.rand(-this.width * 0.6, this.width)
          : Utils.rand(0, this.width * 1.6);
      return flake;
    },

    getMaxSnowHeight() {
      return Math.min(56, this.height * 0.14);
    },

    isInsideSnowAccumulationArea(x) {
      return (
        x > this.SNOW_EDGE_PADDING && x < this.width - this.SNOW_EDGE_PADDING
      );
    },

    getEdgeFade(x) {
      if (!this.isInsideSnowAccumulationArea(x)) return 0;

      const left = x - this.SNOW_EDGE_PADDING;
      const right = this.width - this.SNOW_EDGE_PADDING - x;
      return Utils.clamp(Math.min(left, right) / 90, 0, 1);
    },

    getSmoothedSnowHeight(index) {
      const cols = this.state.snowColumns;
      const a = cols[index - 2]?.h || 0;
      const b = cols[index - 1]?.h || 0;
      const c = cols[index]?.h || 0;
      const d = cols[index + 1]?.h || 0;
      const e = cols[index + 2]?.h || 0;

      return (a + b * 2 + c * 3 + d * 2 + e) / 9;
    },

    drawSnowFlakeShape(p) {
      const ctx = this.ctx;

      if (p.r < 3.6 || p.depth < 0.74) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = "rgba(248, 253, 255, 0.95)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.1, p.r * 0.48), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
      ctx.lineWidth = Math.max(0.62, p.r * 0.11);

      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const r1 = p.r;
        const r2 = p.r * 0.54;
        const bx = Math.cos(a) * r2;
        const by = Math.sin(a) * r2;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(
          bx + Math.cos(a + Math.PI * 0.72) * p.r * 0.24,
          by + Math.sin(a + Math.PI * 0.72) * p.r * 0.24,
        );
        ctx.moveTo(bx, by);
        ctx.lineTo(
          bx + Math.cos(a - Math.PI * 0.72) * p.r * 0.24,
          by + Math.sin(a - Math.PI * 0.72) * p.r * 0.24,
        );
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(255,255,255,0.98)";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.72, p.r * 0.14), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    // Atualiza e desenha um floco, acumulando neve quando toca o chão.
    drawSnow(p, dt) {
      const speedBoost = 0.7 + (this.state.windPower / 100) * 1.45;

      p.phase += (0.02 + p.depth * 0.012) * dt * speedBoost;
      p.rot += p.rotSpeed * dt * speedBoost;

      const turbulence =
        Math.sin(p.phase * 1.18 + p.seed) * p.wave * 0.24 +
        Math.sin(p.phase * 2.7 + p.y * 0.012) * p.jitter * 0.18;
      const whiteoutPush = Math.sin(this.elapsed * 0.00055 + p.seed) * 0.34;

      let blizzardPush = 0;
      if (p.blizzard) {
        const wind = Utils.getWindVector(this.state.windDirection, this.state.windPower);
        const gust = 1 + Math.sin(this.elapsed * 0.0011 + p.seed * 0.01) * 0.35;
        blizzardPush = wind.x * 1.25 * p.depth * gust;
      }

      p.x += (p.vx + turbulence + whiteoutPush + blizzardPush) * dt;
      p.y += (p.vy * speedBoost + Math.cos(p.phase * 1.35) * 0.15) * dt;

      const columnIndex = Utils.clamp(
        Math.floor(p.x / this.SNOW_COL_W),
        0,
        this.state.snowColumns.length - 1,
      );

      const canPile = this.isSnowy() && this.isInsideSnowAccumulationArea(p.x);
      const snowHeight = canPile ? this.state.snowColumns[columnIndex].h : 0;
      const floorY = this.height - snowHeight;

      if (p.y + p.r >= floorY) {
        if (canPile) {
          const add = p.r * 0.18 * this.getEdgeFade(p.x);
          this.state.snowColumns[columnIndex].h = Utils.clamp(
            this.state.snowColumns[columnIndex].h + add,
            0,
            this.getMaxSnowHeight(),
          );
          this.state.snowColumns[columnIndex].meltDelay = Utils.rand(210, 470);
        }

        Object.assign(p, this.makeParticle());
        return;
      }

      if (p.x > this.width + 120 || p.x < -120 || p.y > this.height + 90) {
        Object.assign(p, this.makeParticle());
        return;
      }

      if (p.blizzard && Math.abs(blizzardPush) > 2) {
        // Rastro curto mostrando a velocidade da nevasca.
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = p.alpha * 0.35;
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = Math.max(0.6, p.r * 0.35);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - blizzardPush * 2.2, p.y - p.vy * 1.5);
        ctx.stroke();
        ctx.restore();
      }

      this.drawSnowFlakeShape(p);
    },

    drawSnowAccumulation(dt) {
      if (!this.isSnowy()) return;

      const ctx = this.ctx;
      ctx.save();
      ctx.shadowColor = "rgba(255, 255, 255, 0.34)";
      ctx.shadowBlur = 16;

      ctx.beginPath();
      ctx.moveTo(0, this.height);

      for (let i = 0; i < this.state.snowColumns.length; i++) {
        const x = i * this.SNOW_COL_W;
        const h = this.getSmoothedSnowHeight(i) * this.getEdgeFade(x);
        const soft = Math.sin(i * 0.42) * 1.05;
        ctx.lineTo(x, this.height - h - soft);
      }

      ctx.lineTo(this.width, this.height);
      ctx.closePath();

      const snowGrad = ctx.createLinearGradient(
        0,
        this.height - 92,
        0,
        this.height,
      );
      snowGrad.addColorStop(0, "rgba(255,255,255,1)");
      snowGrad.addColorStop(0.52, "rgba(232,247,255,0.99)");
      snowGrad.addColorStop(1, "rgba(184,219,235,0.98)");

      ctx.fillStyle = snowGrad;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < this.state.snowColumns.length; i++) {
        const x = i * this.SNOW_COL_W;
        const h = this.getSmoothedSnowHeight(i) * this.getEdgeFade(x);
        const soft = Math.sin(i * 0.42) * 1.05;
        if (i === 0) ctx.moveTo(x, this.height - h - soft);
        else ctx.lineTo(x, this.height - h - soft);
      }
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.48)";
      for (let i = 4; i < this.state.snowColumns.length; i += 8) {
        const x = i * this.SNOW_COL_W;
        const h = this.getSmoothedSnowHeight(i) * this.getEdgeFade(x);

        if (h > 5) {
          const r = 0.95 + (this.state.snowColumns[i].sparkleSeed % 9) * 0.12;
          ctx.beginPath();
          ctx.arc(x, this.height - h - 1.8, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      for (const col of this.state.snowColumns) {
        col.meltDelay -= dt;
        if (col.meltDelay <= 0) {
          col.h = Math.max(0, col.h - 0.035 * dt);
        }
      }
    },

    clearSnowSlowly(dt) {
      if (this.isSnowy()) return;

      let hasSnow = false;
      for (const col of this.state.snowColumns) {
        if (col.h > 0) {
          col.h = Math.max(0, col.h - 0.18 * dt);
          hasSnow = true;
        }
      }

      if (!hasSnow) return;

      const ctx = this.ctx;
      ctx.beginPath();
      ctx.moveTo(0, this.height);

      for (let i = 0; i < this.state.snowColumns.length; i++) {
        const x = i * this.SNOW_COL_W;
        const h = this.getSmoothedSnowHeight(i) * this.getEdgeFade(x);
        ctx.lineTo(x, this.height - h);
      }

      ctx.lineTo(this.width, this.height);
      ctx.closePath();
      ctx.fillStyle = "rgba(240, 250, 255, 0.78)";
      ctx.fill();
    },

    drawSnowAtmosphere(time) {
      if (this.state.climate !== "snow") return;

      const ctx = this.ctx;
      ctx.save();

      const haze = ctx.createLinearGradient(0, 0, 0, this.height);
      haze.addColorStop(0, "rgba(115, 143, 160, 0.10)");
      haze.addColorStop(0.5, "rgba(190, 212, 223, 0.07)");
      haze.addColorStop(1, "rgba(235, 247, 251, 0.15)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.globalAlpha = 0.08 + this.state.intensity * 0.00055;
      for (let i = 0; i < 3; i++) {
        const x = ((time * 0.006 * (i + 1) + i * 380) % (this.width + 760)) - 380;
        const y =
          this.height * (0.22 + i * 0.2) + Math.sin(time * 0.0012 + i) * 18;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, 260);
        grad.addColorStop(0, "rgba(210, 232, 242, 0.28)");
        grad.addColorStop(0.52, "rgba(173, 203, 219, 0.10)");
        grad.addColorStop(1, "rgba(210, 232, 242, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(x, y, 350, 82, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    },

    drawBlizzardAtmosphere(time) {
      if (this.state.climate !== "blizzard") return;
      const ctx = this.ctx;
      const power = this.state.intensity / 100;
      const gust = 0.5 + Math.sin(time * 0.0011) * 0.3 + Math.sin(time * 0.0037) * 0.2;
      const direction = this.getHorizontalDirection();

      ctx.save();
      const white = ctx.createLinearGradient(0, 0, 0, this.height);
      white.addColorStop(0, `rgba(200, 215, 228, ${0.08 + power * 0.08 * gust})`);
      white.addColorStop(1, `rgba(236, 244, 250, ${0.18 + power * 0.22 * gust})`);
      ctx.fillStyle = white;
      ctx.fillRect(0, 0, this.width, this.height);

      // Rajadas de neve: faixas horizontais rápidas.
      ctx.globalAlpha = 0.1 + power * 0.18;
      ctx.strokeStyle = "rgba(245, 250, 255, 0.8)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const y = 40 + i * 58 + Math.sin(time * 0.004 + i) * 22;
        const travel = (time * (0.35 + power * 0.4) + i * 190) % (this.width + 600);
        const start = direction > 0 ? travel - 600 : this.width - travel + 600;
        ctx.beginPath();
        ctx.moveTo(start, y);
        ctx.bezierCurveTo(start + direction * 180, y - 18, start + direction * 360, y + 20, start + direction * 560, y);
        ctx.stroke();
      }
      ctx.restore();
    },
  };

  // ── src/climates/breeze.js ──
  const breezeMethods = {
    // Partículas compartilhadas por Autumn e Petals; o desenho muda pelo tipo.
    makeBreezeParticle(kind) {
      const autumnColors = [
        "#7c2d12",
        "#9a3412",
        "#b45309",
        "#c2410c",
        "#d97706",
        "#ea580c",
        "#f97316",
        "#f59e0b",
        "#facc15",
        "#854d0e",
        "#991b1b",
        "#b91c1c",
        "#78350f",
        "#a16207",
        "#ca8a04",
      ];

      const petalColors = [
        "#fecdd3",
        "#f9a8d4",
        "#f0abfc",
        "#e9d5ff",
        "#fb7185",
        "#f43f5e",
        "#f472b6",
        "#ec4899",
        "#e11d48",
        "#be185d",
        "#9d174d",
        "#7e22ce",
        "#4f46e5",
        "#6366f1",
        "#3b82f6",
        "#facc15",
        "#f97316",
        "#f87171",
        "#ea580c",
        "#d97706",
      ];

      const isPetal = kind === "petal";

      return {
        type: kind,
        x: Utils.rand(-260, this.width * 0.24),
        y: isPetal
          ? Utils.rand(-this.height * 0.5, this.height * 0.45)
          : Utils.rand(-this.height * 0.12, this.height * 1.02),
        vx: isPetal ? Utils.rand(2.2, 6.2) : Utils.rand(2.35, 5.9),
        vy: isPetal ? Utils.rand(-0.3, 2.4) : Utils.rand(-0.28, 0.72),
        size: isPetal ? Utils.rand(7, 17) : Utils.rand(13, 25),
        rot: Utils.rand(0, Math.PI * 2),
        rotSpeed: isPetal ? Utils.rand(-0.13, 0.13) : Utils.rand(-0.11, 0.11),
        sway: isPetal ? Utils.rand(1.1, 2.8) : Utils.rand(1.2, 3.2),
        phase: Utils.rand(0, Math.PI * 2),
        wave: isPetal ? Utils.rand(2.2, 6.5) : Utils.rand(1.8, 4.8),
        alpha: isPetal ? Utils.rand(0.62, 0.96) : Utils.rand(0.72, 0.98),
        color: isPetal ? Utils.pick(petalColors) : Utils.pick(autumnColors),
      };
    },

    drawBreezeParticle(p, dt) {
      const isAutumn = p.type === "autumn";
      const gustPower = isAutumn ? 1.62 : 1.6;
      const swirl =
        Math.sin(p.phase * 2.1 + p.y * 0.006) * (isAutumn ? 5.4 : 6.8);

      p.phase += (isAutumn ? 0.043 : 0.045) * dt;
      p.rot += p.rotSpeed * dt;
      p.x += (p.vx * gustPower + swirl) * dt;

      if (isAutumn) {
        // Autumn deve ocupar a tela toda, mas com vendaval mais horizontal.
        p.y +=
          (p.vy +
            Math.sin(p.phase) * p.wave * 0.16 +
            Math.cos(p.phase * 0.72) * 0.22) *
          dt;
      } else {
        p.y += (p.vy + Math.sin(p.phase) * p.wave * 0.22) * dt;
      }

      if (
        p.y > this.height + 95 ||
        p.y < -230 ||
        p.x > this.width + 270 ||
        p.x < -270
      ) {
        Object.assign(p, this.makeBreezeParticle(p.type));
        p.x = Utils.rand(-260, -40);
        p.y =
          p.type === "petal"
            ? Utils.rand(-this.height * 0.18, this.height * 0.65)
            : Utils.rand(-this.height * 0.08, this.height * 1.02);
      }

      this.drawBreezeSprite(p);
    },

    // Desenhar folhas/pétalas com bezier + shadowBlur a cada frame derruba o FPS.
    // Cada combinação cor/tamanho vira um sprite pré-renderizado (com o brilho incluso),
    // e no loop só fazemos drawImage com rotação.
    getBreezeSprite(type, color, size) {
      const key = `${type}|${color}|${size}`;
      let sprite = this.spriteCache.get(key);
      if (sprite) return sprite;

      const pad = 18;
      const half = Math.ceil(size * 1.45 + pad);
      const px = half * 2;
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(px * this.dpr);
      canvas.height = Math.ceil(px * this.dpr);
      const spriteCtx = canvas.getContext("2d");
      spriteCtx.scale(this.dpr, this.dpr);

      // Reaproveita os desenhadores originais apontando para o contexto do sprite.
      const mainCtx = this.ctx;
      this.ctx = spriteCtx;
      const shape = { x: half, y: half, rot: 0, alpha: 1, size, color };
      if (type === "autumn") this.drawAutumnLeaf(shape);
      else this.drawPetalShape(shape);
      this.ctx = mainCtx;

      sprite = { canvas, half, size };
      this.spriteCache.set(key, sprite);
      return sprite;
    },

    drawBreezeSprite(p) {
      const ctx = this.ctx;
      const size = Math.round(p.size);
      const sprite = this.getBreezeSprite(p.type, p.color, size);
      const scale = p.size / size;
      const cos = Math.cos(p.rot) * scale * this.dpr;
      const sin = Math.sin(p.rot) * scale * this.dpr;

      ctx.setTransform(cos, sin, -sin, cos, p.x * this.dpr, p.y * this.dpr);
      ctx.globalAlpha = p.alpha;
      ctx.drawImage(sprite.canvas, -sprite.half, -sprite.half, sprite.half * 2, sprite.half * 2);
      ctx.globalAlpha = 1;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    },

    drawAutumnLeaf(p) {
      const ctx = this.ctx;
      const s = p.size;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.9);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 9;
      ctx.shadowColor = "rgba(251, 146, 60, 0.24)";

      ctx.beginPath();
      ctx.moveTo(0, s * 1.05);
      ctx.bezierCurveTo(
        -s * 0.28,
        s * 0.55,
        -s * 1.05,
        s * 0.48,
        -s * 0.75,
        s * 0.04,
      );
      ctx.bezierCurveTo(
        -s * 1.23,
        -s * 0.12,
        -s * 0.82,
        -s * 0.48,
        -s * 0.48,
        -s * 0.4,
      );
      ctx.bezierCurveTo(
        -s * 0.76,
        -s * 0.92,
        -s * 0.28,
        -s * 0.97,
        -s * 0.12,
        -s * 0.66,
      );
      ctx.bezierCurveTo(
        -s * 0.02,
        -s * 1.25,
        s * 0.02,
        -s * 1.25,
        s * 0.12,
        -s * 0.66,
      );
      ctx.bezierCurveTo(
        s * 0.28,
        -s * 0.97,
        s * 0.76,
        -s * 0.92,
        s * 0.48,
        -s * 0.4,
      );
      ctx.bezierCurveTo(
        s * 0.82,
        -s * 0.48,
        s * 1.23,
        -s * 0.12,
        s * 0.75,
        s * 0.04,
      );
      ctx.bezierCurveTo(s * 1.05, s * 0.48, s * 0.28, s * 0.55, 0, s * 1.05);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 237, 213, 0.58)";
      ctx.lineWidth = Math.max(0.8, s * 0.055);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, s * 0.9);
      ctx.lineTo(0, -s * 0.72);
      ctx.stroke();

      ctx.lineWidth = Math.max(0.6, s * 0.035);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.25);
        ctx.lineTo(side * s * 0.52, -s * 0.42);
        ctx.moveTo(0, s * 0.04);
        ctx.lineTo(side * s * 0.62, s * 0.02);
        ctx.moveTo(0, s * 0.32);
        ctx.lineTo(side * s * 0.42, s * 0.42);
        ctx.stroke();
      }

      ctx.strokeStyle = "rgba(91, 33, 18, 0.55)";
      ctx.lineWidth = Math.max(1, s * 0.08);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.85);
      ctx.lineTo(0, s * 1.35);
      ctx.stroke();
      ctx.restore();
    },

    drawPetalShape(p) {
      const ctx = this.ctx;
      const s = p.size;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(0.76, 1.25);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 14;
      ctx.shadowColor = "rgba(244, 114, 182, 0.45)";

      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.92, -s * 0.46, s * 0.72, s * 0.72, 0, s);
      ctx.bezierCurveTo(-s * 0.72, s * 0.72, -s * 0.92, -s * 0.46, 0, -s);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,255,255,0.38)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.6);
      ctx.quadraticCurveTo(s * 0.18, 0, 0, s * 0.72);
      ctx.stroke();
      ctx.restore();
    },

    drawBreezeAtmosphere(time) {
      if (this.state.climate !== "petals" && this.state.climate !== "autumn")
        return;

      const ctx = this.ctx;
      const isPetals = this.state.climate === "petals";
      const grad = ctx.createLinearGradient(0, 0, this.width, this.height);

      if (isPetals) {
        grad.addColorStop(0, "rgba(76, 29, 149, 0.18)");
        grad.addColorStop(0.48, "rgba(190, 24, 93, 0.13)");
        grad.addColorStop(1, "rgba(251, 207, 232, 0.15)");
      } else {
        grad.addColorStop(0, "rgba(120, 53, 15, 0.15)");
        grad.addColorStop(0.48, "rgba(217, 119, 6, 0.10)");
        grad.addColorStop(1, "rgba(254, 215, 170, 0.13)");
      }

      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = isPetals ? 0.2 : 0.16;
      ctx.strokeStyle = isPetals
        ? "rgba(255, 228, 230, 0.75)"
        : "rgba(255, 237, 213, 0.66)";
      ctx.lineWidth = 1.2;

      const windSpeed = 0.08 + (this.state.windPower / 100) * 0.11;

      for (let i = 0; i < 13; i++) {
        const baseY = 70 + i * 62 + Math.sin(time * 0.012 + i) * 26;
        const start = ((time * windSpeed + i * 145) % (this.width + 420)) - 420;
        ctx.beginPath();
        ctx.moveTo(start, baseY);
        ctx.bezierCurveTo(
          start + 130,
          baseY - 55,
          start + 260,
          baseY + 48,
          start + 460,
          baseY - 8,
        );
        ctx.stroke();
      }

      ctx.restore();
    },
  };

  // ── src/climates/daily.js ──
  const dailyMethods = {
    // Define como o "sunny" escolhe entre sol e noite estrelada.
    // "auto" usa o relógio do dispositivo (noite entre 18h e 6h).
    setTimeOfDay(mode) {
      if (["auto", "day", "night"].includes(mode)) this.state.timeMode = mode;
    },

    isNight() {
      if (this.state.timeMode === "night") return true;
      if (this.state.timeMode === "day") return false;
      const hour = new Date().getHours();
      return hour < this.NIGHT_END_HOUR || hour >= this.NIGHT_START_HOUR;
    },

    getTimeOfDay() {
      return this.isNight() ? "night" : "day";
    },

    // Climas que usam céu noturno com estrelas e lua.
    usesNightSky() {
      const c = this.state.climate;
      return c === "aurora" || c === "meteors" || (c === "sunny" && this.isNight());
    },

    isSnowy() {
      return this.state.climate === "snow" || this.state.climate === "blizzard";
    },

    // Cria pequenos pontos de luz para reforçar o clima ensolarado.
    makeSunMote() {
      return {
        type: "mote",
        x: Utils.rand(0, this.width),
        y: Utils.rand(0, this.height),
        r: Utils.rand(0.8, 2.4),
        vx: Utils.rand(-0.2, 0.45),
        vy: Utils.rand(-0.25, 0.1),
        alpha: Utils.rand(0.18, 0.55),
        phase: Utils.rand(0, Math.PI * 2),
      };
    },

    drawSunMote(p, dt) {
      const ctx = this.ctx;

      p.phase += 0.015 * dt;
      p.x += (p.vx + Math.sin(p.phase) * 0.12) * dt;
      p.y += (p.vy + Math.cos(p.phase) * 0.08) * dt;

      if (p.x < -20) p.x = this.width + 20;
      if (p.x > this.width + 20) p.x = -20;
      if (p.y < -20) p.y = this.height + 20;
      if (p.y > this.height + 20) p.y = -20;

      // À noite os pontos de luz viram um pó prateado bem discreto.
      const tint = this.isNight() ? "190, 210, 255" : "255, 246, 196";
      const alpha = this.isNight() ? p.alpha * 0.45 : p.alpha;
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
      glow.addColorStop(0, `rgba(${tint}, ${alpha})`);
      glow.addColorStop(1, `rgba(${tint}, 0)`);

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 6, 0, Math.PI * 2);
      ctx.fill();
    },

    drawSunnyAtmosphere(time) {
      if (this.state.climate !== "sunny" || this.isNight()) return;

      const ctx = this.ctx;
      const sunX = this.width * 0.74;
      const sunY = this.height * 0.18;
      const sunR = Math.min(this.width, this.height) * 0.092;
      const intensity = this.state.intensity / 100;
      const pulse = 1 + Math.sin(time * 0.002) * 0.035;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const skyGlow = ctx.createRadialGradient(
        sunX,
        sunY,
        0,
        sunX,
        sunY,
        Math.max(this.width, this.height) * 0.72,
      );
      skyGlow.addColorStop(0, `rgba(255, 246, 196, ${0.3 + intensity * 0.18})`);
      skyGlow.addColorStop(
        0.36,
        `rgba(251, 191, 36, ${0.08 + intensity * 0.06})`,
      );
      skyGlow.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = skyGlow;
      ctx.fillRect(0, 0, this.width, this.height);

      // Aura suave ao redor do sol, parecida com brilho de lente sem criar feixe forte.
      const sunGlow = ctx.createRadialGradient(
        sunX,
        sunY,
        0,
        sunX,
        sunY,
        sunR * 3.28,
      );
      sunGlow.addColorStop(0, "rgba(255, 255, 230, 1)");
      sunGlow.addColorStop(0.28, "rgba(255, 224, 102, 0.96)");
      sunGlow.addColorStop(0.58, "rgba(251, 191, 36, 0.36)");
      sunGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 3.28, 0, Math.PI * 2);
      ctx.fill();

      // Traços finos ao redor do sol.
      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(Math.sin(time * 0.0008) * 0.035);
      ctx.strokeStyle = `rgba(255, 238, 140, ${0.3 + intensity * 0.18})`;
      ctx.lineWidth = 1.55;
      ctx.lineCap = "round";

      const rayCount = 28;
      for (let i = 0; i < rayCount; i++) {
        const angle = (i * Math.PI * 2) / rayCount;
        const inner = sunR * (1.22 + (i % 2) * 0.08);
        const outer = sunR * (2.15 + (i % 3) * 0.22) * pulse;

        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
        ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = "rgba(255, 247, 205, 0.98)";
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 0.94, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    },

    createStars() {
      const count = Math.floor(((this.width * this.height) / 4200) * (this.quality || 1));
      this.state.stars = Array.from({ length: count }, () => {
        const big = Utils.chance(0.07);
        return {
          x: Utils.rand(0, this.width),
          // Mais estrelas no alto do céu.
          y: Math.pow(Math.random(), 1.6) * this.height * 0.86,
          r: big ? Utils.rand(1.3, 2.1) : Utils.rand(0.35, 1.15),
          alpha: Utils.rand(0.35, 1),
          speed: Utils.rand(0.0008, 0.0034),
          phase: Utils.rand(0, Math.PI * 2),
          big,
          tint: Utils.pick(["255,255,255", "220,232,255", "255,240,214", "205,220,255"]),
        };
      });
    },

    drawNightSky(time) {
      if (!this.usesNightSky()) return;

      const ctx = this.ctx;
      ctx.save();

      for (const s of this.state.stars) {
        const twinkle = 0.55 + Math.sin(time * s.speed + s.phase) * 0.45;
        ctx.globalAlpha = s.alpha * twinkle;
        ctx.fillStyle = `rgb(${s.tint})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();

        // Estrelas maiores ganham um pequeno brilho em cruz.
        if (s.big && twinkle > 0.7) {
          ctx.strokeStyle = `rgba(${s.tint}, ${0.4 * twinkle})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(s.x - s.r * 4, s.y);
          ctx.lineTo(s.x + s.r * 4, s.y);
          ctx.moveTo(s.x, s.y - s.r * 4);
          ctx.lineTo(s.x, s.y + s.r * 4);
          ctx.stroke();
        }
      }
      ctx.restore();

      if (this.state.climate !== "aurora") this.drawMoon(time);
      if (this.state.climate !== "meteors") this.updateShootingStars();
    },

    drawMoon(time) {
      const ctx = this.ctx;
      const moonX = this.width * 0.76;
      const moonY = this.height * 0.17;
      const moonR = Math.min(this.width, this.height) * 0.058;
      const pulse = 1 + Math.sin(time * 0.0012) * 0.03;

      ctx.save();
      const aura = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, moonR * 5 * pulse);
      aura.addColorStop(0, "rgba(220, 232, 255, 0.34)");
      aura.addColorStop(0.4, "rgba(170, 195, 255, 0.10)");
      aura.addColorStop(1, "rgba(170, 195, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR * 5 * pulse, 0, Math.PI * 2);
      ctx.fill();

      const body = ctx.createRadialGradient(moonX - moonR * 0.3, moonY - moonR * 0.3, 0, moonX, moonY, moonR);
      body.addColorStop(0, "rgba(255, 253, 240, 1)");
      body.addColorStop(1, "rgba(214, 222, 236, 1)");
      ctx.fillStyle = body;
      ctx.shadowColor = "rgba(220, 232, 255, 0.8)";
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Crateras suaves.
      ctx.fillStyle = "rgba(160, 172, 196, 0.32)";
      for (const [dx, dy, r] of [[-0.32, -0.18, 0.2], [0.28, 0.12, 0.14], [-0.05, 0.4, 0.11], [0.35, -0.38, 0.08]]) {
        ctx.beginPath();
        ctx.arc(moonX + dx * moonR, moonY + dy * moonR, r * moonR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    // Estrelas cadentes ocasionais no céu noturno comum.
    updateShootingStars() {
      // No ciclo diário a estrela cadente é rara (~1 a cada 30–60s); na aurora é um pouco mais comum.
      const chance =
        this.state.climate === "sunny"
          ? 0.0003 + this.state.intensity * 0.000003
          : 0.0025 + this.state.intensity * 0.00003;
      if (Utils.chance(chance)) {
        this.state.shootingStars.push(this.makeMeteor(true));
      }

      for (let i = this.state.shootingStars.length - 1; i >= 0; i--) {
        const m = this.state.shootingStars[i];
        if (this.drawMeteorTrail(m, 1)) this.state.shootingStars.splice(i, 1);
      }
    },
  };

  // ── src/climates/sandstorm.js ──
  const sandstormMethods = {
    // Cria partículas alongadas de areia seguindo a direção do vento.
    makeSandGrain() {
      const direction = this.getHorizontalDirection();
      const y = Utils.rand(this.height * 0.06, this.height * 0.96);
      const depth = Utils.rand(0.55, 1.35);

      return {
        type: "sand",
        x:
          direction > 0
            ? Utils.rand(-260, this.width * 0.18)
            : Utils.rand(this.width * 0.82, this.width + 260),
        y,
        vx: direction * Utils.rand(5.8, 13.2) * depth,
        vy: Utils.rand(-0.18, 0.62) * depth,
        len: Utils.rand(18, 74) * depth,
        alpha: Utils.rand(0.1, 0.42),
        w: Utils.rand(0.7, 1.8) * depth,
        phase: Utils.rand(0, Math.PI * 2),
        depth,
      };
    },

    drawSandGrain(p, dt) {
      const ctx = this.ctx;
      const wind = this.getActiveWindVector();
      const direction = this.getHorizontalDirection();
      const force = 0.35 + this.state.windPower / 70 + this.state.intensity / 220;

      p.phase += 0.018 * dt;
      p.x += (p.vx * force + wind.x * 0.45) * dt;
      p.y += (p.vy + Math.sin(p.phase + p.x * 0.004) * 0.38 + wind.y * 0.12) * dt;
      this.applyTornadoPull(p, dt);

      const offscreen = direction > 0 ? p.x > this.width + 260 : p.x < -260;
      if (offscreen || p.y < -70 || p.y > this.height + 80) {
        Object.assign(p, this.makeSandGrain());
        return;
      }

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(246, 205, 137, 0.88)";
      ctx.lineWidth = p.w;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - direction * p.len, p.y - Math.sin(p.phase) * 5);
      ctx.stroke();
      ctx.restore();
    },

    // Gera um arbusto rolante usado apenas na tempestade de areia.
    makeTumbleweed() {
      const direction = this.getHorizontalDirection();
      const radius = Utils.rand(15, 30);

      return {
        type: "tumbleweed",
        x: direction > 0 ? -radius - 40 : this.width + radius + 40,
        y: Utils.rand(this.height * 0.68, this.height - 68),
        r: radius,
        vx: direction * Utils.rand(2.6, 4.8),
        vy: Utils.rand(-0.18, 0.26),
        rot: Utils.rand(0, Math.PI * 2),
        rotSpeed: direction * Utils.rand(0.08, 0.18),
        life: Utils.rand(420, 820),
        seed: Utils.rand(0, 1000),
        groundY: 0,
        captured: false,
        airborne: false,
        cooldown: 0,
        alpha: 0.72,
      };
    },

    spawnTumbleweeds(dt) {
      if (this.state.climate !== "sandstorm") return;

      this.state.nextTumbleweed -= dt;
      const existing = this.state.particles.filter(
        (p) => p.type === "tumbleweed",
      ).length;

      if (this.state.nextTumbleweed <= 0 && existing < this.MAX_TUMBLEWEEDS) {
        this.state.particles.push(this.makeTumbleweed());
        this.state.nextTumbleweed =
          Utils.rand(90, 260) - this.state.intensity * 0.75;
      }
    },

    drawTumbleweed(p, dt) {
      const ctx = this.ctx;
      const direction = this.getHorizontalDirection();
      const force = 0.9 + this.state.windPower / 140 + this.state.intensity / 230;

      if (!p.groundY) {
        p.groundY = p.y;
        p.baseVx = p.vx;
      }
      p.life -= dt;
      p.cooldown = Math.max(0, p.cooldown - dt);

      if (p.captured) {
        this.updateCapturedTumbleweed(p, dt);
      } else if (p.airborne) {
        // Arremessada pelo tornado: cai com gravidade e quica no chão.
        p.vy += 0.2 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vx * 0.03 * dt;
        if (p.y >= p.groundY) {
          p.y = p.groundY;
          if (p.vy > 2.2) {
            p.vy *= -0.38;
            p.vx *= 0.75;
          } else {
            p.airborne = false;
            p.vy = Utils.rand(-0.18, 0.26);
          }
        }
      } else {
        // Rolando normal; recupera aos poucos a velocidade do vento.
        p.vx = Utils.lerp(p.vx, p.baseVx, 0.02 * dt);
        p.rot += p.rotSpeed * dt * force;
        p.x += p.vx * force * dt;
        p.y += (Math.sin(this.elapsed * 0.004 + p.seed) * 0.12) * dt;
        p.y = Utils.lerp(p.y, p.groundY, 0.05 * dt);
        this.tryCaptureTumbleweed(p);
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.strokeStyle = "rgba(91, 57, 27, 0.78)";
      ctx.lineWidth = Math.max(1.2, p.r * 0.07);
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const b = a + Math.sin(p.seed + i) * 0.72;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * p.r * 0.22, Math.sin(a) * p.r * 0.22);
        ctx.quadraticCurveTo(
          Math.cos(b) * p.r * 0.72,
          Math.sin(b) * p.r * 0.72,
          Math.cos(a + 0.42) * p.r,
          Math.sin(a + 0.42) * p.r,
        );
        ctx.stroke();
      }

      ctx.restore();

      const offscreen =
        p.x > this.width + p.r + 260 ||
        p.x < -p.r - 260 ||
        (!p.captured && !p.airborne &&
          (direction > 0 ? p.x > this.width + p.r + 120 : p.x < -p.r - 120));
      if ((p.life <= 0 && !p.captured && !p.airborne) || offscreen) {
        Object.assign(p, this.makeSandGrain());
      }
    },

    // Atmosfera da Sandstorm sem redemoinhos: apenas poeira horizontal e véu de areia.
    drawSandstormAtmosphere(time) {
      if (this.state.climate !== "sandstorm") return;

      const ctx = this.ctx;
      const direction = this.getHorizontalDirection();
      const power = this.state.intensity / 100;

      ctx.save();
      const dusty = ctx.createLinearGradient(0, 0, 0, this.height);
      dusty.addColorStop(0, `rgba(179, 119, 54, ${0.1 + power * 0.08})`);
      dusty.addColorStop(0.42, `rgba(222, 166, 91, ${0.16 + power * 0.13})`);
      dusty.addColorStop(1, `rgba(122, 76, 35, ${0.22 + power * 0.18})`);
      ctx.fillStyle = dusty;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.globalAlpha = 0.16 + power * 0.16;
      ctx.strokeStyle = "rgba(255, 224, 159, 0.62)";
      ctx.lineWidth = 1.4;

      for (let i = 0; i < 16; i++) {
        const y = 55 + i * 45 + Math.sin(time * 0.006 + i) * 18;
        const start =
          direction > 0
            ? ((time * (0.12 + power * 0.12) + i * 120) % (this.width + 520)) -
              520
            : this.width -
              ((time * (0.12 + power * 0.12) + i * 120) % (this.width + 520)) +
              120;

        ctx.beginPath();
        ctx.moveTo(start, y);
        ctx.bezierCurveTo(
          start + direction * 160,
          y - 35,
          start + direction * 330,
          y + 42,
          start + direction * 560,
          y - 5,
        );
        ctx.stroke();
      }

      ctx.restore();
    },

    makeTornado() {
      const direction = this.getHorizontalDirection();
      const power = this.state.intensity / 100;
      return {
        x: direction > 0 ? -160 : this.width + 160,
        baseVx: direction * Utils.rand(0.7, 1.5),
        phase: Utils.rand(0, Math.PI * 2),
        strength: 0.6 + power * 0.6,
        topW: Utils.rand(170, 260) * (0.8 + power * 0.4),
        bottomW: Utils.rand(14, 26),
        alpha: 0,
        debris: Array.from({ length: 34 }, () => ({
          h: Math.random(),
          a: Utils.rand(0, Math.PI * 2),
          speed: Utils.rand(0.05, 0.12),
          size: Utils.rand(1.2, 3.6),
        })),
      };
    },

    updateTornado(dt, time) {
      if (this.state.climate !== "sandstorm") {
        this.state.tornado = null;
        return;
      }

      if (!this.state.tornado) {
        this.state.nextTornado -= dt * (0.5 + this.state.intensity / 100);
        if (this.state.nextTornado <= 0) this.state.tornado = this.makeTornado();
        return;
      }

      const t = this.state.tornado;
      const force = 0.8 + this.state.windPower / 120;
      t.phase += 0.05 * dt;
      t.x += (t.baseVx * force + Math.sin(t.phase * 0.35) * 0.9) * dt;
      t.alpha = Math.min(1, t.alpha + 0.01 * dt);

      const gone = t.baseVx > 0 ? t.x > this.width + 220 : t.x < -220;
      if (gone) {
        this.state.tornado = null;
        this.state.nextTornado = Utils.rand(500, 1100);
        return;
      }

      this.drawTornado(t, time);
    },

    // Posição horizontal do funil em uma altura normalizada (0 = chão, 1 = topo).
    getTornadoCenter(t, h) {
      return t.x + Math.sin(t.phase * 0.8 + h * 3.2) * 26 * h + h * h * 40 * Math.sign(t.baseVx);
    },

    drawTornado(t) {
      const ctx = this.ctx;
      const groundY = this.height - 40;
      const topY = -40;
      const layers = 40;

      ctx.save();
      ctx.globalAlpha = t.alpha * (0.55 + t.strength * 0.25);

      // Corpo do funil em elipses empilhadas.
      for (let i = 0; i <= layers; i++) {
        const h = i / layers;
        const y = Utils.lerp(groundY, topY, h);
        const w = Utils.lerp(t.bottomW, t.topW, Math.pow(h, 1.6));
        const cx = this.getTornadoCenter(t, h);
        const shade = 105 + Math.sin(h * 18 - t.phase * 3) * 22;
        const fade = h > 0.85 ? (1 - h) / 0.15 : 1;

        ctx.fillStyle = `rgba(${shade + 35}, ${shade}, ${shade - 50}, ${(0.2 + (1 - h) * 0.14) * fade})`;
        ctx.beginPath();
        ctx.ellipse(cx, y, w, w * 0.18 + 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Linhas de rotação.
      ctx.strokeStyle = "rgba(90, 58, 28, 0.22)";
      ctx.lineWidth = 2.2;
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        for (let i = 0; i <= layers; i++) {
          const h = i / layers;
          const y = Utils.lerp(groundY, topY, h);
          const w = Utils.lerp(t.bottomW, t.topW, Math.pow(h, 1.6));
          const x = this.getTornadoCenter(t, h) + Math.sin(t.phase * 2.4 + k * 0.7 + h * 9) * w;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Nuvem de poeira na base.
      const dust = ctx.createRadialGradient(t.x, groundY + 10, 0, t.x, groundY + 10, 120);
      dust.addColorStop(0, "rgba(150, 104, 58, 0.75)");
      dust.addColorStop(1, "rgba(190, 140, 80, 0)");
      ctx.fillStyle = dust;
      ctx.beginPath();
      ctx.ellipse(t.x, groundY + 10, 140, 50, 0, 0, Math.PI * 2);
      ctx.fill();

      // Detritos girando ao redor do funil.
      ctx.fillStyle = "rgba(92, 60, 30, 0.85)";
      for (const d of t.debris) {
        d.a += d.speed * (1 + t.strength);
        d.h += 0.002;
        if (d.h > 0.9) d.h = 0;
        const w = Utils.lerp(t.bottomW, t.topW, Math.pow(d.h, 1.6)) * 1.15;
        const y = Utils.lerp(groundY, topY, d.h) + Math.sin(d.a) * w * 0.18;
        const x = this.getTornadoCenter(t, d.h) + Math.cos(d.a) * w;
        ctx.fillRect(x, y, d.size, d.size);
      }
      ctx.restore();
    },

    // A bola de feno é sugada quando passa perto da base do funil.
    tryCaptureTumbleweed(p) {
      const t = this.state.tornado;
      if (!t || p.cooldown > 0 || t.alpha < 0.4) return;

      const base = this.getTornadoCenter(t, 0);
      const dx = p.x - base;
      const reach = 150 + t.strength * 60;

      if (Math.abs(dx) < reach) {
        // Puxão crescente antes de ser capturada.
        p.x -= dx * 0.04;
        p.rot += 0.2;
      }

      if (Math.abs(dx) < 40 + t.bottomW) {
        p.captured = true;
        p.orbitA = dx >= 0 ? 0 : Math.PI;
        p.orbitH = 0.02;
        p.releaseH = Utils.rand(0.35, 0.78);
      }
    },

    // Sobe girando em volta do funil e é arremessada para fora.
    updateCapturedTumbleweed(p, dt) {
      const t = this.state.tornado;
      if (!t) {
        this.releaseTumbleweed(p, null);
        return;
      }

      const groundY = this.height - 40;
      p.orbitA += (0.11 + t.strength * 0.06) * dt;
      p.orbitH += (0.0028 + t.strength * 0.0014) * dt;

      const w = Utils.lerp(t.bottomW, t.topW, Math.pow(p.orbitH, 1.6)) * 0.95 + p.r * 0.6;
      p.x = this.getTornadoCenter(t, p.orbitH) + Math.cos(p.orbitA) * w;
      p.y = Utils.lerp(groundY, -40, p.orbitH) + Math.sin(p.orbitA) * w * 0.18;
      p.rot += 0.32 * dt;

      // Atrás do funil fica mais apagada para dar profundidade.
      p.alpha = Math.sin(p.orbitA) < 0 ? 0.32 : 0.82;

      if (p.orbitH >= p.releaseH) this.releaseTumbleweed(p, t);
    },

    releaseTumbleweed(p, t) {
      const w = t ? Utils.lerp(t.bottomW, t.topW, Math.pow(p.orbitH, 1.6)) : 0;
      // Velocidade tangencial da órbita no momento da soltura.
      const tangent = -Math.sin(p.orbitA || 0);
      const spin = t ? (0.11 + t.strength * 0.06) * w : 4;
      p.captured = false;
      p.airborne = true;
      p.alpha = 0.72;
      p.vx = Utils.clamp(tangent * spin, -14, 14) + (t ? t.baseVx : 0);
      p.vy = -Utils.rand(1.5, 4.5);
      p.cooldown = 160;
    },

    // Puxa partículas próximas para dentro do funil.
    applyTornadoPull(p, dt) {
      const t = this.state.tornado;
      if (!t) return;
      const h = Utils.clamp((this.height - 40 - p.y) / this.height, 0, 1);
      const cx = this.getTornadoCenter(t, h);
      const dx = cx - p.x;
      const reach = 260 + h * 180;
      if (Math.abs(dx) > reach) return;

      const pull = (1 - Math.abs(dx) / reach) * t.strength * t.alpha;
      p.x += dx * 0.035 * pull * dt;
      p.y -= 2.6 * pull * dt;
    },
  };

  // ── src/climates/ashfall.js ──
  const ashfallMethods = {
    makeAshParticle() {
      const ember = Utils.chance(0.14);
      const depth = Utils.rand(0.55, 1.3);

      if (ember) {
        return {
          type: "ember",
          x: Utils.rand(-40, this.width + 40),
          y: Utils.rand(this.height * 0.85, this.height + 60),
          vx: Utils.rand(-0.5, 0.5),
          vy: -Utils.rand(0.6, 2.2) * depth,
          r: Utils.rand(0.9, 2.4) * depth,
          life: Utils.rand(160, 420),
          maxLife: 420,
          phase: Utils.rand(0, Math.PI * 2),
          hue: Utils.rand(14, 42),
        };
      }

      return {
        type: "ash",
        x: Utils.rand(-80, this.width + 80),
        y: Utils.rand(-this.height * 0.8, -10),
        vx: Utils.rand(-0.3, 0.3),
        vy: Utils.rand(0.35, 1.1) * depth,
        size: Utils.rand(1.6, 5.2) * depth,
        rot: Utils.rand(0, Math.PI * 2),
        rotSpeed: Utils.rand(-0.05, 0.05),
        phase: Utils.rand(0, Math.PI * 2),
        alpha: Utils.rand(0.35, 0.85),
        shade: Math.floor(Utils.rand(55, 140)),
        // Forma irregular fixa por partícula.
        points: Array.from({ length: 5 }, () => Utils.rand(0.55, 1.15)),
      };
    },

    drawAsh(p, dt) {
      const ctx = this.ctx;
      const wind = this.getActiveWindVector();
      p.phase += 0.02 * dt;
      p.rot += p.rotSpeed * dt;
      p.x += (p.vx + Math.sin(p.phase) * 0.45 + wind.x * 0.3) * dt;
      p.y += (p.vy + wind.y * 0.1) * dt;

      if (p.y > this.height + 20 || p.x < -150 || p.x > this.width + 150) {
        Object.assign(p, this.makeAshParticle());
        return;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = `rgb(${p.shade}, ${p.shade - 6}, ${p.shade - 10})`;
      ctx.beginPath();
      p.points.forEach((m, i) => {
        const a = (i / p.points.length) * Math.PI * 2;
        const x = Math.cos(a) * p.size * m;
        const y = Math.sin(a) * p.size * m * 0.7;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    drawEmber(p, dt) {
      const ctx = this.ctx;
      const wind = this.getActiveWindVector();
      p.life -= dt;
      p.phase += 0.08 * dt;
      p.x += (p.vx + Math.sin(p.phase) * 0.6 + wind.x * 0.25) * dt;
      p.y += p.vy * dt;

      if (p.life <= 0 || p.y < -20) {
        Object.assign(p, this.makeAshParticle());
        return;
      }

      const fade = Utils.clamp(p.life / 120, 0, 1);
      const flicker = 0.6 + Math.sin(p.phase * 2.3) * 0.4;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
      glow.addColorStop(0, `hsla(${p.hue}, 100%, 70%, ${fade * flicker})`);
      glow.addColorStop(0.35, `hsla(${p.hue}, 100%, 50%, ${fade * flicker * 0.45})`);
      glow.addColorStop(1, `hsla(${p.hue}, 100%, 45%, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    drawAshAtmosphere(time) {
      if (this.state.climate !== "ashfall") return;
      const ctx = this.ctx;
      const power = this.state.intensity / 100;
      const pulse = 0.85 + Math.sin(time * 0.0016) * 0.1 + Math.sin(time * 0.0051) * 0.05;

      ctx.save();
      const smoke = ctx.createLinearGradient(0, 0, 0, this.height);
      smoke.addColorStop(0, `rgba(30, 24, 24, ${0.25 + power * 0.25})`);
      smoke.addColorStop(0.55, `rgba(70, 40, 30, ${0.12 + power * 0.12})`);
      smoke.addColorStop(1, "rgba(120, 40, 10, 0.05)");
      ctx.fillStyle = smoke;
      ctx.fillRect(0, 0, this.width, this.height);

      // Brilho de lava vindo do horizonte.
      ctx.globalCompositeOperation = "lighter";
      const lava = ctx.createRadialGradient(
        this.width * 0.5, this.height * 1.15, 0,
        this.width * 0.5, this.height * 1.15, this.height * 0.9,
      );
      lava.addColorStop(0, `rgba(255, 90, 20, ${(0.35 + power * 0.2) * pulse})`);
      lava.addColorStop(0.45, `rgba(200, 40, 10, ${0.12 * pulse})`);
      lava.addColorStop(1, "rgba(120, 20, 0, 0)");
      ctx.fillStyle = lava;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalCompositeOperation = "source-over";

      // Nuvens de fumaça densas no topo.
      ctx.globalAlpha = 0.18 + power * 0.18;
      for (let i = 0; i < 6; i++) {
        const x = ((time * 0.012 * (i + 1) + i * 300) % (this.width + 600)) - 300;
        const y = 40 + (i % 3) * 50 + Math.sin(time * 0.0009 + i) * 14;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 280);
        g.addColorStop(0, "rgba(40, 32, 30, 0.9)");
        g.addColorStop(1, "rgba(40, 32, 30, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, y, 320, 110, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };

  // ── src/climates/aurora.js ──
  const auroraMethods = {
    drawAuroraAtmosphere(time) {
      if (this.state.climate !== "aurora") return;
      const ctx = this.ctx;
      const power = this.state.intensity / 100;
      const t = time * 0.001;
      const k = 0.55 + power * 0.65;

      // Cada faixa: cor de baixo (verde intensa) e cor do topo (roxo/rosa).
      const ribbons = [
        { base: 0.47, amp: 34, len: 210, speed: 0.22, freq: 0.0052, seed: 6.2, low: "110,255,170", high: "70,140,255" },
        { base: 0.2, amp: 42, len: 250, speed: 0.34, freq: 0.0046, seed: 4.1, low: "40,230,255", high: "160,90,255" },
        { base: 0.42, amp: 46, len: 340, speed: 0.26, freq: 0.0033, seed: 2.3, low: "70,255,130", high: "235,80,205" },
        { base: 0.33, amp: 58, len: 440, speed: 0.18, freq: 0.0024, seed: 0, low: "45,255,165", high: "125,75,255" },
      ];

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Céu tingido pela aurora.
      const sky = ctx.createLinearGradient(0, 0, 0, this.height);
      sky.addColorStop(0, `rgba(90, 50, 170, ${0.07 * k})`);
      sky.addColorStop(0.4, `rgba(30, 190, 140, ${0.09 * k})`);
      sky.addColorStop(1, `rgba(10, 70, 80, ${0.06 * k})`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, this.width, this.height);

      // As cortinas são desenhadas numa camada em meia resolução e depois ampliadas:
      // fica mais suave (sem aspecto de "pente") e custa um quarto dos pixels.
      const layer = this.getAuroraLayer();
      const lctx = layer.ctx;
      const ls = layer.scale;
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      lctx.globalCompositeOperation = "lighter";

      const step = 4;
      for (const r of ribbons) {
        const len = r.len * (0.75 + power * 0.5);
        const ribbonY = (x) =>
          this.height * r.base +
          Math.sin(x * r.freq + t * r.speed + r.seed) * r.amp +
          Math.sin(x * r.freq * 2.4 - t * r.speed * 1.7 + r.seed * 2) * r.amp * 0.35;

        // Gradiente em coordenadas locais: base brilhante, topo que some no céu.
        const grad = ctx.createLinearGradient(0, -len, 0, 0);
        grad.addColorStop(0, `rgba(${r.high}, 0)`);
        grad.addColorStop(0.3, `rgba(${r.high}, ${0.16 * k})`);
        grad.addColorStop(0.7, `rgba(${r.low}, ${0.34 * k})`);
        grad.addColorStop(0.92, `rgba(215, 255, 230, ${0.6 * k})`);
        grad.addColorStop(1, `rgba(${r.low}, 0)`);
        lctx.fillStyle = grad;

        for (let x = -10; x < this.width + 10; x += step) {
          const y = ribbonY(x);
          // Raios verticais finos (estrias) que tremulam.
          const ray =
            0.55 +
            0.3 * Math.sin(x * 0.045 + t * 1.1 + r.seed) * Math.sin(x * 0.013 - t * 0.4 + r.seed) +
            0.15 * Math.sin(x * 0.11 - t * 2.2 + r.seed * 3);
          const curtain =
            0.5 + 0.3 * Math.sin(x * 0.011 + t * 0.7 + r.seed) + 0.2 * Math.sin(x * 0.029 - t * 1.2);
          const h = len * (0.5 + 0.5 * ray);

          lctx.globalAlpha = Utils.clamp(curtain * (0.55 + ray * 0.45), 0.04, 1);
          lctx.setTransform(ls, 0, 0, ls * (h / len), x * ls, y * ls);
          lctx.fillRect(0, -len, step, len);
        }
        lctx.setTransform(ls, 0, 0, ls, 0, 0);

        // Halo suave na borda inferior.
        lctx.globalAlpha = 1;
        lctx.beginPath();
        for (let x = -10; x < this.width + 10; x += 12) {
          const y = ribbonY(x) - 2;
          if (x === -10) lctx.moveTo(x, y);
          else lctx.lineTo(x, y);
        }
        lctx.strokeStyle = `rgba(${r.low}, ${0.05 * k})`;
        lctx.lineWidth = 26;
        lctx.stroke();
        lctx.strokeStyle = `rgba(${r.low}, ${0.06 * k})`;
        lctx.lineWidth = 8;
        lctx.stroke();
      }

      ctx.globalAlpha = 1;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(layer.canvas, 0, 0, this.width, this.height);

      // Reflexo da aurora no chão/neve.
      const pulse = 0.8 + Math.sin(t * 0.6) * 0.2;
      const ground = ctx.createLinearGradient(0, this.height * 0.72, 0, this.height);
      ground.addColorStop(0, "rgba(40, 255, 160, 0)");
      ground.addColorStop(1, `rgba(40, 255, 160, ${0.12 * k * pulse})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = ground;
      ctx.fillRect(0, this.height * 0.72, this.width, this.height * 0.28);
      ctx.restore();
    },

    // Camada offscreen (meia resolução) usada pela aurora.
    getAuroraLayer() {
      const scale = 0.5;
      const w = Math.max(1, Math.ceil(this.width * scale));
      const h = Math.max(1, Math.ceil(this.height * scale));
      if (!this.auroraLayer || this.auroraLayer.canvas.width !== w || this.auroraLayer.canvas.height !== h) {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        this.auroraLayer = { canvas, ctx: canvas.getContext("2d"), scale };
      }
      return this.auroraLayer;
    },
  };

  // ── src/climates/meteors.js ──
  const meteorsMethods = {
    makeMeteor(single = false) {
      const direction = single ? Utils.pick([-1, 1]) : -this.getHorizontalDirection();
      const speed = Utils.rand(9, 17);
      const angle = Utils.rand(0.42, 0.72);
      const big = Utils.chance(single ? 0.05 : 0.08);

      return {
        type: "meteor",
        x: direction < 0 ? Utils.rand(this.width * 0.25, this.width * 1.2) : Utils.rand(-this.width * 0.2, this.width * 0.75),
        y: Utils.rand(-80, this.height * 0.3),
        vx: Math.cos(angle) * speed * direction,
        vy: Math.sin(angle) * speed,
        len: big ? Utils.rand(180, 280) : Utils.rand(70, 160),
        w: big ? Utils.rand(2.2, 3.2) : Utils.rand(0.9, 1.8),
        life: Utils.rand(38, 70),
        maxLife: 70,
        wait: single ? 0 : Utils.rand(0, 260),
        big,
        flashed: false,
        hue: big ? Utils.pick([30, 140, 200]) : 210,
      };
    },

    // Desenha a trilha do meteoro; retorna true quando ele acabou.
    drawMeteorTrail(m, dt) {
      const ctx = this.ctx;
      m.life -= dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      if (m.big && !m.flashed && m.life < m.maxLife * 0.6 && this.onFlash) {
        m.flashed = true;
        this.onFlash({ color: `hsla(${m.hue}, 90%, 75%, 0.35)`, opacity: 0.22, duration: 520 });
      }

      const fade = Utils.clamp(m.life / 18, 0, 1) * Utils.clamp((m.maxLife - m.life) / 6, 0, 1);
      const speed = Math.hypot(m.vx, m.vy);
      const tx = m.x - (m.vx / speed) * m.len;
      const ty = m.y - (m.vy / speed) * m.len;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const trail = ctx.createLinearGradient(m.x, m.y, tx, ty);
      trail.addColorStop(0, `hsla(${m.hue}, 100%, 92%, ${fade})`);
      trail.addColorStop(0.25, `hsla(${m.hue}, 90%, 70%, ${fade * 0.5})`);
      trail.addColorStop(1, `hsla(${m.hue}, 90%, 60%, 0)`);
      ctx.strokeStyle = trail;
      ctx.lineWidth = m.w;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      const head = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.w * 6);
      head.addColorStop(0, `rgba(255, 255, 255, ${fade})`);
      head.addColorStop(1, `hsla(${m.hue}, 100%, 70%, 0)`);
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.w * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      return m.life <= 0 || m.y > this.height + 100 || m.x < -400 || m.x > this.width + 400;
    },

    drawMeteor(p, dt) {
      if (p.wait > 0) {
        p.wait -= dt * (0.5 + this.state.intensity / 60);
        return;
      }
      if (this.drawMeteorTrail(p, dt)) Object.assign(p, this.makeMeteor());
    },
  };

  // ── src/climates/bubbles.js ──
  const bubblesMethods = {
    makeBubble() {
      const depth = Utils.rand(0.5, 1.3);
      return {
        type: "bubble",
        x: Utils.rand(-20, this.width + 20),
        y: Utils.rand(this.height + 20, this.height * 1.5),
        r: Utils.rand(5, 30) * depth,
        vy: -Utils.rand(0.5, 1.5) * (1.4 - depth * 0.4),
        wobble: Utils.rand(0.6, 2),
        phase: Utils.rand(0, Math.PI * 2),
        hue: Utils.rand(0, 360),
        popY: Utils.rand(-40, this.height * 0.75),
        depth,
      };
    },

    drawBubble(p, dt) {
      const ctx = this.ctx;
      const wind = this.getActiveWindVector();
      p.phase += 0.03 * dt;
      p.hue = (p.hue + 0.6 * dt) % 360;
      p.x += (Math.sin(p.phase) * p.wobble * 0.5 + wind.x * 0.25) * dt;
      p.y += p.vy * dt;

      if (p.y < p.popY || p.x < -80 || p.x > this.width + 80) {
        if (p.y < p.popY) this.createBubblePop(p);
        Object.assign(p, this.makeBubble());
        return;
      }

      const squash = 1 + Math.sin(p.phase * 1.7) * 0.05;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(squash, 2 - squash);

      const film = ctx.createRadialGradient(0, 0, p.r * 0.55, 0, 0, p.r);
      film.addColorStop(0, "rgba(255, 255, 255, 0.02)");
      film.addColorStop(0.75, `hsla(${p.hue}, 90%, 75%, 0.12)`);
      film.addColorStop(0.92, `hsla(${(p.hue + 90) % 360}, 90%, 70%, 0.38)`);
      film.addColorStop(1, `hsla(${(p.hue + 180) % 360}, 90%, 80%, 0.15)`);
      ctx.fillStyle = film;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Reflexo de luz.
      ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
      ctx.beginPath();
      ctx.ellipse(-p.r * 0.38, -p.r * 0.42, p.r * 0.22, p.r * 0.11, -0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
      ctx.beginPath();
      ctx.arc(p.r * 0.42, p.r * 0.4, p.r * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    // Retorna a bolha sob um ponto (coordenadas CSS do canvas), se houver.
    getBubbleAt(x, y) {
      if (this.state.climate !== "bubbles" || !this.state.bubbleInteraction) return null;
      for (let i = this.state.particles.length - 1; i >= 0; i--) {
        const p = this.state.particles[i];
        if (p.type !== "bubble") continue;
        if (Math.hypot(p.x - x, p.y - y) <= p.r + 6) return p;
      }
      return null;
    },

    // Estoura a bolha clicada. Retorna true se alguma estourou.
    popBubbleAt(x, y) {
      const bubble = this.getBubbleAt(x, y);
      if (!bubble) return false;
      this.createBubblePop(bubble, true);
      Object.assign(bubble, this.makeBubble());
      return true;
    },

    createBubblePop(p, big = false) {
      if (this.state.pops.length > 120) this.state.pops.shift();
      const count = big ? 12 : 7;
      const drops = Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + Utils.rand(-0.2, 0.2);
        return { a, d: 0, speed: Utils.rand(1.2, big ? 3.8 : 2.6) };
      });
      const life = big ? 24 : 18;
      this.state.pops.push({ x: p.x, y: p.y, r: p.r, life, maxLife: life, hue: p.hue, drops });
    },

    drawBubblePops(dt) {
      const ctx = this.ctx;
      for (let i = this.state.pops.length - 1; i >= 0; i--) {
        const pop = this.state.pops[i];
        pop.life -= dt;
        const t = 1 - pop.life / pop.maxLife;
        const alpha = Utils.clamp(pop.life / pop.maxLife, 0, 1);

        ctx.save();
        ctx.strokeStyle = `hsla(${pop.hue}, 90%, 85%, ${alpha * 0.6})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pop.x, pop.y, pop.r * (1 + t * 0.5), 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.8})`;
        for (const d of pop.drops) {
          d.d += d.speed * dt;
          ctx.beginPath();
          ctx.arc(pop.x + Math.cos(d.a) * (pop.r + d.d), pop.y + Math.sin(d.a) * (pop.r + d.d), 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (pop.life <= 0) this.state.pops.splice(i, 1);
      }
    },

    drawBubblesAtmosphere(time) {
      if (this.state.climate !== "bubbles") return;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // Raios de luz suaves vindos de cima, como debaixo d'água.
      for (let i = 0; i < 6; i++) {
        const x = this.width * (0.1 + i * 0.17) + Math.sin(time * 0.0005 + i * 1.3) * 60;
        const g = ctx.createLinearGradient(x, 0, x + 120, this.height);
        g.addColorStop(0, "rgba(180, 240, 255, 0.10)");
        g.addColorStop(1, "rgba(180, 240, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 30, 0);
        ctx.lineTo(x + 30, 0);
        ctx.lineTo(x + 200, this.height);
        ctx.lineTo(x + 40, this.height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },
  };

  // ── src/Climate.js ──
  // Controla todos os efeitos climáticos desenhados no canvas.
  class Climate {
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

  return Climate;
});
