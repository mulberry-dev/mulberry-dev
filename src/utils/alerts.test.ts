import { afterEach, describe, expect, it, vi } from "vitest"

const fire = vi.hoisted(() => vi.fn())

vi.mock("sweetalert2", () => ({
  default: { fire }
}))

import { ConfirmLeaveSite, PrivateDeployment, SiteOffline } from "@/utils/alerts"

describe("alerts", () => {
  afterEach(() => {
    fire.mockReset()
    vi.restoreAllMocks()
  })

  it("does nothing without a project name", async () => {
    await PrivateDeployment("")
    await SiteOffline("")
    expect(fire).not.toHaveBeenCalled()
  })

  it("uses the teal token when it is set and falls back otherwise", async () => {
    const styles = vi.spyOn(window, "getComputedStyle").mockReturnValue({
      getPropertyValue: () => "  #123456  "
    } as CSSStyleDeclaration)

    await PrivateDeployment("Atlas")
    expect(fire).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "This deployment is private: <br/> <span>Atlas</span> <br/>  🔒 ",
        text: "If you want to know more about this project, please contact me.",
        confirmButtonText: "Great!",
        confirmButtonColor: "#123456"
      })
    )

    await PrivateDeployment("Atlas", {
      privateTitle: "Privado",
      privateText: "Escribe.",
      privateConfirm: "Listo"
    })
    expect(fire).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: "Privado: <br/> <span>Atlas</span> <br/>  🔒 ",
        confirmButtonText: "Listo"
      })
    )

    styles.mockReturnValue({ getPropertyValue: () => "  " } as CSSStyleDeclaration)
    await SiteOffline("Atlas")
    expect(fire).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: "This site is offline: <br/> <span>Atlas</span>",
        confirmButtonColor: "#2dd4bf"
      })
    )
  })

  it("asks before leaving and returns the choice", async () => {
    fire.mockResolvedValueOnce({ isConfirmed: true })
    await expect(
      ConfirmLeaveSite({
        leaveTitle: "Salir",
        leaveText: "¿Seguro?",
        leaveStay: "Quedarme",
        leaveGo: "Ir"
      })
    ).resolves.toBe(true)

    fire.mockResolvedValueOnce({ isConfirmed: false })
    await expect(ConfirmLeaveSite()).resolves.toBe(false)
    expect(fire).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: "This will take you to another page",
        confirmButtonText: "Leave",
        cancelButtonText: "Stay"
      })
    )
  })
})
