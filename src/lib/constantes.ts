export const TIPOS_CATEGORIA = {
  CELULAR: "Celular",
  ELETRONICO: "Eletrônico",
  ACESSORIO: "Acessório",
  ROUPA: "Roupa",
  PERFUME: "Perfume",
  OUTRO: "Outro",
} as const;

export const FORMAS_PAGAMENTO = {
  DINHEIRO: "Dinheiro",
  PIX: "Pix",
  CARTAO_DEBITO: "Cartão de débito",
  CARTAO_CREDITO: "Cartão de crédito",
  CREDIARIO: "Crediário",
  OUTRO: "Outro",
} as const;

export const TIPOS_MOVIMENTACAO = {
  ENTRADA: "Entrada",
  SAIDA: "Saída",
  AJUSTE: "Ajuste",
  VENDA: "Venda",
  CANCELAMENTO_VENDA: "Cancelamento de venda",
} as const;

export const STATUS_FISCAL = {
  NAO_EMITIDA: "Não emitida",
  PENDENTE: "Pendente",
  EMITIDA: "Emitida",
  ERRO: "Erro",
  CANCELADA: "Cancelada",
} as const;

export type FormaPagamento = keyof typeof FORMAS_PAGAMENTO;
export type TipoCategoria = keyof typeof TIPOS_CATEGORIA;
