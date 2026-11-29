import type { ContactInterestId } from "@/data/contact"
import { getMessages } from "@/i18n"
import type { Locale } from "@/lib/locale"

export const formatContactInterest = (
  locale: Locale,
  interest: ContactInterestId,
  interestOther: string
) => {
  const label = getMessages(locale).contact.form.interests[interest]
  if (interest !== "other") return label
  const detail = interestOther.trim()
  return detail ? `${label}: ${detail}` : label
}
