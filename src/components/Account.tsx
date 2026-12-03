// Sign-in button in the nav bar and its dialog. Hidden entirely when the site was built
// without a Supabase project, so a guest-only build has no dead button.
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { redirectUrl, supabase } from "../lib/supabase";
import { getStatus, signOut, subscribeStatus } from "../lib/sync";

function SignInDialog({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const sendLink = async (e: FormEvent) => {
    e.preventDefault();
    setState("sending");
    setError(null);
    const { error } = await supabase!.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectUrl() } });
    if (error) {
      setError(error.message);
      setState("idle");
    } else setState("sent");
  };
  const google = async () => {
    setError(null);
    const { error } = await supabase!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectUrl() } });
    if (error) setError(error.message);
  };

  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="signin-heading" style={{ width: "min(440px, 100%)" }}>
        <h2 id="signin-heading">Sign in</h2>
        <div className="hint">
          Optional. Signing in keeps your level, Custom deck, your own cards and quiz history in sync across devices. Anything you
          did before signing in is added to your account.
        </div>
        {state === "sent" ? (
          <div>Check <strong>{email}</strong> for a sign-in link. You can close this window.</div>
        ) : (
          <>
            <button onClick={google}>Continue with Google</button>
            <form className="signin-form" onSubmit={sendLink}>
              <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
              <button className="primary" disabled={state === "sending" || !email.trim()}>
                {state === "sending" ? "Sending…" : "Email me a link"}
              </button>
            </form>
          </>
        )}
        {error && <div className="error-text">{error}</div>}
        <div className="buttons">
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default function AccountButton() {
  const status = useSyncExternalStore(subscribeStatus, getStatus, getStatus);
  const [dialog, setDialog] = useState(false);
  const [menu, setMenu] = useState(false);
  if (!supabase) return null;

  if (!status.user)
    return (
      <>
        <button className="account-button" onClick={() => setDialog(true)}>Sign in</button>
        {dialog && <SignInDialog onClose={() => setDialog(false)} />}
      </>
    );

  const label = status.user.email ?? "Account";
  return (
    <div className="account-menu">
      <button className="account-button" onClick={() => setMenu(!menu)} aria-expanded={menu} title={label}>
        <span className="avatar">{label[0].toUpperCase()}</span>
      </button>
      {menu && (
        <div className="account-pop" onMouseLeave={() => setMenu(false)}>
          <div><strong>{label}</strong></div>
          <div className={status.error ? "error-text" : "hint"}>
            {status.syncing ? "Syncing…" : status.error ?? "Synced to your account"}
          </div>
          <button onClick={() => { setMenu(false); signOut(); }}>Sign out</button>
        </div>
      )}
    </div>
  );
}
