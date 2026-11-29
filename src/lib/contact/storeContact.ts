import type { ContactLead } from "@/lib/contact/validateContact"

export type StoreResult = {
  stored: boolean
  duplicate: boolean
}

export const storeContactMessage = async (
  lead: ContactLead,
  meta: { ip: string; userAgent: string }
): Promise<StoreResult> => {
  const base = process.env.MULBERRY_API_URL?.replace(/\/$/, "")
  const key = process.env.INTERNAL_API_KEY
  if (!base || !key) return { stored: false, duplicate: false }

  try {
    const response = await fetch(`${base}/contacts`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-internal-key": key,
        "x-visitor-ip": meta.ip,
        "x-visitor-user-agent": meta.userAgent
      },
      body: JSON.stringify({
        name: lead.name,
        email: lead.email,
        company: lead.company,
        interest: lead.interest,
        interestOther: lead.interestOther,
        project: lead.project,
        locale: lead.locale
      }),
      signal: AbortSignal.timeout(2500)
    })
    if (response.status === 409) return { stored: false, duplicate: true }
    if (!response.ok) {
      console.error("[contact] store failed", response.status)
      return { stored: false, duplicate: false }
    }
    return { stored: true, duplicate: false }
  } catch (error) {
    console.error("[contact] store failed", error)
    return { stored: false, duplicate: false }
  }
}
