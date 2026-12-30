# ARARAS WORLD™ · Asset Pipeline V2 (Poly Haven)

Versão do jogo: **0.9.12-beta** (base medida: 0.9.11-beta, commit `97993ca`). Data: 30/12/2026.
Licença dos assets: **CC0** (Poly Haven, https://polyhaven.com). URLs, tamanhos e MD5 vieram da API oficial (`/files/{id}` e `/info/{id}`), com User-Agent SET77/Araras World. O jogo não consulta a API em tempo real.

## Onde fica cada coisa
| Pasta | Conteúdo | No git? |
|---|---|---|
| `assets-source/polyhaven/<id>/` | pacotes originais (.gltf, .bin, texturas 2K, .hdr 2K) | **não** (≈399 MB) — recriados com MD5 conferido por `node scripts/polyhaven-fetch.mjs P0` (ou `P1`) |
| `assets-source/polyhaven/plan.json` | plano consultado na API (arquivos, URLs, tamanhos, MD5) | sim |
| `assets-source/polyhaven/manifest.json` | ID, link, licença, versão, tamanho, MD5 + SHA-256 de cada arquivo, status | sim |
| `assets-source/polyhaven/defer.json` | assets adiados e motivo | sim |
| `assets/jogo/ph/` | runtime otimizado (3,16 MB no total) | sim |
| `scripts/asset-pipeline/` | `build.mjs` (otimização), `preview.html` (prévia), `impostor.cjs` | sim (ferramentas fora do build da Vercel) |

Recriar o runtime: `cd scripts/asset-pipeline && npm i` → na raiz: `node scripts/asset-pipeline/build.mjs` → servidor na porta 4190 → `node scripts/asset-pipeline/impostor.cjs` → `node scripts/polyhaven-manifest.mjs`.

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
