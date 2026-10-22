import { SocietyDetailView } from "./society-detail"

export const metadata = { title: "Society" }

export default async function Page({ params }: PageProps<"/societies/[id]">) {
  const { id } = await params
  return <SocietyDetailView id={id} />
}
