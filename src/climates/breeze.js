import { Utils } from "../utils.js";

export const breezeMethods = {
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
