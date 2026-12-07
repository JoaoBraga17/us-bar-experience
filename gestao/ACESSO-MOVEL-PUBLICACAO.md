# Acesso móvel e publicação da US Bar Gestão

## Preparação concluída
- A tela da Gestão declara o manifesto web app.
- Foi adicionado um ícone vetorial dedicado ao atalho.
- O manifesto abre a raiz da pasta `gestao/` em modo standalone quando instalado.
- A configuração não adiciona cache offline nem armazena dados do Supabase no service worker.
- O login continua obrigatório e a sessão é gerida pelo Supabase Auth.

## Endereço pretendido
Quando a publicação estiver autorizada e configurada, o caminho da aplicação será:

`https://<dominio-publicado>/gestao/`

O endereço definitivo depende do provedor/domínio e da configuração de hospedagem. Não divulgar nem usar um endereço presumido antes de verificar a publicação HTTPS.

## Bloqueios antes de publicar
A Gestão ainda não deve ser exposta publicamente. Antes:
1. Importar o schema para o projeto Supabase descartável.
2. Corrigir o RPC `confirmar_compra` e revisar permissões efetivas.
3. Conferir todas as policies RLS e privilégios, inclusive operações de escrita.
4. Testar operações transacionais, concorrência e idempotência.
5. Homologar login, sessão, logout e todos os módulos.
6. Confirmar HTTPS e hospedagem com caminho estável.

A publicação da branch de desenvolvimento não deve ser feita como substituto da homologação. A branch `main` permanece protegida.

## Como adicionar à tela inicial depois da publicação
- Android/Chrome: abrir o endereço HTTPS, tocar no menu ⋮ e escolher **Instalar app** ou **Adicionar à tela inicial** (a opção varia conforme o navegador).
- iPhone/Safari: abrir o endereço HTTPS, tocar em **Compartilhar** e escolher **Adicionar à Tela de Início**.

## Observação
O manifesto e o ícone preparam a experiência de atalho; eles não publicam o site por conta própria e não substituem as proteções do backend.
