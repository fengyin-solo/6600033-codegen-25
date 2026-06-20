import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface MCScenario {
  id: string
  name: string
  description: string
  params: Record<string, number>
  category: string
}

export interface MCResult {
  scenario: string
  iterations: number
  estimate: number
  trueValue?: number
  error?: number
  samples: number[]
  convergence: number[]
}

export interface HypTestResult {
  testType: string
  statistic: number
  pValue: number
  significant: boolean
  alpha: number
  df?: number
}

function normalRandom(): number {
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}

function runMC(scenario: MCScenario, n: number): MCResult {
  const samples: number[] = []
  const convergence: number[] = []

  if (scenario.id === 'pi') {
    let inside = 0
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1
      if (x * x + y * y <= 1) inside++
      samples.push(x * x + y * y <= 1 ? 1 : 0)
      convergence.push((inside / (i + 1)) * 4)
    }
    const estimate = (inside / n) * 4
    return { scenario: 'pi', iterations: n, estimate, trueValue: Math.PI, error: Math.abs(estimate - Math.PI), samples, convergence }
  }
  if (scenario.id === 'brownian') {
    let pos = 0
    const dt = scenario.params.dt || 0.01
    for (let i = 0; i < n; i++) { pos += normalRandom() * Math.sqrt(dt); samples.push(pos) }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'brownian', iterations: n, estimate: pos, samples, convergence }
  }
  if (scenario.id === 'option') {
    const { S0 = 100, K = 105, r = 0.05, sigma = 0.2, T = 1 } = scenario.params
    let payoffSum = 0
    for (let i = 0; i < n; i++) {
      const ST = S0 * Math.exp((r - 0.5 * sigma * sigma) * T + sigma * Math.sqrt(T) * normalRandom())
      const p = Math.max(ST - K, 0); payoffSum += p; samples.push(p)
      if ((i + 1) % 50 === 0) convergence.push((payoffSum / (i + 1)) * Math.exp(-r * T))
    }
    return { scenario: 'option', iterations: n, estimate: (payoffSum / n) * Math.exp(-r * T), samples, convergence }
  }
  if (scenario.id === 'random_walk') {
    let pos = 0
    for (let i = 0; i < n; i++) { pos += Math.random() > 0.5 ? 1 : -1; samples.push(pos) }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'random_walk', iterations: n, estimate: pos, samples, convergence }
  }
  if (scenario.id === 'diffusion') {
    const { D = 1, dt = 0.01 } = scenario.params
    let x = 0, y = 0
    for (let i = 0; i < n; i++) {
      x += normalRandom() * Math.sqrt(2 * D * dt); y += normalRandom() * Math.sqrt(2 * D * dt)
      samples.push(Math.sqrt(x * x + y * y))
    }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'diffusion', iterations: n, estimate: Math.sqrt(x * x + y * y), samples, convergence }
  }
  // gambler
  const { p = 0.45, bankroll = 50, goal = 100 } = scenario.params
  let ruinCount = 0
  for (let i = 0; i < n; i++) {
    let money = bankroll
    let steps = 0
    while (money > 0 && money < goal && steps < 10000) { money += Math.random() < p ? 1 : -1; steps++ }
    if (money <= 0) ruinCount++
    samples.push(money <= 0 ? 0 : 1)
    convergence.push(ruinCount / (i + 1))
  }
  return { scenario: 'gambler', iterations: n, estimate: ruinCount / n, samples, convergence }
}

export const SCENARIOS: MCScenario[] = [
  { id: 'pi', name: '圆周率π估算', description: '随机投点估算π值，观察收敛过程', params: {}, category: '基础' },
  { id: 'brownian', name: '布朗运动模拟', description: '粒子热运动随机路径模拟', params: { dt: 0.01 }, category: '物理' },
  { id: 'option', name: '欧式期权定价', description: 'Black-Scholes期权价格蒙特卡洛估算', params: { S0: 100, K: 105, r: 0.05, sigma: 0.2, T: 1 }, category: '金融' },
  { id: 'random_walk', name: '随机游走', description: '一维离散随机游走轨迹模拟', params: {}, category: '基础' },
  { id: 'diffusion', name: '粒子扩散', description: '二维粒子随机扩散位移分析', params: { D: 1, dt: 0.01 }, category: '物理' },
  { id: 'gambler', name: '赌徒破产', description: '不利赌局下资金耗尽概率估算', params: { p: 0.45, bankroll: 50, goal: 100 }, category: '概率' }
]

export type TeachingPhase = 'intro' | 'sampling' | 'convergence' | 'conclusion'

export interface TeachingStep {
  phase: TeachingPhase
  stepIndex: number
  totalSteps: number
  description: string
  formula?: string
  samples: number[]
  samplePoints?: { x: number; y: number; inside: boolean }[]
  currentEstimate: number
  convergencePoints: [number, number][]
}

export const useMCStore = defineStore('mc', () => {
  const currentScenario = ref<MCScenario>(SCENARIOS[0])
  const iterations = ref(1000)
  const result = ref<MCResult | null>(null)
  const testResult = ref<HypTestResult | null>(null)
  const isRunning = ref(false)

  const isTeachingMode = ref(false)
  const teachingPhase = ref<TeachingPhase>('intro')
  const teachingStepIndex = ref(0)
  const teachingTotalSteps = ref(0)
  const isAutoPlaying = ref(false)
  const autoPlaySpeed = ref(1)
  let autoPlayTimer: number | null = null
  let fullResult: MCResult | null = null
  let piSamplePoints: { x: number; y: number; inside: boolean }[] = []

  function runSimulation() {
    isRunning.value = true
    setTimeout(() => { result.value = runMC(currentScenario.value, iterations.value); isRunning.value = false }, 10)
  }

  function enterTeachingMode() {
    isTeachingMode.value = true
    teachingPhase.value = 'intro'
    teachingStepIndex.value = 0
    teachingTotalSteps.value = 1
    isAutoPlaying.value = false
    result.value = null
    fullResult = runMC(currentScenario.value, Math.max(iterations.value, 500))
    if (currentScenario.value.id === 'pi') {
      piSamplePoints = generatePiSamplePoints(fullResult.iterations)
    }
    updateTeachingStep()
  }

  function exitTeachingMode() {
    isTeachingMode.value = false
    isAutoPlaying.value = false
    if (autoPlayTimer) { clearInterval(autoPlayTimer); autoPlayTimer = null }
    result.value = fullResult
    teachingPhase.value = 'intro'
    teachingStepIndex.value = 0
  }

  function generatePiSamplePoints(n: number) {
    const points: { x: number; y: number; inside: boolean }[] = []
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1
      points.push({ x, y, inside: x * x + y * y <= 1 })
    }
    return points
  }

  function getPhaseSteps(phase: TeachingPhase): number {
    const baseSteps = Math.min(Math.floor(iterations.value / 10), 50)
    switch (phase) {
      case 'intro': return 1
      case 'sampling': return 20
      case 'convergence': return 30
      case 'conclusion': return 1
      default: return 1
    }
  }

  function getTotalSteps(): number {
    return getPhaseSteps('intro') + getPhaseSteps('sampling') + getPhaseSteps('convergence') + getPhaseSteps('conclusion')
  }

  function getPhaseFromStep(globalStep: number): { phase: TeachingPhase; localStep: number } {
    const introSteps = getPhaseSteps('intro')
    const samplingSteps = getPhaseSteps('sampling')
    const convergenceSteps = getPhaseSteps('convergence')
    if (globalStep < introSteps) return { phase: 'intro', localStep: globalStep }
    if (globalStep < introSteps + samplingSteps) return { phase: 'sampling', localStep: globalStep - introSteps }
    if (globalStep < introSteps + samplingSteps + convergenceSteps) return { phase: 'convergence', localStep: globalStep - introSteps - samplingSteps }
    return { phase: 'conclusion', localStep: globalStep - introSteps - samplingSteps - convergenceSteps }
  }

  function nextStep() {
    const total = getTotalSteps()
    if (teachingStepIndex.value < total - 1) {
      teachingStepIndex.value++
      updateTeachingStep()
    } else {
      stopAutoPlay()
    }
  }

  function prevStep() {
    if (teachingStepIndex.value > 0) {
      teachingStepIndex.value--
      updateTeachingStep()
    }
  }

  function goToStep(step: number) {
    const total = getTotalSteps()
    teachingStepIndex.value = Math.max(0, Math.min(total - 1, step))
    updateTeachingStep()
  }

  function resetTeaching() {
    teachingStepIndex.value = 0
    updateTeachingStep()
    stopAutoPlay()
  }

  function startAutoPlay() {
    if (isAutoPlaying.value) return
    isAutoPlaying.value = true
    autoPlayTimer = window.setInterval(() => {
      const total = getTotalSteps()
      if (teachingStepIndex.value >= total - 1) { stopAutoPlay() }
      else { nextStep() }
    }, 800 / autoPlaySpeed.value)
  }

  function stopAutoPlay() {
    isAutoPlaying.value = false
    if (autoPlayTimer) { clearInterval(autoPlayTimer); autoPlayTimer = null }
  }

  function toggleAutoPlay() {
    if (isAutoPlaying.value) stopAutoPlay()
    else startAutoPlay()
  }

  function setAutoPlaySpeed(speed: number) {
    autoPlaySpeed.value = speed
    if (isAutoPlaying.value && autoPlayTimer) {
      clearInterval(autoPlayTimer)
      autoPlayTimer = window.setInterval(() => {
        const total = getTotalSteps()
        if (teachingStepIndex.value >= total - 1) { stopAutoPlay() }
        else { nextStep() }
      }, 800 / speed)
    }
  }

  function getStepDescription(phase: TeachingPhase, localStep: number, totalLocalSteps: number): string {
    const s = currentScenario.value
    switch (phase) {
      case 'intro':
        return `蒙特卡洛模拟（${s.name}）：通过大量随机采样来估算目标值。点击"下一步"开始演示。`
      case 'sampling':
        const sampleNum = localStep + 1
        if (s.id === 'pi') {
          return `第 ${sampleNum} 次抽样：在 [-1, 1]×[-1, 1] 正方形内随机投点 (x, y)，判断是否落在单位圆内。`
        }
        if (s.id === 'option') {
          return `第 ${sampleNum} 次抽样：生成一条股票价格路径，计算期权到期收益。`
        }
        if (s.id === 'brownian') {
          return `第 ${sampleNum} 步：布朗运动粒子移动一个随机步长。`
        }
        if (s.id === 'random_walk') {
          return `第 ${sampleNum} 步：随机游走，50% 概率 +1，50% 概率 -1。`
        }
        if (s.id === 'diffusion') {
          return `第 ${sampleNum} 步：二维扩散粒子在 x 和 y 方向各移动一个随机步长。`
        }
        if (s.id === 'gambler') {
          return `第 ${sampleNum} 次模拟：赌徒开始一局赌局，观察最终破产还是达成目标。`
        }
        return `第 ${sampleNum} 次抽样。`
      case 'convergence':
        const pct = Math.round(((localStep + 1) / totalLocalSteps) * 100)
        return `收敛过程（${pct}%）：随着样本量增加，估算值逐渐接近真实值/稳定值，体现大数定律。`
      case 'conclusion':
        return `结论：基于 ${fullResult?.iterations || 0} 次抽样，最终估算值已趋于稳定。蒙特卡洛方法的核心思想——用频率近似概率。`
      default:
        return ''
    }
  }

  function getFormula(phase: TeachingPhase): string | undefined {
    const s = currentScenario.value
    if (phase === 'intro') {
      if (s.id === 'pi') return 'π ≈ 4 × (圆内点数 / 总点数)'
      if (s.id === 'option') return 'C = e^(-rT) × E[max(S_T - K, 0)]'
      if (s.id === 'brownian') return 'dX_t = μdt + σdW_t'
      if (s.id === 'random_walk') return 'S_n = S_0 + Σ X_i,  X_i ~ Uniform{ -1, +1 }'
      if (s.id === 'diffusion') return '<r²> = 4Dt'
      if (s.id === 'gambler') return 'P(破产) ≈ 破产次数 / 总模拟次数'
    }
    if (phase === 'convergence') {
      if (s.id === 'pi') return '当 n → ∞，4 × (inside / n) → π （依概率收敛）'
      if (s.id === 'option') return '当 n → ∞，样本均值 → 期权真实价格'
      return '当 n → ∞，频率 → 概率（大数定律）'
    }
    return undefined
  }

  function updateTeachingStep() {
    const { phase, localStep } = getPhaseFromStep(teachingStepIndex.value)
    teachingPhase.value = phase
    const totalLocalSteps = getPhaseSteps(phase)
    teachingTotalSteps.value = getTotalSteps()

    if (!fullResult) return

    let samples: number[] = []
    let samplePoints: { x: number; y: number; inside: boolean }[] | undefined
    let currentEstimate = 0
    let convergencePoints: [number, number][] = []

    const totalSamples = fullResult.samples.length

    if (phase === 'intro') {
      samples = []
      currentEstimate = 0
      convergencePoints = []
    } else if (phase === 'sampling') {
      const samplingSteps = getPhaseSteps('sampling')
      const samplesPerStep = Math.max(1, Math.floor(totalSamples / (samplingSteps * 5)))
      const count = Math.min(totalSamples, (localStep + 1) * samplesPerStep)
      samples = fullResult.samples.slice(0, count)
      if (currentScenario.value.id === 'pi' && piSamplePoints.length > 0) {
        samplePoints = piSamplePoints.slice(0, count)
      }
      currentEstimate = calculateEstimate(samples)
      convergencePoints = computeConvergencePoints(samples, 20)
    } else if (phase === 'convergence') {
      const convergenceSteps = getPhaseSteps('convergence')
      const progress = (localStep + 1) / convergenceSteps
      const count = Math.floor(totalSamples * progress)
      samples = fullResult.samples.slice(0, count)
      currentEstimate = calculateEstimate(samples)
      convergencePoints = computeConvergencePoints(samples, 100)
    } else if (phase === 'conclusion') {
      samples = fullResult.samples
      currentEstimate = fullResult.estimate
      convergencePoints = fullResult.convergence.slice(0, 200).map((v, i): [number, number] => [i, v])
    }

    const stepData: TeachingStep = {
      phase,
      stepIndex: teachingStepIndex.value,
      totalSteps: getTotalSteps(),
      description: getStepDescription(phase, localStep, totalLocalSteps),
      formula: getFormula(phase),
      samples,
      samplePoints,
      currentEstimate,
      convergencePoints
    }

    teachingStep.value = stepData
    result.value = { ...fullResult, samples, convergence: convergencePoints.map(p => p[1]) } as MCResult
  }

  function calculateEstimate(samples: number[]): number {
    if (samples.length === 0) return 0
    const s = currentScenario.value
    if (s.id === 'pi') {
      const inside = samples.filter(x => x === 1).length
      return (inside / samples.length) * 4
    }
    if (s.id === 'option') {
      const { r = 0.05, T = 1 } = s.params
      const avg = samples.reduce((a, b) => a + b, 0) / samples.length
      return avg * Math.exp(-r * T)
    }
    if (s.id === 'brownian' || s.id === 'random_walk') {
      return samples[samples.length - 1]
    }
    if (s.id === 'diffusion') {
      return samples[samples.length - 1]
    }
    if (s.id === 'gambler') {
      const ruinCount = samples.filter(x => x === 0).length
      return ruinCount / samples.length
    }
    return 0
  }

  function computeConvergencePoints(samples: number[], maxPoints: number): [number, number][] {
    if (samples.length === 0) return []
    const points: [number, number][] = []
    const step = Math.max(1, Math.floor(samples.length / maxPoints))
    for (let i = 0; i < samples.length; i += step) {
      const subset = samples.slice(0, i + 1)
      points.push([i, calculateEstimate(subset)])
    }
    return points
  }

  const teachingStep = ref<TeachingStep>({
    phase: 'intro',
    stepIndex: 0,
    totalSteps: 0,
    description: '',
    samples: [],
    currentEstimate: 0,
    convergencePoints: []
  })

  const teachingProgress = computed(() => {
    const total = getTotalSteps()
    return total > 0 ? ((teachingStepIndex.value + 1) / total) * 100 : 0
  })

  const phaseLabel = computed(() => {
    switch (teachingPhase.value) {
      case 'intro': return '引言'
      case 'sampling': return '抽样过程'
      case 'convergence': return '收敛过程'
      case 'conclusion': return '结论形成'
      default: return ''
    }
  })

  function runTest(g1: number[], g2: number[]) {
    const n1 = g1.length, n2 = g2.length
    const m1 = g1.reduce((a, b) => a + b, 0) / n1
    const m2 = g2.reduce((a, b) => a + b, 0) / n2
    const v1 = g1.reduce((s, x) => s + (x - m1) ** 2, 0) / (n1 - 1)
    const v2 = g2.reduce((s, x) => s + (x - m2) ** 2, 0) / (n2 - 1)
    const se = Math.sqrt(v1 / n1 + v2 / n2)
    const t = (m1 - m2) / se
    const df = Math.round((v1 / n1 + v2 / n2) ** 2 / ((v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1)))
    const pValue = 2 * (1 - Math.min(0.9999, Math.abs(t) / (Math.abs(t) + Math.sqrt(df))))
    testResult.value = { testType: 'Welch T检验', statistic: Math.round(t * 1000) / 1000, pValue: Math.round(pValue * 10000) / 10000, significant: pValue < 0.05, alpha: 0.05, df }
  }

  function setScenario(s: MCScenario) {
    currentScenario.value = s
    result.value = null
    if (isTeachingMode.value) {
      stopAutoPlay()
      enterTeachingMode()
    }
  }

  const convergenceData = computed(() => {
    if (!result.value) return [] as [number, number][]
    if (isTeachingMode.value && teachingStep.value.convergencePoints.length > 0) {
      return teachingStep.value.convergencePoints.map(([i, v]) => [i, Math.round(v * 100000) / 100000] as [number, number])
    }
    return result.value.convergence.slice(0, 200).map((v, i): [number, number] => [i, Math.round(v * 100000) / 100000])
  })

  const histogramData = computed(() => {
    if (!result.value) return { xAxis: [] as number[], data: [] as number[] }
    const s = result.value.samples.slice(0, 1000)
    if (s.length === 0) return { xAxis: [], data: [] }
    const mn = Math.min(...s), mx = Math.max(...s)
    const bins = 20, bs = (mx - mn) / bins || 1
    const counts = new Array(bins).fill(0)
    s.forEach(v => { counts[Math.min(bins - 1, Math.floor((v - mn) / bs))]++ })
    return { xAxis: Array.from({ length: bins }, (_, i) => Math.round((mn + i * bs) * 100) / 100), data: counts }
  })

  return {
    currentScenario,
    iterations,
    result,
    testResult,
    isRunning,
    convergenceData,
    histogramData,
    isTeachingMode,
    teachingPhase,
    teachingStepIndex,
    teachingTotalSteps,
    teachingStep,
    teachingProgress,
    phaseLabel,
    isAutoPlaying,
    autoPlaySpeed,
    runSimulation,
    runTest,
    setScenario,
    enterTeachingMode,
    exitTeachingMode,
    nextStep,
    prevStep,
    goToStep,
    resetTeaching,
    startAutoPlay,
    stopAutoPlay,
    toggleAutoPlay,
    setAutoPlaySpeed
  }
})
