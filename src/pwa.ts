import { registerSW } from 'virtual:pwa-register';
import { h } from './ui/dom.ts';

interface InstallPromptEvent extends Event { prompt(): Promise<unknown> }
let installEvent: InstallPromptEvent | null = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e as InstallPromptEvent; });
window.addEventListener('appinstalled', () => { installEvent = null; });

export const canInstall = (): boolean => installEvent !== null;
export async function install(): Promise<void> {
  const e = installEvent;
  installEvent = null;
  await e?.prompt();
}

function toast(text: string, action?: { label: string; run: () => void }): void {
  const region = document.getElementById('toasts')!;
  const el = h('div', { class: 'toast' }, h('p', {}, text),
    action && h('button', { type: 'button', class: 'primary', onclick: action.run }, action.label),
    h('button', { type: 'button', onclick: () => el.remove() }, action ? 'Mai târziu' : 'OK'));
  region.replaceChildren(el);
  // Un mesaj informativ nu rămâne peste conținut; o alegere așteaptă răspunsul.
  if (!action) setTimeout(() => el.remove(), 6000);
}

export function startPwa(): void {
  const updateSW = registerSW({
    onNeedRefresh: () => toast('Există o versiune nouă. Progresul se păstrează.', { label: 'Actualizează', run: () => void updateSW() }),
    onOfflineReady: () => toast('Aplicația merge acum și fără internet.'),
    onRegisteredSW: (_url, registration) => {
      // Aplicația instalată poate sta deschisă zile întregi; caută versiuni noi când revii la ea.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) registration?.update().catch(() => {});
      });
    },
  });
}
