# Fiscalize ON online (Netlify)

O site publicado não depende de `npm run dev`. A API `/api/v1` roda como Netlify Function (`netlify/functions/api.mjs`).

O Fiscalize ON é um **produto autônomo**: tem os próprios usuários, o próprio cadastro de empresa e o próprio login. O sistema integrado só **fornece dados** (fiscais, locais, checklists, vistorias, ocorrências), num sentido só: de lá para cá.

## Como funciona

1. **Cadastro e login:** iguais aos do `npm run dev`. O responsável cadastra a empresa em "Primeira vez aqui? Cadastre a sua empresa" e depois cria o acesso dos fiscais (e-mail e senha provisória). Só existe uma empresa por ambiente. Depois do primeiro cadastro, o botão some da entrada.
2. **Dados do sistema integrado:** depois do login, se não houver cópia ou se ela tiver mais de 30 minutos, o app atualiza os dados pela ação `fiscalize_exportar`, em páginas de 500 linhas e em várias chamadas (cada função tem cerca de 10 s). A função entra no sistema integrado com um **usuário de serviço**, nunca com o login de quem usa o Fiscalize ON. Os dados convertidos ficam no Netlify Blobs.
3. **O que é do Fiscalize ON** (empresa, contas, checklists, agendamentos, ocorrências, evidências, auditoria): também no Netlify Blobs, com gravação condicional, para duas instâncias da função não apagarem o trabalho uma da outra.
4. **Sem login, nada é lido.** Só `/status` (sem dados), os links públicos de relatório, o login, a troca da senha provisória e o cadastro da empresa respondem sem sessão. O "usuário de teste" (entrar sem senha) existe só no computador.

## Configuração no Netlify

Em **Project configuration → Environment variables** do projeto `fiscalize-on`:

| Variável | Valor |
| --- | --- |
| `SI_EMAIL` | e-mail de um usuário do sistema integrado com perfil **ADM, GERENTE ou SUPERVISOR** (os que podem usar `fiscalize_exportar`). O ideal é um usuário só para isso. |
| `SI_SENHA` | a senha desse usuário |
| `SI_API_URL` | opcional. O padrão é `https://sistemaalternativa.netlify.app/.netlify/functions/api` |

Depois de salvar, faça um novo deploy (Deploys → Trigger deploy) para a função ler as variáveis. Sem elas, o app funciona (cadastro, login, checklists), mas mostra no rodapé que não conseguiu atualizar os dados.

## Limites conhecidos

- Edições e exclusões feitas no sistema integrado aparecem na próxima atualização da cópia, porque as tabelas de lá não têm coluna de data de atualização.
- Arquivos de evidência acima de ~6 MB não passam pela função (é limite do Netlify).
- O que é feito no Fiscalize ON não volta para o sistema integrado.
