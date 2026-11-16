const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Null when the app was built without backend config; the UI then shows a setup hint. */
export const env = url && key ? { supabaseUrl: url, supabaseKey: key } : null
