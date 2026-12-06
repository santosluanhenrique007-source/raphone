"use client";

export default function BotaoImprimir() {
  return (
    <button type="button" className="btn-sec" onClick={() => window.print()}>
      Imprimir
    </button>
  );
}
