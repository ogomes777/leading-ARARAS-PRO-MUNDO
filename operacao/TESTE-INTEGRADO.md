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
http://127.0.0.1:4173/checkout, sem carregar a landing completa.

1. Abra apenas retirada. No cardápio, selecione Traíra Desossada, adicione à
   sacola e revise o prazo. Confirme o pedido e confira a fila no painel.
2. Abra delivery. Adicione Linguiça Mineira, edite a variante e o adicional
   na sacola. Escolha entrega, preencha `00000-001` ou `00000-002` com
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

## Para publicar
- Confirmar o domínio e resolver a suspensão da Render antes de redirecionar
  tráfego. Em 14/12/2026, o serviço estático respondeu 503 e a Render indicou
  suspensão por cobrança apesar do último deploy bem-sucedido. Consulte
  Billing para verificar consumo e limite antes de autorizar qualquer mudança.
  `araras.com.br` serviu outra página, então o domínio da casa precisa
  ser confirmado com a equipe.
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
