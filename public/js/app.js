// Front end does two small jobs: (1) live fee estimate on the new-order page (2) confirm before delete/cancel
(function () {
  document.querySelectorAll('form[data-confirm]').forEach(f =>
    f.addEventListener('submit', e => { if (!confirm(f.dataset.confirm)) e.preventDefault(); }));

  const form = document.getElementById('orderForm');
  if (!form) return;
  const out = document.getElementById('fee');
  let timer;
  const estimate = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const body = Object.fromEntries(['weight', 'origin_zone', 'dest_zone', 'service'].map(k => [k, form.elements[k].value]));
      try {
        const r = await fetch('/api/orders/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await r.json();
        out.textContent = r.ok ? form.dataset.currency + j.fee.toFixed(2) : '—';
      } catch (e) { out.textContent = '—'; }
    }, 200);
  };
  ['weight', 'origin_zone', 'dest_zone', 'service'].forEach(k => form.elements[k].addEventListener('input', estimate));
  estimate();
})();
