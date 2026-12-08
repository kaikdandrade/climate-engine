import { Utils } from "../utils.js";

export const sandstormMethods = {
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
