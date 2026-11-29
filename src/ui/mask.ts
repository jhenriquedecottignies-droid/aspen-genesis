/** Session ids are a VIEW capability: never shown in full in the UI (screenshots, recordings, screen shares). Shows the kind and the last 4 characters only. */
export const maskId = (id: string | null | undefined) => (id ? `${id.startsWith("t_") ? "test" : "session"} …${id.slice(-4)}` : "…");
