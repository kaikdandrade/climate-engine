export const VALID_CLIMATES = new Set([
  "sunny",
  "rain",
  "storm",
  "snow",
  "autumn",
  "petals",
  "sandstorm",
  "blizzard",
  "ashfall",
  "aurora",
  "meteors",
  "bubbles",
]);

export function normalizeClimateName(climate) {
  return climate === "daily" ? "sunny" : climate;
}

// Como cada clima usa o vento:
// - none: sem vento.
// - own: o próprio efeito controla o vendaval (Wind Power travado).
// - optional: o vento é opcional; 0% deixa o clima totalmente calmo.
// - required: o clima precisa de vento; Wind Power não desce abaixo de `min`.
export const WIND_RULES = {
  sunny: { mode: "none" },
  rain: { mode: "optional" },
  storm: { mode: "optional" },
  snow: { mode: "optional" },
  autumn: { mode: "own" },
  petals: { mode: "own" },
  sandstorm: { mode: "required", min: 25 },
  blizzard: { mode: "required", min: 35 },
  ashfall: { mode: "optional" },
  aurora: { mode: "none" },
  meteors: { mode: "none" },
  bubbles: { mode: "optional" },
};

// Configuração padrão aplicada ao trocar de clima.
export const DEFAULTS = {
  sunny: { intensity: 50, windPower: 0, windDirection: "right" },
  rain: { intensity: 55, windPower: 15, windDirection: "right" },
  storm: { intensity: 75, windPower: 40, windDirection: "right" },
  snow: { intensity: 50, windPower: 20, windDirection: "right" },
  autumn: { intensity: 60, windPower: 0, windDirection: "right" },
  petals: { intensity: 60, windPower: 0, windDirection: "right" },
  sandstorm: { intensity: 60, windPower: 55, windDirection: "right" },
  blizzard: { intensity: 70, windPower: 65, windDirection: "right" },
  ashfall: { intensity: 50, windPower: 10, windDirection: "right" },
  aurora: { intensity: 60, windPower: 0, windDirection: "right" },
  meteors: { intensity: 50, windPower: 0, windDirection: "right" },
  bubbles: { intensity: 50, windPower: 0, windDirection: "right" },
};
