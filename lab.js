(() => {
  if (!('serviceWorker' in navigator) || !window.isSecureContext || location.protocol === 'file:') return;
  const worker = new URL('lab-worker.js', document.currentScript.src);
  navigator.serviceWorker.register(worker).catch(error => {
    console.warn('Der Offline-Speicher konnte nicht eingerichtet werden.', error);
  });
})();
