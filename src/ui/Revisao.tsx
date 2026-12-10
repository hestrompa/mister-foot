// Pedido de revisão no jogo ao vivo: um botão por lance que ainda dá para rever (golo sofrido, vermelho nosso,
// penálti que pedimos), com os pedidos que restam. Usado na liga, na taça e na Europa.
import type { EventoJogo, Lado } from '../core/partida'
import { lancesParaRever, pedidosRestantes, pedirRevisao, jogoComVar, type EstadoJogo } from '../core/motor'
import { rotuloPedido } from '../core/var'
import type { Mundo } from '../core/types'
import { apito, somVar } from './som'
import { Icone } from './IconesVivo'

/** Pede a revisão e toca o som da decisão. Devolve o anúncio (ou null). */
export function fazerPedido(mundo: Mundo, estado: EstadoJogo, lado: Lado, ev: EventoJogo, som = true): EventoJogo | null {
  const a = pedirRevisao(mundo, estado, lado, ev)
  if (a && som) {
    apito([0.15, 0.15])
    // Sem repetição (vermelho, penálti pedido): a reação ouve-se já.
    if (!ev.lance || ev.rev?.caso === 'pedido') somVar(!!ev.rev?.mudou)
  }
  return a
}

export function BotoesRevisao({ estado, lado, ativo, pedir }: {
  estado: EstadoJogo; lado: Lado; ativo: boolean; pedir: (ev: EventoJogo) => void
}) {
  const lances = lancesParaRever(estado, lado)
  if (!lances.length) return null
  const n = pedidosRestantes(estado, lado)
  return (
    <div className="controlos revisao" data-testid="pedir-revisao">
      <span className="rev-titulo"><Icone n="var" />{jogoComVar(estado) ? 'Pedir ao VAR' : 'Revisão em vídeo'} · {n} {n === 1 ? 'pedido' : 'pedidos'}</span>
      {lances.slice(-2).map((ev) => (
        <button key={`${ev.minuto}-${ev.tipo}-${ev.jogadorId ?? ''}`} className="botao botao-var com-ico" disabled={!ativo}
          title="O árbitro vai ver as imagens. Se tiveres razão, o pedido não se gasta."
          onClick={() => pedir(ev)}>{rotuloPedido(ev)} ({ev.minuto}')</button>
      ))}
    </div>
  )
}
