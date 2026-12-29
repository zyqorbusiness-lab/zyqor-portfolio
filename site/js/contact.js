// Sends the enquiry to the Java server, and always offers WhatsApp so nothing gets lost.
const PHONE = '919547908593';

export function setupContact(jelly, sound) {
  const form = document.getElementById('enquiry'), status = document.getElementById('status');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = new URLSearchParams(new FormData(form));
    const text = `Hi Sujon, I am ${data.get('name')}. I want ${data.get('kind')}. ${data.get('message')} (Reply to: ${data.get('reply')})`;
    const link = `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
    jelly.morph('heart'); jelly.party(3.4); sound.joy();
    status.textContent = 'Sending…';
    let saved = false;
    try {
      // only the bundled Java server can store enquiries; on static hosting nothing is sent from here
      const health = await fetch('api/health');
      if (health.ok && (await health.json()).ok) {
        const res = await fetch('api/inquiry', { method: 'POST', body: data });
        saved = res.ok && (await res.json()).saved === true;
      }
    } catch { /* static hosting has no server */ }
    status.textContent = saved ? 'Saved. For a faster reply, ' : 'One more step: ';
    const a = document.createElement('a');
    a.href = link; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = 'send it on WhatsApp';
    status.append(a, '.');
  });
}
