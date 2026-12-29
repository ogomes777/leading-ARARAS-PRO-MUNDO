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
