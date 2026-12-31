# Changelog

## 0.9.16-beta — 30/12/2026 (ARARAS WORLD™ · Corrida de Orientação e Vulcão)
- Corrida de Orientação (Circuito SET77), no menu "Corrida":
  - 14 controles numerados pelo mapa (lagoas, trilhas, cachoeira, Araras), com chegada na Alameda dos Patrocinadores;
  - você passa por dentro de cada anel na ordem e escolhe o caminho;
  - contagem 3-2-1, cronômetro, diferença para o recorde em cada controle e medalhas de ouro, prata e bronze;
  - o seu melhor voo vira um fantasma azul que corre junto na próxima tentativa;
  - só o controle atual (dourado, com feixe de luz) e o seguinte aparecem.
- Outdoors ao lado de cada controle aberto da corrida, virados para quem chega.
- Vulcão Brasa no sudeste do mapa:
  - cone de basalto com sulcos, cratera com lago de lava e três rios de lava que brilham à noite;
  - coluna de fumaça e erupções de tempos em tempos, com bombas de lava e estrondo;
  - ronco grave quando a arara chega perto;
  - corrente quente em cima da cratera que joga a arara para o alto;
  - no modo Jogar, passar por cima da cratera durante a erupção dá o bônus "CORAGEM NO VULCÃO".
- Vulcão no minimapa e no atlas.
- docs/CORRIDA-ONLINE-SKINS.md: o que já existe, o que falta para jogar online e vender skins, e o que não precisa.

## 0.9.15-beta — 30/12/2026 (ARARAS WORLD™ · Reino do Gelo, patrocinadores e som ambiente)
- Mapa maior e quadrado (9,4 km): o mundo verde continua igual, com serras novas dos dois lados e o Reino do Gelo ao norte. No limite do mapa sobe uma muralha de serra (sem área preta, sem terreno cortado) e a arara faz a curva de volta sozinha.
- Reino do Gelo: neve no chão e caindo do céu, rio e Lago Congelado, cristais espetados, esculturas de gelo (espirais e ondas congeladas) e o Caminho dos Arcos de Gelo: arcos espinhosos que dão impulso e tocam um som de cristal. Neblina e luz ficam mais frias ao entrar.
- Floresta dos Patrocinadores: alameda de outdoors com luz à noite. Primeiro patrocinador: SET77 Labs; também tem Araras Bar, o próprio ARARAS WORLD e "Seu outdoor aqui" (cota disponível). Mais outdoors espalhados pelo mapa (saída do túnel, bar, Lagoa Dourada, chapadão, entrada do gelo).
- Buritis refeitos: cada folha nasce de um talo preso no topo do tronco, com capitel e bainhas; acabou a separação entre tronco e copa. Nada de coqueiro ou árvore tropical na neve.
- Minimapa e mapa grande com textura nova: profundidade da água, espuma na margem, variação do capim, mata, areia, rocha nas encostas, sombreado do relevo, curvas de nível e neve. Três lugares novos no atlas.
- Som ambiente (todo sintetizado): chuva com pingos nas folhas, vento que acompanha a velocidade e as rajadas da tempestade, passarinhos de dia (cantoria quando a chuva passa e no amanhecer), grilos à noite, vento uivando e cristais tilintando no gelo.
- Trovão novo: estalo seco quando o raio cai perto e ronco que rola e vai sumindo. Raio novo: canal em zigue-zague com galhos e sub-galhos, núcleo branco com halo azul, líder descendo antes do clarão, re-descargas piscando e clarão no chão.
- Como vender uma cota: coloque a arte 2:1 do patrocinador em assets/jogo/patrocinio/ e preencha `art` na entrada "cota" de SPONSORS em assets/jogo/patrocinio.js.

## 0.9.14-beta — 30/12/2026 (ARARAS WORLD™ · dia que passa, tempestade, trilhas e cachoeira)
- O jogo sempre começa no amanhecer e o dia passa sozinho (um dia inteiro em 10 minutos de voo): amanhecer, dia, pôr do sol, anoitecer e noite, com céu, luz, cores e neblina se misturando sem salto. Relógio minimalista embaixo do minimapa (arco com sol/lua e a hora). Em Configurações dá para travar uma hora fixa.
- Chuva sozinha de vez em quando durante o dia. À noite vem uma tempestade: aviso "Tempestade se aproximando…", trovão ao longe, depois chuva forte, rajadas de vento que empurram a arara e raios no céu. Alguns raios avisam antes com um anel no chão: quem estiver embaixo perde velocidade e pontos. Passar a tempestade dá bônus (o dobro sem levar raio). Dá para desligar em Configurações.
- Floresta dos Buritis bem mais cheia (buritizal fechado, coqueiros, vereda com paredes de buritis) e mata mais fechada no mapa todo.
- Cinco trilhas abertas no meio da mata (Vereda dos Buritis e outras) com fileira de penas rente ao chão e portais de impulso: passar no meio do anel dá velocidade, pontos e som. As penas das trilhas voltam depois de um tempo.
- Cachoeira refeita: a água sai da borda em arco, em três camadas de véu com fios que aceleram na queda, bordas irregulares, espuma em anéis no poço, borrifo subindo, névoa, pedras em volta do poço e no paredão, som de água que aumenta ao chegar perto e resposta à noite e aos relâmpagos.
- Subida da cachoeira: uma escada de penas pela frente da queda, cada uma toca a próxima nota de uma escala; pegar todas dá o bônus "SUBIDA DA CACHOEIRA". Uma corrente de ar ajuda a subir.
- Portais desenhados numa única chamada de GPU; penas das trilhas só aparecem perto da arara (celular mais leve).

## 0.9.13-beta — 30/12/2026 (ARARAS WORLD™ · flora real)
- Mata do mapa todo com árvores reais do Poly Haven: folhas originais (textura e recorte alfa do modelo), tronco real, LOD com teto e impostor de três vistas. Ficam nas mesmas posições da mata aprovada. Ipês, coqueiros e buritis não mudaram.
- Pinheiros (fir_tree_01) nas partes altas da serra, com a copa refeita a partir dos raminhos fotografados do próprio pinheiro.
- Arbustos (searsia), pau-de-aljava, pedregulhos (boulder_01), troncos caídos, pedrinhas de margem.
- Capim (grass_medium_01) e samambaia reais com recorte alfa em volta da câmera.
- Celular: modo leve com menos instâncias e sem LOD0; a cena ficou mais leve que a 0.9.12.
- Relatório e métricas em docs/ASSETS-POLYHAVEN.md.

## 0.9.12-beta — 30/12/2026 (ARARAS WORLD™ · Asset Pipeline V2)
- Assets do Poly Haven (CC0) baixados pela API oficial, otimizados e integrados (relatório em docs/ASSETS-POLYHAVEN.md).
- Pedras escaneadas com musgo no mapa todo (LOD 0/1), no lugar das pedras procedurais.
- Árvore-da-ilha na região piloto (Vale das Parreiras): LOD0 ~4,4k tri, LOD1 ~1,2k tri e impostor; samambaias e capim aos pés dos bosques.
- Relevo de pedra nas encostas e cumes, preservando a cor aprovada do terreno.
- Céu HDR por tema como iluminação de ambiente dos novos materiais (o céu visível não mudou).
- Modo leve automático em celulares fracos; distâncias de LOD caem quando o jogo reduz a qualidade.
- Correção: o ambiente da arara volta depois de uma perda de contexto WebGL.

## 0.9.11-beta — 30/12/2026 (ARARAS WORLD™ · Atlas)
- Oito lugares com nome no mapa: Araras, Vale das Parreiras, Cachoeira do Chapadão, Lagoa Dourada, Floresta dos Buritis, Lagoa das Garças, Picos da Serra Azul (o ponto mais alto) e Campo dos Ipês. Rios com nome: Rio das Araras e Córrego do Chapadão.
- Lugares começam como "???" e se revelam ao chegar: aviso "Lugar descoberto" e pontos no modo jogo. Ao entrar num lugar já conhecido, o nome aparece na tela.
- Destino marcado: toque num lugar ou em qualquer ponto do mapa grande. Aparece um feixe de luz no mundo, um losango com a distância (preso à borda da tela quando fora de vista), a linha no minimapa e no mapa; tocar de novo ou "Limpar destino" remove. Ao chegar, o destino se apaga sozinho. Fica guardado no aparelho.
- Missão com dica de lugar: "Próxima lembrança perto da Lagoa Dourada".
- Minimapa mostra os nomes dos lugares descobertos por perto.

## 0.9.10-beta — 30/12/2026 (ARARAS WORLD™ · Mundo aberto W1 + voo limpo)
- Botão do olho (no alto, e tecla H) esconde toda a interface durante o voo; os controles de toque ficam discretos. A escolha fica guardada.
- Picos com mata e morros mais baixos espalhados pelo mapa, longe do túnel, do bar e da cachoeira; rocha nas encostas e neve nos cumes.
- Cordilheira rochosa com neve no horizonte, fora da área de voo.
- Pedras e rochedos nas encostas, margens do rio e cumes (um só desenho na tela).
- A mata sobe pelas encostas dos picos.

## 0.9.9-beta — 30/12/2026 (ARARAS WORLD™ · Entrada contínua)
- Abertura do voo no site: no lugar do vídeo, a marca 777 surge em opacidade ("bum") enquanto o jogo carrega e se abre direto no túnel de uvas. O vídeo antigo fica guardado para uma abertura nova.
- A arara chega voando da esquerda para o centro do túnel assim que o voo começa; o túnel já anda sozinho desde o início.
- O jogo avisa o site quando está pronto (`araras: 'ready'`); enquanto a marca está na tela, o jogo carregado fica quase parado.
- Celulares mais simples (até 4 GB ou 4 núcleos) começam com qualidade um degrau abaixo e sobem se aguentarem.
- Base: versão integrada do site (galeria, cardápio, agenda com o Ninho em Araxá, maquete de reservas, delivery e painéis Fênix).

## 0.9.8-beta — 30/12/2026 (ARARAS WORLD™ · Interface limpa)
- Interface sem caixas: pontos, missão, avisos, sequência e desafio viram texto direto sobre a cena, com sombra suave (referência: HUD de jogos de voo modernos).
- Barra de voo no alto: altitude · 16 segmentos de velocidade (branco, laranja, vermelho) · km/h.
- Botões de toque como anéis finos com ícone (Asas em dourado); joystick em anel fino.
- Botões do alto só com o ícone. Troféu e poder liberado aparecem numa faixa que some nas pontas.
- Menu em coluna à esquerda, sem cartão, com opções em lista; painéis sem moldura sobre fundo escuro; configurações e recompensas em painel lateral de altura inteira, abas sublinhadas.
- O HUD some atrás do menu; a frase da história some enquanto há desafio-relâmpago.
- Botões de toque só com o símbolo; nas 3 primeiras vezes que cada um é tocado, o nome aparece rapidinho em cima dele. Nada seleciona texto ao segurar (jogo e site com o jogo aberto).

## 0.9.7-beta — 30/12/2026 (ARARAS WORLD™ · Jogabilidade 1)
- Celular: sem zoom com dois toques ou pinça (no jogo e no site com o jogo aberto), sem menu de copiar ao segurar.
- Joystick livre: aparece onde o dedo encostar na metade esquerda da tela, com zona morta e curva suave. Botões maiores.
- Asas automáticas no celular: a arara mantém a velocidade sozinha e você só direciona (Asas acelera além disso). Liga/desliga em Configurações › Jogo.
- Câmera mais perto no celular e lente que abre menos com a velocidade (quem tinha a configuração antiga recebe a nova).
- Partida mais rápida: mais força nas asas, menos arrasto, velocidade máxima maior.
- Sequência: pegar coisas seguidas multiplica os pontos (×2, ×3, ×4, ×5), com medidor que esvazia.
- Portais de vento (ciano): atravessar dá impulso e pontos; aparecem em trilhas à frente.
- Desafios-relâmpago: a cada ~50 s uma missão curta com tempo (penas, portais, piruetas, velocidade, rasante, sequência). Vencer dá pontos e um poder.
- Troféus: 12 conquistas com bronze, prata e ouro, guardadas no aparelho; cartão animado ao ganhar; painel Troféus no menu com progresso até o próximo nível.
- Fim de partida: medalha (Bronze 2.000, Prata 6.000, Ouro 12.000, Diamante 25.000), resumo e próximo troféu.
- Fluidez no celular: grama perto da câmera com ~5× menos trabalho, some mais cedo no alto e quando o aparelho aperta; qualidade se ajusta a cada 1,5 s.

## 0.9.6-beta — 29/12/2026 (ARARAS WORLD™ · Trilha Cinema C5)
- Reflexo de verdade na água: margens, árvores, palmeiras e o bar espelhados no rio e nos lagos (segunda câmera espelhada em meia resolução; só no modo Cinema). A água parada fica mais espelhada onde há margem refletida.
- Cáusticas: luz dançando no fundo raso do rio e dos lagos.
- Chuva desenha anéis de gotas na superfície.
- Rasante: gotas espirram atrás da arara; as marolas agora são anéis finos sobre a superfície (antes viravam um halo largo embaixo d'água).
- Teste interno `?pular` mantém a qualidade cheia (o navegador sem GPU derrubava os efeitos sozinho).

## 0.9.5-beta — 29/12/2026 (ARARAS WORLD™ · Trilha Cinema C4, parte 2)
- Chão vivo em volta da arara: grama 3D em tufos, samambaias e flores (rosa, amarela, branca, laranja e lilás) que balançam com o vento e somem suavemente na distância. Lá do alto ficam desligadas.
- Bananeiras nas beiras do rio e dos lagos, com folhas rasgadas desenhadas no próprio jogo.
- Nova espécie: mangueira (copa redonda e escura).
- Cipós pendurados nos galhos das árvores 3D.
- Texturas novas são todas desenhadas por código, sem imagens novas.

## 0.9.4-beta — 29/12/2026 (ARARAS WORLD™ · Trilha Cinema C4, parte 1)
- Árvores 3D de perto: tronco curvo, galhos que se abrem em ramos e copa feita de tufos de folhas, com buracos e sombra interna.
- Troca automática por distância (LOD): as mais próximas da arara viram 3D; as de longe continuam leves. O mapa da floresta não muda.
- Elas balançam com o mesmo vento das demais.

## 0.9.3-beta — 29/12/2026 (ARARAS WORLD™ · Trilha Cinema C2, parte 1)
- Sombra da arara no chão e na água: silhueta de asas abertas, segue o relevo e o sol, some conforme ela sobe; mais fraca à noite, na chuva e na água.
- A arara recebe a luz do tema: luz principal tingida pelo sol, contraluz dourado vindo do sol e ambiente mais fraco à noite.

## 0.9.2-beta — 29/12/2026 (ARARAS WORLD™ · Trilha Cinema C1)
- Camada de cinema no jogo: bloom, raios de sol, desfoque de velocidade com aberração nas bordas, color grading por tema, vinheta e grão.
- Árvores, coqueiros e buritis balançam com o vento; a chuva aumenta o vento.
- Configurações › Visual: Efeitos de cinema (Cinema, Leve, Desligado). Celular abre em Leve; se o FPS cair, Cinema vira Leve sozinho.
- Teste interno: `?pular` leva direto ao fim do túnel.

## Estudo de refinos — 12/12/2026 (landing)
- Túnel de fotos: cópias WebP para celulares sem AVIF e painéis que somem antes de cruzar a câmera (Safari/iPhone).
- Cardápio: porções um pouco mais juntas; faixa de drinks infinita de ponta a ponta e cards maiores.
- Adega: textura de nogueira, portas de vidro fumê com a uva gravada, luzes acendendo antes da abertura, prateleiras com borda e LED; categorias só em texto, sem "Escolha um prato".
- Reserva: botão Reservar abre um card rápido (data, horário, pessoas) e leva ao mapa ilustrativo das mesas (disponível, reservada, sua escolha). Prévia, sem envio.

## 0.9.0-beta — 28/11/2026 (ARARAS WORLD™)
- Tela de carregamento oficial com progresso real após o túnel.
- Menu principal, perfil de visitante, ranking (cliente + SQL), fim de partida e resultado.
- Identidade SET77 Labs, selo BETA, marca d'água 777.
- Correções visuais (água, céu, temas, mesa, cachoeira, grama) e de mecânica (anéis, pirueta, combo, companheiras).
- Documentação em `docs/`.

## Anteriores
- Jogo de voo dentro da experiência do portal, provas de anéis, temas, chuva, palmeiras, lagos e cachoeira.
