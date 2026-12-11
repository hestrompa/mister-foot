// Exporta o jogador 3D (MakeHuman, CC0) e as animações (Mixamo, CMU, Quaternius) do projeto do árbitro
// (hestrompa/arbitro-de-caricas, godot/projeto/assets/jogador.glb) para o glb das repetições 3D.
// Uso: node tools/3d/exportar.mjs <jogador.glb do árbitro> public/3d/jogador.glb
// Fica só com os clipes usados, tira o avanço horizontal da raiz (a posição vem sempre do 2D),
// e comprime (quantização + meshopt; o Three.js lê com o MeshoptDecoder).
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, prune, resample } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const [, , ent, sai] = process.argv
// nome no glb do árbitro -> nome nas repetições
const CLIPES = {
  idle_loop: 'parado', walk_loop: 'andar', jog_loop: 'trote', run_loop: 'correr', q_sprint_loop: 'sprint',
  jog_b_loop: 'recuar', kick: 'chuto', kick_run: 'chuto_corrida', m_kick: 'passe', header: 'cabeca',
  gk_idle_loop: 'gr_parado', gk_dive: 'gr_mergulho', gk_dive_m: 'gr_mergulho_m', gk_catch2: 'gr_agarra',
  tackle: 'carrinho', trip: 'queda', lying_loop: 'deitado', q_festa: 'festa', q_mx_vitoria: 'vitoria', q_mx_zangado: 'zangado',
}
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(ent)
const root = doc.getRoot()
for (const a of root.listAnimations()) {
  const novo = CLIPES[a.getName()]
  if (!novo) { a.dispose(); continue }
  a.setName(novo)
  for (const c of a.listChannels()) {
    if (c.getTargetPath() !== 'translation' || c.getTargetNode()?.getName() !== 'root') continue
    const out = c.getSampler().getOutput()
    const arr = out.getArray().slice()
    const x0 = arr[0], z0 = arr[2]
    for (let i = 0; i < arr.length; i += 3) { arr[i] = x0; arr[i + 2] = z0 }
    out.setArray(arr)
  }
}
// Cabelos e olhos com cor simples (no Godot tinham shader próprio).
await doc.transform(prune({ keepAttributes: true }), resample({ tolerance: 0.002 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
await io.write(sai, doc)
console.log('clipes', root.listAnimations().map((a) => a.getName()).join(', '))
