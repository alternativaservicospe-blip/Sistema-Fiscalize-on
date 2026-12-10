# Fiscalize ON online (Netlify), ligado ao sistema integrado

O site publicado não depende de `npm run dev`. A API `/api/v1` roda como Netlify Function (`netlify/functions/api.mjs`).

## Como funciona

1. **Login:** a pessoa entra com o mesmo e-mail e a mesma senha do sistema integrado. A função chama a ação `login` de lá e guarda o token de lá só no servidor. O navegador recebe apenas o token do Fiscalize ON.
2. **Dados:** depois do login, se não houver cópia ou se ela tiver mais de 30 minutos, o app copia os dados pela ação `fiscalize_exportar`, em páginas de 500 linhas. A cópia é feita em várias chamadas, porque cada função tem cerca de 10 s. Depois ela é convertida com o mesmo conversor do computador e guardada no Netlify Blobs.
3. **O que é do Fiscalize ON** (checklists montados, agendamentos, ocorrências, evidências, auditoria): também no Netlify Blobs. A gravação é condicional, para duas instâncias da função não apagarem o trabalho uma da outra.
4. **Sem login, nada é lido.** Só `/status` e os links públicos de relatório respondem sem sessão. O usuário de teste e o cadastro local de contas ficam desligados online.

## O que precisa existir

- **A ação `fiscalize_exportar` publicada no sistema integrado** (PR #1022 do Sistema-integrado-alternativa, que espera a revisão do Andrey). Sem ela, o login funciona, mas a cópia falha e o app mostra o motivo.
- **Quem faz a primeira cópia:** ADM, GERENTE ou SUPERVISOR. Fiscal não tem permissão para exportar. Um fiscal só consegue usar o app depois que alguém da gestão entrou pelo menos uma vez.
- **Netlify:** o site precisa publicar a partir deste repositório. O `netlify.toml` já define build (`npm run build`), pasta (`dist`) e funções. O Netlify Blobs não precisa de configuração.
- **Opcional:** a variável de ambiente `SI_API_URL`, se o endereço da API do sistema integrado mudar. O padrão é `https://sistemaalternativa.netlify.app/.netlify/functions/api`.

## Limites conhecidos

- Edições e exclusões feitas no sistema integrado aparecem na próxima cópia completa (a cada 30 minutos, quando alguém entra). As tabelas de lá não têm coluna de data de atualização.
- Arquivos de evidência acima de ~6 MB não passam pela função (é limite do Netlify).
- Alterações feitas no Fiscalize ON não voltam para o sistema integrado.
