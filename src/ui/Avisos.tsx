// Cartão do ecrã inicial para ligar as notificações (e dizer com honestidade o que dão sem servidor).
import { useState } from 'react'
import { avisosLigados, desligarAvisos, ligarAvisos, suporteAvisos } from './avisos'
import { Icone } from './icones'

export function Avisos() {
  const [ligados, setLigados] = useState(avisosLigados)
  const [erro, setErro] = useState('')
  const sup = suporteAvisos()
  if (sup === 'nao') return null
  return (
    <div className="cartao avisos-cartao" role="region" aria-label="Avisos">
      <h2><Icone nome="sino" />Avisos</h2>
      <p className="dica">
        {ligados
          ? 'Ligados: com o jogo ao vivo noutra aba ou a app minimizada, avisamos nos golos, no intervalo, nas lesões, nos penáltis e no fim. Na app instalada, o ícone mostra quantas coisas esperam por ti (propostas, ofertas, balneário, jogo da taça).'
          : 'Deixa o jogo a correr noutra aba e recebe um aviso nos golos, no intervalo e no fim. O jogo só avança com ele aberto, por isso não há avisos com a app fechada (o Chrome e o Edge com a app instalada podem mostrar um lembrete por dia).'}
      </p>
      {sup === 'ios-instalar' && <p className="dica">No iPhone e iPad os avisos só funcionam na app instalada no ecrã principal (iOS 16.4 ou mais recente).</p>}
      {sup === 'sim' && (
        ligados
          ? <button type="button" className="botao" onClick={() => { desligarAvisos(); setLigados(false) }}>Desligar avisos</button>
          : <button type="button" className="botao" onClick={async () => {
              const m = await ligarAvisos()
              setErro(m ?? '')
              setLigados(avisosLigados())
            }}><Icone nome="sino" />Ligar avisos</button>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </div>
  )
}
