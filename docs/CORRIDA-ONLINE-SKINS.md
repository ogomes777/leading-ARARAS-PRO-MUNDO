# Corrida online e skins: o que já existe, o que falta e o que não precisa

Atualizado na versão 0.9.16-beta (30/12/2026).

## Já está no jogo (0.9.16)

- **Corrida de Orientação · Circuito SET77**: 14 controles pelo mapa (lagoas, trilhas da mata, cachoeira, Araras) com chegada na Alameda dos Patrocinadores.
  - Contagem 3-2-1 e cronômetro.
  - Diferença para o seu recorde a cada controle.
  - Medalhas de ouro, prata e bronze.
- **Fantasma**: o seu melhor voo fica salvo neste aparelho e voa junto com você na próxima corrida.
- **Outdoors ao lado da pista**: um outdoor perto de cada controle aberto, virado para quem chega, além da alameda.
- **Vulcão Brasa**:
  - cratera com lago de lava, três rios de lava e fumaça;
  - erupções com bombas de lava e estrondo;
  - corrente quente que joga a arara para o alto.

Tudo isso funciona sem internet e sem servidor.

## O que falta para jogar online

1. **Servidor do ranking ligado.** O código do ranking já está pronto (`assets/jogo/leaderboard.js` e o SQL). Falta criar o projeto no Supabase, e isso precisa da sua autorização.
2. **Começar pela corrida assíncrona.** Cada jogador corre sozinho e enfrenta os fantasmas dos melhores do ranking. Por que começar assim:
   - funciona em qualquer celular;
   - não tem atraso de rede;
   - usa o mesmo servidor do ranking;
   - custa quase nada.
3. **Depois, a corrida ao vivo** (2 a 8 jogadores ao mesmo tempo): exige um servidor de partidas em tempo real (WebSocket). As opções são Supabase Realtime ou um servidor próprio no Render.
4. **Anti-trapaça.** O servidor confere:
   - a ordem dos controles;
   - a velocidade máxima possível;
   - o caminho gravado do voo, antes de aceitar um tempo.
5. **Ranking da corrida.** É uma tabela onde o menor tempo vence, com fantasma anexado (o caminho já é gravado a cada 0,1 s).
6. **Segurança das crianças:**
   - sem chat de texto livre, só reações prontas;
   - apelidos filtrados e botão de denúncia;
   - consentimento dos pais para menores, conforme a LGPD (art. 14) e as regras das lojas.

## O que falta para vender skins

1. **O modelo da skin.** Você faz a skin (ex.: Fênix flamejante) do jeito que fez a arara. O ideal é o mesmo esqueleto e as mesmas animações (AERO, FLAP, GLIDE, BANK, LANDING), para o voo continuar igual. Eu integro:
   - troca do modelo no jogo;
   - tela de skins com prévia 3D;
   - efeitos (fogo, brilho).

   O modelo MASTER da arara não é alterado.
2. **Pagamento dentro do app.** Nos apps, item digital tem que ser vendido pela loja:
   - Android: Google Play Billing;
   - iPhone: Apple In-App Purchase.

   Na versão web dá para usar Pix ou cartão por um gateway. Em todos os casos, o recibo é validado no servidor e existe o botão "Restaurar compras".
3. **Regras para público infantil:**
   - preço fixo;
   - nada de caixa surpresa;
   - nada de contador de pressão nem anúncio que empurra compra;
   - "portão dos pais" antes de qualquer compra;
   - classificação etária correta nas lojas.
4. **Contas de desenvolvedor e dados para receber:**
   - Google Play Console (taxa única);
   - Apple Developer Program (anual);
   - CNPJ ou dados fiscais e conta bancária;
   - contrato de apps pagos aceito nas duas lojas.

   Confira os valores atuais nas páginas oficiais.
5. **Empacotar como app.** O jogo é web. Com Capacitor, o mesmo código vira app Android e iOS.
6. **Política de privacidade e termos de uso** publicados (exigidos pelas lojas).

## O que NÃO precisa (para não dar errado)

- **Refazer o jogo em Unity ou Unreal.** O código atual vira app.
- **Servidor caro dedicado no começo.** Ranking e fantasmas assíncronos bastam para lançar.
- **Chat de texto.** É melhor não ter, por causa das crianças.
- **Moeda premium confusa ou loot box.** Skin com preço claro vende e é aceita pelas lojas.
- **Mexer no modelo MASTER da arara.** Cada skin é um modelo separado.

## Decisões que são suas

- **Nome do esporte digital.** Sugestões: "Fly Sim", "Corrida de Orientação ARARAS", "AeroRun".
- **Preço de cada skin** e quais serão gratuitas.
- **Quando criar o projeto do servidor** (Supabase) e as contas nas lojas.
