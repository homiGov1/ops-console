import { BookingDetailView } from "./booking-detail"

export const metadata = { title: "Booking" }

export default async function Page({ params }: PageProps<"/bookings/[id]">) {
  const { id } = await params
  return <BookingDetailView id={id} />
}
