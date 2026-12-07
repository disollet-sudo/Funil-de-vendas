# Prospecção Di Solle — Kanban de vendas

App para chamar prospects da planilha **clientes Di Solle** (aba `Prospects`) e controlar cada contato num quadro kanban.

**Endereço do app:** https://disollet-sudo.github.io/Funil-de-vendas/

> A versão antiga (feita no AI Studio) está guardada na branch `versao-ai-studio`.

## Como funciona

| Coluna | Quando usar |
|---|---|
| **A chamar** | Fila de quem ainda não foi contatado. Enche com o botão **+ Puxar prospects** |
| **Contato feito** | Mandou mensagem / ligou e está esperando. Retorno automático em **3 dias** |
| **Conversando** | O cliente respondeu. Retorno em **2 dias** |
| **Interessado** | Pediu catálogo, vídeo, preço. Retorno em **5 dias** |
| **Pedido / Repre** | Fez pedido, foi passado ao representante ou marcou visita |
| **Descartado** | Sem interesse, não tem loja, número errado... (pede o motivo) |

- **Cartão vermelho** = retorno atrasado. **Amarelo** = retornar hoje.
- **Só hoje**: mostra só a fila e quem precisa ser chamado hoje.
- **Chamei, sem resposta**: soma uma tentativa e agenda novo contato em 3 dias. Com 3 tentativas o app sugere descartar.
- O botão **WhatsApp** já abre a conversa com uma saudação curta e variada ("Bom dia, tudo bem?").
- **Puxar prospects** pula quem já é cliente (aba `Clientes`) e quem já está no quadro.
- Cada pessoa vê os próprios cartões. O **admin** vê todos, escolhe de quem ver e pode trocar o responsável.
- Tudo fica registrado na aba `Historico`. O **Painel** mostra contatos por dia, taxa de resposta e cartões por etapa.

## Instalação (uma vez só)

### 1. Apps Script
1. Abra a planilha **clientes Di Solle** → menu **Extensões → Apps Script**.
2. Crie os arquivos com os mesmos nomes da pasta [`apps-script/`](apps-script) e cole o conteúdo de cada um:
   `Config.gs`, `Util.gs`, `Api.gs`, `Auth.gs`, `Funil.gs`, `Prospects.gs`, `Painel.gs`, `Setup.gs`.
3. Selecione a função **`setup`** e clique em **Executar** (autorize quando pedir). Isso cria as abas `Funil`, `Historico` e `Usuarios`.
4. Execute **`migrarWhatsAppRS`**: traz para o quadro o que já foi feito na aba `WhatsApp RS`.
5. (Opcional) Execute **`testeFiltros`** e veja no registro quantos prospects existem no RS.

### 2. Usuários
Na aba **Usuarios**, troque os exemplos:

| USUARIO | PIN | PERFIL | UFS | ATIVO |
|---|---|---|---|---|
| ADMIN | 1234 | admin | | sim |
| PESSOA1 | 1111 | usuario | RS | sim |
| PESSOA2 | 2222 | usuario | RS | sim |

- `UFS`: estados que a pessoa pode puxar (ex.: `RS` ou `RS,SC`). Vazio = todos.
- No primeiro login o PIN some da planilha e vira um código na coluna `PIN_HASH`. Para trocar o PIN, apague o `PIN_HASH` e escreva o novo PIN.

### 3. Publicar a API
1. No Apps Script: **Implantar → Nova implantação → Tipo: App da Web**.
2. Executar como: **Eu**. Quem pode acessar: **Qualquer pessoa**.
3. Copie a URL (termina em `/exec`) e cole em [`js/config.js`](js/config.js) no lugar de `COLE_AQUI_A_URL_DO_WEB_APP`.

> Quando mudar algum `.gs`, use **Implantar → Gerenciar implantações → editar → Nova versão** (a URL continua a mesma).

### 4. GitHub Pages
Em **Settings → Pages**, a fonte deve ser **GitHub Actions** (já estava assim). Cada envio para a `main` publica o app.

## Ajustes rápidos (em `Config.gs`)
- `DIAS_RETORNO` — dias até o próximo contato em cada etapa
- `MAX_TENTATIVAS` — quando sugerir descartar
- `DIAS_FINALIZADOS` — por quantos dias os cartões de Pedido/Descartado ficam visíveis
- `MAX_PUXAR` — máximo de prospects por clique em "Puxar"
