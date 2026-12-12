export type Pin = { latitude: number; longitude: number }

/** Opens the pin in Google Maps (web or app) so ops can check it lands on the gate. */
export const mapsViewUrl = (p: Pin) => `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`

export const pinLabel = (p: Pin) => `${p.latitude.toFixed(6)}, ${p.longitude.toFixed(6)}`
