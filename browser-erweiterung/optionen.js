// Kopplungscode fuer Firefox eintragen und zeigen, ob die Verbindung steht
const api = globalThis.browser ?? globalThis.chrome, t = k => api.i18n.getMessage(k);
document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
const feld = document.getElementById('code'), stand = document.getElementById('stand');
api.storage.local.get('code').then(r => { feld.value = r.code || ''; });
const pruefen = () => api.runtime.sendMessage('stand').then(r => { stand.textContent = t(r?.verbunden ? 'verbunden' : 'getrennt'); }).catch(() => {});
document.querySelector('form').onsubmit = async e => { e.preventDefault(); await api.storage.local.set({ code: feld.value.trim().toUpperCase() }); setTimeout(pruefen, 1500); };
pruefen(); setInterval(pruefen, 3000);
