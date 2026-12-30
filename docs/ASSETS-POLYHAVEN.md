# ARARAS WORLD™ · Asset Pipeline V2 (Poly Haven)

> Seções abaixo de "Onde fica cada coisa" descrevem a 0.9.12 (região piloto); a 0.9.13 levou a flora real ao mapa todo.

Versão do jogo: **0.9.12-beta** (base medida: 0.9.11-beta, commit `97993ca`). Data: 30/12/2026.
Licença dos assets: **CC0** (Poly Haven, https://polyhaven.com). URLs, tamanhos e MD5 vieram da API oficial (`/files/{id}` e `/info/{id}`), com User-Agent SET77/Araras World. O jogo não consulta a API em tempo real.

## 0.9.13 — flora real no mapa todo (30/12/2026)
Pedido do responsável: árvores de verdade (não cartões de folha inventados), grama, e os modelos `fir_tree_01`, `grass_medium_01`, `searsia_burchellii`, `boulder_01`, `dead_tree_trunk_02`, `sand_rocks_small_01`, `quiver_tree_02`.

- **Folhas originais.** `scripts/asset-pipeline/build-flora.mjs` lê cada folha do modelo (componente da malha), ajusta um quadrado de 2 triângulos no retângulo de UV dela e mantém a textura e o recorte alfa originais do Poly Haven. Ficam as folhas da casca da copa e do topo, que são as que aparecem, ampliadas para a copa continuar cheia. Tronco e galhos grossos são simplificados com meshoptimizer.
- **Pinheiro.** O `fir_tree_01` tem as agulhas modeladas uma a uma (805 mil tirinhas de 0,1 m), sem cartões. A copa foi refeita com os raminhos fotografados da própria textura do pinheiro, colocados onde as agulhas originais estão e apontando para fora do tronco.
- **Mata.** As árvores verdes procedurais foram trocadas por árvores-da-ilha 01/02 reais **nas mesmas posições** da mata aprovada. Uma árvore companheira ao lado de metade delas compensa a copa mais aberta. Pinheiros ficam nas partes altas da serra. Ipês rosa e amarelo, coqueiros e buritis continuam como estavam: o Poly Haven não tem essas espécies.
- **Novos elementos:**
  - arbustos (searsia) nos campos;
  - pau-de-aljava no chapadão da cachoeira e nas encostas rochosas;
  - pedregulhos nos cumes, encostas e margens (forma simplificada com rocha triplanar, porque as milhares de ilhas de UV do escaneamento travavam a redução);
  - troncos caídos no chão da mata;
  - pedrinhas nas margens de lagos e rio;
  - touceiras de capim e samambaias reais em volta da câmera (até 115 m), normalizadas para 1,2–2,5 m, já que os tufos originais têm 15–28 cm.
- **LOD com teto:**
  - árvores: LOD0 para as 22 mais próximas de cada tipo (até 240 m), LOD1 para as 160 seguintes (até 900 m) e impostor de três vistas (frente, lado e topo) até 4,2 km;
  - o que fica atrás da câmera vira impostor;
  - no celular os tetos são menores; no modo leve não há LOD0, capim nem samambaia.
- **Desktop, contagens:** 9.168 árvores reais, 1.500 arbustos, 260 paus-de-aljava, 650 pedregulhos, 320 troncos caídos e 300 grupos de pedrinhas.
- **Celular em modo leve:** cerca de 2.000 árvores e 30–45% dos demais elementos.
- **Runtime:** `assets/jogo/ph` tem 8,4 MB no total, baixados depois do túnel. A página do jogo ficou com +4,4 MB no desktop (39,5 MB) e +3,4 MB no celular (36,5 MB) em relação à 0.9.12.

### Métricas 0.9.13 (Chromium + SwiftShader, sem GPU; só comparação relativa, com oscilação de ~10% entre rodadas)
FPS · draw calls · triângulos (inclui a passada de reflexo da água) · heap JS.

| Desktop 1280×720 | 0.9.12 | 0.9.13 |
|---|---|---|
| Saída do túnel | 8,1 · 124 · 11,2 mi · 111 MB | 7,2–8,5 · 147–171 · 12,0 mi · 102–106 MB |
| Rio | 7,6 · 318 · 11,9 mi · 93 MB | 5,6–6,1 · 311–336 · 14,8 mi · 101–125 MB |
| Serra | 9,5 · 104 · 7,5 mi · 105 MB | 7,6–8,0 · 132 · 10,4 mi · 96–102 MB |

| Celular 844×390 (modo leve) | 0.9.12 | 0.9.13 |
|---|---|---|
| Saída / Rio / Serra (FPS) | 61,7 / 30,3 / 44,0 | 78,0 / 31,8 / 51,5 |
| Triângulos (saída) | 1,25 mi | 0,82 mi |

- **Tempo até o jogo aparecer** (site → jogo, desktop simulado): 28–29 s na 0.9.12 e 25–32 s na 0.9.13, sem piora.
- **Testes de navegador:** sem erros de página. O fluxo de saída do jogo para o site continua funcionando.
- **Riscos:**
  - o desktop simulado perde até ~20% de FPS na vista do rio e da serra;
  - não foi medido em GPU real nem em aparelho real;
  - a biblioteca de originais passou de 600 MB por causa do pacote do pinheiro (487 MB). Ela continua fora do git e do site.
- **Ficou de fora:**
  - `tree_small_02`, porque as folhas vêm em cachos e a redução não preserva o formato;
  - `jacaranda_tree` (219 MB de geometria).

Imagens: `docs/flora-antes-depois-0913.jpg` (0.9.12 à esquerda, 0.9.13 à direita), `docs/flora-mata-0913.jpg` e `docs/flora-modelos-0913.jpg`.

Recriar a flora: `node --max-old-space-size=12000 scripts/asset-pipeline/build-flora.mjs`, depois o servidor na porta 4190 e `node scripts/asset-pipeline/impostor-flora.cjs itree1 itree2 fir_a fir_b`. A prévia local fica em `scripts/asset-pipeline/flora.html?n=itree1,fir_a`.

## Onde fica cada coisa
| Pasta | Conteúdo | No git? |
|---|---|---|
| `assets-source/polyhaven/<id>/` | pacotes originais (.gltf, .bin, texturas 2K, .hdr 2K) | **não** (≈399 MB) — recriados com MD5 conferido por `node scripts/polyhaven-fetch.mjs P0` (ou `P1`) |
| `assets-source/polyhaven/plan.json` | plano consultado na API (arquivos, URLs, tamanhos, MD5) | sim |
| `assets-source/polyhaven/manifest.json` | ID, link, licença, versão, tamanho, MD5 + SHA-256 de cada arquivo, status | sim |
| `assets-source/polyhaven/defer.json` | assets adiados e motivo | sim |
| `assets/jogo/ph/` | runtime otimizado (3,16 MB no total) | sim |
| `scripts/asset-pipeline/` | `build.mjs` (pedras, capim, terreno, céus), `build-flora.mjs` (árvores, arbustos e objetos), `flora.html` (prévia), `impostor-flora.cjs` | sim (ferramentas fora do build da Vercel) |

Recriar o runtime: `cd scripts/asset-pipeline && npm i` → na raiz: `node scripts/asset-pipeline/build.mjs` e `node --max-old-space-size=12000 scripts/asset-pipeline/build-flora.mjs` → servidor na porta 4190 → `node scripts/asset-pipeline/impostor-flora.cjs itree1 itree2 fir_a fir_b` → `node scripts/polyhaven-manifest.mjs`.

## Status por asset
**P0 (14)** — baixados 13 (167,9 MB, dentro do limite de 250 MB):
- Integrados: `syferfontein_0d_clear_puresky`, `qwantani_sunset_puresky`, `qwantani_puresky` (HDR 512×256 só para iluminação de ambiente; o céu visível continua o aprovado), `cliff_side`, `rocky_terrain` (relevo de pedra no terreno), `rock_moss_set_01` (pedras do mapa todo), `island_tree_01` (região piloto), `fern_02`, `grass_medium_01` (chão dos bosques piloto).
- Existente: `aerial_grass_rock` (o terreno já usa uma textura aérea de grama e pedra do Poly Haven).
- Baixados para a biblioteca, sem integração: `forrest_ground_01`, `leafy_grass`, `bark_willow_02`.
- **Adiado:** `jacaranda_tree` — 219 MB, dos quais 199 MB são geometria (a versão 1K tem 205 MB). Sozinho estoura o orçamento do P0.

**P1 (12)** — baixados para a biblioteca após validar o P0 (229,8 MB; total 397,7 MB < 600 MB). Nenhum integrado nesta etapa.
**P2 (8)** — adiados: opcionais, só com ganho visual comprovado.

## Otimização
| Runtime | Origem | Resultado |
|---|---|---|
| `rocks_l0.glb` / `rocks_l1.glb` | 6 rochas, ~48 mil tri, 3,1 MB | LOD0 420–1.406 tri/rocha (79 KB) · LOD1 80–264 tri (29 KB) · meshopt |
| `tree_l0.glb` / `tree_l1.glb` / `tree_imp.webp` | 1,6 milhão de tri, 76 MB | LOD0 4.386 tri (106 KB) · LOD1 1.150 tri (32 KB) · impostor 512×256 (52 KB) |
| `fern.glb` / `grass.glb` | 4 + 17 variantes | samambaia 431–1.311 tri · só tufos médios do capim (150–900 tri) |
| texturas | 2K JPG | 1024 (desktop) e 512 (celular), JPG mozjpeg |
| céus | HDR 2K (4–4,4 MB) | 512×256 RGBE (512 KB cada); só o do tema atual é carregado |

Folhagem da árvore: as 44 mil folhas viraram 1.150 cartões (k-means), com textura feita das próprias folhas do pacote; os 8 mil gravetos saem (ficam sob a copa). KTX2/Basis não foi usado (sem codificador no ambiente); geometria com meshopt + decodificador oficial do Three r170.

## Integração no jogo (`assets/jogo/ph.js`)
- Carregado na montagem do continente (depois do túnel), sob demanda; cada parte falha sem quebrar o mundo (as pedras procedurais continuam de reserva).
- LOD por instância a cada 0,35 s (InstancedMesh): pedras LOD0 até 160 m; árvores LOD0 240 m / LOD1 800 m / impostor até 3,2 km (celular 150/520/2,6 km); chão só até 170 m (110 m no celular).
- Modo leve: celulares com ≤4 GB ou ≤4 núcleos usam 26 árvores, sem cobertura de chão nem rocha no terreno; quando o jogo reduz a qualidade (AUTOQ < 0,7) as distâncias caem 40%.
- Vento: as árvores e o chão usam o mesmo `windify` do mundo. Espécies brasileiras (buritis, ipês, coqueiros, bananeiras) não foram trocadas.
- Perda de contexto WebGL: céus HDR e o ambiente da arara são refeitos quando o contexto volta (o da arara era um defeito anterior, corrigido).

## Métricas (Chromium headless + SwiftShader, sem GPU — servem só para comparar antes/depois, não representam aparelhos reais)
Mesmas poses, mundo completo montado. FPS · draw calls · triângulos · heap JS.

| Desktop 1280×720 | 0.9.11 | 0.9.12 |
|---|---|---|
| Saída do túnel | 8,8 · 156 · 11,19 mi · 78 MB | 8,1 · 124 · 11,20 mi · 111 MB |
| Rio | 7,6 · 296 · 11,86 mi · 77 MB | 7,6 · 318 · 11,89 mi · 93 MB |
| Serra | 10,3 · 88 · 7,50 mi · 77 MB | 9,5 · 104 · 7,51 mi · 105 MB |
| Bytes da página do jogo | 33,1 MB | 35,1 MB (+2,0 MB sob demanda) |

| Celular 844×390 (modo leve) | 0.9.11 | 0.9.12 |
|---|---|---|
| Saída / Rio / Serra (FPS) | 61,0 / 30,0 / 45,0 | 61,7 / 30,3 / 44,0 |
| Bytes | 32,1 MB | 33,1 MB (+0,9 MB) |

Carga inicial do jogo não mudou: os novos arquivos só baixam depois do túnel. Os 26 MB da arara (GLB mestre) continuam sendo o maior peso.
O heap JS sobe 15–33 MB no desktop (geometria convertida para float e texturas). Não medido em aparelho real.

## Riscos e pendências
- Pacotes originais fora do git: vivem neste ambiente e são recriados pelo script (MD5 conferido). Para guardar cópia permanente, usar um armazenamento de arquivos (ex.: Git LFS ou bucket).
- FPS real em celular e desktop com GPU **não medido**; ver na prévia e em aparelhos.
- Serra: −9% de FPS em SwiftShader pela textura de rocha (uma leitura extra por pixel inclinado).
- Pedras ainda sem recorte por região (InstancedMesh global com LOD); árvores só na região piloto.
- Próximos passos sugeridos: `boulder_01` nos cumes, `river_small_rocks` nas margens, `island_tree_02`/`tree_small_02` como variações, jacarandá com decimação offline antes de entrar.

## 0.9.14 — mata mais fechada, trilhas e cachoeira (medição)
Mesma máquina e método da tabela acima (SwiftShader, sem GPU; só para comparar). Tempo fixado em dia limpo durante a medição.

| Vista | 0.9.13 desktop | 0.9.14 desktop | 0.9.13 celular | 0.9.14 celular |
|---|---|---|---|---|
| Saída do túnel | 7,2 fps · 147 draws | 7,3 fps · 154 draws | 78 fps · 55 draws | 63 fps · 64 draws |
| Rio | 5,6 fps · 311 draws | 5,9 fps · 324 draws | 32 fps · 85 draws | 26 fps · 91 draws |
| Serra | 8,0 fps · 132 draws | 8,0 fps · 133 draws | 51 fps · 43 draws | 49 fps · 48 draws |

- O celular ficou um pouco mais pesado no rio (mais buritis, coqueiros e árvores de companhia). Continua acima da 0.9.12 na saída e na serra. Não foi medido em aparelho real.
- Pedras novas (boulder_01) em volta do poço da cachoeira, no riacho e encaixadas no paredão da mesa; árvores-da-ilha formando paredes nas trilhas.
