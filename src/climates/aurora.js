import { Utils } from "../utils.js";

export const auroraMethods = {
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
