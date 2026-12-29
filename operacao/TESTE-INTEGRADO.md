# Site + checkout + painel do Araras

A versão desta branch é somente de testes. Os preços, áreas e quantidades
iniciais são fictícios. Não implante este servidor local em produção e não
preencha dados de clientes reais. Ele não recebe dinheiro.

## Rodar de ponta a ponta
Na raiz do repositório, com Node.js 24:
- PowerShell: `$env:ARARAS_LOCAL_SITE='1'; node operacao/server.mjs`
- macOS/Linux: `ARARAS_LOCAL_SITE=1 node operacao/server.mjs`

Abra http://127.0.0.1:4173/#cardapio e http://127.0.0.1:4173/painel.
O usuário é `araras`; a senha está na janela do terminal. As duas opções
começam fechadas em um banco novo. O piloto também pode ser aberto em
http://127.0.0.1:4173/delivery, sem carregar a landing completa.

## Central de operações

Abra `/painel` no computador do caixa. O quadro separa novos pedidos,
cozinha, saída e entregas em rota. Autorizar encaminha o pedido para a
cozinha no sistema. Depois de marcar pronto, registre a saída com o
entregador ou confirme a retirada no balcão. Os encerrados aparecem em
Histórico, com as etapas registradas no detalhe do pedido.

Os atalhos de Mesas e Estoque consultam o mesmo banco do garçom e do
delivery. A aba Estoque mostra disponibilidade. Os ajustes continuam
na conta de Gestão. Os botões Delivery e Retirada agem independentemente.

1. Abra apenas retirada. No cardápio, selecione Linguiça Mineira, adicione à
   sacola e revise o prazo. Confirme o pedido e confira a fila no painel.
2. Abra delivery. Adicione Parmegiana de Filé de Tilápia, escolha o tamanho,
   mude a quantidade e registre uma observação. Escolha entrega, preencha `00000-001` ou `00000-002` com
   um número fictício e revise subtotal, taxa, total e prazo antes de enviar.
3. Teste `99999-999` para conferir a recusa fora da área. Feche o canal após
   cotar e verifique que o servidor rejeita a tentativa de pedido novo.
4. Se a resposta cair depois do envio, reabra a sacola na mesma aba e
   selecione **Conferir envio anterior**. O recibo pode ser recuperado com o
   canal fechado. O navegador guarda a sacola e a chave do envio, sem guardar
   o endereço. Pedido recebido aparece separado de pagamento.
5. No painel, aceite e marque um pedido pronto. Cancele outro antes de ficar
   pronto e confira a devolução da quantidade ao estoque. Encerrar um pedido
   de teste no painel não representa entrega nem cobrança.

`node --test operacao/teste.mjs` verifica cotação, pausa, horário da casa,
idempotência, estoque concorrente, cancelamento, persistência e restauração
de uma cópia SQLite isolada.
Não publique nem versione a pasta local `operacao/dados-teste`.

## Referências do cardápio de delivery

O piloto usa o [cardápio público do iFood](https://www.ifood.com.br/delivery/araxa-mg/araras-delivery-residencial-jardim-das-oliveiras/00226f03-060e-4855-a9c3-a8ad15eb468a) e o vídeo do PDV como fontes de referência separadas. Quando o mesmo produto aparece no iFood e no PDV com preços diferentes, o piloto usa o preço do iFood. A seleção do bairro usa os valores legíveis do PDV. Confirme a tabela própria antes de abrir pedidos reais.

| Item | iFood | PDV |
| --- | ---: | ---: |
| Linguiça Mineira | R$ 61,00 | R$ 68,00 |
| Picanha Família Premium | R$ 496,00 | R$ 458,00 |
| Batata Frita Completa | R$ 45,00 | R$ 48,24 |
| Parmegiana de Filé de Tilápia | A partir de R$ 26,01 | P R$ 26,00 · M R$ 30,00 · G R$ 36,00 |

Para a parmegiana de tilápia, o piloto usa os três tamanhos legíveis do vídeo. Os itens cuja tela só mostra um valor de partida e cujas opções completas ainda não foram conferidas aparecem como **Opções em revisão**. O valor-base de R$ 0,01 do PDV não é tratado como preço do prato.

## Tela de acompanhamento na TV

Com o servidor do piloto em execução, use o mesmo valor de `ARARAS_DEMO_DATA` ao rodar `node operacao/tv.mjs`. Para abrir na TV, defina `ARARAS_TV_HOST` como o IPv4 do computador na rede local e abra a URL que o processo imprime no navegador da TV. A porta padrão é 4180. O computador e a TV precisam estar na mesma rede local.

A tela atualiza os códigos e estados de entrega e retirada e a ocupação das mesas. Os endereços, valores e controles administrativos ficam no painel do caixa.

## Testar salão, caixa e gestão

- A prévia do caixa sem login pode rodar num segundo processo com
  `ARARAS_CAIXA_PREVIEW=1`, outra porta e o mesmo `ARARAS_DEMO_DATA` de teste.
  Abra `/caixa` nesse segundo endereço local. O modo só escuta em
  `127.0.0.1` e mantém os lançamentos de teste identificados como `caixa-local`.
- Abra [Garçom](http://127.0.0.1:4173/garcom), [Caixa](http://127.0.0.1:4173/caixa) e [Gestão](http://127.0.0.1:4173/gestao). As contas `pedro`, `flavio` e `gestao` e as senhas geradas aparecem no terminal. Use abas em perfis ou navegadores separados para testar os papéis simultaneamente. A grade de 01 a 60 é de teste.
- Com Pedro, abra a mesa 02. No caixa ela aparece **Ocupada**. Lance uma picanha, um Lion de Maracujá e uma cerveja. Abra as vias de cozinha, balcão e caixa e confira o conteúdo de cada uma. **Registrar impressão de teste** só registra a simulação. Uma nova rodada cria vias só para os itens daquela rodada.
- Com Flávio, registre um Pix fictício parcial. A mesa continua ocupada e o fechamento fica indisponível. Registre o saldo por cartão ou dinheiro, feche a comanda e confira que a mesa fica **Livre** e a venda vai para o histórico. Uma nova abertura começa uma comanda vazia.
- Com Gestão, confira a baixa da cerveja de 60 para 59 depois de enviar uma unidade. Teste entrada, perda ou contagem. Antes de registrar pagamento, o caixa pode cancelar uma rodada. Marque a devolução apenas quando os itens voltarem ao estoque.
- Na conta do caixa, use **Pedidos novos** para abrir a fila online e os controles independentes de delivery e retirada. Os pedidos do salão ficam nas comandas.

## Para publicar
- Usar uma prévia provisória na Vercel e preparar a base persistente no
  Supabase. Ver [guia de publicação](../COMO-PUBLICAR-VERCEL.md) para o
  caminho até `ararasbar.com.br`.
- Levantar um runtime/API e um banco persistente, com migrações, sessões por
  funcionário, backup/restore, HTTPS e logs sem dados pessoais.
- Manter frontend e API na mesma origem, servindo o site a partir do runtime
  Node ou encaminhando `/api/*` por um proxy da origem oficial. Este servidor
  continua restrito a loopback e a dados sintéticos. Ele recusa iniciar com
  `NODE_ENV=production`.
- Importar catálogo aprovado. Vincular apenas SKUs confirmados, incluindo
  variantes e adicionais. Trocar as zonas simuladas por regras de endereço,
  prazo, aceitação de pedidos e taxa. Aprovar o recorte de SKUs e preços de
  retirada e delivery separadamente dos preços do salão. Definir contato
  necessário, regras de cancelamento e retenção antes de receber dados reais.
  A loja inicia com os dois canais fechados em um banco novo.
- Pagamento separado: provedor homologado e confirmação assinada no servidor
  se for online; nunca salvar número de cartão ou CVV.
- Manter anúncios e rastreadores opcionais desligados até consentimento e
  compra verificados. Validar um pedido controlado de cada canal com Flávio
  no celular e manter Zig e Saipos até a equipe concluir a homologação.


## Tour 3D de mesas (V3)
- Na seção Reservar, clique **Explorar em 3D**. O mapa 2D permanece como alternativa.
- Navegue, sente em uma mesa e use **Escolher para reserva**. A escolha passa ao formulário original; o servidor decide disponibilidade, capacidade e conflito de horários.
- A fonte compartilhada `mapa-reservas.js` define os 29 lugares de mesa da maquete, incluindo calçada e parreiras. Os códigos, capacidades e medidas continuam provisórios. As mesas antigas T1/E1–E5 da planta ilustrativa não existem nesta revisão; registros de teste antigos não são apagados nem remapeados automaticamente. Para validar a nova planta, use uma base de teste nova; não use dados reais.
- Sem consulta ao servidor, não há garantia de disponibilidade. Não implantar reservas reais sem confirmar os números e dimensões no bar.
