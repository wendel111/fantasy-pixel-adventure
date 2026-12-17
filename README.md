# Fantasy Pixel Adventure

Jogo de plataforma 2D em **pixel art** com tema de fantasia medieval, feito com **HTML5 + JavaScript + Phaser 3 (Arcade Physics)**.
Roda direto no navegador, sem instalação, e foi pensado **primeiro para celulares** (Android e iPhone), em modo paisagem.

Um pequeno cavaleiro atravessa a **Floresta Encantada** e a **Caverna Sombria** até chegar ao **Castelo Amaldiçoado**, onde enfrenta **Malvorn, o Rei Lich**.

---

## Como jogar

| Ação | Celular (botões na tela) | Teclado |
|---|---|---|
| Andar | ◀ ▶ (segure para correr) | Setas ou A / D |
| Pular | ▲ (segure para pular mais alto) | Espaço, ↑, W ou Z |
| Atacar | Espada | X, J ou C |
| Pausar | Botão ❚❚ no canto | ESC ou P |

- Pule na cabeça de slimes, morcegos, goblins, esqueletos e magos (o cavaleiro sombrio tem elmo com espinho: use a espada).
- **Moedas** (+10), **gemas** (+500), **corações** (recuperam 1 de vida) e **elmos dourados** (vida extra).
- **Checkpoints** (bandeiras) salvam o ponto de retorno e restauram a vida.
- Cair em buraco ou lava tira 1 de vida e devolve o jogador ao último chão seguro.
- O **portal mágico** conclui a fase. Bônus: +500 por vida restante e +1000 por coletar todas as moedas.

### Chefe final — Malvorn, o Rei Lich
- **Escudo mágico**: enquanto flutua, a espada não o fere.
- **Ataques**: bolas de fogo (1, 3 ou 5 em leque), mergulho esmagador com **ondas de choque** que correm pelo chão (pule-as).
- **Vulnerabilidade**: depois de esmagar o chão ele fica **atordoado** e sem escudo. É hora de atacar!
- **Fase 2** (metade da vida): mais rápido, leques maiores e invoca morcegos.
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
├── src/
│   ├── config/
│   │   ├── constants.js    # Física, pontuação, resolução, paleta
│   │   ├── levels.js       # As 3 fases em ASCII + temas visuais
│   │   └── music.js        # Partituras chiptune
│   ├── art/                # PIXEL ART (gerada por código, sem arquivos de imagem)
│   │   ├── draw.js         # Utilitários: ASCII → pixels, contorno, espelhamento
│   │   ├── sprites.js      # Cavaleiro, inimigos, chefe, itens, efeitos
│   │   ├── world.js        # Tilesets, decorações, fundos em parallax
│   │   ├── font.js         # Fonte bitmap 5×7 com acentos do português
│   │   └── ui.js           # Painéis e ícones da interface
│   ├── entities/
│   │   ├── Player.js       # Cavaleiro (movimento, pulo, ataque, dano)
│   │   ├── Enemies.js      # Slime, Morcego, Goblin, Esqueleto, Cavaleiro sombrio, Mago
│   │   ├── Boss.js         # Malvorn, o Rei Lich
│   │   └── Hazards.js      # Plataformas móveis, barra de fogo, estalactite
│   ├── systems/
│   │   ├── TextureFactory.js  # Registra texturas e animações
│   │   ├── LevelParser.js     # ASCII → tilemap + entidades (auto-tiling)
│   │   ├── AudioSystem.js     # Sintetizador WebAudio (música + efeitos)
│   │   ├── SaveSystem.js      # localStorage com validação
│   │   └── Effects.js         # Partículas e textos flutuantes
│   ├── controls/
│   │   ├── TouchControls.js   # Botões touch (Pointer Events, multitoque)
│   │   └── InputController.js # Une teclado + toque
│   ├── scenes/             # Boot, Menu, LevelSelect, Settings, HowTo, Game, HUD, overlays
│   └── ui/                 # Texto bitmap e botões com navegação por teclado
├── tools/
│   ├── validate-levels.mjs # Valida as fases (dimensões, itens obrigatórios)
│   ├── gallery.html        # Galeria de todos os sprites gerados
│   └── make-icons.html     # Gera os ícones PNG
└── tests/                  # Testes automatizados com Playwright
```

> **Por que não há PNGs de personagens em `/assets`?** Toda a arte é **original e gerada por código** a partir de desenhos em ASCII (`src/art/`). Isso elimina problemas de licença de terceiros, deixa o carregamento quase instantâneo (só código, cerca de 1,2 MB com o Phaser) e facilita ajustes. Para ver todos os sprites, abra `tools/gallery.html`. Se quiser usar imagens próprias no futuro, basta carregá-las no `BootScene` com as mesmas chaves de textura.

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

---

## Limitações conhecidas

- **iPhone (Safari)**: não existe tela cheia nem trava de orientação para páginas web; o jogo usa toda a área disponível e mostra o aviso de girar. Adicionar à Tela de Início melhora a experiência.
- **iPhone no modo silencioso**: o iOS silencia o áudio WebAudio quando a chave lateral está no silencioso.
- O progresso fica salvo **por navegador e dispositivo** (localStorage). No modo privado/anônimo ele pode ser apagado ao fechar o navegador. Não há contas nem nuvem nesta versão.
- Os testes automatizados usaram Chromium com emulação de toque; recomenda-se também jogar em aparelhos reais (Safari/iOS e Chrome/Android) antes de divulgar.
- Abrir o `index.html` direto do disco (`file://`) não funciona por causa dos módulos ES; use um servidor local ou o GitHub Pages.
- O atalho `?level=N` só abre fases já desbloqueadas (`&debug` libera todas, útil para testes).

---

## Créditos e licenças

- Código, pixel art, fonte bitmap, músicas e efeitos: **originais deste projeto**.
- Paleta de cores baseada na *Sweetie 16* (GrafxKid), de uso livre.
- [Phaser 3](https://phaser.io) © Phaser Studio Inc., licença MIT (`lib/PHASER-LICENSE.md`).
