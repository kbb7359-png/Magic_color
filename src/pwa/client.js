import { BUILD_ID } from '../build-info.js';

export const asset = path => `./${path}?mc=${BUILD_ID}`;
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function lifecycle(change) {
  const state = { offline: 'Préparation du hors connexion…', install: null, update: null, progress: null };
  let registration;
  let applying = false;
  let listening = false;
  const send = () => change(state);
  addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    state.install = async () => {
      await event.prompt();
      const { outcome } = await event.userChoice;
      state.install = null;
      send();
      return outcome;
    };
    send();
  });
  addEventListener('appinstalled', () => { state.install = null; send(); });
  if (!('serviceWorker' in navigator)) {
    state.offline = 'Hors connexion indisponible sur ce navigateur.';
    send();
    return state;
  }
  function watch() {
    if (registration.waiting?.state === 'installed' && registration.active?.state === 'activated' && navigator.serviceWorker.controller) {
      state.update = () => {
        applying = true;
        const worker = registration.waiting;
        if (worker) worker.postMessage({ type: 'ACTIVATE' });
        else location.reload();
      };
      send();
    }
  }
  navigator.serviceWorker.addEventListener('message', ({ data }) => {
    if (data?.type !== 'OFFLINE_PROGRESS' || state.progress === 1) return;
    state.progress = data.done / data.total;
    state.offline = data.done === data.total ? 'Prêt hors connexion' : `Hors connexion · ${Math.floor(state.progress * 100)} %`;
    send();
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applying) location.reload();
    else {
      if (state.update) {
        state.update = () => location.reload();
        send();
      }
      navigator.serviceWorker.controller?.postMessage({ type: 'STATUS' });
    }
  });
  async function connect() {
    try {
      registration ??= await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      watch();
      if (!listening) {
        listening = true;
        const listen = () => {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            watch();
            if (worker.state === 'redundant' && state.progress !== 1) {
              state.offline = 'Préparation en pause. Reconnecte-toi pour la reprendre.';
              send();
            }
          });
        };
        listen();
        registration.addEventListener('updatefound', listen);
      }
      registration.active?.postMessage({ type: 'STATUS' });
      if (!registration.installing) await registration.update();
    } catch {
      if (state.progress !== 1) {
        state.offline = 'Préparation en pause. Reconnecte-toi pour la reprendre.';
        send();
      }
    }
  }
  void navigator.serviceWorker.ready.then(reg => reg.active?.postMessage({ type: 'STATUS' }));
  void connect();
  addEventListener('online', () => { void connect(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) void connect(); });
  return state;
}
