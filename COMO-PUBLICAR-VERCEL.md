# Araras na Vercel e no Supabase

## Teste local

A landing, o checkout de teste e as áreas da equipe compartilham um servidor Node 24 em `127.0.0.1`. O [roteiro local](operacao/TESTE-INTEGRADO.md) mostra como testar a operação com um banco SQLite isolado. O processo recusa iniciar em modo de produção.

## Prévia do site na Vercel

O repositório tem uma configuração para gerar somente o site público. Execute `node operacao/build-site.mjs` e confira a saída em `dist/`. O pacote inclui a landing, as fotos, o globo, o cardápio e o jogo. A seção Delivery informa que pedidos online estão em preparação. A saída contém os arquivos públicos, sem o banco, as contas ou o servidor local.

Quando a prévia for autorizada, importe este repositório na Vercel, use o preset **Other** e o Node 24. O comando de build e a pasta de saída já vêm de `vercel.json`. Use primeiro a URL provisória de preview. O domínio `ararasbar.com.br` é para a etapa de produção depois de validar o endereço provisório. Os mapas mantêm a configuração existente do Google Cloud.

## Operação compartilhada

A implantação do checkout e dos painéis precisa de uma API na Vercel e de persistência no Supabase. O protótipo local é a referência testável do comportamento e seus dados são sintéticos. A prévia estática funciona independentemente da implantação desses serviços.

- Funções HTTP na mesma origem do site, com acesso ao Postgres via conexão apropriada para Functions. Na configuração futura, usar a região São Paulo (`gru1` na Vercel e `sa-east-1` no Supabase). [Regiões da Vercel](https://vercel.com/docs/functions/configuring-functions/region) · [Regiões do Supabase](https://supabase.com/docs/guides/platform/regions)
- Identidade da equipe pelo Supabase Auth. Funções de garçom, caixa e gestor verificadas no servidor. Sessões locais de demonstração são substituídas na hospedagem. Prever RLS e revogar o acesso público às tabelas operacionais. [Segurança do banco no Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)
- Persistir abertura de mesa, rodada, baixa de estoque e vias com restrições e transações no Postgres. Uma comanda aberta por mesa. Chaves distintas de idempotência para rodada, pagamento e reimpressão. A entrega física da via será feita por um agente local depois de confirmar os modelos Epson no Araras.
- Checkout público com catálogo aprovado por canal, entrega e retirada inicialmente fechadas, estoque persistente, backups e política de retenção validada. Acrescentar confirmação de pagamento autenticada no servidor quando o provedor for escolhido.
- Homologar com a equipe em preview antes de ativar o domínio ou abrir canais. Testar em celulares reais, recuperar backup e conferir as três impressoras físicas. Manter Zig e Saipos até a validação do atendimento e do caixa.
