/* ============================================================
 * 程序化音景：全部用 Web Audio 实时合成，零素材文件。
 * - 静谧氛围音乐(漂移的 pad + 缓慢琶音，小调，带空间感)
 * - 关键时刻音效(抽卡显形/战斗命中/暴击/治疗/融合/UI)
 * 尊重静音与音量设置；遵守浏览器自动播放策略(首次手势后启动)。
 * ============================================================ */

type SfxKind = 'ui' | 'pull' | 'hit' | 'crit' | 'heal' | 'fusion' | 'down' | 'victory' | 'ult'

interface AudioConfig {
  muted: boolean
  master: number
  music: number
  sfx: number
}

// 小调五声 + 一点色彩音，营造静谧
const PAD_FREQS = [130.81, 196.0, 261.63, 311.13] // C3 G3 C4 Eb4
const ARP_SCALE = [261.63, 311.13, 392.0, 466.16, 523.25, 622.25] // C 小调向上

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private musicGain: GainNode | null = null
  private sfxGain: GainNode | null = null
  private padNodes: OscillatorNode[] = []
  private lfo: OscillatorNode | null = null
  private arpTimer: ReturnType<typeof setInterval> | null = null
  private started = false
  private cfg: AudioConfig = { muted: true, master: 0.7, music: 0.6, sfx: 0.8 }
  private armed = false

  /** 首次用户手势后可解锁音频上下文 */
  arm(): void {
    if (this.armed) return
    this.armed = true
    const resume = () => {
      this.ensure()
      this.ctx?.resume?.()
      if (!this.cfg.muted) this.startAmbient()
    }
    window.addEventListener('pointerdown', resume, { once: true })
    window.addEventListener('keydown', resume, { once: true })
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.cfg.muted ? 0 : this.cfg.master
      this.master.connect(this.ctx.destination)
      this.musicGain = this.ctx.createGain()
      this.musicGain.gain.value = this.cfg.music
      this.musicGain.connect(this.master)
      this.sfxGain = this.ctx.createGain()
      this.sfxGain.gain.value = this.cfg.sfx
      this.sfxGain.connect(this.master)
    } catch {
      this.ctx = null
    }
    return this.ctx
  }

  setConfig(cfg: Partial<AudioConfig>): void {
    this.cfg = { ...this.cfg, ...cfg }
    if (this.master) this.master.gain.value = this.cfg.muted ? 0 : this.cfg.master
    if (this.musicGain) this.musicGain.gain.value = this.cfg.music
    if (this.sfxGain) this.sfxGain.gain.value = this.cfg.sfx
    if (this.cfg.muted) this.stopAmbient()
    else if (this.armed) {
      this.ctx?.resume?.()
      this.startAmbient()
    }
  }

  private startAmbient(): void {
    const ctx = this.ensure()
    if (!ctx || !this.musicGain || this.started) return
    this.started = true
    const now = ctx.currentTime

    // 漂移 pad：几个去谐振荡器经低通，LFO 缓慢扫频
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 700
    filter.Q.value = 2
    filter.connect(this.musicGain)

    this.lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    this.lfo.frequency.value = 0.05
    lfoGain.gain.value = 320
    this.lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)
    this.lfo.start()

    for (const f of PAD_FREQS) {
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = f
      osc.detune.value = (Math.random() - 0.5) * 12
      const g = ctx.createGain()
      g.gain.value = 0
      g.gain.linearRampToValueAtTime(0.12, now + 4)
      osc.connect(g)
      g.connect(filter)
      osc.start()
      this.padNodes.push(osc)
    }

    // 偶发琶音：稀疏、轻、随机音高
    this.arpTimer = setInterval(() => {
      if (this.cfg.muted || !this.ctx || !this.sfxGain) return
      if (Math.random() < 0.55) return
      const f = ARP_FREQS()
      this.blip(f, 0.05, 2.4, 'sine', this.musicGain!)
    }, 3200)
  }

  private stopAmbient(): void {
    if (this.arpTimer) {
      clearInterval(this.arpTimer)
      this.arpTimer = null
    }
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    for (const o of this.padNodes) {
      try {
        o.stop(t + 0.3)
      } catch {
        /* noop */
      }
    }
    try {
      this.lfo?.stop(t + 0.3)
    } catch {
      /* noop */
    }
    this.padNodes = []
    this.lfo = null
    this.started = false
  }

  /** 通用音粒：频率/音量/时长/波形/目标 */
  private blip(freq: number, vol: number, dur: number, type: OscillatorType, dest: AudioNode): void {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(vol, now + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    osc.connect(g)
    g.connect(dest)
    osc.start(now)
    osc.stop(now + dur + 0.05)
  }

  private noise(vol: number, dur: number, dest: AudioNode, lp = 1800): void {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    const len = Math.floor(ctx.sampleRate * dur)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const src = ctx.createBufferSource()
    src.buffer = buf
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = lp
    const g = ctx.createGain()
    g.gain.value = vol
    src.connect(f)
    f.connect(g)
    g.connect(dest)
    src.start(now)
  }

  sfx(kind: SfxKind, opts?: { rarityTier?: number }): void {
    if (this.cfg.muted) return
    const ctx = this.ensure()
    if (!ctx || !this.sfxGain) return
    if (ctx.state === 'suspended') ctx.resume?.()
    const dest = this.sfxGain
    const tier = opts?.rarityTier ?? 0
    switch (kind) {
      case 'ui':
        this.blip(520, 0.05, 0.12, 'sine', dest)
        break
      case 'pull': {
        // 钟鸣：基频随稀有度升高 + 谐波
        const base = 330 + tier * 70
        this.blip(base, 0.18, 1.6, 'sine', dest)
        this.blip(base * 2, 0.08, 1.2, 'sine', dest)
        this.blip(base * 3, 0.04, 0.9, 'triangle', dest)
        if (tier >= 4) this.blip(base * 1.5, 0.06, 2.2, 'sine', dest)
        break
      }
      case 'hit':
        this.noise(0.16, 0.14, dest, 1400)
        this.blip(140, 0.12, 0.18, 'sine', dest)
        break
      case 'crit':
        this.noise(0.2, 0.18, dest, 3200)
        this.blip(220, 0.16, 0.26, 'sawtooth', dest)
        break
      case 'ult':
        this.blip(180, 0.16, 0.5, 'sawtooth', dest)
        this.blip(360, 0.1, 0.6, 'sine', dest)
        break
      case 'heal':
        this.blip(523, 0.1, 0.5, 'sine', dest)
        this.blip(784, 0.07, 0.7, 'sine', dest)
        break
      case 'fusion': {
        // 上行琶音
        const seq = [261.63, 329.63, 392.0, 523.25, 659.25]
        seq.forEach((f, i) => setTimeout(() => this.blip(f, 0.12, 0.6, 'sine', dest), i * 90))
        break
      }
      case 'down':
        this.blip(110, 0.14, 0.5, 'sawtooth', dest)
        this.noise(0.1, 0.3, dest, 700)
        break
      case 'victory': {
        const seq = [392.0, 523.25, 659.25, 784.0]
        seq.forEach((f, i) => setTimeout(() => this.blip(f, 0.16, 1.0, 'triangle', dest), i * 130))
        break
      }
    }
  }
}

function ARP_FREQS(): number {
  return ARP_SCALE[Math.floor(Math.random() * ARP_SCALE.length)]
}

export const audio = new AudioEngine()
