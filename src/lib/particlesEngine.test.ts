import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ParticlesEngine } from "@/lib/particlesEngine"
import { emitResize, installAnimationFrames, resizeObservers } from "@/test/setup"

type Particle = {
  x: number
  y: number
  vx: number
  baseSpeed: number
  size: number
  alpha: number
  homeAlpha: number
  wobbleAmp: number
  wobbleFreq: number
  wobblePhase: number
  fallDelay: number
  fallAge: number
  gone: boolean
  emberSprite: number
  emberHeat: number
  emberScale: number
  emberLag: number
}

type Priv = {
  particles: Particle[]
  phase: string
  ctx: unknown
  width: number
  height: number
  dpr: number
  running: boolean
  emberMix: number
  emberTween: { to: number } | null
  emberSprites: unknown[]
  darkTheme: boolean
  speedMul: number
  enterBoost: number
  travelAge: number
  lastTime: number
  colorSyncUntil: number
  tween: { to: number } | null
  coverWaiters: Array<() => void>
  boostMode: string | null
  contentRevealed: boolean
  draw: () => void
  step: (dt: number) => void
  tick: (now: number) => void
  resize: () => void
  syncColor: () => void
}

const open = (engine: ParticlesEngine) => engine as unknown as Priv

describe("ParticlesEngine", () => {
  const frames = new Map<number, FrameRequestCallback>()
  let now = 10_000
  let frameId = 1
  let particleColor = "rgba(10, 20, 30, 0.4)"
  let hidden = false
  const size = { width: 1200, height: 800 }
  let canvas: HTMLCanvasElement
  let drawingContext: CanvasRenderingContext2D | null = null
  let ctx: {
    clearRect: ReturnType<typeof vi.fn>
    setTransform: ReturnType<typeof vi.fn>
    createRadialGradient: ReturnType<typeof vi.fn>
    globalCompositeOperation: string
  }

  const setView = (width: number, height: number, dpr = 1) => {
    size.width = width
    size.height = height
    Object.defineProperty(window, "innerWidth", { configurable: true, value: width })
    Object.defineProperty(window, "innerHeight", { configurable: true, value: height })
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: dpr })
  }

  const step = (ms = 16) => {
    const pending = [...frames.values()]
    frames.clear()
    now += ms
    for (const callback of pending) callback(now)
  }

  const stepFor = (ms: number) => {
    const ticks = Math.ceil(ms / 16)
    for (let index = 0; index < ticks; index += 1) step(16)
  }

  const harness = () => {
    const gradient = { addColorStop: vi.fn() }
    ctx = {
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
    }
    drawingContext = ctx as unknown as CanvasRenderingContext2D
    canvas = document.createElement("canvas")
    canvas.getContext = () => ctx as unknown as CanvasRenderingContext2D
    canvas.getBoundingClientRect = () =>
      ({
        width: size.width,
        height: size.height,
        top: 0,
        left: 0,
        right: size.width,
        bottom: size.height,
        x: 0,
        y: 0,
        toJSON() {
          return {}
        }
      }) as DOMRect
    return canvas
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    frames.clear()
    now = 10_000
    frameId = 1
    hidden = false
    particleColor = "rgba(10, 20, 30, 0.4)"
    setView(1200, 800, 1)
    vi.spyOn(performance, "now").mockImplementation(() => now)
    vi.spyOn(window, "getComputedStyle").mockImplementation(
      () =>
        ({
          getPropertyValue: (name: string) =>
            name === "--particle-color" ? particleColor : ""
        }) as CSSStyleDeclaration
    )
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden })
    window.requestAnimationFrame = (callback) => {
      const id = frameId++
      frames.set(id, callback)
      return id
    }
    window.cancelAnimationFrame = (id: number) => {
      frames.delete(id)
    }
    HTMLCanvasElement.prototype.getContext = (() => drawingContext) as typeof HTMLCanvasElement.prototype.getContext
    const rolls = [0.01, 0.2, 0.5, 0.8, 0.93, 0.99, 0]
    let roll = 0
    vi.spyOn(Math, "random").mockImplementation(() => rolls[roll++ % rolls.length])
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    installAnimationFrames()
  })

  it("refuses to mount without a drawing context", () => {
    const engine = new ParticlesEngine()
    const bare = document.createElement("canvas")
    bare.getContext = () => null
    expect(engine.mount(bare)).toBe(false)
    engine.startEnter()
    open(engine).draw()
    open(engine).resize()
  })

  it("mounts, resizes, and follows theme and visibility", () => {
    const engine = new ParticlesEngine()
    const phase = vi.fn()
    engine.setPhaseListener(phase)
    engine.setPhaseListener(null)
    engine.setContentRevealListener(null)
    document.body.classList.add("dark")
    setView(1200, 800, 2)
    expect(engine.mount(harness())).toBe(true)
    expect(engine.getPhase()).toBe("idle")
    expect(resizeObservers.length).toBeGreaterThan(0)

    window.dispatchEvent(new Event("resize"))
    setView(2000, 2000, 3)
    window.dispatchEvent(new Event("resize"))
    setView(0, 0, 0)
    window.dispatchEvent(new Event("resize"))
    setView(500, 700, 3)
    window.dispatchEvent(new Event("resize"))

    particleColor = ""
    open(engine).syncColor()
    particleColor = "rgb(4, 5, 6)"
    open(engine).syncColor()
    particleColor = "nope"
    open(engine).syncColor()
    document.body.classList.remove("dark")
    open(engine).syncColor()

    const state = open(engine)
    state.colorSyncUntil = now + 5_000
    state.tick(now + 5_000)
    state.lastTime = now
    state.tick(now)
    state.tick(now + 20)

    hidden = true
    document.dispatchEvent(new Event("visibilitychange"))
    state.tick(now + 16)
    hidden = false
    document.dispatchEvent(new Event("visibilitychange"))
    document.dispatchEvent(new Event("visibilitychange"))

    engine.unmount()
    document.dispatchEvent(new Event("visibilitychange"))
    state.tick(now)
    expect(phase).toHaveBeenCalledWith("idle")
  })

  it("plays the reduced-motion shortcuts", () => {
    const engine = new ParticlesEngine()
    const revealed = vi.fn()
    engine.setReducedMotion(true)
    engine.mount(harness())
    engine.setContentRevealListener(revealed)
    engine.startEnter()
    expect(engine.getPhase()).toBe("active")
    expect(engine.hasRevealedContent()).toBe(true)
    expect(revealed).toHaveBeenCalled()
    engine.setContentRevealListener(revealed)
    engine.armContentReveal()
    engine.setEmberMode(false)
    engine.startActive()
    expect(engine.getPhase()).toBe("active")

    const fallen = vi.fn()
    engine.startFall(fallen)
    expect(fallen).toHaveBeenCalled()
    expect(engine.getPhase()).toBe("idle")
    engine.startActive()
    engine.cancelFallAndResume()
    expect(engine.beginRouteTransition()).toBeInstanceOf(Promise)
    engine.completeRouteTransition()
    engine.boost()
    window.dispatchEvent(new Event("wheel"))
  })

  it("enters, falls, transitions, and reacts to scrolling", async () => {
    const engine = new ParticlesEngine()
    const revealed = vi.fn()
    engine.mount(harness())
    engine.setContentRevealListener(revealed)
    engine.armContentReveal()
    engine.armContentReveal()
    await vi.advanceTimersByTimeAsync(500)
    expect(revealed).toHaveBeenCalled()

    engine.startEnter()
    setView(400, 300, 1)
    window.dispatchEvent(new Event("resize"))
    setView(2000, 1600, 1)
    window.dispatchEvent(new Event("resize"))
    stepFor(2600)
    expect(engine.getPhase()).toBe("active")
    setView(400, 300, 1)
    window.dispatchEvent(new Event("resize"))
    setView(1800, 1400, 1)
    window.dispatchEvent(new Event("resize"))

    engine.setEmberMode(true, true)
    engine.setEmberMode(true)
    engine.setEmberMode(false)
    const state = open(engine)
    state.emberMix = 0
    state.emberTween = { to: 0 }
    engine.setEmberMode(false)
    engine.setReducedMotion(true)
    engine.setEmberMode(true)
    engine.setReducedMotion(false)
    engine.setEmberMode(false)
    stepFor(1200)

    state.height = 0
    const fallen = vi.fn()
    engine.startFall(fallen)
    state.height = 800
    const gentle = state.particles[3]
    if (gentle) {
      gentle.gone = false
      gentle.fallDelay = 0
      gentle.fallAge = 0
      gentle.y = 10
      gentle.homeAlpha = 1
      gentle.alpha = 1
      gentle.baseSpeed = 8
      gentle.vx = 0
      state.step(0.016)
    }
    const particles = state.particles
    if (particles[0]) particles[0].gone = true
    if (particles[1]) {
      particles[1].fallDelay = 5
      particles[1].fallAge = 0
    }
    if (particles[2]) {
      particles[2].fallDelay = 0
      particles[2].fallAge = 4
      particles[2].y = 0
      particles[2].homeAlpha = 1
      particles[2].alpha = 1
    }
    state.step(0.01)
    if (particles[2]) {
      particles[2].fallDelay = 0
      particles[2].alpha = 0.01
      particles[2].y = state.height + 40
    }
    state.step(0.05)
    for (const particle of state.particles) {
      particle.fallDelay = 0
      particle.y = state.height + 80
      particle.alpha = 0
    }
    state.step(0.2)
    expect(fallen).toHaveBeenCalled()

    engine.startActive()
    engine.startFall(() => {})
    engine.cancelFallAndResume()
    expect(engine.getPhase()).toBe("active")

    const interrupted = engine.beginRouteTransition()
    hidden = true
    document.dispatchEvent(new Event("visibilitychange"))
    await interrupted
    await engine.beginRouteTransition()
    hidden = false
    document.dispatchEvent(new Event("visibilitychange"))

    engine.startActive()
    const covered = engine.beginRouteTransition()
    stepFor(800)
    await covered
    engine.completeRouteTransition()
    stepFor(800)
    expect(engine.getPhase()).toBe("active")
    state.phase = "transitioning"
    engine.completeRouteTransition()
    state.phase = "active"
    stepFor(800)
    engine.completeRouteTransition()

    engine.startActive()
    engine.boost()
    state.boostToken += 4
    stepFor(700)

    engine.startActive()
    engine.boost()
    stepFor(700)
    state.phase = "active"
    await vi.advanceTimersByTimeAsync(700)

    engine.startActive()
    engine.boost()
    stepFor(700)
    const clear = vi.spyOn(window, "clearTimeout").mockImplementation(() => {})
    engine.boost()
    stepFor(700)
    clear.mockRestore()
    await vi.advanceTimersByTimeAsync(700)

    engine.startActive()
    state.boostMode = null
    state.phase = "active"
    window.dispatchEvent(new Event("wheel"))
    state.phase = "active"
    await vi.advanceTimersByTimeAsync(300)
    window.dispatchEvent(new Event("wheel"))
    state.boostMode = "nav"
    await vi.advanceTimersByTimeAsync(300)
    window.dispatchEvent(new Event("wheel"))
    await vi.advanceTimersByTimeAsync(300)

    state.boostMode = null
    state.phase = "active"
    state.reducedMotion = false
    engine.setReducedMotion(false)
    window.dispatchEvent(new Event("wheel"))
    await vi.advanceTimersByTimeAsync(300)

    window.dispatchEvent(new Event("wheel"))
    window.dispatchEvent(new Event("touchmove"))
    stepFor(700)
    state.boostMode = "scroll"
    state.phase = "transitioning"
    state.tween = { to: 1 }
    window.dispatchEvent(new Event("wheel"))
    state.tween = null
    state.speedMul = 1
    window.dispatchEvent(new Event("wheel"))
    state.boostMode = "scroll"
    state.phase = "active"
    await vi.advanceTimersByTimeAsync(300)
    state.boostMode = "nav"
    window.dispatchEvent(new Event("wheel"))
    state.boostMode = "scroll"
    state.phase = "transitioning"
    state.speedMul = 2
    await vi.advanceTimersByTimeAsync(300)

    const input = document.createElement("input")
    const editable = document.createElement("div")
    editable.contentEditable = "true"
    const select = document.createElement("select")
    document.body.append(input, editable, select)
    for (const event of [
      new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }),
      new KeyboardEvent("keydown", { key: "ArrowDown", metaKey: true }),
      new KeyboardEvent("keydown", { key: "ArrowDown", ctrlKey: true }),
      new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true }),
      new KeyboardEvent("keydown", { key: "a" }),
      new KeyboardEvent("keydown", { key: "ArrowDown" })
    ]) {
      if (event.key === "ArrowDown" && !event.metaKey && !event.ctrlKey && !event.altKey && event.cancelable) {
        event.preventDefault()
      }
      window.dispatchEvent(event)
    }
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown", bubbles: true }))
    editable.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }))
    select.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }))
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "End" }))

    engine.startEnter()
    engine.boost()
    expect(engine.getPhase()).toBe("transitioning")

    engine.startFall(() => {})
    engine.boost()
    window.dispatchEvent(new Event("wheel"))
    await engine.beginRouteTransition()

    const waiter = vi.fn()
    state.phase = "transitioning"
    state.coverWaiters = []
    state.step(0.016)
    state.coverWaiters = [waiter]
    state.speedMul = 1
    state.travelAge = 0
    state.step(0.016)
    expect(waiter).not.toHaveBeenCalled()
    state.coverWaiters = [waiter]
    state.speedMul = 20
    state.travelAge = 1
    state.step(0.016)
    expect(waiter).toHaveBeenCalled()
    state.coverWaiters = [vi.fn()]
    state.speedMul = 1
    state.travelAge = 3
    state.step(0.016)

    const floater = state.particles[0]
    if (floater) {
      state.phase = "active"
      floater.x = -40
      floater.alpha = 0
      state.step(0.05)
      floater.x = state.width + 40
      floater.y = -40
      state.step(0.05)
    }

    state.canvas = null
    ;(engine as unknown as { bindChrome: () => void }).bindChrome()
    engine.unmount()
  })

  it("draws sparkles and embers across the visual branches", () => {
    const engine = new ParticlesEngine()
    document.body.classList.add("dark")
    engine.mount(harness())
    engine.startActive()
    const state = open(engine)
    const particle = state.particles[0]
    expect(particle).toBeTruthy()

    state.emberMix = 0
    state.speedMul = 1
    state.phase = "active"
    state.draw()

    state.emberMix = 0.5
    state.speedMul = 24
    state.phase = "transitioning"
    particle.emberHeat = 0.9
    particle.gone = false
    state.draw()

    state.darkTheme = false
    particle.emberHeat = 0.2
    particle.alpha = 0
    state.draw()

    particle.alpha = 1
    particle.gone = true
    state.draw()
    particle.gone = false
    particle.emberLag = 0.22
    state.emberMix = 0.05
    state.draw()

    const sprites = state.emberSprites
    state.emberSprites = []
    state.emberMix = 1
    state.draw()
    state.emberSprites = sprites
    particle.emberSprite = 99
    particle.emberLag = 0
    particle.alpha = 1
    state.draw()

    state.ctx = null
    state.draw()
  })

  it("reuses ember sprites on a second mount", () => {
    const engine = new ParticlesEngine()
    const node = harness()
    expect(engine.mount(node)).toBe(true)
    engine.unmount()
    expect(engine.mount(node)).toBe(true)
    expect(open(engine).emberSprites.length).toBeGreaterThan(0)
    emitResize()
    engine.unmount()

    const fresh = new ParticlesEngine()
    HTMLCanvasElement.prototype.getContext = () => null
    const plain = harness()
    plain.getContext = () => ctx as unknown as CanvasRenderingContext2D
    expect(fresh.mount(plain)).toBe(true)
    fresh.unmount()
  })
})
