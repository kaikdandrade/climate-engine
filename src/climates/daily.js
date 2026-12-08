import { Utils } from "../utils.js";

export const dailyMethods = {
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
