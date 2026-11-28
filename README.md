# Finanças

App pessoal de orçamento mensal (PC, celular e tablet). Uso pessoal, não comercial.

- **Orçamento** por mês, com itens fixos e variáveis, plano x realizado e parcelas que avançam sozinhas.
- **Importar fatura** em PDF (Sicredi; Sicoob em modo experimental): lê as compras, coloca cada uma no item do orçamento e deixa para revisar o que não reconhecer. Aprende as lojas que você escolhe.
- **Dividir compra** com outra pessoa e **contas de terceiros** (quem te deve, com botão de cobrança por WhatsApp).
- **Renda** lançada à mão, **investimentos** por classe e **visão anual**.
- Dados no Supabase, sincronizados entre aparelhos. Funciona sem internet por um tempo e envia quando a conexão volta.

## Como funciona

Site estático (HTML, CSS e JavaScript, sem etapa de build), publicado no GitHub Pages.
Os dados ficam numa tabela `docs` do Supabase (um JSON por chave), protegida por RLS: cada login só lê e altera os próprios registros.

| Arquivo | O que faz |
| --- | --- |
| `js/app.js` | Telas e ações |
| `js/model.js` | Cálculos (realizado, parcelas, terceiros, carteira) |
| `js/fatura.js` | Leitura do PDF e classificação das compras |
| `js/store.js` | Login, leitura e gravação no Supabase, cópia local |
| `js/config.js` | URL do projeto Supabase e chave pública (anon) |
| `supabase/schema.sql` | Tabela, regras de segurança e tempo real |

## Configuração (uma vez)

1. No Supabase, rode `supabase/schema.sql` no SQL Editor.
2. Preencha `js/config.js` com a URL do projeto e a chave **anon/publishable** (nunca a `service_role`).
3. Em Authentication › URL Configuration, coloque o endereço do site em *Site URL*.
4. Abra o site, crie sua conta e confirme o e-mail. Depois, em Authentication › Sign In / Providers, desligue *Allow new users to sign up* para ninguém mais criar conta.
5. Em Ajustes › Carregar backup, escolha o arquivo de dados iniciais gerado a partir da planilha.

## Testar a leitura de uma fatura

```bash
npm i pdfjs-dist@3.11.174
node -e "const p=require('pdfjs-dist/legacy/build/pdf.js'),F=require('./js/fatura.js');F.extractPages(p,new Uint8Array(require('fs').readFileSync('fatura.pdf'))).then(x=>console.log(F.parse(x)))"
```
