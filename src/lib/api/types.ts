import type { paths } from "./schema"

type Json<R> = R extends { content: { "application/json": infer T } } ? T : never
type Success<R> = R extends { 200: infer X } ? Json<X> : R extends { 201: infer Y } ? Json<Y> : never

/** Success body of an API operation, e.g. `Res<"/v1/admin/bookings", "get">`. */
export type Res<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends { responses: infer R } ? Success<R> : never

/** JSON request body of an API operation. */
export type Body<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  requestBody?: { content: { "application/json": infer B } }
}
  ? B
  : never

export type BookingRow = Res<"/v1/admin/bookings", "get">["rows"][number]
export type EscalationRow = Res<"/v1/admin/bookings/escalated", "get">[number]
export type BookingDetail = Res<"/v1/admin/bookings/{id}", "get">
export type SocietyRow = Res<"/v1/admin/societies", "get">["rows"][number]
export type SocietyDetail = Res<"/v1/admin/societies/{id}", "get">
export type ResidentRow = Res<"/v1/admin/residents", "get">["rows"][number]
export type WorkerRow = Res<"/v1/admin/workers", "get">["rows"][number]
export type WorkerDetail = Res<"/v1/admin/workers/{id}", "get">
export type Lookups = Res<"/v1/admin/lookups", "get">
export type CreateSociety = Body<"/v1/admin/societies", "post">
export type SocietyConfig = Res<"/v1/admin/societies/{id}/config", "get">
export type SocietyConfigInput = Body<"/v1/admin/societies/{id}/config", "put">
export type SocietyMaintenance = Res<"/v1/admin/societies/{id}/maintenance", "get">
export type ResidentAllowance = Res<"/v1/admin/residents/{id}/allowances", "get">[number]
export type GroupRow = Res<"/v1/admin/groups", "get">[number]
