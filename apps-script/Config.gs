// ============================================================
// Config.gs — tudo que pode precisar ajustar fica aqui.
// ============================================================

// Planilha "clientes Di Solle"
const PLANILHA_ID = '17Gu7tinfaU_iw8a1NR1APS0NnFCzp9jv5LTWBYn-D3M';

const ABA = {
  PROSPECTS: 'Prospects',     // base com ~216 mil empresas (só leitura)
  CLIENTES: 'Clientes',       // quem já é cliente (só leitura, para não chamar de novo)
  WHATSAPP_RS: 'WhatsApp RS', // prospecção já feita (só leitura, usada na migração)
  FUNIL: 'Funil',             // cartões do kanban (criada pelo setup)
  HISTORICO: 'Historico',     // registro de tudo que foi feito (criada pelo setup)
  USUARIOS: 'Usuarios'        // quem pode entrar no app (criada pelo setup)
};

// Etapas do kanban, na ordem das colunas
const ETAPAS = [
  { id: 'chamar',      nome: 'A chamar' },
  { id: 'contato',     nome: 'Contato feito' },
  { id: 'conversando', nome: 'Conversando' },
  { id: 'interessado', nome: 'Interessado' },
  { id: 'ganho',       nome: 'Pedido / Repre' },
  { id: 'descartado',  nome: 'Descartado' }
];

// Ao mover para a etapa, o próximo contato fica para daqui a X dias
const DIAS_RETORNO = { contato: 3, conversando: 2, interessado: 5 };

// Depois de quantas tentativas sem resposta o app sugere descartar
const MAX_TENTATIVAS = 3;

// Cartões em "Pedido / Repre" e "Descartado" somem do quadro depois de X dias
const DIAS_FINALIZADOS = 30;

// Quantos prospects o botão "Puxar" traz de uma vez (máximo)
const MAX_PUXAR = 50;

const FUSO = 'America/Sao_Paulo';

const CAB_FUNIL = ['CNPJ', 'NOME', 'RAZAO', 'CIDADE', 'UF', 'SEGMENTO', 'TELEFONE',
  'WHATSAPP', 'EMAIL', 'ETAPA', 'RESPONSAVEL', 'PROXIMO_CONTATO', 'TENTATIVAS',
  'MOTIVO', 'OBS', 'CRIADO_EM', 'ATUALIZADO_EM'];

const CAB_HIST = ['DATA', 'USUARIO', 'CNPJ', 'NOME', 'ACAO', 'DE', 'PARA', 'OBS'];

const CAB_USUARIOS = ['USUARIO', 'PIN', 'PERFIL', 'UFS', 'ATIVO', 'PIN_HASH'];
