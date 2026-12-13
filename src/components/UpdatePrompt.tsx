// Registers the service worker (offline + installable app, see vite.config.ts) and, when a new
// version has been deployed, asks before reloading so nobody loses a quiz in progress.
import { useRegisterSW } from "virtual:pwa-register/react";

const CHECK_EVERY = 60 * 60 * 1000; // look for a new version hourly in tabs left open

export default function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (reg) setInterval(() => reg.update().catch(() => {}), CHECK_EVERY); // fails quietly offline
    },
  });
  if (!needRefresh) return null;
  return (
    <div className="update-toast" role="status">
      <span>A new version of the app is ready.</span>
      <button className="primary" onClick={() => updateServiceWorker(true)}>Reload</button>
      <button onClick={() => setNeedRefresh(false)}>Later</button>
    </div>
  );
}
