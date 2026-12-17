# Fantasy Pixel Adventure

Jogo de plataforma 2D em **pixel art** com tema de fantasia medieval, feito com **HTML5 + JavaScript + Phaser 3 (Arcade Physics)**.
Roda direto no navegador, sem instalação, e foi pensado **primeiro para celulares** (Android e iPhone), em modo paisagem.

Um pequeno cavaleiro atravessa a **Floresta Encantada** e a **Caverna Sombria** até chegar ao **Castelo Amaldiçoado**, onde enfrenta **Malvorn, o Rei Lich**.

---

## Como jogar

| Ação | Celular (botões na tela) | Teclado |
|---|---|---|
| Andar | ◀ ▶ no canto esquerdo (segure para correr) | Setas ou A / D |
| Pular | ▲ verde, no canto direito (segure para pular mais alto) | Espaço, ↑, W ou Z |
| Atacar | Espada vermelha | X, J ou C |
| Defender | Escudo azul (segure) | S, ↓, Shift, V ou L (segure) |
| Falar com o mercador | Botão **LOJA** que aparece perto dele | E ou Enter |
| Pausar | Botão ❚❚ no canto | ESC ou P |

No celular, o polegar esquerdo fica com ◀ ▶ e o direito com um arco de três botões: **pular** no canto (o maior), **atacar** à esquerda dele e o **escudo** acima. Dá para andar, pular, atacar e defender ao mesmo tempo. O botão do escudo tem um anel que mostra a resistência restante e fica vermelho quando o escudo quebra.

### Escudo
- Segure o botão para erguer o escudo: o cavaleiro anda devagar e **bloqueia ataques vindos da frente** (contato, flechas/ossos, magias, bolas de fogo e até as ondas de choque do chefe).
- Ataques **pelas costas** não são bloqueados.
- Cada bloqueio gasta **resistência** (barra azul no HUD). Ela se recupera sozinha quando você não está defendendo.
- Se a resistência zerar, o escudo **quebra** por alguns instantes e só volta depois de recuperar parte da barra.

### Mercador, moedas e equipamentos
- No começo de cada fase fica **Bartolo, o Mercador**, com sua barraca. Ao redor dela é uma **área segura**: inimigos não entram e projéteis se desfazem.
- As moedas coletadas e as que os inimigos deixam (1 a 4 por inimigo, 25 pelo chefe) vão para a sua **bolsa** (ícone de saquinho no HUD). Elas ficam salvas mesmo se você morrer ou sair da fase.
- A loja pausa a fase com segurança. Nela você compra e equipa:

| Item | Preço | Dano | Poder |
|---|---|---|---|
| Espada de Ferro | inicial | 1 | — |
| Espada Congelante | 35 | 1,5 | 40% de chance de deixar o inimigo 55% mais lento por 3 s (movimento e ataques) |
| Espada Flamejante | 60 | 2 | 35% de chance de queimar: 3 × 0,5 de dano em 1,5 s |
| Espada Elétrica | 100 | 2,5 | 30% de chance de atordoar por 1,2 s; o raio salta para o inimigo mais próximo |
| Espada Lendária | 180 (exige concluir a fase 2) | 3 | Todo golpe solta uma onda de luz que fere a distância e destrói projéteis |
| Escudo Reforçado | 45 | — | +50% de resistência e recuperação 40% mais rápida |
| Amuleto da Vida | 80 | — | +1 coração máximo |

Uma partida completa rende cerca de 200 moedas, o bastante para algumas compras sem precisar repetir fases. Os preços e chances ficam em `src/config/equipment.js`.

- Pule na cabeça de slimes, morcegos, goblins, esqueletos e magos (o cavaleiro sombrio tem elmo com espinho: use a espada).
- **Moedas** (+10), **gemas** (+500), **corações** (recuperam 1 de vida) e **elmos dourados** (vida extra).
- **Checkpoints** (bandeiras) salvam o ponto de retorno e restauram a vida.
- Cair em buraco ou lava tira 1 de vida e devolve o jogador ao último chão seguro.
- O **portal mágico** conclui a fase. Bônus: +500 por vida restante e +1000 por coletar todas as moedas.

### Dificuldade
O jogo é mais acessível desde a versão 1.1:
- **4 corações e 4 vidas** (antes 3 e 3); +1 coração com o Amuleto da Vida.
- **Invencibilidade** de 1,7 s depois de levar dano (antes 1,3 s).
- **Saltos mais tolerantes**: pulo um pouco mais alto, mais controle no ar, mais tempo para pular depois de sair da borda.
- **Inimigos mais lentos e com ataques menos frequentes**, com dificuldade crescente: fase 1 (introdução) 78% da velocidade e intervalos 45% maiores; fase 2: 86% / +30%; fase 3: 92% / +18%.
- **Armadilhas menos punitivas**: estalactites avisam por mais tempo e as barras de fogo giram mais devagar e são mais curtas.
- **Mais checkpoints** (3, 3 e 4 por fase), antes dos trechos difíceis. No game over há **Voltar ao Checkpoint**.

### Chefe final — Malvorn, o Rei Lich
- **Escudo mágico**: enquanto flutua, a espada não o fere.
- **Ataques**: bolas de fogo (1, 3 ou 5 em leque), mergulho esmagador com **ondas de choque** que correm pelo chão (pule-as).
- **Vulnerabilidade**: depois de esmagar o chão ele fica **atordoado** e sem escudo. É hora de atacar!
- **Fase 2** (metade da vida): mais rápido, leques maiores e invoca morcegos.
- As espadas especiais também funcionam nele: o gelo o deixa mais lento, o choque prolonga o atordoamento e o fogo causa dano extra.
- Barra de vida no topo da tela; ao ser derrotado, o portal final aparece.

---

## Funcionalidades implementadas

- 3 fases completas com início, percurso, desafios, colecionáveis, checkpoints e portal de saída:
  1. **Floresta Encantada**: introdução às mecânicas, slimes e goblins, buracos e espinhos.
  2. **Caverna Sombria**: morcegos, esqueletos que arremessam ossos, estalactites que caem, plataformas móveis (horizontais e vertical) e chão de espinhos.
  3. **Castelo Amaldiçoado**: cavaleiros sombrios (investida), magos (projéteis mágicos), lava, barras de fogo giratórias e arena do chefe com portão que se fecha.
- Personagem com animações de **parado, caminhada, corrida, pulo, queda, ataque, dano e morte**.
- Física consistente: aceleração, corrida automática, *coyote time*, *buffer* de pulo, pulo variável, velocidade máxima de queda.
- Plataformas sólidas e **atravessáveis por baixo**; plataformas móveis que carregam o jogador.
- Combate: espada com janela de acerto, pisão, recuo, invencibilidade temporária e *hit-stop*.
- 6 tipos de inimigos com IA própria, mais o chefe com padrões, fases e vulnerabilidade.
- Sistema de **vida (corações) + vidas extras**, pontuação, moedas, game over.
- **Controles touch multitoque** (andar + pular + atacar ao mesmo tempo, deslizar entre ◀ e ▶ sem soltar).
- Telas: inicial, seleção de fase, configurações, como jogar, pausa, vitória, derrota e final.
- **Salvamento local** (localStorage): fases desbloqueadas, recordes, moedas, progresso e configurações.
- **Música chiptune** por fase e para o chefe, e efeitos sonoros, tudo sintetizado em WebAudio.
- Aviso de “gire o aparelho” na vertical (não bloqueante), tela cheia (Android/desktop), PWA (adicionar à tela inicial).

---

## Estrutura do projeto

```
fantasy-pixel-adventure/
├── index.html              # Página única (canvas, controles touch, aviso de orientação)
├── style.css               # Layout em tela cheia, botões touch, áreas seguras (notch)
├── main.js                 # Cria o jogo Phaser, resolução responsiva, orientação, gestos
├── manifest.webmanifest    # PWA (tela cheia, paisagem)
├── .nojekyll               # GitHub Pages: servir arquivos sem processamento Jekyll
├── lib/phaser.min.js       # Phaser 3.90 (build Arcade Physics, licença MIT) — local, sem CDN
├── assets/icons/           # Ícones do app (gerados por tools/make-icons.html)
├── assets/sprites/knight/  # Protagonista: PNGs por camada (manto, escudo, corpo, espada, braço) + knight.json
├── src/
│   ├── config/
│   │   ├── constants.js    # Física, escudo, vida, pontuação, resolução, paleta
│   │   ├── equipment.js    # Espadas, melhorias, preços, moedas por inimigo, dificuldade por fase
│   │   ├── levels.js       # As 3 fases em ASCII + temas visuais
│   │   └── music.js        # Partituras chiptune
│   ├── art/                # PIXEL ART desenhada por código
│   │   ├── knight.js       # Protagonista 32×32: poses, camadas, paleta e composição
│   │   ├── draw.js         # Utilitários: ASCII → pixels, contorno, espelhamento
│   │   ├── sprites.js      # Inimigos, chefe, itens, efeitos, ícones de espada e escudo
│   │   ├── world.js        # Tilesets, decorações, fundos em parallax
│   │   ├── font.js         # Fonte bitmap 5×7 com acentos do português
│   │   └── ui.js           # Painéis e ícones da interface
│   ├── entities/
│   │   ├── Player.js       # Cavaleiro (movimento, pulo, ataque, escudo, dano)
│   │   ├── Enemies.js      # Slime, Morcego, Goblin, Esqueleto, Cavaleiro sombrio, Mago (+ queimadura, lentidão, choque)
│   │   ├── Boss.js         # Malvorn, o Rei Lich
│   │   └── Hazards.js      # Plataformas móveis, barra de fogo, estalactite
│   ├── systems/
│   │   ├── TextureFactory.js  # Registra texturas e animações
│   │   ├── LevelParser.js     # ASCII → tilemap + entidades (auto-tiling)
│   │   ├── AudioSystem.js     # Sintetizador WebAudio (música + efeitos)
│   │   ├── SaveSystem.js      # localStorage com validação e migração (v1 → v2)
│   │   └── Effects.js         # Partículas e textos flutuantes
│   ├── controls/
│   │   ├── TouchControls.js   # Botões touch (Pointer Events, multitoque)
│   │   └── InputController.js # Une teclado + toque
│   ├── scenes/             # Boot, Menu, LevelSelect, Settings, HowTo, Game, HUD, Shop (loja), overlays
│   └── ui/                 # Texto bitmap e botões com navegação por teclado
├── tools/
│   ├── validate-levels.mjs # Valida as fases (dimensões, itens obrigatórios)
│   ├── build-knight.cjs    # Gera os PNGs + knight.json do protagonista
│   ├── knight-preview.html # Prévia ampliada de todos os quadros, camadas e espadas
│   ├── gallery.html        # Galeria de todos os sprites gerados
│   └── make-icons.html     # Gera os ícones PNG
└── tests/                  # Testes automatizados com Playwright
```

> **Arte original.** Toda a arte é desenhada por código, pixel a pixel (`src/art/`), sem imagens de terceiros. Inimigos, cenários e itens são gerados na hora (carregamento quase instantâneo). Para ver todos os sprites, abra `tools/gallery.html`.

### Protagonista (sprites PNG 32×32)

O cavaleiro é um personagem original de dark fantasy: elmo fechado com visor escuro, armadura de aço envelhecido, ombreiras, manoplas e botas metálicas, manto azul-marinho, túnica branca envelhecida com cruz vermelha, espada ornamentada e escudo de aço escuro.

- **Pixel art nativo**: cada quadro tem exatamente **32×32 px**, desenhado pixel a pixel em `src/art/knight.js` (sem redução de imagem, sem antialiasing). O personagem tem 29 px de altura parado; a origem fica entre os pés (a sola encosta na base do quadro).
- **Arquivos**: `assets/sprites/knight/knight-{cape,shield,body,sword,arm}.png` (uma faixa de 24 quadros por camada, com transparência) e `knight.json` (tamanho dos quadros, origem, ordem das camadas por quadro, paleta, rampas de cor e animações).
- **Camadas**: o jogo carrega os PNGs no `BootScene` e monta uma folha por espada, recolorindo só a lâmina. As rampas de cor (`KNIGHT_RAMPS`) permitem trocar no futuro a armadura, a capa, a túnica, a cruz e o escudo sem redesenhar nada (`composeKnightSheet(camadas, quadros, { armor, cape, shield, blade })`).
- **Animações**: parado (o manto balança), andar, correr (manto esvoaçando), pulo e queda (2 quadros cada, com o manto reagindo), ataque (preparo, golpe, finalização), defesa com o escudo (erguer, manter, impacto), dano e morte (ajoelhar e cair).
- **Hitbox**: continua 10×18, independente do tamanho visual da espada, do manto e dos efeitos. A física, as colisões e os saltos não mudaram.
- **Editar**: altere as poses ou a paleta em `src/art/knight.js`, confira em `tools/knight-preview.html` e rode `npm run build:knight` para regravar os PNGs. O teste `tests/knight-sprites.test.cjs` falha se os PNGs ficarem diferentes da arte-fonte.

### Editando fases

As fases ficam em `src/config/levels.js` como desenhos ASCII (a legenda está no topo do arquivo), por exemplo:

```
'...............CCC....',   C = moeda
'..............=====...',   = = plataforma atravessável
'.K.....^^.......g.....',   K = checkpoint, ^ = espinhos, g = goblin
'######################',   # = chão
```

Depois de editar, rode `node tools/validate-levels.mjs` para conferir as dimensões.

---

## Como executar localmente

O jogo usa módulos ES (`<script type="module">`), então precisa de um servidor HTTP simples (abrir o `index.html` direto pelo arquivo não funciona). Qualquer um destes serve:

```bash
# Python 3 (já vem no macOS/Linux)
python3 -m http.server 8080

# ou Node.js
npx http-server -p 8080 -c-1 .
```

Abra **http://localhost:8080** no navegador.
Para testar no celular na mesma rede Wi-Fi, use o IP do computador (ex.: `http://192.168.0.10:8080`).

### Testes automatizados (opcional)

```bash
npm install                   # instala o Playwright (devDependency)
npx playwright install chromium
npm test                      # valida as fases e roda todos os testes em um subdiretório
```

---

## Como publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `fantasy-pixel-adventure`) e envie os arquivos:
   ```bash
   git init
   git add .
   git commit -m "Fantasy Pixel Adventure"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/fantasy-pixel-adventure.git
   git push -u origin main
   ```
2. No GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, escolha **`main`** e a pasta **`/ (root)`** e salve.
3. Em 1 ou 2 minutos o jogo estará em
   **`https://SEU-USUARIO.github.io/fantasy-pixel-adventure/`**. Compartilhe esse link!

O projeto já está preparado para isso:
- todos os caminhos são **relativos** (funciona em subdiretórios como `/fantasy-pixel-adventure/`);
- não há backend, build, CDN nem configuração especial de servidor;
- o arquivo `.nojekyll` evita processamento do Jekyll.

---

## Testes realizados

Executados com Chromium (Playwright), servindo o jogo em subdiretório:

| # | Teste | Resultado |
|---|---|---|
| 1 | Movimentação (andar 92 px/s → correr 148 px/s, desaceleração) | OK |
| 2 | Pulo, gravidade, pulo variável, aterrissagem | OK |
| 3 | Colisões com chão, plataformas atravessáveis e móveis (horizontal e vertical) | OK |
| 4 | Ataque com espada, pisão, dano por contato, espinhos, estalactite, invencibilidade | OK |
| 5 | Coleta de moedas/itens e pontuação | OK |
| 6 | Comportamento dos inimigos (patrulha, borda, investida, arremesso) | OK |
| 7 | Chefe: gatilho/portão, todos os estados, fase 2, projéteis, ondas, derrota, portal | OK |
| 8 | Controles touch: segurar, soltar, `touchcancel`, toque ultrarrápido | OK |
| 9 | Toques simultâneos (andar + pular, andar + atacar) e deslizar ◀↔▶ | OK |
| 10 | Mudança de orientação (aviso + pausa automática + “jogar assim mesmo”) | OK |
| 11 | Salvamento (desbloqueio, recordes, jogo concluído) no localStorage | OK |
| 12 | Reinício de fase, pausa/continuar, game over, voltar ao menu | OK |
| 13 | As 3 fases completas, incluindo saltos críticos com controles reais | OK |
| 14 | Responsividade (largura lógica adaptável, re-layout dos menus) | OK |
| 15 | Publicação em subdiretório (todos os testes rodam em `/fantasy-pixel-adventure/`) | OK |
| — | Desempenho com CPU 4× mais lenta (simulando celular intermediário) | 60 FPS |

Testes da versão 1.1 (`tests/shield-shop.test.cjs` e `tests/touch-mobile.test.cjs`):

| # | Teste | Resultado |
|---|---|---|
| 1 | Botões touch: tamanho mínimo de 44 px, sem sobreposição, dentro da tela, lado esquerdo e direito corretos | OK |
| 2 | Toques simultâneos: andar + escudo, escudo + pular, andar + atacar, andar + pular | OK |
| 3 | Movimentação durante os comandos (anda devagar defendendo; volta a correr ao soltar) | OK |
| 4 | Escudo ativa a postura de defesa (animação própria) pelo teclado e pelo toque | OK |
| 5 | Bloqueio de ataque frontal (contato e projétil) sem perder vida | OK |
| 6 | Ataque pelas costas não é bloqueado | OK |
| 7 | Resistência: consumo, quebra (escudo indisponível) e recuperação até o máximo | OK |
| 8 | Compra pela loja (toque/clique) desconta as moedas na hora | OK |
| 9 | Compra sem saldo é bloqueada (aviso e moedas intactas); Espada Lendária exige a fase 2 | OK |
| 10 | Poderes reais: queimadura (dano contínuo), lentidão (velocidade medida), choque (atordoa e salta), onda de luz (fere a distância e destrói projéteis) | OK |
| 11 | Troca de equipamento: visual e dano do cavaleiro mudam ao sair da loja | OK |
| 12 | Compras, espada equipada, melhorias e moedas gravadas no localStorage | OK |
| 13 | Persistência após fechar e abrir o navegador; game over não apaga nada | OK |
| 14 | Mercador nas 3 fases, área segura e loja pausando a fase (inimigos parados) | OK |
| 15 | Save antigo (v1) migrado sem perder fases, recordes e configurações; save corrompido é saneado | OK |
| — | "Voltar ao Checkpoint" no game over e dificuldade crescente entre as fases | OK |

Testes do novo protagonista (`tests/knight-sprites.test.cjs`):

| # | Teste | Resultado |
|---|---|---|
| 1 | PNGs RGBA com transparência, quadros 32×32, `knight.json` coerente, PNGs idênticos à arte-fonte | OK |
| 2 | Pixels nítidos (alfa só 0 ou 255) e cores somente da paleta; nada sai do quadro | OK |
| 3 | Altura de 29 px parado; pés na base do quadro em todas as poses no chão (sem deslocamento) | OK |
| 4 | Hitbox 10×18 na mesma posição de antes; base da hitbox = base do quadro | OK |
| 5 | Todas as animações tocam; direita sem espelhar e esquerda espelhada; pulo, queda, ataque com corte e defesa pelos controles | OK |
| 6 | Escudo à frente na defesa e atrás no ataque; cada espada aparece com sua cor no golpe | OK |
| 7 | Celular (iPhone 13 paisagem): cavaleiro visível, nítido e fora da área dos botões | OK |

---

## Limitações conhecidas

- **iPhone (Safari)**: não existe tela cheia nem trava de orientação para páginas web; o jogo usa toda a área disponível e mostra o aviso de girar. Adicionar à Tela de Início melhora a experiência.
- **iPhone no modo silencioso**: o iOS silencia o áudio WebAudio quando a chave lateral está no silencioso.
- O progresso fica salvo **por navegador e dispositivo** (localStorage). No modo privado/anônimo ele pode ser apagado ao fechar o navegador. Não há contas nem nuvem nesta versão.
- Os testes automatizados usaram Chromium com emulação de toque; recomenda-se também jogar em aparelhos reais (Safari/iOS e Chrome/Android) antes de divulgar.
- Abrir o `index.html` direto do disco (`file://`) não funciona por causa dos módulos ES; use um servidor local ou o GitHub Pages.
- O atalho `?level=N` só abre fases já desbloqueadas (`&debug` libera todas, útil para testes).
- As moedas vão para a bolsa assim que são coletadas e são gravadas a cada poucos segundos e nos checkpoints. Repetir uma fase dá as moedas de novo (é assim que se junta dinheiro para itens caros).
- O visual do cavaleiro (29 px) é mais alto que a hitbox (18 px), que foi mantida para não alterar a física: golpes que passam rente ao topo do elmo não causam dano.
- Na emulação de toque do Chrome (CDP) não dá para soltar um único dedo sem soltar os outros; os testes simulam isso soltando todos e recolocando os que continuam. Em aparelhos reais cada dedo é independente.

---

## Créditos e licenças

- Código, pixel art, fonte bitmap, músicas e efeitos: **originais deste projeto**.
- Paleta de cores baseada na *Sweetie 16* (GrafxKid), de uso livre.
- [Phaser 3](https://phaser.io) © Phaser Studio Inc., licença MIT (`lib/PHASER-LICENSE.md`).
