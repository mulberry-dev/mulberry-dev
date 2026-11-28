"use client"

import Image from "next/image"
import { BUILD_STACK } from "@/data/whatIBuild"
import { skills } from "@/data/skills"
import TypeCopy from "@/components/terminal/TypeCopy"
import { useI18n } from "@/i18n/useI18n"
import { StackSession } from "./BuildChrome"

const STACK_GROUPS = BUILD_STACK.groups.map((group) => ({
  ...group,
  items: group.names
    .map((name) => skills.find((skill) => skill.name === name))
    .filter((skill): skill is (typeof skills)[number] => Boolean(skill))
}))

const StackTerminal = () => {
  const { t } = useI18n()
  const groupLabels = t.skills.groups

  return (
    <div className="services-stack">
      <div className="services-stack__head">
        <StackSession />
        <h3 className="services-stack__title">
          <TypeCopy text={t.skills.stackTitle} />
        </h3>
        <p className="services-stack__evidence">
          <TypeCopy text={t.skills.stackEvidence} block caret={false} />
        </p>
        <p className="services-stack__lead">
          <TypeCopy text={t.skills.stackLead} />
        </p>
      </div>
      <ul className="services-stack__groups">
        {STACK_GROUPS.map((group) => (
          <li
            key={group.key}
            className={`services-stack__group services-stack__group--${group.tone}`}
          >
            <span className="services-stack__label">
              <TypeCopy
                text={groupLabels[group.key as keyof typeof groupLabels] ?? group.label}
                caret={false}
              />
            </span>
            <ul className="services-stack__icons">
              {group.items.map((skill) => (
                <li key={skill.id} title={skill.name}>
                  <Image
                    className="tech-logo"
                    src={skill.imageSrc}
                    alt=""
                    width={16}
                    height={16}
                    loading="lazy"
                    decoding="async"
                  />
                  <span>{skill.name}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default StackTerminal
