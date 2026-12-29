// One tap sends the enquiry. With the bundled Java server it is stored there; on static hosting it
// goes straight to WhatsApp, so nothing is left half done.
const PHONE = '919547908593';

export function setupContact(jelly, sound) {
  const form = document.getElementById('enquiry'), status = document.getElementById('status');
  const button = form.querySelector('button');
  let server = false;   // asked once, up front: opening WhatsApp must happen inside the tap itself
  fetch('api/health').then(r => r.ok && r.json()).then(j => { if (j?.ok) { server = true; button.textContent = 'Send it'; } }).catch(() => {});

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = new URLSearchParams(new FormData(form));
    const text = `Hi Sujon, I am ${data.get('name')}. I want ${data.get('kind')}. ${data.get('message')} (Reply to: ${data.get('reply')})`;
    const link = `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
    if (!server) window.open(link, '_blank', 'noopener');
    jelly.morph('heart'); jelly.party(3.4); sound.joy();

    let saved = false;
    if (server) {
      status.textContent = 'Sending…';
      try {
        const res = await fetch('api/inquiry', { method: 'POST', body: data });
        saved = res.ok && (await res.json()).saved === true;
      } catch { /* the WhatsApp button below still works */ }
    }
    const a = document.createElement('a');
    a.className = 'wa';
    a.href = link; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = server ? 'Send it on WhatsApp too' : 'Open WhatsApp again';
    status.textContent = saved ? 'Saved. For a faster reply:' : server ? 'Not saved. Use WhatsApp:' : 'Almost there: press send in WhatsApp.';
    status.append(a);
  });
}
