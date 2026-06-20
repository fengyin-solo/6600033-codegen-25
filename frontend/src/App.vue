<template>
  <div class="min-h-screen bg-slate-900 text-slate-200">
    <header class="border-b border-slate-700 px-6 py-4">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-cyan-400">蒙特卡洛模拟与统计假设检验平台</h1>
          <p class="text-sm text-slate-500 mt-1">随机采样模拟 · 6种MC场景 · 假设检验 · 置信区间可视化</p>
        </div>
        <button @click="toggleTeachingMode" :class="['px-4 py-2 rounded text-sm font-bold transition-all', store.isTeachingMode ? 'bg-amber-500 hover:bg-amber-400 text-slate-900' : 'bg-slate-700 hover:bg-slate-600 text-slate-200']">
          {{ store.isTeachingMode ? '🎓 退出教学模式' : '🎓 进入教学模式' }}
        </button>
      </div>
    </header>

    <div v-if="store.isTeachingMode" class="bg-slate-800 border-b border-slate-700 px-6 py-3">
      <div class="flex items-center gap-4">
        <div class="flex items-center gap-2">
          <div v-for="phase in phases" :key="phase.id" :class="['px-3 py-1 rounded-full text-xs font-bold transition-all', store.teachingPhase === phase.id ? 'bg-cyan-600 text-white' : 'bg-slate-700 text-slate-400']">
            {{ phase.label }}
          </div>
        </div>
        <div class="flex-1">
          <div class="w-full bg-slate-700 rounded-full h-2">
            <div class="bg-cyan-500 h-2 rounded-full transition-all duration-300" :style="{ width: store.teachingProgress + '%' }"></div>
          </div>
        </div>
        <div class="text-xs text-slate-400 font-mono">
          {{ store.teachingStepIndex + 1 }} / {{ store.teachingTotalSteps }}
        </div>
      </div>
    </div>

    <div v-if="store.isTeachingMode && store.teachingStep" class="bg-slate-800/50 border-b border-slate-700 px-6 py-4">
      <div class="flex items-start gap-4">
        <div class="flex-1">
          <div class="text-sm text-cyan-400 font-bold mb-1">{{ store.phaseLabel }}</div>
          <div class="text-base text-slate-200">{{ store.teachingStep.description }}</div>
          <div v-if="store.teachingStep.formula" class="mt-2 inline-block bg-slate-900 border border-slate-600 rounded px-3 py-1.5 font-mono text-sm text-amber-400">
            {{ store.teachingStep.formula }}
          </div>
        </div>
        <div class="text-right">
          <div class="text-xs text-slate-500 mb-1">当前估算值</div>
          <div class="text-2xl font-bold font-mono text-cyan-400">
            {{ store.teachingStep.currentEstimate ? store.teachingStep.currentEstimate.toFixed(6) : '--' }}
          </div>
          <div v-if="store.result?.trueValue !== undefined" class="text-xs text-green-400 mt-1">
            真实值: {{ store.result.trueValue.toFixed(6) }}
          </div>
          <div v-if="store.result?.error !== undefined" class="text-xs text-orange-400">
            误差: {{ store.result.error.toFixed(6) }}
          </div>
        </div>
      </div>
    </div>

    <div class="flex flex-col lg:flex-row gap-4 p-4">
      <div class="lg:w-1/4 space-y-4">
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">模拟场景</h3>
          <div class="space-y-1">
            <div v-for="s in SCENARIOS" :key="s.id" @click="store.setScenario(s)"
              :class="['cursor-pointer p-2 rounded border text-sm transition-all', store.currentScenario.id === s.id ? 'border-cyan-500 bg-cyan-900/30 text-cyan-400' : 'border-slate-700 text-slate-300 hover:border-slate-500']">
              <div class="font-bold">{{ s.name }}</div>
              <div class="text-xs text-slate-500 mt-0.5">{{ s.description }}</div>
            </div>
          </div>
        </div>

        <div v-if="!store.isTeachingMode" class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">参数控制</h3>
          <label class="text-xs text-slate-500">迭代次数: {{ store.iterations }}</label>
          <input type="range" min="100" max="5000" step="100" v-model.number="store.iterations" class="w-full mt-1 mb-3 accent-cyan-500" />
          <button @click="store.runSimulation" :disabled="store.isRunning" class="w-full py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 rounded text-sm font-bold">
            {{ store.isRunning ? '运行中...' : '▶ 开始模拟' }}
          </button>
        </div>

        <div v-if="store.isTeachingMode" class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">教学演示控制</h3>
          <div class="space-y-3">
            <div class="flex gap-2">
              <button @click="store.prevStep" :disabled="store.teachingStepIndex === 0" class="flex-1 py-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-30 rounded text-sm font-bold">
                ◀ 上一步
              </button>
              <button @click="store.nextStep" :disabled="store.teachingStepIndex >= store.teachingTotalSteps - 1" class="flex-1 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-30 rounded text-sm font-bold">
                下一步 ▶
              </button>
            </div>
            <div class="flex gap-2">
              <button @click="store.toggleAutoPlay" :class="['flex-1 py-2 rounded text-sm font-bold', store.isAutoPlaying ? 'bg-amber-500 hover:bg-amber-400 text-slate-900' : 'bg-purple-600 hover:bg-purple-500']">
                {{ store.isAutoPlaying ? '⏸ 暂停' : '▶ 自动播放' }}
              </button>
              <button @click="store.resetTeaching" class="flex-1 py-2 bg-slate-700 hover:bg-slate-600 rounded text-sm font-bold">
                ↺ 重置
              </button>
            </div>
            <div>
              <label class="text-xs text-slate-500">播放速度: {{ store.autoPlaySpeed.toFixed(1) }}x</label>
              <input type="range" min="0.5" max="3" step="0.5" v-model.number="speedValue" @input="onSpeedChange" class="w-full mt-1 accent-cyan-500" />
            </div>
            <div>
              <label class="text-xs text-slate-500">迭代次数: {{ store.iterations }}</label>
              <input type="range" min="200" max="2000" step="100" v-model.number="iterValue" @change="onIterChange" class="w-full mt-1 accent-cyan-500" />
            </div>
          </div>
        </div>

        <div v-if="store.result" class="bg-slate-800 rounded-lg p-4 border border-slate-700 text-sm">
          <h3 class="text-sm font-bold text-slate-400 mb-3">模拟结果</h3>
          <div class="space-y-2">
            <div class="flex justify-between"><span class="text-slate-500">估算值</span><span class="text-cyan-400 font-bold font-mono">{{ store.result.estimate.toFixed(6) }}</span></div>
            <div v-if="store.result.trueValue !== undefined" class="flex justify-between"><span class="text-slate-500">真实值</span><span class="text-green-400 font-mono">{{ store.result.trueValue.toFixed(6) }}</span></div>
            <div v-if="store.result.error !== undefined" class="flex justify-between"><span class="text-slate-500">误差</span><span class="text-orange-400 font-mono">{{ store.result.error.toFixed(6) }}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">样本数</span><span class="text-slate-300">{{ store.result.samples.length }}</span></div>
          </div>
        </div>
      </div>

      <div class="lg:w-3/4 space-y-4">
        <div v-if="store.isTeachingMode && store.currentScenario.id === 'pi' && store.teachingStep.samplePoints" class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">抽样过程可视化（投点法估算π）</h3>
          <div ref="scatterRef" class="w-full rounded" style="height:280px;background:#0f172a;"></div>
        </div>

        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">收敛过程</h3>
          <div ref="convergenceRef" class="w-full rounded" style="height:240px;background:#0f172a;"></div>
        </div>

        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">样本分布直方图</h3>
          <div ref="histogramRef" class="w-full rounded" style="height:220px;background:#0f172a;"></div>
        </div>

        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">假设检验 (独立样本 T 检验)</h3>
          <div class="grid grid-cols-2 gap-4 mb-3">
            <div>
              <label class="text-xs text-slate-500">样本组A (逗号分隔)</label>
              <textarea v-model="group1Input" rows="2" class="w-full mt-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-cyan-500 resize-none"></textarea>
            </div>
            <div>
              <label class="text-xs text-slate-500">样本组B (逗号分隔)</label>
              <textarea v-model="group2Input" rows="2" class="w-full mt-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-cyan-500 resize-none"></textarea>
            </div>
          </div>
          <button @click="runTest" class="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 rounded text-sm">执行T检验</button>
          <div v-if="store.testResult" class="mt-3 grid grid-cols-4 gap-3 text-sm">
            <div class="bg-slate-900 rounded p-2 text-center"><div class="text-xs text-slate-500 mb-1">统计量 t</div><div class="text-cyan-400 font-bold font-mono">{{ store.testResult.statistic }}</div></div>
            <div class="bg-slate-900 rounded p-2 text-center"><div class="text-xs text-slate-500 mb-1">p 值</div><div class="font-bold font-mono" :class="store.testResult.significant ? 'text-red-400' : 'text-green-400'">{{ store.testResult.pValue }}</div></div>
            <div class="bg-slate-900 rounded p-2 text-center"><div class="text-xs text-slate-500 mb-1">自由度 df</div><div class="text-slate-300 font-mono">{{ store.testResult.df }}</div></div>
            <div class="bg-slate-900 rounded p-2 text-center"><div class="text-xs text-slate-500 mb-1">显著性</div><div class="text-xs font-bold" :class="store.testResult.significant ? 'text-red-400' : 'text-green-400'">{{ store.testResult.significant ? '显著(p<0.05)' : '不显著' }}</div></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, computed } from 'vue'
import * as echarts from 'echarts'
import { useMCStore, SCENARIOS } from './store/mc'

const store = useMCStore()
const convergenceRef = ref<HTMLDivElement | null>(null)
const histogramRef = ref<HTMLDivElement | null>(null)
const scatterRef = ref<HTMLDivElement | null>(null)
const group1Input = ref('5.1,4.8,5.3,4.9,5.2,5.0,4.7,5.1,5.4,4.8')
const group2Input = ref('4.6,4.2,4.9,4.3,4.5,4.7,4.4,4.8,4.1,4.6')
let convChart: echarts.ECharts | null = null
let histChart: echarts.ECharts | null = null
let scatterChart: echarts.ECharts | null = null

const speedValue = ref(1)
const iterValue = ref(1000)

const phases = [
  { id: 'intro', label: '引言' },
  { id: 'sampling', label: '抽样过程' },
  { id: 'convergence', label: '收敛过程' },
  { id: 'conclusion', label: '结论形成' }
]

function onSpeedChange() {
  store.setAutoPlaySpeed(speedValue.value)
}

function onIterChange() {
  store.iterations = iterValue.value
  if (store.isTeachingMode) {
    store.enterTeachingMode()
  }
}

function toggleTeachingMode() {
  if (store.isTeachingMode) {
    store.exitTeachingMode()
  } else {
    store.enterTeachingMode()
  }
}

function initCharts() {
  if (convergenceRef.value) convChart = echarts.init(convergenceRef.value, 'dark')
  if (histogramRef.value) histChart = echarts.init(histogramRef.value, 'dark')
  if (scatterRef.value) scatterChart = echarts.init(scatterRef.value, 'dark')
}

function updateCharts() {
  if (convChart && store.convergenceData.length > 0) {
    const hasTrueValue = store.result?.trueValue !== undefined
    const series: any[] = [{
      type: 'line',
      data: store.convergenceData,
      smooth: true,
      lineStyle: { color: '#06b6d4', width: 2 },
      areaStyle: { color: 'rgba(6,182,212,0.1)' },
      symbol: 'none',
      name: '估算值'
    }]
    if (hasTrueValue && store.result?.trueValue !== undefined) {
      series.push({
        type: 'line',
        data: store.convergenceData.map(([x]) => [x, store.result!.trueValue]),
        lineStyle: { color: '#22c55e', width: 1, type: 'dashed' },
        symbol: 'none',
        name: '真实值'
      })
    }
    convChart.setOption({
      backgroundColor: '#0f172a',
      legend: { show: hasTrueValue, textStyle: { color: '#94a3b8', fontSize: 10 }, top: 0, right: 10 },
      grid: { top: hasTrueValue ? 30 : 20, bottom: 35, left: 65, right: 20 },
      xAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 }, name: '样本数', nameTextStyle: { color: '#64748b', fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series,
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }
  if (histChart && store.histogramData.xAxis.length > 0) {
    histChart.setOption({
      backgroundColor: '#0f172a',
      grid: { top: 15, bottom: 40, left: 55, right: 15 },
      xAxis: { type: 'category', data: store.histogramData.xAxis, axisLabel: { color: '#94a3b8', fontSize: 9, rotate: 30 } },
      yAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series: [{ type: 'bar', data: store.histogramData.data, itemStyle: { color: '#8b5cf6' } }],
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }
  if (scatterChart && store.teachingStep.samplePoints && store.teachingStep.samplePoints.length > 0) {
    const points = store.teachingStep.samplePoints
    const insidePoints = points.filter(p => p.inside).map(p => [p.x, p.y])
    const outsidePoints = points.filter(p => !p.inside).map(p => [p.x, p.y])
    scatterChart.setOption({
      backgroundColor: '#0f172a',
      grid: { top: 20, bottom: 40, left: 50, right: 20 },
      xAxis: { type: 'value', min: -1, max: 1, axisLabel: { color: '#94a3b8', fontSize: 10 } },
      yAxis: { type: 'value', min: -1, max: 1, axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series: [
        {
          type: 'scatter',
          data: insidePoints,
          symbolSize: 5,
          itemStyle: { color: '#22c55e' },
          name: '圆内'
        },
        {
          type: 'scatter',
          data: outsidePoints,
          symbolSize: 5,
          itemStyle: { color: '#ef4444' },
          name: '圆外'
        },
        {
          type: 'line',
          data: Array.from({ length: 100 }, (_, i) => {
            const angle = (i / 100) * Math.PI * 2
            return [Math.cos(angle), Math.sin(angle)]
          }),
          lineStyle: { color: '#f59e0b', width: 2 },
          symbol: 'none',
          name: '单位圆'
        }
      ],
      tooltip: { trigger: 'item', backgroundColor: '#1e293b', borderColor: '#475569' },
      legend: { show: true, textStyle: { color: '#94a3b8', fontSize: 10 }, top: 0, right: 10 }
    })
  }
}

function runTest() {
  const g1 = group1Input.value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n))
  const g2 = group2Input.value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n))
  if (g1.length > 1 && g2.length > 1) store.runTest(g1, g2)
}

onMounted(() => {
  initCharts()
  store.runSimulation()
  window.addEventListener('resize', handleResize)
})

function handleResize() {
  convChart?.resize()
  histChart?.resize()
  scatterChart?.resize()
}

watch(() => store.result, () => updateCharts(), { deep: true })
watch(() => store.teachingStep, () => updateCharts(), { deep: true })
watch(() => store.isTeachingMode, () => {
  setTimeout(() => {
    convChart?.resize()
    histChart?.resize()
    scatterChart?.resize()
  }, 50)
})
</script>
