import { Utils } from "../utils.js";

export const bubblesMethods = {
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
