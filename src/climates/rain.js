import { Utils } from "../utils.js";

export const rainMethods = {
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
