import { PersonView } from "./person-view"

export const metadata = { title: "Person" }

export default async function Page({ params }: PageProps<"/people/[id]">) {
  const { id } = await params
  return <PersonView id={id} />
}
