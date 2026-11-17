import { beforeEach, describe, expect, it, vi } from "vitest"

const fire = vi.hoisted(() => vi.fn())

vi.mock("sweetalert2", () => ({
  default: { fire }
}))

import { ConfirmLeaveSite, PrivateDeployment, SiteOffline } from "@/utils/alerts"

describe("alerts", () => {
  beforeEach(() => {
    fire.mockReset()
    fire.mockResolvedValue({ isConfirmed: true })
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      getPropertyValue: () => ""
    } as CSSStyleDeclaration)
  })

  it("ignores an empty private or offline name", async () => {
    await PrivateDeployment("")
    await SiteOffline("")
    expect(fire).not.toHaveBeenCalled()
  })

  it("uses the default copy and the teal fallback", async () => {
    await PrivateDeployment("Saas")
    await SiteOffline("TreeHug")

    expect(fire).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        icon: "info",
        title: "This deployment is private: <br/> <span>Saas</span> <br/>  🔒 ",
        confirmButtonColor: "#2dd4bf"
      })
    )
    expect(fire).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        icon: "warning",
        title: "This site is offline: <br/> <span>TreeHug</span>"
      })
    )
  })

  it("uses translated copy and a theme color", async () => {
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      getPropertyValue: () => "  #17c3b2  "
    } as CSSStyleDeclaration)

    await PrivateDeployment("Saas", {
      privateTitle: "Privado",
      privateText: "Escribe.",
      privateConfirm: "Listo"
    })
    await SiteOffline("TreeHug", {
      offlineTitle: "Caído",
      offlineText: "No está en línea.",
      privateConfirm: "Listo"
    })

    expect(fire.mock.calls[0]?.[0]).toMatchObject({
      title: "Privado: <br/> <span>Saas</span> <br/>  🔒 ",
      text: "Escribe.",
      confirmButtonText: "Listo",
      confirmButtonColor: "#17c3b2"
    })
    expect(fire.mock.calls[1]?.[0]).toMatchObject({
      title: "Caído: <br/> <span>TreeHug</span>",
      text: "No está en línea."
    })
  })

  it("returns whether the visitor confirmed leaving", async () => {
    fire.mockResolvedValueOnce({ isConfirmed: false })
    await expect(ConfirmLeaveSite()).resolves.toBe(false)
    expect(fire).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "This will take you to another page",
        confirmButtonText: "Leave",
        cancelButtonText: "Stay"
      })
    )

    fire.mockResolvedValueOnce({ isConfirmed: true })
    await expect(
      ConfirmLeaveSite({
        leaveTitle: "Salir",
        leaveText: "¿Seguro?",
        leaveStay: "Quedarme",
        leaveGo: "Ir"
      })
    ).resolves.toBe(true)
    expect(fire).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: "Salir",
        text: "¿Seguro?",
        confirmButtonText: "Ir",
        cancelButtonText: "Quedarme"
      })
    )
  })
})
