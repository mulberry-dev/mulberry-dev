"use client"

import "@/styles/scss/sections/contact.scss"
import Button from "@/components/ui/Button"
import FitLine from "@/components/ui/FitLine"
import TypeCopy from "@/components/terminal/TypeCopy"
import Container from "@/components/ui/Container"
import Reveal, { RevealGroup } from "@/components/ui/Reveal"
import SiteIcon from "@/components/ui/SiteIcon"
import StatusDot from "@/components/terminal/StatusDot"
import WorkspaceHeader from "@/components/terminal/WorkspaceHeader"
import {
  CONTACT_INTERESTS,
  CONTACT_OPTIONS,
  type ContactInterestId,
  type ContactOption
} from "@/data/contact"
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_WHATSAPP_URL } from "@/data/site"
import { WORKSPACE } from "@/data/workspace"
import { useI18n } from "@/i18n/useI18n"
import type { Messages } from "@/i18n/types"
import { contactMailtoHref, sendContactMails } from "@/lib/contactMail"
import {
  CONTACT_LIMITS,
  FIELD_ERROR_TO_FIELD,
  getContactFieldError,
  getContactFieldErrors,
  type ContactField,
  type ContactFieldErrors
} from "@/lib/contact/validateContact"
import { padCount } from "@/lib/projects"
import { FormEvent, useEffect, useRef, useState } from "react"

type FormStatus = "idle" | "sending" | "success" | "partial" | "error" | "rateLimited"

const FIELD_ORDER: ContactField[] = [
  "name",
  "email",
  "company",
  "interest",
  "interestOther",
  "project"
]

const FIELD_IDS: Record<ContactField, string> = {
  name: "contact-name",
  email: "contact-email",
  company: "contact-company",
  interest: "contact-interest",
  interestOther: "contact-interest-other",
  project: "contact-project"
}

const fieldErrorCopy = (
  errors: {
    nameRequired: string
    nameShort: string
    nameLong: string
    emailRequired: string
    emailInvalid: string
    emailLong: string
    companyLong: string
    interestRequired: string
    interestInvalid: string
    interestOtherRequired: string
    interestOtherShort: string
    interestOtherLong: string
    projectRequired: string
    projectShort: string
    projectLong: string
  },
  fallback: string,
  code: string | undefined
) => {
  if (!code) return ""
  const map: Record<string, string> = {
    name_required: errors.nameRequired,
    name_short: errors.nameShort,
    name_long: errors.nameLong,
    email_required: errors.emailRequired,
    email_invalid: errors.emailInvalid,
    email_long: errors.emailLong,
    company_long: errors.companyLong,
    interest_required: errors.interestRequired,
    interest_invalid: errors.interestInvalid,
    interest_other_required: errors.interestOtherRequired,
    interest_other_short: errors.interestOtherShort,
    interest_other_long: errors.interestOtherLong,
    project_required: errors.projectRequired,
    project_short: errors.projectShort,
    project_long: errors.projectLong
  }
  return map[code] || fallback
}

const channelValue = (option: ContactOption) => {
  if (option.id === "email") return CONTACT_EMAIL
  if (option.id === "phone") return CONTACT_PHONE
  return option.href
}

const optionCopy = (options: Messages["contact"]["options"], id: string) => {
  if (id === "email") return options.email
  if (id === "phone") return options.phone
  if (id === "linkedin") return options.linkedin
  if (id === "github") return options.github
  if (id === "call") return options.call
  return options.email
}

const Contact = () => {
  const { t, locale } = useI18n()
  const [active, setActive] = useState(CONTACT_OPTIONS[0]?.id ?? "")
  const [status, setStatus] = useState<FormStatus>("idle")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [company, setCompany] = useState("")
  const [interest, setInterest] = useState("")
  const [interestOther, setInterestOther] = useState("")
  const [project, setProject] = useState("")
  const [honeypot, setHoneypot] = useState("")
  const [fieldErrors, setFieldErrors] = useState<ContactFieldErrors>({})
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const formOpenedAtRef = useRef(new Date().toISOString())
  const copiedTimer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current)
    },
    []
  )
  const selected =
    CONTACT_OPTIONS.find(option => option.id === active) ?? CONTACT_OPTIONS[0]
  const fieldMessage = (code: string | undefined) =>
    fieldErrorCopy(t.contact.form.errors, t.contact.form.error, code)

  const values = { name, email, company, interest, interestOther, project }

  const setFieldValue = (field: ContactField, value: string) => {
    if (field === "name") setName(value)
    if (field === "email") setEmail(value)
    if (field === "company") setCompany(value)
    if (field === "interest") setInterest(value)
    if (field === "interestOther") setInterestOther(value)
    if (field === "project") setProject(value)
    setFieldErrors(current => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    if (status === "error" || status === "partial" || status === "rateLimited") {
      setStatus("idle")
    }
  }

  const showFieldError = (field: ContactField, raw: string) => {
    const error = getContactFieldError(field, raw, {
      ...values,
      [field]: raw
    })
    setFieldErrors(current => {
      if (!error) {
        if (!current[field]) return current
        const next = { ...current }
        delete next[field]
        return next
      }
      return { ...current, [field]: error }
    })
  }

  const focusField = (field: ContactField) => {
    document.getElementById(FIELD_IDS[field])?.focus()
  }

  const resetForm = () => {
    setName("")
    setEmail("")
    setCompany("")
    setInterest("")
    setInterestOther("")
    setProject("")
    setHoneypot("")
    formOpenedAtRef.current = new Date().toISOString()
  }

  const applySendResult = (
    result: Awaited<ReturnType<typeof sendContactMails>>,
    payload: Parameters<typeof contactMailtoHref>[0]
  ) => {
    if (result === "fallback") {
      window.location.assign(contactMailtoHref(payload))
      setStatus("idle")
      return
    }
    if (result === "rate_limited") {
      setStatus("rateLimited")
      return
    }
    if (typeof result === "object") {
      const field = FIELD_ERROR_TO_FIELD[result.error]
      if (field) {
        setFieldErrors({ [field]: result.error })
        focusField(field)
        setStatus("idle")
        return
      }
      setStatus("error")
      return
    }
    if (result === "partial") {
      setStatus("partial")
      resetForm()
      return
    }
    if (result === "sent") {
      setStatus("success")
      resetForm()
      return
    }
    setStatus("error")
  }

  const copyChannel = async (id: string, value: string) => {
    setCopiedId(id)
    if (copiedTimer.current) window.clearTimeout(copiedTimer.current)
    copiedTimer.current = window.setTimeout(() => {
      setCopiedId(current => (current === id ? null : current))
    }, 1600)

    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const area = document.createElement("textarea")
      area.value = value
      area.setAttribute("readonly", "")
      area.style.position = "fixed"
      area.style.left = "-9999px"
      document.body.appendChild(area)
      area.select()
      document.execCommand("copy")
      area.remove()
    }
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const errors = getContactFieldErrors(values)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setStatus("idle")
      const firstInvalid = FIELD_ORDER.find(field => errors[field])
      if (firstInvalid) focusField(firstInvalid)
      return
    }

    const payload = {
      name: name.trim(),
      email: email.trim(),
      company: company.trim(),
      interest: interest.trim() as ContactInterestId,
      interestOther: interest === "other" ? interestOther.trim() : "",
      project: project.trim(),
      locale,
      website: honeypot,
      formOpenedAt: formOpenedAtRef.current
    }

    setStatus("sending")
    setFieldErrors({})

    try {
      applySendResult(await sendContactMails(payload), payload)
    } catch {
      setStatus("error")
    }
  }

  return (
    <section
      id="contact"
      data-section-path="/contact"
      aria-label={t.contact.ariaLabel}
      tabIndex={-1}
    >
      <Container className="contact-page">
        <WorkspaceHeader
          index={WORKSPACE.contact.index}
          path={WORKSPACE.contact.path}
          title={t.workspace.contact}
        />

        <div className="contact-workspace">
          <RevealGroup className="contact-lead" mode="auto" stagger={40}>
            <Reveal type="heading" as="h2" className="contact-headline">
              <FitLine text={t.contact.headline} max="2rem" />
            </Reveal>
            <form className="contact-form" onSubmit={onSubmit} noValidate>
              <div className="contact-hp" aria-hidden="true">
                <input
                  type="text"
                  name="contact_hp"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={event => setHoneypot(event.target.value)}
                />
              </div>
              <label
                className={`contact-field${fieldErrors.name ? " is-invalid" : ""}`}
                htmlFor="contact-name"
              >
                <span>{t.contact.form.name}</span>
                <input
                  id="contact-name"
                  type="text"
                  name="from_name"
                  autoComplete="name"
                  required
                  minLength={CONTACT_LIMITS.nameMin}
                  maxLength={CONTACT_LIMITS.nameMax}
                  value={name}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "contact-name-error" : undefined}
                  onChange={event => setFieldValue("name", event.target.value)}
                  onBlur={event => showFieldError("name", event.target.value)}
                />
                {fieldErrors.name ? (
                  <span className="contact-field__error" id="contact-name-error" role="alert">
                    {fieldMessage(fieldErrors.name)}
                  </span>
                ) : null}
              </label>
              <label
                className={`contact-field${fieldErrors.email ? " is-invalid" : ""}`}
                htmlFor="contact-email"
              >
                <span>{t.contact.form.email}</span>
                <input
                  id="contact-email"
                  type="email"
                  name="user_email"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  required
                  maxLength={CONTACT_LIMITS.emailMax}
                  value={email}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "contact-email-error" : undefined}
                  onChange={event => setFieldValue("email", event.target.value)}
                  onBlur={event => showFieldError("email", event.target.value)}
                />
                {fieldErrors.email ? (
                  <span className="contact-field__error" id="contact-email-error" role="alert">
                    {fieldMessage(fieldErrors.email)}
                  </span>
                ) : null}
              </label>
              <label
                className={`contact-field${fieldErrors.company ? " is-invalid" : ""}`}
                htmlFor="contact-company"
              >
                <span>
                  {t.contact.form.company}{" "}
                  <em>({t.contact.form.companyOptional})</em>
                </span>
                <input
                  id="contact-company"
                  type="text"
                  name="user_company"
                  autoComplete="organization"
                  maxLength={CONTACT_LIMITS.companyMax}
                  value={company}
                  aria-invalid={Boolean(fieldErrors.company)}
                  aria-describedby={
                    fieldErrors.company ? "contact-company-error" : undefined
                  }
                  onChange={event => setFieldValue("company", event.target.value)}
                  onBlur={event => showFieldError("company", event.target.value)}
                />
                {fieldErrors.company ? (
                  <span className="contact-field__error" id="contact-company-error" role="alert">
                    {fieldMessage(fieldErrors.company)}
                  </span>
                ) : null}
              </label>
              <label
                className={`contact-field${fieldErrors.interest ? " is-invalid" : ""}`}
                htmlFor="contact-interest"
              >
                <span>{t.contact.form.interest}</span>
                <span className="contact-select">
                  <select
                    id="contact-interest"
                    name="interest"
                    required
                    value={interest}
                    className={interest ? undefined : "is-empty"}
                    aria-invalid={Boolean(fieldErrors.interest)}
                    aria-describedby={
                      fieldErrors.interest ? "contact-interest-error" : undefined
                    }
                    onChange={event => {
                      const next = event.target.value
                      setFieldValue("interest", next)
                      if (next === "other") {
                        window.requestAnimationFrame(() => {
                          document.getElementById("contact-interest-other")?.focus()
                        })
                      } else {
                        setInterestOther("")
                        setFieldErrors(current => {
                          if (!current.interestOther) return current
                          const nextErrors = { ...current }
                          delete nextErrors.interestOther
                          return nextErrors
                        })
                      }
                    }}
                    onBlur={event => showFieldError("interest", event.target.value)}
                  >
                    <option value="" disabled>
                      {t.contact.form.interestPlaceholder}
                    </option>
                    {CONTACT_INTERESTS.map(id => (
                      <option key={id} value={id}>
                        {t.contact.form.interests[id]}
                      </option>
                    ))}
                  </select>
                </span>
                {fieldErrors.interest ? (
                  <span className="contact-field__error" id="contact-interest-error" role="alert">
                    {fieldMessage(fieldErrors.interest)}
                  </span>
                ) : null}
              </label>
              {interest === "other" ? (
                <label
                  className={`contact-field${fieldErrors.interestOther ? " is-invalid" : ""}`}
                  htmlFor="contact-interest-other"
                >
                  <span>{t.contact.form.interestOther}</span>
                  <input
                    id="contact-interest-other"
                    type="text"
                    name="interest_other"
                    autoComplete="off"
                    required
                    minLength={CONTACT_LIMITS.interestOtherMin}
                    maxLength={CONTACT_LIMITS.interestOtherMax}
                    placeholder={t.contact.form.interestOtherPlaceholder}
                    value={interestOther}
                    aria-invalid={Boolean(fieldErrors.interestOther)}
                    aria-describedby={
                      fieldErrors.interestOther ? "contact-interest-other-error" : undefined
                    }
                    onChange={event => setFieldValue("interestOther", event.target.value)}
                    onBlur={event => showFieldError("interestOther", event.target.value)}
                  />
                  {fieldErrors.interestOther ? (
                    <span
                      className="contact-field__error"
                      id="contact-interest-other-error"
                      role="alert"
                    >
                      {fieldMessage(fieldErrors.interestOther)}
                    </span>
                  ) : null}
                </label>
              ) : null}
              <label
                className={`contact-field contact-field--area${fieldErrors.project ? " is-invalid" : ""}`}
                htmlFor="contact-project"
              >
                <span>{t.contact.form.project}</span>
                <textarea
                  id="contact-project"
                  name="message"
                  required
                  rows={5}
                  minLength={CONTACT_LIMITS.projectMin}
                  maxLength={CONTACT_LIMITS.projectMax}
                  value={project}
                  aria-invalid={Boolean(fieldErrors.project)}
                  aria-describedby={
                    fieldErrors.project ? "contact-project-error" : undefined
                  }
                  onChange={event => setFieldValue("project", event.target.value)}
                  onBlur={event => showFieldError("project", event.target.value)}
                />
                {fieldErrors.project ? (
                  <span className="contact-field__error" id="contact-project-error" role="alert">
                    {fieldMessage(fieldErrors.project)}
                  </span>
                ) : null}
              </label>
              <p className="contact-form__next">
                <TypeCopy text={t.contact.form.next} />
              </p>
              {status === "success" ? (
                <output className="contact-form__status is-ok">
                  {t.contact.form.success}
                </output>
              ) : null}
              {status === "partial" ? (
                <output className="contact-form__status is-warn">
                  {t.contact.form.partial}
                </output>
              ) : null}
              {status === "error" ? (
                <p className="contact-form__status is-error" role="alert">
                  {t.contact.form.error}
                </p>
              ) : null}
              {status === "rateLimited" ? (
                <p className="contact-form__status is-error" role="alert">
                  {t.contact.form.rateLimited}
                </p>
              ) : null}
              <Button type="submit" variant="terminal" loading={status === "sending"}>
                <TypeCopy
                  text={
                    status === "sending"
                      ? t.contact.form.sending
                      : t.contact.form.submit
                  }
                  caret={false}
                />
              </Button>
            </form>
          </RevealGroup>

          <div className="contact-aside">
            <RevealGroup as="ol" className="contact-log" mode="auto" stagger={48}>
              <li>
                <span className="contact-log__prefix">1.-</span>{" "}
                <span className="term-command__cash">$</span>{" "}
                <TypeCopy text={t.contact.command} />
              </li>
              <li>
                <span className="contact-log__prefix">2.-</span>{" "}
                <TypeCopy text={t.contact.checking} />
              </li>
              <li>
                <span className="contact-log__prefix">3.-</span>{" "}
                <TypeCopy text={t.contact.statusPrefix} />{" "}
                <span className="contact-log__ok">
                  <StatusDot pulse />
                  <TypeCopy text={t.contact.availability} />
                </span>
              </li>
              <li>
                <span className="contact-log__prefix">4.-</span>{" "}
                <TypeCopy text={t.contact.supporting} />
              </li>
            </RevealGroup>

            <div className="contact-channels">
              <h3>
                <TypeCopy text={t.contact.selectChannel} />
              </h3>
              <ul>
                {CONTACT_OPTIONS.map((option, index) => {
                  const copy = optionCopy(t.contact.options, option.id)
                  const value = channelValue(option)
                  const copied = copiedId === option.id

                  return (
                  <li
                    key={option.id}
                    className={`contact-channel${option.id === selected?.id ? " is-active" : ""}`}
                    onMouseEnter={() => setActive(option.id)}
                  >
                    <a
                      className="contact-channel__hit"
                      href={option.href}
                      {...(option.external
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                      onFocus={() => setActive(option.id)}
                    >
                      <span className="contact-channel__index">
                        {padCount(index + 1)}
                      </span>
                      <span className="contact-channel__icon" aria-hidden="true">
                        <SiteIcon name={option.icon} />
                      </span>
                      <span className="contact-channel__copy">
                        <strong>
                          <TypeCopy text={copy.title} />
                        </strong>
                        {copy.description ? (
                          <TypeCopy text={copy.description} />
                        ) : null}
                      </span>
                      {option.external ? (
                        <span className="sr-only"> {t.contact.opensTab}</span>
                      ) : null}
                    </a>
                    <div className="contact-channel__meta">
                      <span className="contact-channel__value">{value}</span>
                      {option.id === "phone" ? (
                        <a
                          className="contact-channel__whatsapp"
                          href={CONTACT_WHATSAPP_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${t.contact.whatsapp} ${t.contact.opensTab}`}
                        >
                          <SiteIcon name="whatsapp" />
                          <span className="contact-channel__tooltip" aria-hidden="true">
                            {t.contact.whatsapp}
                          </span>
                        </a>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      className={`contact-channel__copy-btn${copied ? " is-copied" : ""}`}
                      aria-label={`${copied ? t.contact.copied : t.contact.copy} ${copy.title}`}
                      onClick={() => copyChannel(option.id, value)}
                    >
                      <SiteIcon name={copied ? "check" : "copy"} />
                      <span className="contact-channel__tooltip" aria-hidden="true">
                        {copied ? t.contact.copied : `${t.contact.copy} ${copy.title}`}
                      </span>
                    </button>
                  </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default Contact
