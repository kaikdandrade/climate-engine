// Utilitários internos: números aleatórios, interpolação e cálculos auxiliares.
export const Utils = {
  rand(min, max) {
    return Math.random() * (max - min) + min;
  },

  // Retorna um inteiro aleatório dentro do intervalo informado.
  randInt(min, max) {
    return Math.floor(Utils.rand(min, max + 1));
  },

  // Testa uma probabilidade entre 0 e 1.
  chance(probability) {
    return Math.random() < probability;
  },

  // Sorteia um item de uma lista.
  pick(items) {
    return items[Math.floor(Math.random() * items.length)];
  },

  // Limita um valor entre mínimo e máximo.
  clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  },

  // Interpola suavemente entre dois valores.
  lerp(a, b, t) {
    return a + (b - a) * Utils.clamp(t, 0, 1);
  },

  // Converte um valor de uma escala para outra.
  mapRange(value, inMin, inMax, outMin, outMax) {
    if (inMax === inMin) return outMin;
    const t = (value - inMin) / (inMax - inMin);
    return Utils.lerp(outMin, outMax, t);
  },

  // Formata textos técnicos para exibição em labels.
  formatLabel(value) {
    return String(value || "")
      .replaceAll("_", " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  },

  // Traduz direção e força do vento em um vetor usado pelas partículas.
  getWindVector(windDirection, windPower) {
    const p = Utils.clamp(windPower, 0, 100) / 100;

    const vectors = {
      right: { x: 7 * p, y: 0, swirl: false },
      left: { x: -7 * p, y: 0, swirl: false },
      diagonal_right: { x: 6 * p, y: 2.2 * p, swirl: false },
      diagonal_left: { x: -6 * p, y: 2.2 * p, swirl: false },
      swirl: { x: 4.5 * p, y: 0, swirl: true },
    };

    return vectors[windDirection] || { x: 0, y: 0, swirl: false };
  },

  // Faz um valor circular dentro de um intervalo, útil para reposicionamentos.
  wrap(value, min, max) {
    const size = max - min;
    return ((((value - min) % size) + size) % size) + min;
  },
};
