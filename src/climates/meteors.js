import { Utils } from "../utils.js";

export const meteorsMethods = {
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
