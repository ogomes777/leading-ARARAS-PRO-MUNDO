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
começam fechadas. Abra apenas delivery no painel, mantenha retirada fechada
e teste uma zona fictícia. Confira o código na fila. Depois pause o canal
e verifique que não aceita outro pedido. O catálogo e o cálculo final são
do servidor, e um reenvio com a mesma chave não duplica o pedido.

`node --test operacao/teste.mjs` verifica a API e a persistência do piloto.
Não publique nem versione a pasta local `operacao/dados-teste`.

## Para publicar
- Confirmar o domínio e resolver a suspensão da Render antes de redirecionar
  tráfego. O serviço existente é estático e não hospeda o backend Node.
- Levantar um runtime/API e um banco persistente, com migrações, sessões por
  funcionário, backup/restore, HTTPS e logs sem dados pessoais.
- Importar catálogo aprovado. Vincular apenas SKUs confirmados, incluindo
  variantes e adicionais. Trocar as zonas simuladas por regras de endereço,
  prazo, aceitação de pedidos e taxa. Definir status, retenção e recuperação
  antes de aceitar pedidos reais. Loja inicia fechada.
- Pagamento separado: provedor homologado e confirmação assinada no servidor
  se for online; nunca salvar número de cartão ou CVV.
- Manter anúncios e rastreadores opcionais desligados até consentimento e
  compra verificados; manter Zig/Saipos até a equipe aprovar o piloto.
