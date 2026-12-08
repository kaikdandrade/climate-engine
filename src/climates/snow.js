import { Utils } from "../utils.js";

export const snowMethods = {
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
