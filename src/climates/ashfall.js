import { Utils } from "../utils.js";

export const ashfallMethods = {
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
