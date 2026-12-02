# Climate Engine

Uma engine visual de efeitos climáticos feita com **HTML, CSS e JavaScript puro**, usando `canvas` para desenhar partículas atmosféricas em tempo real. O projeto inclui uma página de demonstração com controles para alternar climas, ajustar intensidade, configurar vento e pausar a animação.

🔗 **Demonstração:** https://kaikdandrade.github.io/climate-engine/

## ✨ Recursos

- Efeitos climáticos renderizados em `canvas`.
- Código em JavaScript puro, sem dependências obrigatórias para execução local.
- Controle de intensidade dos efeitos.
- Controle de força e direção do vento nos climas compatíveis.

* DOCS:
* Painel de controle com grade de climas, sliders, botões segmentados, atalhos de teclado (H oculta a interface, Espaço pausa), tela cheia e FPS (visível com o painel recolhido e, com a interface oculta, num canto da tela; pode ser exibido pelo HTML, desenhado pela engine ou desligado).
* Funciona em computador, tablet e celular: no celular o painel vira uma "gaveta" inferior (com faixa de climas deslizante) e, deitado, fica na lateral.
* Qualidade automática: menos partículas em telas pequenas/touch, com opções Leve/Alta no painel.
* Em inglês, português e espanhol (via [LanguageController](https://github.com/kaikdandrade/language-controller)).
* Ao trocar de clima, todas as configurações voltam ao padrão daquele clima.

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
├── Climate.js
├── README.md
└── docs/
    ├── index.html
    ├── style.css
    ├── main.js
    ├── i18n.js
    └── favicon.ico
```

## 🚀 Como testar localmente

Clone o repositório:

```bash
git clone https://github.com/kaikdandrade/Web-Climate-Engine.git
cd Web-Climate-Engine
```

Abra o arquivo `docs/index.html` no navegador ou use uma extensão/servidor local, como o **Live Server** do VS Code.

## 🧩 Como usar a engine em outro projeto

Adicione um `canvas` ao HTML:

```html
<canvas id="climateCanvas"></canvas>
```

Carregue o arquivo `Climate.js`:

```html
<script src="./Climate.js"></script>
```

Ou use via CDN apontando para este repositório:

```html
<script src="https://cdn.jsdelivr.net/gh/kaikdandrade/Web-Climate-Engine@main/Climate.js"></script>
```

Inicialize a engine:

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

  function loop(timestamp) {
    climate.tick(timestamp);
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);

  resize();
  climate.setClimate("rain");
  climate.setIntensity(60);
  climate.setWindPower(30);
  climate.setWindDirection("right");

  requestAnimationFrame(loop);
</script>
```

## ⚙️ API básica

### `new Climate({ canvas, onFlash, showFps, fpsPosition })`

Cria uma nova instância da engine.

- `canvas`: referência do elemento `<canvas>` onde os efeitos serão renderizados.
- `onFlash`: função opcional chamada em efeitos de clarão, como relâmpagos.
- `showFps`: quando `true`, a engine desenha o FPS no canvas (padrão `false`).
- `fpsPosition`: canto do FPS desenhado (padrão `"top-right"`).

### `setClimate(climate)`

Altera o clima atual.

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

### `setWindPower(value)`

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

Valores principais:

```js
"right"
"left"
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

### `tick(timestamp)`

Atualiza e desenha o frame atual. Deve ser chamado dentro de `requestAnimationFrame`.

```js
function loop(timestamp) {
  climate.tick(timestamp);
  requestAnimationFrame(loop);
}
```

## 🛠️ Tecnologias

- HTML5
- CSS3
- JavaScript puro
- Canvas API
- GitHub Pages

## 📌 Observações

Este projeto é ideal para estudos de animações em canvas, partículas, efeitos atmosféricos e interfaces visuais interativas sem frameworks.

## 📄 Licença

Este projeto está licenciado sob a licença MIT. Consulte o arquivo [`LICENSE`](LICENSE) para mais detalhes.
