import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ClimateCjs = require(path.join(ROOT, "Climate.js"));
const ClimateMin = require(path.join(ROOT, "dist/climate-engine.min.js"));
import ClimateEsm, { Climate as ClimateNamed } from "../dist/climate-engine.mjs";

function createMockContext() {
  const gradient = () => ({ addColorStop() {} });
  return {
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    shadowBlur: 0,
    shadowColor: "",
    font: "",
    textBaseline: "alphabetic",
    imageSmoothingQuality: "low",
    clearRect() {},
    fillRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    rect() {},
    roundRect() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    fill() {},
    stroke() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setTransform() {},
    drawImage() {},
    fillText() {},
    measureText(text) {
      return { width: String(text).length * 7 };
    },
    createLinearGradient: gradient,
    createRadialGradient: gradient,
  };
}

function createMockCanvas() {
  const ctx = createMockContext();
  return {
    width: 0,
    height: 0,
    style: {},
    getContext(kind) {
      assert.equal(kind, "2d");
      return ctx;
    },
  };
}

function withMockDocument(fn) {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, "canvas");
      return createMockCanvas();
    },
  };
  try {
    return fn();
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
}

test("all distribution builds expose Climate consistently", () => {
  assert.equal(typeof ClimateCjs, "function");
  assert.equal(typeof ClimateMin, "function");
  assert.equal(typeof ClimateEsm, "function");
  assert.equal(ClimateEsm, ClimateNamed);
  assert.deepEqual(Object.keys(ClimateCjs.DEFAULTS), Object.keys(ClimateEsm.DEFAULTS));
  assert.deepEqual(Object.keys(ClimateMin.WIND_RULES), Object.keys(ClimateCjs.WIND_RULES));
});

test("static utilities work accurately", () => {
  assert.equal(ClimateEsm.clamp(150, 0, 100), 100);
  assert.equal(ClimateEsm.clamp(-5, 0, 100), 0);
  assert.equal(ClimateEsm.lerp(10, 20, 0.5), 15);
  assert.equal(ClimateEsm.mapRange(50, 0, 100, 0, 200), 100);
  assert.equal(ClimateEsm.mapRange(5, 5, 5, 42, 100), 42);
  assert.equal(ClimateEsm.formatLabel("diagonal_right"), "Diagonal Right");
  assert.equal(ClimateEsm.wrap(12, 0, 10), 2);
  assert.equal(ClimateEsm.wrap(-2, 0, 10), 8);

  const vRight = ClimateEsm.getWindVector("right", 100);
  assert.equal(vRight.x, 7);
  assert.equal(vRight.y, 0);
  assert.equal(vRight.swirl, false);

  const vSwirl = ClimateEsm.getWindVector("swirl", 50);
  assert.equal(vSwirl.swirl, true);
  assert.equal(vSwirl.x, 2.25);
});

test("constructor requires a canvas reference", () => {
  assert.throws(() => new ClimateEsm(), /canvas/i);
});

test("wind rules normalize daily alias and enforce minimums", () => {
  const climate = new ClimateEsm({ canvas: createMockCanvas() });

  assert.deepEqual(climate.getWindRule("daily"), { mode: "none" });
  assert.deepEqual(climate.getWindRule("sunny"), { mode: "none" });
  assert.deepEqual(climate.getDefaults("daily"), climate.getDefaults("sunny"));

  climate.setClimate("sandstorm");
  climate.setWindPower(0);
  assert.equal(climate.state.windPower, 25);

  climate.setClimate("blizzard");
  climate.setWindPower(10);
  assert.equal(climate.state.windPower, 35);

  climate.setClimate("rain");
  climate.setWindPower(0);
  assert.equal(climate.state.windPower, 0);

  climate.setIntensity(Number.NaN);
  assert.equal(climate.state.intensity, 1);

  climate.setWindDirection("diagonal_left");
  assert.equal(climate.state.windDirection, "diagonal_left");
  climate.setWindDirection("invalid_dir");
  assert.equal(climate.state.windDirection, "diagonal_left");
});

test("time of day controls sunny day/night state", () => {
  const climate = new ClimateEsm({ canvas: createMockCanvas() });
  climate.setTimeOfDay("night");
  assert.equal(climate.isNight(), true);
  assert.equal(climate.getTimeOfDay(), "night");

  climate.setTimeOfDay("day");
  assert.equal(climate.isNight(), false);
  assert.equal(climate.getTimeOfDay(), "day");
});

test("bubble interaction finds and pops bubbles when enabled", () => {
  const climate = new ClimateEsm({ canvas: createMockCanvas() });
  climate.resize(800, 600, 1);
  climate.setClimate("bubbles");

  const target = climate.state.particles[climate.state.particles.length - 1];
  target.x = 200;
  target.y = 300;
  target.r = 20;

  assert.equal(climate.getBubbleAt(205, 305), target);
  assert.equal(climate.popBubbleAt(205, 305), true);
  assert.equal(climate.state.pops.length, 1);

  climate.setBubbleInteraction(false);
  assert.equal(climate.getBubbleAt(target.x, target.y), null);
  assert.equal(climate.popBubbleAt(target.x, target.y), false);
});

test("all 12 climates render cleanly across ticks in both ESM and minified builds", () => {
  withMockDocument(() => {
    for (const Engine of [ClimateEsm, ClimateMin]) {
      const flashes = [];
      const climate = new Engine({
        canvas: createMockCanvas(),
        showFps: true,
        fpsPosition: "bottom-left",
        transitionDuration: 200,
        onFlash: (e) => flashes.push(e),
      });

      climate.resize(1024, 768, 1.5);
      let time = 0;

      for (const name of Object.keys(Engine.DEFAULTS)) {
        climate.setClimate(name);
        climate.applyDefaults();
        for (let step = 0; step < 3; step++) {
          time += 16;
          climate.tick(time);
        }
      }

      // Crossfade deve concluir após passar a duração da transição
      for (let i = 0; i < 15; i++) {
        time += 20;
        climate.tick(time);
      }
      assert.equal(climate.transition, null);

      // Pause e FPS
      assert.equal(climate.togglePaused(), true);
      const prevElapsed = climate.elapsed;
      climate.tick(time + 50);
      assert.equal(climate.elapsed, prevElapsed);

      climate.setPaused(false);
      climate.tick(time + 600);
      assert.ok(climate.getFps() > 0);

      climate.destroy();
      assert.equal(climate.destroyed, true);
      assert.equal(climate.state.particles.length, 0);
      // tick após destroy deve ser seguro (no-op)
      climate.tick(time + 700);
      assert.equal(climate.state.particles.length, 0);
    }
  });
});

test("start() and stop() manage requestAnimationFrame loop cleanly", () => {
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCaf = globalThis.cancelAnimationFrame;

  const callbacks = new Map();
  let nextId = 1;
  globalThis.requestAnimationFrame = (cb) => {
    const id = nextId++;
    callbacks.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    callbacks.delete(id);
  };

  try {
    const climate = new ClimateEsm({ canvas: createMockCanvas() });
    climate.resize(400, 300, 1);

    climate.start();
    assert.equal(climate.isRunning, true);
    assert.equal(callbacks.size, 1);

    // Chamar start novamente não deve duplicar callbacks
    climate.start();
    assert.equal(callbacks.size, 1);

    // Executa 1 frame
    const [firstId, firstCb] = callbacks.entries().next().value;
    callbacks.delete(firstId);
    firstCb(16);
    assert.equal(climate.hasRenderedFrame, true);
    assert.equal(callbacks.size, 1);

    climate.stop();
    assert.equal(climate.isRunning, false);
    assert.equal(callbacks.size, 0);

    climate.dispose();
    assert.equal(climate.destroyed, true);
  } finally {
    if (prevRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prevRaf;

    if (prevCaf === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = prevCaf;
  }
});
