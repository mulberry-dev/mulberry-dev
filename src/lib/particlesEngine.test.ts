import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ParticlesEngine, type ParticlePhase } from "@/lib/particlesEngine"

type Priv = {
  particles: Array<Record<string, number | boolean>>
  phase: ParticlePhase
  emberMix: number
  emberTween: { to: number } | null
  emberSprites: unknown[]
  tween: { to: number; onComplete?: () => void } | null
  speedMul: number
  travelAge: number
  enterAge: number
  enterBoost: number
  boostMode: "nav" | "scroll" | null
  boostToken: number
  contentRevealed: boolean
  ctx: CanvasRenderingContext2D | null
  running: boolean
  width: number
  height: number
  dpr: number
  colorSyncUntil: number
  reducedMotion: boolean
  scheduleContentReveal: (delayMs: number) => void
  bindChrome: () => void
  resize: () => void
  startLoop: () => void
  tick: (now: number) => void
  releaseScrollBoost: () => void
  settleEnterIfNeeded: () => void
  draw: () => void
}

const priv = (engine: ParticlesEngine) => engine as unknown as Priv

let now = 1_000
let frameId = 0
const frames = new Map<number, FrameRequestCallback>()
let blockSpriteContext = false
const originalGetContext = HTMLCanvasElement.prototype.getContext

const fakeContext = () => {
  const gradient = { addColorStop: vi.fn() }
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    ellipse: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    drawImage: vi.fn(),
    setTransform: vi.fn(),
    createRadialGradient: vi.fn(() => gradient),
    fillStyle: "",
    globalAlpha: 1,
    globalCompositeOperation: "source-over"
  } as unknown as CanvasRenderingContext2D
}

const bounds = (width: number, height: number) =>
  ({
    width,
    height,
    top: 0,
    left: 0,
    right: width,
    bottom: height,
    x: 0,
    y: height,
    toJSON() {
      return {}
    }
  }) as DOMRect

const step = (ms = 48) => {
  const next = frames.entries().next()
  if (next.done) {
    return false
  }
  frames.delete(next.value[0])
  now += ms
  next.value[1](now)
  return true
}

const stepFor = (seconds: number) => {
  const count = Math.ceil((seconds * 1000) / 48) + 2
  for (let index = 0; index < count; index += 1) {
    if (!step()) {
      break
    }
  }
}

const mount = (engine: ParticlesEngine, width = 1200, height = 800) => {
  const canvas = document.createElement("canvas")
  canvas.getBoundingClientRect = () => bounds(width, height)
  document.body.append(canvas)
  return { canvas, ok: engine.mount(canvas) }
}

describe("ParticlesEngine", () => {
  beforeEach(() => {
    now = 1_000
    frameId = 0
    frames.clear()
    blockSpriteContext = false
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    vi.spyOn(performance, "now").mockImplementation(() => now)
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frameId += 1
      frames.set(frameId, callback)
      return frameId
    })
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      frames.delete(id)
    })
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1200 })
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 })
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 2 })
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
      if (blockSpriteContext && this.width === 64) {
        return null
      }
      return fakeContext()
    } as typeof HTMLCanvasElement.prototype.getContext
    let roll = 0
    const rolls = [0.05, 0.2, 0.5, 0.8, 0.95, 0.4, 0.7, 0.15]
    vi.spyOn(Math, "random").mockImplementation(() => {
      const value = rolls[roll % rolls.length] ?? 0.5
      roll += 1
      return value
    })
  })

  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext
    vi.useRealTimers()
  })

  it("refuses to mount without a drawing context", () => {
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as typeof HTMLCanvasElement.prototype.getContext
    const engine = new ParticlesEngine()
    const canvas = document.createElement("canvas")
    expect(engine.mount(canvas)).toBe(false)
    expect(engine.getPhase()).toBe("idle")
  })

  it("mounts, reveals, and ignores a repeated phase", () => {
    const engine = new ParticlesEngine()
    const phases: ParticlePhase[] = []
    engine.setPhaseListener(phase => phases.push(phase))
    engine.setContentRevealListener(null)
    const revealed = vi.fn()
    engine.setContentRevealListener(revealed)

    const { ok } = mount(engine)
    expect(ok).toBe(true)
    expect(engine.getPhase()).toBe("idle")
    expect(phases).toEqual(["idle"])

    engine.setReducedMotion(true)
    engine.startEnter()
    expect(engine.getPhase()).toBe("active")
    expect(engine.hasRevealedContent()).toBe(true)
    expect(revealed).toHaveBeenCalledTimes(1)
    engine.setContentRevealListener(revealed)
    expect(revealed).toHaveBeenCalledTimes(2)
    engine.armContentReveal()
    engine.startActive()
    expect(phases.filter(phase => phase === "active").length).toBeGreaterThan(0)

    const done = vi.fn()
    engine.startFall(done)
    expect(done).toHaveBeenCalledOnce()
    expect(engine.getPhase()).toBe("idle")
    engine.unmount()
    priv(engine).resize()
    priv(engine).startLoop()
    priv(engine).tick(now)
    priv(engine).draw()
  })

  it("plays the enter, ember, fall, and route sequence", () => {
    const engine = new ParticlesEngine()
    mount(engine)
    const revealed = vi.fn()
    engine.setContentRevealListener(revealed)
    engine.startEnter()
    expect(engine.getPhase()).toBe("entering")
    expect(revealed).toHaveBeenCalled()

    engine.armContentReveal()
    priv(engine).contentRevealed = false
    priv(engine).enterAge = 0.5
    step()
    expect(engine.hasRevealedContent()).toBe(true)

    priv(engine).contentRevealed = false
    priv(engine).scheduleContentReveal(0)
    expect(engine.hasRevealedContent()).toBe(false)
    vi.advanceTimersByTime(0)
    expect(engine.hasRevealedContent()).toBe(true)
    priv(engine).scheduleContentReveal(10)
    expect(engine.hasRevealedContent()).toBe(true)

    engine.setEmberMode(true, true)
    engine.setEmberMode(true, true)
    engine.setEmberMode(false)
    stepFor(1.2)
    expect(priv(engine).emberMix).toBe(0)
    engine.setEmberMode(false)
    engine.setReducedMotion(true)
    engine.setEmberMode(true)
    expect(priv(engine).emberMix).toBe(1)
    engine.setReducedMotion(false)

    priv(engine).enterAge = 2.3
    priv(engine).phase = "entering"
    stepFor(0.2)
    expect(engine.getPhase()).toBe("active")

    const fell = vi.fn()
    engine.startFall(fell)
    expect(engine.getPhase()).toBe("falling")
    const particle = priv(engine).particles[0]
    if (!particle) {
      throw new Error("expected particles")
    }
    particle.fallDelay = 5
    particle.y = 10
    step()
    particle.fallDelay = 0
    particle.y = priv(engine).height + 40
    particle.alpha = 1
    particle.gone = false
    stepFor(0.4)
    const waiting = priv(engine).particles.find(item => !item.gone)
    if (waiting) {
      waiting.y = priv(engine).height + 100
      waiting.alpha = 0
      waiting.fallDelay = 0
    }
    stepFor(0.5)
    if (!fell.mock.calls.length) {
      for (const item of priv(engine).particles) {
        item.gone = true
        item.y = priv(engine).height + 100
        item.fallDelay = 0
      }
      step()
    }
    expect(engine.getPhase()).toBe("idle")
    expect(fell).toHaveBeenCalled()

    engine.startActive()
    expect(priv(engine).particles.length).toBeGreaterThan(0)
    engine.cancelFallAndResume()
    engine.setReducedMotion(true)
    engine.startFall(vi.fn())
    engine.startActive()
    engine.cancelFallAndResume()
    expect(engine.getPhase()).toBe("active")
    engine.setReducedMotion(false)

    engine.unmount()
  })

  it("covers a route transition, boosts, and scroll nudges", async () => {
    const engine = new ParticlesEngine()
    expect(await engine.beginRouteTransition()).toBeUndefined()
    mount(engine)
    engine.setReducedMotion(true)
    expect(await engine.beginRouteTransition()).toBeUndefined()
    engine.boost()
    engine.setReducedMotion(false)
    engine.startEnter()
    expect(await engine.beginRouteTransition()).toBeUndefined()

    const settle = priv(engine).settleEnterIfNeeded
    priv(engine).settleEnterIfNeeded = () => {}
    priv(engine).phase = "entering"
    engine.boost()
    window.dispatchEvent(new Event("wheel"))
    priv(engine).settleEnterIfNeeded = settle
    priv(engine).phase = "falling"
    engine.boost()
    window.dispatchEvent(new Event("wheel"))
    priv(engine).phase = "idle"
    engine.boost()
    window.dispatchEvent(new Event("wheel"))

    engine.startActive()
    engine.completeRouteTransition()
    const covered = engine.beginRouteTransition()
    stepFor(0.7)
    await covered
    expect(engine.getPhase()).toBe("transitioning")

    priv(engine).tween = null
    priv(engine).speedMul = 1
    priv(engine).travelAge = 0
    priv(engine).phase = "transitioning"
    const waiting = engine.beginRouteTransition()
    priv(engine).tween = null
    priv(engine).speedMul = 1
    priv(engine).travelAge = 0.2
    step()
    priv(engine).travelAge = 3
    step()
    await waiting

    engine.boost()
    priv(engine).boostToken += 1
    stepFor(0.7)
    vi.advanceTimersByTime(600)

    engine.boost()
    stepFor(0.7)
    priv(engine).phase = "active"
    vi.advanceTimersByTime(600)
    engine.completeRouteTransition()

    engine.startActive()
    engine.boost()
    stepFor(0.7)
    vi.advanceTimersByTime(600)
    priv(engine).phase = "falling"
    stepFor(0.8)
    expect(engine.getPhase()).toBe("falling")

    engine.startActive()
    window.dispatchEvent(new Event("wheel"))
    stepFor(0.3)
    priv(engine).boostMode = "scroll"
    priv(engine).tween = { to: 1 }
    window.dispatchEvent(new Event("touchmove"))
    priv(engine).tween = null
    priv(engine).speedMul = 1
    priv(engine).boostMode = "scroll"
    window.dispatchEvent(new Event("wheel"))
    priv(engine).boostMode = "scroll"
    priv(engine).speedMul = 20
    priv(engine).tween = { to: 20 }
    window.dispatchEvent(new Event("wheel"))
    priv(engine).boostMode = "nav"
    window.dispatchEvent(new Event("wheel"))
    priv(engine).releaseScrollBoost()
    priv(engine).boostMode = "scroll"
    priv(engine).phase = "active"
    priv(engine).releaseScrollBoost()
    priv(engine).phase = "transitioning"
    priv(engine).boostMode = "scroll"
    priv(engine).releaseScrollBoost()

    engine.unmount()
    const orphan = new ParticlesEngine()
    mount(orphan)
    orphan.startActive()
    const pending = orphan.beginRouteTransition()
    orphan.unmount()
    await pending
  })

  it("ignores keys that should not move the scene", () => {
    const engine = new ParticlesEngine()
    mount(engine)
    engine.startActive()

    const prevented = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      cancelable: true,
      bubbles: true
    })
    prevented.preventDefault()
    window.dispatchEvent(prevented)
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", metaKey: true })
    )
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", ctrlKey: true })
    )
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", altKey: true })
    )
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }))

    for (const key of ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key }))
    }

    const input = document.createElement("input")
    const area = document.createElement("textarea")
    const select = document.createElement("select")
    const editable = document.createElement("div")
    editable.setAttribute("contenteditable", "true")
    const child = document.createElement("span")
    editable.append(child)
    document.body.append(input, area, select, editable)
    for (const target of [input, area, select, editable, child]) {
      target.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })
      )
    }

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    document.body.append(svg)
    svg.dispatchEvent(
      new KeyboardEvent("keydown", { key: "PageDown", bubbles: true })
    )

    engine.unmount()
  })

  it("resizes, pauses with the tab, and draws both themes", () => {
    const engine = new ParticlesEngine()
    const { canvas } = mount(engine)
    engine.startEnter()
    step()

    window.dispatchEvent(new Event("resize"))
    canvas.getBoundingClientRect = () => bounds(2000, 2000)
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 2000 })
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 2000 })
    window.dispatchEvent(new Event("resize"))
    expect(priv(engine).particles.length).toBeGreaterThan(48)

    canvas.getBoundingClientRect = () => bounds(500, 700)
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 500 })
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 700 })
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 0 })
    window.dispatchEvent(new Event("resize"))
    expect(priv(engine).width).toBe(500)
    expect(priv(engine).dpr).toBeLessThanOrEqual(1.25)

    let hidden = false
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => hidden
    })
    hidden = true
    document.dispatchEvent(new Event("visibilitychange"))
    expect(priv(engine).running).toBe(false)
    hidden = false
    document.dispatchEvent(new Event("visibilitychange"))
    expect(priv(engine).running).toBe(true)

    const color = vi.spyOn(window, "getComputedStyle").mockImplementation(() => {
      return {
        getPropertyValue: (name: string) => {
          if (name !== "--particle-color") {
            return ""
          }
          return colorValue
        }
      } as CSSStyleDeclaration
    })
    let colorValue = "rgba(10, 20, 30, 0.4)"
    document.body.classList.add("dark")
    document.body.classList.add("theme")
    priv(engine).colorSyncUntil = now + 5_000
    step()
    colorValue = "rgb(1, 2, 3)"
    step()
    colorValue = "nope"
    step()
    colorValue = ""
    step()
    color.mockRestore()

    const state = priv(engine)
    state.emberMix = 0.5
    state.phase = "transitioning"
    state.speedMul = 24
    state.particles[0]!.gone = true
    state.particles[1]!.alpha = 0
    state.particles[2]!.emberHeat = 0.9
    state.particles[2]!.emberSprite = 4
    state.particles[3]!.emberHeat = 0.2
    state.particles[3]!.emberSprite = 0
    step()

    state.emberMix = 1
    step()
    state.emberMix = 0
    step()
    state.emberSprites = []
    state.emberMix = 1
    step()
    state.emberSprites = [document.createElement("canvas")]
    state.particles[4]!.emberSprite = 9
    step()
    state.ctx = null
    step()

    document.body.classList.remove("dark")
    engine.unmount()
  })

  it("builds ember sprites even when a sprite canvas has no context", () => {
    blockSpriteContext = true
    const engine = new ParticlesEngine()
    const { ok } = mount(engine)
    expect(ok).toBe(true)
    engine.startActive()
    engine.setEmberMode(true, true)
    step()
    engine.unmount()
  })

  it("settles entry, scroll boosts, and a second mount", async () => {
    const callbacks: ResizeObserverCallback[] = []
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: ResizeObserverCallback) {
          callbacks.push(callback)
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )

    const engine = new ParticlesEngine()
    const hidden = priv(engine)
    hidden.bindChrome()
    engine.unmount()

    const revealed = vi.fn()
    engine.setContentRevealListener(revealed)
    engine.armContentReveal()
    engine.armContentReveal()
    vi.advanceTimersByTime(500)
    expect(revealed).toHaveBeenCalled()

    const { canvas } = mount(engine)
    engine.startEnter()
    window.dispatchEvent(new Event("wheel"))
    expect(engine.getPhase()).toBe("transitioning")

    callbacks.at(-1)?.([], {} as ResizeObserver)
    document.body.classList.add("dark")
    await Promise.resolve()
    await Promise.resolve()

    engine.completeRouteTransition()
    engine.boost()
    stepFor(0.7)
    engine.boost()
    vi.advanceTimersByTime(20)

    engine.startActive()
    window.dispatchEvent(new Event("wheel"))
    vi.advanceTimersByTime(240)
    stepFor(0.8)
    expect(engine.getPhase()).toBe("active")

    hidden.height = 0
    engine.startFall(vi.fn())
    hidden.particles = []
    hidden.width = 0
    hidden.height = 0
    hidden.phase = "active"
    engine.startActive()

    canvas.getBoundingClientRect = () => bounds(1400, 900)
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 0 })
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 0 })
    window.dispatchEvent(new Event("resize"))
    expect(hidden.phase).toBe("active")

    engine.unmount()
    const again = mount(engine)
    expect(again.ok).toBe(true)
    engine.unmount()
  })

  it("wraps particles that leave the viewport", () => {
    const engine = new ParticlesEngine()
    mount(engine)
    engine.startActive()
    const [left, right, above] = priv(engine).particles
    if (!left || !right || !above) {
      throw new Error("expected particles")
    }
    left.x = -40
    left.alpha = 0
    right.x = priv(engine).width + 40
    above.y = -40
    step()
    expect(left.x).toBeGreaterThan(0)
    expect(right.x).toBeLessThan(20)
    expect(above.y).toBeGreaterThan(priv(engine).height)
    engine.unmount()
  })
})
