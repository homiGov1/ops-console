import { WorkerView } from "./worker-view"

export const metadata = { title: "Worker" }

export default async function Page({ params }: PageProps<"/workers/[id]">) {
  const { id } = await params
  return <WorkerView id={id} />
}
