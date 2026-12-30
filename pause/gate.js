const form = document.querySelector('form'), said = document.querySelector('#said'), button = document.querySelector('button');

async function open() {
  const code = document.querySelector('#code').value.replace(/\D/g, '');
  const file = await fetch('app.bin', { cache: 'no-store' });
  if (!file.ok) throw new Error(file.status);
  const data = await file.arrayBuffer(), text = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', text.encode(code), 'PBKDF2', false, ['deriveBits']);
  const raw = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('yairsob-del/pause'), iterations: 600000 }, base, 256);
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  try { await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12)); } catch { return 'הקוד לא נכון. כדאי לבדוק ולנסות שוב.'; }
  // The worker reads it here, now and at every later release.
  await (await caches.open('unlock')).put('key', new Response(raw));
  const reg = await navigator.serviceWorker.register('sw.js');
  await reg.update();
  const worker = reg.installing || reg.waiting;
  if (worker) await new Promise((done, fail) => {
    const look = () => worker.state === 'activated' ? done() : worker.state === 'redundant' && fail(new Error('install'));
    worker.addEventListener('statechange', look);
    look();
  });
  location.replace('./');
  return 'נפתח.';
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  said.textContent = 'רגע אחד.';
  said.textContent = await open().catch(() => 'זה לא הצליח. כדאי לבדוק את החיבור ולנסות שוב.');
  button.disabled = false;
});