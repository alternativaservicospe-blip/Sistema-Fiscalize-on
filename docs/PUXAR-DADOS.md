# Puxar os dados do sistema integrado

Copia do Supabase do sistema integrado as tabelas do módulo de fiscal e converte para o formato do Fiscalize ON.
**Só lê.** O script faz apenas consultas (GET); nada é criado, alterado ou apagado lá.

## 1. Preencher `.env.local`

Na raiz do projeto há um arquivo `.env.local` com dois campos vazios. No painel do Supabase do sistema integrado:
**Project Settings → API** (em projetos novos, **Data API** e **API Keys**).

```
SI_SUPABASE_URL=https://xxxxxxxx.supabase.co
SI_SUPABASE_KEY=eyJhbGciOi...
```

Esse arquivo fica só no seu computador: está no `.gitignore`. Não cole a chave no chat.

## 2. Qual chave usar

| Chave | Quando usar |
| --- | --- |
| **anon / publishable** | tente primeiro. Funciona se as regras de acesso (RLS) das tabelas permitirem leitura |
| **service_role / secret** | se a anon trouxer tabelas vazias ou der erro 401/403. Ela ignora o RLS e **tem poder total sobre o banco**: use só no seu computador, nunca em código do front, e apague do `.env.local` quando terminar |

Se a chave **anon** conseguir ler `VISITAS` ou `CLIENTES`, isso significa que qualquer pessoa com essa chave (que fica visível no navegador do sistema integrado) também consegue. Vale avisar quem mantém o sistema.

## 3. Rodar

```bash
npm run puxar
```

Mostra o progresso por tabela e, no fim, um resumo. Leva alguns segundos (cerca de 35 mil linhas no total).

Para reconverter sem puxar de novo (por exemplo, depois de ajustar o conversor): `npm run converter`.

## 4. O que é gerado

Tudo em `dados-sistema-integrado/` (fora do Git, porque tem nomes e endereços reais):

| Pasta / arquivo | Conteúdo |
| --- | --- |
| `bruto/*.json` | as tabelas como estão lá: USUARIOS (só Fiscal, Supervisor, Gerente), CLIENTES, CHECKLIST_CLIENTE, VISITAS, VISTORIA_ITENS, VISTORIA_PENDENCIAS, RELATORIOS_FISCAL |
| `fiscalize/*.json` | já no formato do contrato da API: pessoas, fiscais, locais, checklists, vistorias, respostas, evidencias, ocorrencias, laudos |
| `fiscalize/_resumo.json` | contagens, locais sem coordenada, ids que não batem, **valores que o conversor não reconheceu** |

Colunas que **não** são copiadas: senhas, dados fiscais e financeiros do cliente, HTML dos laudos, token do link público e a tabela `CONFIG` (tem chaves de API).

## 5. Depois

Me avise quando rodar. Vou ler o `_resumo.json` para ajustar o que o conversor não reconheceu, e então ligar as telas a esses dados por uma API simulada. Ainda não há banco do Fiscalize ON.
