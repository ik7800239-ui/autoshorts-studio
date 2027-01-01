// AutoShorts Studio v2 runtime config (NO secrets here — anon key only!)
window.AUTOSHORTS_CONFIG = {
  supabaseUrl: "",       // e.g. "https://YOUR_PROJECT.supabase.co"
  supabaseAnonKey: "",   // Public anon key ONLY (never service_role key!)
  apiBaseUrl: location.hostname.endsWith("github.io")
    ? "https://autoshorts-studio-ik7800239-ui.vercel.app"
    : "",
  githubRepo: "ik7800239-ui/autoshorts-studio",
};
