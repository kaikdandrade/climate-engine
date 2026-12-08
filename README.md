# Climate Engine

Uma engine visual de efeitos climáticos feita com **HTML, CSS e JavaScript puro**, usando `canvas` para desenhar partículas atmosféricas em tempo real. O projeto inclui uma página de demonstração interativa com controles para alternar climas, ajustar intensidade, configurar vento e pausar a animação.

🔗 **Demonstração:** https://kaikdandrade.github.io/climate-engine/

## ✨ Recursos

- 12 efeitos climáticos renderizados em `canvas` com transição suave (crossfade) entre climas.
- Código em JavaScript puro, sem dependências em tempo de execução.
- Suporte a **Browser Global / UMD** (`Climate.js`), **ES Modules** (`dist/climate-engine.mjs`), **versão minificada** (`dist/climate-engine.min.js`) e **TypeScript** (`Climate.d.ts`).
- Controle de intensidade, força e direção do vento (`right`, `left`, `diagonal_right`, `diagonal_left`, `swirl`).
- Loop gerenciado opcional (`start()` / `stop()`) ou manual (`tick(timestamp)`), além de limpeza de recursos (`destroy()`).
- **Demo (`docs/`)**:
  - Painel de controle responsivo (computador, tablet e celular com gaveta inferior e faixa deslizante), atalhos de teclado (`H` oculta a interface, `Espaço` pausa), tela cheia e FPS (Painel, Canvas ou Desligado).
  - Qualidade automática com opção Leve/Alta e idioma em inglês, português e espanhol (via [LanguageController](https://github.com/kaikdandrade/language-controller)).
  - Ao trocar de clima, todas as configurações voltam ao padrão daquele clima.

## 🌦️ Climas disponíveis

- **Daily Cycle (Ciclo diário)** — segue o horário do dispositivo: de dia, sol com aura e partículas de luz; à noite (18h–6h), noite estrelada com lua e estrelas cadentes raras.
- **Rain** — chuva leve com gotas, aceleração e respingos.
- **Storm** — tempestade com chuva forte, relâmpagos e atmosfera escura.
- **Snow** — neve com flocos desenhados e acúmulo visual no chão.
- **Autumn Breeze** — vendaval horizontal com folhas de outono.
- **Gale of Petals** — rajada mística de pétalas.
- **Sandstorm** — tempestade de areia com elementos de deserto e tornados ocasionais que puxam a areia e sugam, giram e arremessam as bolas de feno.
- **Blizzard** — nevasca com vento forte, rajadas, rastros e acúmulo de neve.
- **Volcanic Ash** — cinzas vulcânicas caindo, brasas subindo e brilho de lava no horizonte.
- **Aurora Borealis** — várias cortinas de aurora com raios verticais tremulando, halo e reflexo no chão, sob céu estrelado com neve leve.
- **Meteor Shower** — chuva de meteoros sobre céu estrelado, com bólidos que geram clarão.
- **Bubbles** — bolhas iridescentes que sobem e estouram (também ao clicar, via `popBubbleAt`, o que pode ser desligado), com raios de luz subaquáticos.

## 📁 Estrutura do projeto

```text
climate-engine/
├── src/                      # Código-fonte modular (ES Modules)
│   ├── Climate.js
│   ├── constants.js
│   ├── utils.js
│   └── climates/
├── dist/                     # Bundles gerados (UMD, ESM, minificado)
│   ├── climate-engine.js
│   ├── climate-engine.mjs
│   └── climate-engine.min.js
├── Climate.js                # Bundle UMD/Global principal (compatível com CDN)
├── Climate.d.ts              # Definições de tipos TypeScript
├── docs/                     # Demonstração web (GitHub Pages)
├── scripts/                  # Build e lint sem dependências externas
├── tests/                    # Testes automatizados (node --test)
├── package.json
├── CHANGELOG.md
└── README.md
```

## 🚀 Como testar localmente

Clone o repositório:

```bash
git clone https://github.com/kaikdandrade/climate-engine.git
cd climate-engine
```

Abra o arquivo `docs/index.html` no navegador ou use uma extensão/servidor local, como o **Live Server** do VS Code.

Para rodar testes, lint e build localmente (Node.js ≥ 18):

```bash
npm run check     # roda lint, verifica build e executa os testes
npm run build     # gera Climate.js e os arquivos em dist/ a partir de src/
npm test          # executa a suíte de testes unitários
```

## 🧩 Como usar a engine em outro projeto

Adicione um `canvas` ao HTML:

```html
<canvas id="climateCanvas"></canvas>
```

### Via `<script>` tradicional ou CDN

```html
<script src="https://cdn.jsdelivr.net/gh/kaikdandrade/climate-engine@v1.0.1/dist/climate-engine.min.js"></script>
```

Ou usando o arquivo completo da raiz (`Climate.js`):

```html
<script src="https://cdn.jsdelivr.net/gh/kaikdandrade/climate-engine@v1.0.1/Climate.js"></script>
```

### Via ES Modules (`import`)

```html
<script type="module">
  import Climate from "https://cdn.jsdelivr.net/gh/kaikdandrade/climate-engine@v1.0.1/dist/climate-engine.mjs";
</script>
```

Ou em projetos Node / bundlers (com suporte a TypeScript via `Climate.d.ts`):

```js
import Climate from "climate-engine";
```

### Inicialização

```html
<script>
  const canvas = document.getElementById("climateCanvas");
  const climate = new Climate({ canvas });

  function resize() {
    climate.resize(
      window.innerWidth,
      window.innerHeight,
      Math.min(window.devicePixelRatio || 1, 2)
    );
  }

  window.addEventListener("resize", resize);

  resize();
  climate.setClimate("rain");
  climate.setIntensity(60);
  climate.setWindPower(30);
  climate.setWindDirection("right");
  climate.start();
</script>
```

> Você também pode controlar o loop manualmente chamando `climate.tick(timestamp)` dentro do seu próprio `requestAnimationFrame`.

## ⚙️ API básica

### `new Climate({ canvas, onFlash, showFps, fpsPosition, transitionDuration })`

Cria uma nova instância da engine.

- `canvas`: referência do elemento `<canvas>` onde os efeitos serão renderizados.
- `onFlash`: função opcional chamada em efeitos de clarão, como relâmpagos e bólidos.
- `showFps`: quando `true`, a engine desenha o FPS no canvas (padrão `false`).
- `fpsPosition`: canto do FPS desenhado (padrão `"top-right"`).
- `transitionDuration`: duração em ms do crossfade suave ao trocar de clima (padrão `450`; use `0` para troca instantânea).

### `setClimate(climate)` e `setTransitionDuration(ms)`

Altera o clima atual com transição suave (quando já houve renderização).

Valores aceitos:

```js
"daily"   // ciclo diário (alias: "sunny")
"rain"
"storm"
"snow"
"autumn"
"petals"
"sandstorm"
"blizzard"
"ashfall"
"aurora"
"meteors"
"bubbles"
```

### `setIntensity(value)`

Define a intensidade do clima, de `1` a `100`.

```js
climate.setIntensity(75);
```

### `setWindPower(value)` e `getWindRule(climate?)`

Define a força do vento, de `0` a `100`.

```js
climate.setWindPower(40);
```

Cada clima tem uma regra de vento (`Climate.WIND_RULES`):

| Regra | Climas | Comportamento |
| :--- | :--- | :--- |
| `none` | daily, aurora, meteors | Sem vento. |
| `own` | autumn, petals | O próprio efeito controla o vendaval. |
| `optional` | rain, storm, snow, ashfall, bubbles | `0` deixa o clima totalmente calmo. |
| `required` | sandstorm (mín. 25), blizzard (mín. 35) | O valor nunca fica abaixo do mínimo. |

### `getDefaults(climate?)` e `applyDefaults()`

Retornam/aplicam a configuração padrão do clima (`Climate.DEFAULTS`): intensidade, força e direção do vento.

```js
climate.setClimate("storm");
climate.applyDefaults(); // { intensity: 75, windPower: 40, windDirection: "right" }
```

### `setWindDirection(value)`

Define a direção do vento nos climas compatíveis.

Valores aceitos:

```js
"right"
"left"
"diagonal_right"
"diagonal_left"
"swirl"
```

### `popBubbleAt(x, y)` e `getBubbleAt(x, y)`

No clima `bubbles`, estoura (ou apenas encontra) a bolha na posição informada, em pixels CSS do canvas. Use `setBubbleInteraction(false)` para desativar a interação.

```js
window.addEventListener("pointerdown", (e) => climate.popBubbleAt(e.clientX, e.clientY));
```

### `setTimeOfDay(mode)`, `isNight()` e `getTimeOfDay()`

Controlam o ciclo diário (`daily`).

- `"auto"` (padrão): usa o relógio do dispositivo; noite entre 18h e 6h.
- `"day"` / `"night"`: força o sol ou a noite estrelada.

```js
climate.setTimeOfDay("auto");
climate.getTimeOfDay(); // "day" ou "night"
```

### FPS: `showFps`, `setShowFps(show, position)` e `getFps()`

A engine sempre mede o FPS. Com `showFps: true` ela mesma desenha o valor num canto do canvas; com `false` (padrão), nada é desenhado e você pode exibir o valor no seu HTML usando `getFps()`.

```js
const climate = new Climate({ canvas, showFps: true, fpsPosition: "top-right" });
climate.setShowFps(false);   // desliga o desenho no canvas
climate.getFps();            // ex.: 60
```

Posições: `"top-left"`, `"top-right"`, `"bottom-left"`, `"bottom-right"`.

### `setQuality(value)`

Define a qualidade de `0.25` a `1` (padrão `1`), reduzindo a quantidade de partículas proporcionalmente. Útil em celulares.

```js
climate.setQuality(0.6);
```

### `setPaused(paused)` e `togglePaused()`

Controlam a pausa da animação.

```js
climate.setPaused(true);
climate.togglePaused();
```

### `resize(width, height, dpr)`

Atualiza o tamanho interno do canvas. Use sempre que a janela mudar de tamanho.

```js
climate.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
```

### `start()`, `stop()`, `tick(timestamp)` e `destroy()` / `dispose()`

- `start()` / `stop()`: inicia e interrompe um loop interno com `requestAnimationFrame`.
- `tick(timestamp)`: atualiza e desenha um frame (para uso com loop manual).
- `destroy()` (ou `dispose()`): interrompe o loop, limpa o canvas e libera caches e camadas offscreen.

## 🛠️ Tecnologias

- HTML5 & Canvas API
- CSS3
- JavaScript puro (ES Modules + UMD)
- TypeScript declarations (`.d.ts`)
- Node.js Test Runner & GitHub Actions
- GitHub Pages

## 📌 Observações

Este projeto é ideal para estudos de animações em canvas, partículas, efeitos atmosféricos e interfaces visuais interativas sem frameworks.

## 📄 Licença

Este projeto está licenciado sob a licença MIT. Consulte o arquivo [`LICENSE`](LICENSE) para mais detalhes.
