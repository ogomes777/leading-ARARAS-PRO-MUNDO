# ARARAS WORLD™ — Roadmap

Status: PLANNED · IN DEVELOPMENT · TESTING · IMPLEMENTED · VALIDATED · BLOCKED

## P0 — BETA 0.9 (esta atualização)
| Item | Status |
|---|---|
| Identidade SET77 Labs, BETA e parceiro Araras Bar | IMPLEMENTED |
| Tela de carregamento oficial com progresso real (após o túnel) | IMPLEMENTED |
| Menu principal (Jogar, Ranking, Perfil, Configurações, Sobre) | IMPLEMENTED |
| Marca d'água 777 no gameplay | IMPLEMENTED |
| Identificação simplificada (apelido + código de recuperação) | IMPLEMENTED |
| Recorde pessoal local e fila offline | IMPLEMENTED |
| Backend do ranking (SQL + RPCs com validação) | BLOCKED (projeto Supabase aguarda autorização) |
| Ranking global real | BLOCKED (depende do backend) |
| Sincronização e proteção básica contra fraude | IMPLEMENTED no código; TESTING após o backend |
| Documentação SET77 LOGBOOK | IMPLEMENTED |

## P1 — próximas atualizações
Mecânica de voo (DIVE/ROLL/FLAP/GLIDE do Blender), engenharia sonora, salvamento de progresso, missões, corrida de orientação, caça ao tesouro, conquistas, histórico de partidas, rankings por modalidade, semanais e mensais.

## P2 — expansão funcional e comercial
Interfaces definitivas, Conta Araras (vínculo do perfil visitante), integração com reservas/delivery/clube, inventário e personalização, vouchers (ex.: Drink do Explorador sem álcool, sem exigir consumo), painel administrativo, ARARAS CUP™.

## P3 — escalabilidade
Multiplayer (salas privadas, corridas, cooperativo, comunicação segura para crianças), modo história original, temporadas, expansão do mundo, PWA, apps, novos parceiros.

## TRILHA CINEMA — evolução visual (referências: reels "jogo de motoboy" e "herói voando")
Os dois vídeos mostram o mesmo método: em vez de pedir "deixa realista", ligar técnica por técnica.
Tradução para a arara: uma etapa por vez, cada uma com opção de desligar e teste no celular.

| # | Etapa | O que entra | Status |
|---|---|---|---|
| C1 | Camada de cinema | Bloom, raios de sol (luz volumétrica em tela), desfoque de velocidade com aberração, color grading por tema, vinheta, grão; vento nas árvores e palmeiras; opção Cinema/Leve/Desligado | IMPLEMENTED (0.9.2) |
| C2 | Luz e sombra | Sombra da arara no chão e na água (feito); arara iluminada pelo sol e pelo céu do tema, com contraluz dourado (feito); sombras das árvores perto da câmera e céu como luz de ambiente no mundo (falta) | IN DEVELOPMENT (0.9.3) |
| C3 | Chão de verdade | Ruído procedural + normal map + roughness no terreno: terra, pedra, areia na beira do rio e trilhas, misturadas por altura e inclinação | PLANNED |
| C4 | Árvores 3D | Árvores 3D de perto com galhos e copa em tufos, trocadas por distância (0.9.4); mangueira, cipós pendurados, bananeiras na beira de rios e lagos, grama 3D, samambaias e flores em volta da arara (0.9.5). Jatobá não entrou como espécie separada (as emergentes cumprem esse papel) | IMPLEMENTED (0.9.5) |
| C5 | Água viva | Reflexo planar de margens, árvores e bar no rio e nos lagos (modo Cinema), cáusticas no fundo raso, anéis de chuva na superfície, gotas e marolas finas no rasante (feito); espuma e névoa novas na cachoeira (falta) | IMPLEMENTED (0.9.6) |
| C6 | Clima e partículas | Gotas riscando a tela, respingos, relâmpago, chão molhado brilhando, arco-íris pós-chuva; pólen, folhas caindo, borboletas, bandos de pássaros, névoa nos vales | PLANNED |
| C7 | A arara | Penas com brilho PBR, animações do Blender (DIVE, ROLL, FLAP, GLIDE), pontas das asas e cauda reagindo ao vento, rastro de ar nas asas em alta velocidade | PLANNED |
| C8 | Noite | Araras Bar aceso como farol de volta para casa (sem inventar arquitetura), vagalumes, lua refletida na água | PLANNED |
| C9 | Sensação | Som do vento pela velocidade, whoosh nas curvas, mata, chuva, trovão, cachoeira 3D; chute de FOV e tremor leve na arrancada | PLANNED |
| C10 | Desempenho | Perfis automáticos por aparelho e medição em iPhone/Android reais | PLANNED |

## TRILHA JOGABILIDADE
| # | Etapa | O que entra | Status |
|---|---|---|---|
| J1 | Controle e ritmo | Sem zoom no celular, joystick livre, asas automáticas, câmera perto, partida mais rápida, sequência ×5, portais de vento, desafios-relâmpago, troféus e medalhas | IMPLEMENTED (0.9.7) |
| J2 | Curiosidade | Segredos no mapa (ninhos, baús de lembranças), desafio do dia, recompensas visuais (rastros e cores de asa ganhos voando) | PLANNED |
| J3 | Bar novo | Maquete do bar do responsável no lugar do bar atual | AGUARDANDO ARQUIVO |
