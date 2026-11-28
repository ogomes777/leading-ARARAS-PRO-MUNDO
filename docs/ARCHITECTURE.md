# ARARAS WORLD™ — Arquitetura

```
Landing (index.html) ─ portal + vídeo ─► iframe assets/jogo/?embed=1
assets/jogo/
  index.html        UI provisória (HUD, menu, painéis, carregamento)
  game.js           Game Client: voo, câmera, itens, provas, HUD, menu, fluxo de partida
  world.js          Mundo 3D (céu e temas, terreno, água, cachoeira, floresta, nuvens, túnel)
  bar.js            Araras Bar (blockout)
  leaderboard.js    Score System + Sync Layer (sem dependências; fetch para RPCs Supabase)
  aw-config.js      URL e chave PÚBLICA do backend (vazio = ranking desligado)
docs/supabase/001_araras_world_leaderboard.sql   Backend do ranking
```

**Fluxo:** Game Client → Score System (`finishRun`) → Sync Layer (fila em localStorage, envia ao voltar a conexão) → Backend (RPCs) → Global Leaderboard.

## Ranking
- Tabelas `aw_players` e `aw_scores` com RLS ativo e **sem políticas**: o cliente não lê nem grava direto.
- Acesso só por funções `SECURITY DEFINER`: `aw_register_player`, `aw_submit_score`, `aw_leaderboard`, `aw_player_rank`.
- Identidade: o cliente gera um segredo aleatório de 192 bits; o servidor guarda só o hash (bcrypt). O apelido não é credencial.
- Um recorde por jogador, por board e modo (`primary key (player_id, board, mode)`); pontuação menor não substitui a maior.
- **Desempate:** quem alcançou a pontuação primeiro fica à frente (`order by best_score desc, achieved_at asc`; `rank()` repete a posição em empates exatos).
- **Boards:** `beta` (produção, começa vazio) e `dev` (localhost ou `?board=dev`), para não contaminar o ranking público.
- **Antifraude básico:** segredo por jogador, limite de 1 envio a cada 10 s, duração entre 15 s e 6 h, teto de `duração × 150 + 5000` pontos, apelido validado.
- **Limitação:** o jogo roda no navegador; a pontuação é calculada no cliente. Resultados gerados offline entram na fila e são enviados depois; o servidor só valida plausibilidade. Validação forte exigiria replay/telemetria (P1).
- Credenciais administrativas nunca vão para o frontend; só a chave pública.
