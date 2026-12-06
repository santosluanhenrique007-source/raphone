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
  PROCESSANDO: "Processando",
  EMITIDA: "Emitida",
  ERRO: "Erro",
  CANCELADA: "Cancelada",
} as const;

export type FormaPagamento = keyof typeof FORMAS_PAGAMENTO;
export type TipoCategoria = keyof typeof TIPOS_CATEGORIA;

export const PAPEIS = {
  DONO: "Dono",
  GERENTE: "Gerente",
  VENDEDOR: "Vendedor",
} as const;
export type Papel = keyof typeof PAPEIS;

/** O que cada papel pode fazer. Ajuste aqui para personalizar por loja. */
export const PERMISSOES = {
  VER_CUSTOS: ["DONO", "GERENTE"],
  RELATORIOS: ["DONO", "GERENTE"],
  ESTOQUE: ["DONO", "GERENTE"],
  CADASTROS: ["DONO", "GERENTE"], // produtos, categorias, fornecedores
  CANCELAR_VENDA: ["DONO", "GERENTE"],
  VENDER: ["DONO", "GERENTE", "VENDEDOR"],
  CLIENTES: ["DONO", "GERENTE", "VENDEDOR"],
  EMITIR_NOTA: ["DONO", "GERENTE", "VENDEDOR"],
  USUARIOS: ["DONO"],
  CONFIGURACAO: ["DONO"],
} as const satisfies Record<string, readonly Papel[]>;
export type Permissao = keyof typeof PERMISSOES;

export function pode(papel: string, permissao: Permissao): boolean {
  return (PERMISSOES[permissao] as readonly string[]).includes(papel);
}

export const REGIMES_TRIBUTARIOS = {
  SIMPLES_NACIONAL: "Simples Nacional",
  SIMPLES_EXCESSO_SUBLIMITE: "Simples Nacional · excesso de sublimite",
  REGIME_NORMAL: "Regime normal (Lucro Presumido / Real)",
} as const;

export const MODELOS_FISCAIS = {
  NFCE: "NFC-e (cupom fiscal, consumidor final)",
  NFE: "NF-e (nota fiscal modelo 55)",
} as const;
