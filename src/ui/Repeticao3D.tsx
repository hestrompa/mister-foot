// Repetição em 3D (protótipo): a mesma cena do 2D, vista por uma câmara de televisão.
// Carregado só a pedido (import dinâmico em Repeticao2D): o Three.js e o jogador 3D não pesam no resto do jogo.
// O tempo vem do 2D (relogio): a imagem 3D mostra sempre o mesmo instante, com a mesma câmara lenta.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Clube } from '../core/types'
import type { Lado } from '../core/partida'
import { COMPRIMENTO, LARGURA, POSTES, type CenaRepeticao } from '../core/repeticao'
import { bola3D, CLIPE_EM_CICLO, DURACAO_CLIPE, pose3D, preparar3D, type Clipe } from '../core/repeticao3d'

/** O que o 2D partilha com o 3D a cada imagem. */
export interface Relogio { t: number; angulo: boolean; var: boolean }

const BASE = `${import.meta.env.BASE_URL}3d/`
const PELES = ['light', 'mid', 'brown', 'dark'] as const

/** Do campo (m, como no desenho 2D) para o mundo 3D: x ao longo do campo, z para baixo no desenho. */
const W = (x: number, y: number, alt = 0) => new THREE.Vector3(x - COMPRIMENTO / 2, alt, y - LARGURA / 2)

let gltfPromessa: Promise<GLTF> | null = null
function carregarJogador(): Promise<GLTF> {
  if (!gltfPromessa) {
    const l = new GLTFLoader()
    l.setMeshoptDecoder(MeshoptDecoder)
    gltfPromessa = l.loadAsync(`${BASE}jogador.glb`)
    gltfPromessa.catch(() => { gltfPromessa = null })
  }
  return gltfPromessa
}

/** Equipamento pintado por partes do corpo (o mesmo do jogo do árbitro: kit.gdshader). */
function materialKit(pele: THREE.Texture, cor: { camisola: string; calcoes: string; meias: string; friso: string; cabelo: string; careca?: boolean }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: pele, roughness: 0.75, metalness: 0 })
  const u = {
    uCamisola: { value: new THREE.Color(cor.camisola) }, uCalcoes: { value: new THREE.Color(cor.calcoes) },
    uMeias: { value: new THREE.Color(cor.meias) }, uFriso: { value: new THREE.Color(cor.friso) }, uCabelo: { value: new THREE.Color(cor.cabelo) }, uCareca: { value: cor.careca ? 1 : 0 },
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 kreg;\nattribute vec2 krest;\nvarying vec4 vKreg;\nvarying vec2 vKrest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKreg = kreg;\nvKrest = krest;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vKreg;\nvarying vec2 vKrest;\nuniform vec3 uCamisola, uCalcoes, uMeias, uFriso, uCabelo;\nuniform float uCareca;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec4 cut = vec4(0.967, 0.534, 0.077, 1.437);
        float y = vKrest.y;
        bool braco = vKreg.r > 0.5, perna = vKreg.g > 0.5, cabeca = vKreg.b > 0.5;
        bool cab = vKreg.a > 0.25 && vKreg.a < 0.75, olho = vKreg.a > 0.75;
        vec3 c = diffuseColor.rgb;
        if (olho) c = vec3(0.85);
        else if (cab) c = uCabelo * (0.8 + 0.4 * c.g);
        else if (cabeca) { if (uCareca < 0.5 && y > 1.72) c = uCabelo * (0.85 + 0.3 * c.g); }
        else if (braco) { if (y > cut.w - 0.2) c = y < cut.w - 0.175 ? uFriso : uCamisola; }
        else if (perna) {
          if (y < cut.z + 0.035) c = vec3(0.05);
          else if (y < cut.y - 0.08) c = y > cut.y - 0.115 ? uFriso : uMeias;
          else if (y < cut.y + 0.16) {}
          else c = uCalcoes;
        } else if (y > cut.w + 0.085) {}
        else c = y > cut.x + 0.11 ? (y > cut.w + 0.06 ? uFriso : uCamisola) : uCalcoes;
        diffuseColor.rgb = c;
      }`)
  }
  m.customProgramCacheKey = () => 'kit-mf'
  return m
}

/** Relvado com riscas e linhas pintadas numa textura. */
function texturaRelvado(): THREE.CanvasTexture {
  const px = 12, M = 6
  const c = document.createElement('canvas')
  c.width = (COMPRIMENTO + M * 2) * px; c.height = (LARGURA + M * 2) * px
  const g = c.getContext('2d')!
  const X = (x: number) => (x + M) * px, Y = (y: number) => (y + M) * px
  g.fillStyle = '#2b7a3b'; g.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#2f8a42' : '#2a7a3a'; g.fillRect(X(i * COMPRIMENTO / 14), 0, COMPRIMENTO / 14 * px + 1, c.height) }
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 0.14 * px
  g.strokeRect(X(0), Y(0), COMPRIMENTO * px, LARGURA * px)
  g.beginPath(); g.moveTo(X(52.5), Y(0)); g.lineTo(X(52.5), Y(68)); g.stroke()
  g.beginPath(); g.arc(X(52.5), Y(34), 9.15 * px, 0, Math.PI * 2); g.stroke()
  for (const lado of [0, 1]) {
    const x0 = lado ? COMPRIMENTO : 0, s = lado ? -1 : 1
    g.strokeRect(X(lado ? x0 - 16.5 : x0), Y(34 - 20.16), 16.5 * px, 40.32 * px)
    g.strokeRect(X(lado ? x0 - 5.5 : x0), Y(34 - 9.16), 5.5 * px, 18.32 * px)
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(x0 + s * 11), Y(34), 0.25 * px, 0, Math.PI * 2); g.fill()
    const a = Math.acos(5.5 / 9.15)
    g.beginPath()
    if (lado) g.arc(X(x0 - 11), Y(34), 9.15 * px, Math.PI - a, Math.PI + a); else g.arc(X(x0 + 11), Y(34), 9.15 * px, -a, a)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function baliza(lado: 0 | 1): THREE.Group {
  const gp = new THREE.Group()
  const branco = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.4 })
  const r = 0.06, alt = 2.44, larg = POSTES[1] - POSTES[0]
  const poste = new THREE.CylinderGeometry(r, r, alt, 10)
  for (const y of POSTES) { const p = new THREE.Mesh(poste, branco); p.position.copy(W(lado ? COMPRIMENTO : 0, y, alt / 2)); p.castShadow = true; gp.add(p) }
  const barra = new THREE.Mesh(new THREE.CylinderGeometry(r, r, larg, 10), branco)
  barra.rotation.x = Math.PI / 2; barra.position.copy(W(lado ? COMPRIMENTO : 0, 34, alt)); barra.castShadow = true; gp.add(barra)
  // Rede: caixa aberta, semi-transparente.
  const fundo = 2, s = lado ? 1 : -1
  const rede = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, side: THREE.DoubleSide, wireframe: false, depthWrite: false })
  const xg = lado ? COMPRIMENTO : 0
  const tras = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), rede); tras.rotation.y = Math.PI / 2; tras.position.copy(W(xg + s * fundo, 34, alt / 2)); gp.add(tras)
  const topo = new THREE.Mesh(new THREE.PlaneGeometry(fundo, larg), rede); topo.rotation.x = -Math.PI / 2; topo.position.copy(W(xg + s * fundo / 2, 34, alt)); gp.add(topo)
  for (const y of POSTES) { const l = new THREE.Mesh(new THREE.PlaneGeometry(fundo, alt), rede); l.position.copy(W(xg + s * fundo / 2, y, alt / 2)); gp.add(l) }
  const malha = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })
  const pts: THREE.Vector3[] = []
  for (let y = POSTES[0]; y <= POSTES[1] + 0.01; y += 0.25) { pts.push(W(xg + s * fundo, y, 0), W(xg + s * fundo, y, alt)) }
  for (let z = 0; z <= alt + 0.01; z += 0.25) { pts.push(W(xg + s * fundo, POSTES[0], z), W(xg + s * fundo, POSTES[1], z)) }
  gp.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), malha))
  return gp
}

function bancadas(casa: string, fora: string): THREE.Group {
  const g = new THREE.Group()
  const cinza = new THREE.MeshStandardMaterial({ color: '#3a414d', roughness: 0.9 })
  const placaMat = (cor: string) => new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.25 })
  // Placas à volta do campo e bancadas em degrau atrás delas (só onde a câmara vê bem: topo e topos).
  const placas: [number, number, number, number, string][] = [
    [COMPRIMENTO / 2, -4, COMPRIMENTO + 6, 0.12, casa], [-4, LARGURA / 2, 0.12, LARGURA, fora], [COMPRIMENTO + 4, LARGURA / 2, 0.12, LARGURA, casa],
  ]
  for (const [x, y, lx, ly, cor] of placas) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.9, ly), placaMat(cor)); p.position.copy(W(x, y, 0.45)); g.add(p)
  }
  for (let d = 0; d < 6; d++) {
    const fila = new THREE.Mesh(new THREE.BoxGeometry(COMPRIMENTO + 30, 1.2, 1.6), cinza)
    fila.position.copy(W(COMPRIMENTO / 2, -7 - d * 1.6, 0.6 + d * 1.2)); g.add(fila)
    for (const lado of [0, 1]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, LARGURA + 20), cinza)
      t.position.copy(W(lado ? COMPRIMENTO + 7 + d * 1.6 : -7 - d * 1.6, LARGURA / 2, 0.6 + d * 1.2)); g.add(t)
    }
  }
  // Adeptos: pontos de cor nas bancadas (uma só malha instanciada).
  const n = 1400
  const geo = new THREE.BoxGeometry(0.45, 0.7, 0.45)
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), n)
  const m = new THREE.Matrix4(), cor = new THREE.Color()
  let s = 7
  const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296 }
  const paleta = [casa, casa, fora, '#d9d2c5', '#3a3f4a', '#8a6a4e']
  for (let i = 0; i < n; i++) {
    const zona = rnd()
    const d = Math.floor(rnd() * 6)
    let x: number, y: number
    if (zona < 0.6) { x = -12 + rnd() * (COMPRIMENTO + 24); y = -7 - d * 1.6 }
    else if (zona < 0.8) { x = -7 - d * 1.6; y = -8 + rnd() * (LARGURA + 16) }
    else { x = COMPRIMENTO + 7 + d * 1.6; y = -8 + rnd() * (LARGURA + 16) }
    m.makeTranslation(W(x, y, 1.55 + d * 1.2))
    inst.setMatrixAt(i, m)
    inst.setColorAt(i, cor.set(paleta[Math.floor(rnd() * paleta.length)]))
  }
  g.add(inst)
  return g
}

interface Jogador3D { raiz: THREE.Object3D; mixer: THREE.AnimationMixer; acoes: Map<Clipe, THREE.AnimationAction> }

export default function Repeticao3D({ cena, casa, fora, cores, relogio, aoMedir }: {
  cena: CenaRepeticao; casa: Clube; fora: Clube
  /** Cores do 2D (fundo e borda da carica de cada lado). */
  cores: Record<Lado, [string, string]>
  relogio: { current: Relogio }
  /** Desempenho medido (imagens por segundo e tempo de carga), para os testes. */
  aoMedir?: (m: { fps: number; cargaMs: number }) => void
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const [estado, setEstado] = useState<'carregar' | 'pronto' | 'erro'>('carregar')
  useEffect(() => {
    const el = caixa.current
    if (!el) return
    let vivo = true, raf = 0
    const ini = performance.now()
    // Sem WebGL (aparelhos antigos): fica a mensagem e o 2D continua por baixo.
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch { queueMicrotask(() => { if (vivo) setEstado('erro') }); return () => { vivo = false } }
    // Telemóvel: menos píxeis e sombras mais pequenas.
    const movel = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
    renderer.setPixelRatio(Math.min(movel ? 1.5 : 2, window.devicePixelRatio || 1))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = movel ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.95
    el.appendChild(renderer.domElement)
    const cenaGl = new THREE.Scene()
    cenaGl.background = new THREE.Color('#0d1117')
    cenaGl.fog = new THREE.Fog('#0d1117', 90, 190)
    const cam = new THREE.PerspectiveCamera(26, 1, 0.5, 400)
    cenaGl.add(new THREE.HemisphereLight('#dfe9ff', '#2a4a2a', 1.4))
    const sol = new THREE.DirectionalLight('#fff6e6', 2.2)
    sol.position.set(-30, 60, 40)
    sol.castShadow = true
    sol.shadow.mapSize.set(movel ? 1024 : 2048, movel ? 1024 : 2048)
    Object.assign(sol.shadow.camera, { left: -60, right: 60, top: 45, bottom: -45, near: 10, far: 160 })
    sol.shadow.bias = -0.0005
    cenaGl.add(sol)
    const relva = new THREE.Mesh(new THREE.PlaneGeometry(COMPRIMENTO + 12, LARGURA + 12), new THREE.MeshStandardMaterial({ map: texturaRelvado(), roughness: 0.95 }))
    relva.rotation.x = -Math.PI / 2
    relva.receiveShadow = true
    cenaGl.add(relva)
    cenaGl.add(baliza(0), baliza(1), bancadas(cores.casa[0], cores.fora[0]))
    // Bola: esfera de 22 cm com gomos escuros (textura simples).
    const tb = document.createElement('canvas'); tb.width = 128; tb.height = 64
    const gb = tb.getContext('2d')!
    gb.fillStyle = '#f6f6f6'; gb.fillRect(0, 0, 128, 64); gb.fillStyle = '#1a1a1a'
    for (let i = 0; i < 6; i++) { gb.beginPath(); gb.arc(i * 22 + 10, i % 2 ? 18 : 44, 7, 0, Math.PI * 2); gb.fill() }
    const texBola = new THREE.CanvasTexture(tb); texBola.colorSpace = THREE.SRGBColorSpace
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), new THREE.MeshStandardMaterial({ map: texBola, roughness: 0.4 }))
    bola.castShadow = true
    cenaGl.add(bola)

    const prep = preparar3D(cena)
    const jogadores: Jogador3D[] = []
    let fps = 0, imagens = 0, desde = performance.now()
    const tamanho = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'
      cam.aspect = w / h
      cam.updateProjectionMatrix()
    }
    tamanho()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(tamanho) : null
    ro?.observe(el)

    const alvo = new THREE.Vector3(), olhar = new THREE.Vector3()
    let camIni = false
    const desenhar = () => {
      const r = relogio.current
      const t = Math.min(cena.duracao, Math.max(0, r.t))
      for (let i = 0; i < jogadores.length; i++) {
        const j = jogadores[i]
        const p = pose3D(prep, i, t)
        j.raiz.position.copy(W(p.x, p.y))
        j.raiz.rotation.y = Math.PI / 2 - p.rumo
        for (const a of j.acoes.values()) { a.enabled = false; a.weight = 0 }
        for (const c of p.camadas) {
          const a = j.acoes.get(c.clipe)
          if (!a) continue
          a.enabled = true
          a.setEffectiveWeight(c.peso)
          a.time = c.tempo
        }
        j.mixer.update(0)
      }
      const b = bola3D(cena, t)
      bola.position.copy(W(b.x, b.y, 0.12 + b.z))
      bola.rotation.set(b.x * 0.9, 0, -b.y * 0.9)
      // Câmara de televisão: na bancada principal (baixo do desenho), segue a bola de lado.
      // No golo (segunda vista do 2D) passa para trás da baliza.
      const golX = b.x > COMPRIMENTO / 2 ? COMPRIMENTO : 0
      if (r.angulo) {
        // Atrás da baliza, por cima da bancada do topo.
        alvo.copy(W(golX + (golX ? 9 : -9), 34 + (b.y - 34) * 0.3, 9))
        olhar.copy(W(golX ? golX - 9 : 9, 34 + (b.y - 34) * 0.6, 0))
      } else {
        const cx = Math.max(14, Math.min(COMPRIMENTO - 14, b.x))
        alvo.copy(W(cx * 0.92 + COMPRIMENTO * 0.04, LARGURA + 38, 19))
        olhar.copy(W(cx, 22 + b.y * 0.35, 0))
      }
      // Zoom de televisão: mais perto no remate.
      const perto = !r.angulo && t > cena.tRemate - 1 && t < cena.tFim + 1.2
      const fov = r.angulo ? 42 : perto ? 15 : 20
      if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = camIni ? cam.fov + (fov - cam.fov) * 0.05 : fov; cam.updateProjectionMatrix() }
      // Laboratório (testes/rep3d): câmara de perto num jogador, para ver as poses.
      const perto3 = (window as unknown as { __repPerto?: number }).__repPerto
      if (perto3 != null && jogadores[perto3]) {
        const pj = jogadores[perto3].raiz.position
        cam.position.set(pj.x + 3, 2.2, pj.z + 6); cam.fov = 30; cam.updateProjectionMatrix(); cam.lookAt(pj.x, 0.9, pj.z)
        renderer.render(cenaGl, cam)
        return
      }
      if (!camIni || r.angulo !== (cam.userData.angulo ?? false)) { cam.position.copy(alvo); cam.userData.olhar = olhar.clone(); camIni = true; cam.userData.angulo = r.angulo }
      else { cam.position.lerp(alvo, 0.06); (cam.userData.olhar as THREE.Vector3).lerp(olhar, 0.1) }
      cam.lookAt(cam.userData.olhar as THREE.Vector3)
      renderer.render(cenaGl, cam)
      // Para os testes: posições usadas no 3D (as mesmas do 2D, no mesmo instante).
      const w = window as unknown as { __repDebug?: boolean; __rep3d?: unknown }
      if (w.__repDebug) w.__rep3d = { t, jogadores: jogadores.map((j) => [j.raiz.position.x + COMPRIMENTO / 2, j.raiz.position.z + LARGURA / 2]), bola: [bola.position.x + COMPRIMENTO / 2, bola.position.z + LARGURA / 2, bola.position.y - 0.12], fps }
      imagens++
      const agora = performance.now()
      if (agora - desde > 1000) { fps = Math.round((imagens * 1000) / (agora - desde)); imagens = 0; desde = agora; aoMedir?.({ fps, cargaMs: cargaMs }) }
    }
    let cargaMs = 0
    const loader = new THREE.TextureLoader()
    const peles = PELES.map((p) => { const t = loader.load(`${BASE}skin_${p}.jpg`); t.colorSpace = THREE.SRGBColorSpace; return t })
    carregarJogador().then((gltf) => {
      if (!vivo) return
      // Atributos do equipamento com nomes próprios (o Three usa "color" e "uv1" para outras coisas).
      gltf.scene.traverse((o) => {
        const m = o as THREE.SkinnedMesh
        if (!m.isSkinnedMesh) return
        const g = m.geometry
        if (g.getAttribute('color') && !g.getAttribute('kreg')) { g.setAttribute('kreg', g.getAttribute('color')); g.deleteAttribute('color') }
        if (g.getAttribute('uv1') && !g.getAttribute('krest')) { g.setAttribute('krest', g.getAttribute('uv1')) }
      })
      const clipes = new Map(gltf.animations.map((a) => [a.name as Clipe, a]))
      const mats = new Map<string, THREE.Material>()
      const corGR = (lado: Lado) => (cores[lado][0].toLowerCase() === '#e8c547' ? '#5ec46a' : '#e8c547')
      const matDe = (lado: Lado, gr: boolean, pele: number, cabelo: string, careca: boolean) => {
        const k = `${lado}${gr}${pele}${cabelo}${careca}`
        let m = mats.get(k)
        if (!m) {
          const [c1, c2] = cores[lado]
          m = materialKit(peles[pele], gr ? { camisola: corGR(lado), calcoes: '#20242c', meias: corGR(lado), friso: '#20242c', cabelo, careca }
            : { camisola: c1, calcoes: c2, meias: c1, friso: c2, cabelo, careca })
          mats.set(k, m)
        }
        return m
      }
      const cabeloMat = new Map<string, THREE.Material>()
      cena.caricas.forEach((c, i) => {
        const raiz = SkeletonUtils.clone(gltf.scene)
        const sem = (c.id * 2654435761) >>> 0
        const pele = sem % 4
        const cabelo = pele >= 2 ? '#120e0c' : ['#2a1a0e', '#4a2e16', '#1a1410', '#6b4a28'][(sem >>> 3) % 4]
        const estilo = pele >= 2 && (sem >>> 5) % 2 ? 4 : 1 + ((sem >>> 7) % 4)
        let hm = cabeloMat.get(cabelo)
        if (!hm) { hm = new THREE.MeshStandardMaterial({ color: cabelo, roughness: 0.9 }); cabeloMat.set(cabelo, hm) }
        let k = 0
        raiz.traverse((o) => {
          const m = o as THREE.SkinnedMesh
          if (!m.isSkinnedMesh) return
          const nome = (m.material as THREE.Material).name
          m.frustumCulled = false
          if (nome === 'kit') { m.material = matDe(c.lado, c.pos === 'GR', pele, cabelo, estilo === 4); m.castShadow = true }
          else if (nome.startsWith('hair_')) { k++; m.visible = k === estilo; m.material = hm; m.castShadow = true }
          else if (nome === 'eyes') m.visible = false
          else m.material = hm
        })
        cenaGl.add(raiz)
        const mixer = new THREE.AnimationMixer(raiz)
        const acoes = new Map<Clipe, THREE.AnimationAction>()
        for (const nome of Object.keys(DURACAO_CLIPE) as Clipe[]) {
          const clip = clipes.get(nome)
          if (!clip) continue
          const a = mixer.clipAction(clip)
          a.setLoop(CLIPE_EM_CICLO.has(nome) ? THREE.LoopRepeat : THREE.LoopOnce, Infinity)
          a.clampWhenFinished = true
          a.play()
          a.enabled = false
          acoes.set(nome, a)
        }
        jogadores.push({ raiz, mixer, acoes })
        void i
      })
      cargaMs = Math.round(performance.now() - ini)
      setEstado('pronto')
      const ciclo = () => { if (!vivo) return; desenhar(); raf = requestAnimationFrame(ciclo) }
      raf = requestAnimationFrame(ciclo)
    }).catch(() => { if (vivo) setEstado('erro') })
    return () => {
      vivo = false
      cancelAnimationFrame(raf)
      ro?.disconnect()
      renderer.dispose()
      renderer.domElement.remove()
      cenaGl.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh) m.geometry.dispose() })
    }
  }, [cena, casa, fora, cores, relogio, aoMedir])
  return (
    <div className="rep3d" ref={caixa} data-testid="rep-3d" data-estado={estado}>
      {estado === 'carregar' && <div className="rep3d-aviso">A carregar o 3D...</div>}
      {estado === 'erro' && <div className="rep3d-aviso">Não foi possível abrir o 3D neste aparelho.</div>}
    </div>
  )
}
