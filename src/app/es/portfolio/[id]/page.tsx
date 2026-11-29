import JsonLd from "@/components/JsonLd"
import ProjectDetails from "@/components/sections/ProjectDetails"
import { getMessages } from "@/i18n"
import { data as projects } from "@/data/projects"
import { breadcrumbJsonLd, projectJsonLd } from "@/lib/jsonLd"
import { projectPageMetadata } from "@/lib/sectionMeta"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

type PageProps = {
  params: Promise<{ id: string }>
}

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return projects.map(project => ({ id: String(project.id) }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  return projectPageMetadata(id, "es")
}

const Page = async ({ params }: PageProps) => {
  const { id } = await params
  const project = projects.find(item => String(item.id) === id)

  if (!project) {
    notFound()
  }

  const messages = getMessages("es")

  return (
    <>
      <JsonLd
        data={[
          projectJsonLd(id, "es"),
          breadcrumbJsonLd(
            [
              { name: messages.nav.home, path: "/" },
              { name: messages.nav.portfolio, path: "/portfolio" },
              { name: messages.projects[id]?.name ?? project.name, path: `/portfolio/${id}` }
            ],
            "es"
          )
        ]}
      />
      <ProjectDetails id={id} />
    </>
  )
}

export default Page
