// The Supabase client, or null when the site was built without a project
// (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY unset): the app then runs guest-only.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        // PKCE returns ?code=… in the query string, which leaves the router's #/path alone.
        auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true },
      })
    : null;

/** Where sign-in links and Google send the user back to: this page, without query or hash. */
export const redirectUrl = () => window.location.origin + window.location.pathname;
