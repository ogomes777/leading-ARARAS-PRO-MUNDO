# SET77 LOGBOOK™ — ARARAS WORLD™

*Nothing learned is lost.*

## 28/11/2026 — BETA 0.9.0
**Feito**
- Tela de carregamento oficial (arte SET77 × Araras) depois do túnel, com barra dourada e porcentagem real: montagem da floresta, cachoeira e palmeiras, texturas pendentes e compilação de shaders. Botão de tentar novamente em falhas.
- Menu principal provisório (Jogar, Ranking global, Perfil, Configurações, Sobre o jogo), selo BETA, assinatura SET77 Labs e Araras Bar.
- Marca d'água 777 discreta no gameplay.
- Perfil de visitante (apelido, segredo local, código de recuperação), recorde local, fila offline e sincronização.
- SQL do backend do ranking com validações.
- Correções: poças falsas na água, faixas no céu ao olhar para cima, temas noite e pôr do sol, mesa rochosa maior com encostas de pedra, lago da cachoeira ligado ao rio por um canal, grama sem quadriculado, anéis contam nos dois sentidos, bônus de pirueta no anel e combo arrancada + pirueta, companheiras acompanham a pirueta, resolução maior no desktop.

**Bloqueio**
- Criação do projeto Supabase "ARARAS WORLD" (org SET77 LABS) negada pela política de permissões da sessão. Ranking global aguarda autorização.

**Testes**
- Navegador sem GPU (desktop e celular simulado): túnel → carregamento → menu → apelido → jogo → encerrar partida → resultado → ranking (estado "em ativação"). Sem erros de console. Recorde local gravado.
- Não testado: ranking real com dois jogadores, persistência no servidor, outro aparelho (dependem do backend).

**Próximo**
- Autorizar e criar o projeto Supabase, aplicar o SQL, preencher `aw-config.js`, validar os 10 critérios do briefing no board `dev`.

## 29/12/2026 — Trilha Cinema C1
**Referências**: dois reels (jogo de motoboy em 10 técnicas; herói voando em 8 técnicas). Lista completa em `ROADMAP.md › TRILHA CINEMA`.

**Feito**
- `assets/jogo/post.js`: a imagem pronta é copiada da tela e passa por bloom (dual kawase), raios de sol em direção ao sol, desfoque radial pela velocidade, grading por tema, vinheta e grão. Desligado = jogo idêntico ao anterior.
- `world.js`: vento em troncos e copas (curva y², base presa) e tremor nas folhas.

**Testes**
- Navegador sem GPU: túnel (`?pular`) → carregamento → menu → jogo, em Cinema e Desligado. Sem erros de console. FPS do software não representa GPU real.
- Não testado: celular real.

## 29/12/2026 — Trilha Cinema C2 (parte 1)
**Feito**: sombra da arara (`updateShadow` em `game.js`, camada 1 sobre a água) e luz da arara por tema (`birdLight`).
**Testes**: navegador sem GPU, tema Dia, voo rasante a 9 m: sombra aparece sob a arara, orientada pelas asas, sem erros. Captura em `docs/cinema-c2-sombra.png`.
**Falta em C2**: sombras das árvores e céu como luz de ambiente no mundo.

## 29/12/2026 — Trilha Cinema C4 (parte 1)
**Feito**: `treeHi()` em `world.js` gera uma versão 3D por espécie (sorteio próprio, não altera a posição das árvores); `treeLod()` troca a cada 0,35 s as mais próximas (raio 290 m desktop / 170 m celular; limite 90 / 36 por espécie).
**Correção**: emenda dos segmentos do tronco sem fresta (sobreposição).
**Testes**: navegador sem GPU, tema Dia, close-ups de três espécies e voo rasante. Sem erros. Captura em `docs/cinema-c4-arvores.jpg`. Teste interno: `?pular` também expõe `__W` para os close-ups.
**Não medido**: custo em GPU real e celular.

## 29/12/2026 — Trilha Cinema C4 (parte 2)
**Feito**: `flora.js` (campo de grama, samambaias e flores com raio de 74 m no desktop e 46 m no celular, recalculado a cada 20% do raio, posição fixa no mundo por hash; altura e cor tiradas da própria malha do terreno; só nasce onde o chão é verde). Bananeiras fixas (900 desktop / 320 celular). Mangueira em `SPECIES`; cipós em `treeHi()`.
**Correções no caminho**: verso preto das folhas finas (frente e verso com a mesma luz), grama clara demais e flores pequenas.
**Atenção**: a mangueira entrou no sorteio das espécies, então algumas árvores trocaram de espécie no mapa (posições continuam as mesmas).
**Testes**: navegador sem GPU, tema Dia, rasante a 4 m e beira do rio. Sem erros. Captura em `docs/cinema-c4-chao-vivo.jpg`.
**Não medido**: custo em GPU real e celular (a grama é a parte mais pesada: até ~7 mil tufos no desktop).

## 29/12/2026 — Trilha Cinema C5
**Feito**: `REFL` em `game.js` (câmera espelhada no nível da água, plano de corte oblíquo, só materiais opacos; o céu continua vindo do shader da água, misturado pelo alfa do reflexo). `SPLASH` (gotas) e marolas reaproveitadas. Em `world.js`: cáusticas no terreno submerso, anéis de chuva e mistura do reflexo no shader da água.
**Correções no caminho**: função de cáusticas trocada (a primeira perdia precisão nas coordenadas do mundo e clareava tudo); erro `MOBILE` antes da inicialização; marola antiga virava halo; lista de objetos do reflexo recalculada no máximo 1×/s.
**Descoberta**: os testes anteriores em navegador sem GPU rodavam com qualidade reduzida automaticamente (FPS baixo), então reflexo e Cinema pleno só apareceram a partir deste teste. `?pular` agora fixa a qualidade.
**Testes**: pôr do sol, voo baixo sobre o rio, com Cinema e com Leve. Sem erros. Captura em `docs/cinema-c5-agua.png`.
**Custo**: o reflexo redesenha o mundo (sem grama/flores) em meia resolução; no celular, que abre em Leve, fica desligado. Não medido em GPU real.

## 30/12/2026 — Jogabilidade 1 (0.9.7)
**Pedido**: jogo travando, zoom ao tocar duas vezes no celular, câmera longe, botões difíceis, mais dinâmica, premiações e curiosidade para prender as crianças.
**Feito**: novo módulo `assets/jogo/play.js` (sequência, portais de vento, desafios-relâmpago, troféus, medalha). Joystick livre e asas automáticas em `game.js`. Bloqueio de zoom em `game.js`/`index.html` do jogo e em `portal-intro.js` (só enquanto o jogo está aberto no site). Grama do `flora.js` mais leve no celular.
**Causa provável da travada**: a grama em volta da câmera era refeita inteira a cada ~9 m (≈5×/s em velocidade), ~2.300 pontos por vez. Agora ~800 pontos a cada ~11 m, e some acima de 60 m no celular.
**Publicação**: a Vercel tira a barra final de `/assets/jogo/`; o jogo agora reconhece os dois endereços, e a página do jogo não fica mais em cache de 1 ano.
**Testes**: navegador sem GPU, desktop e celular emulado (844×390): desafio, sequência ×3, portais, cartão de troféu, fim de partida com medalha e painel de troféus. Sem erros. Captura em `docs/jogabilidade-097.jpg`.
**Sem sorteio nem compra**: tudo se ganha voando. **Não medido**: desempenho em celular real.
**Próximo**: maquete do bar enviada pelo responsável substitui o bar atual do jogo.

## 30/12/2026 — Interface limpa (0.9.8)
**Pedido**: botões e caixas de diálogo mais clean, como em jogos modernos; reel de referência (voo de drone com HUD só de texto e barra segmentada).
**Feito**: folha de estilo "interface limpa" no fim de `assets/jogo/index.html` (sobrepõe a anterior, sem apagar), barra de voo atualizada por `play.js`, ícones nos botões de toque.
**Do reel**: das 12 técnicas visuais citadas, o jogo já tem céu HDRI, shader de água, reflexo planar, texturas, sombras, partículas, mapa de ambiente, raios de sol e color grade; faltam oclusão de ambiente e path tracing (pesados para celular).
**Testes**: celular emulado e desktop, jogo, menu e configurações. Sem erros. Captura em `docs/ui-limpa-098.jpg`.
