/* ICON shared behaviour: enquiry routing + forms on every page,
   and nav / menu / reveal / video handling on the five track pages
   (the home page keeps its own script for those). */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isHome = document.body.dataset.page === 'home';

if (!isHome) {
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onScroll, {passive: true}); onScroll();
  const sheet = $('#sheet'), menuBtn = $('#menuBtn');
  const setMenu = open => { sheet.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); document.body.style.overflow = open ? 'hidden' : ''; };
  menuBtn.addEventListener('click', () => setMenu(true));
  $('#menuClose').addEventListener('click', () => setMenu(false));
  $$('#sheet a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) setMenu(false); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -8% 0px'});
  $$('.rv').forEach(el => io.observe(el));
  const vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting && !reduce) v.play().catch(() => {}); else v.pause(); }));
  $$('video.lazyvid').forEach(v => vio.observe(v));
}

/* close an open nav dropdown with Escape */
addEventListener('keydown', e => { if (e.key === 'Escape' && document.activeElement && document.activeElement.closest('.nav li.dd')) document.activeElement.blur(); });

/* ---- home: five enquiry routes open one form, pre-routed ---- */
const homeForm = $('#enq');
$$('.route[data-route]').forEach(b => b.addEventListener('click', () => {
  $$('.route').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  homeForm.who.value = b.dataset.route;
  homeForm.classList.add('open');
  const note = $('.route-to', homeForm); if (note) note.textContent = 'Routed to ' + b.dataset.team;
  homeForm.first.focus({preventScroll: true});
  homeForm.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'center'});
}));
if (homeForm && /[?&]route=/.test(location.search)) {
  const r = new URLSearchParams(location.search).get('route');
  const b = $$('.route[data-route]').find(x => x.dataset.key === r); if (b) setTimeout(() => b.click(), 300);
}

/* ---- track pages: topic chips and document requests ---- */
$$('.chips').forEach(group => $$('button', group).forEach(b => b.addEventListener('click', () => {
  $$('button', group).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  const f = $('#' + group.dataset.form); f.topic.value = b.dataset.topic;
})));
$$('[data-request]').forEach(b => b.addEventListener('click', () => {
  const f = $('#engage form'); if (!f) return;
  f.topic.value = 'Document request';
  $$('.chips button').forEach(x => x.classList.toggle('on', x.dataset.topic === 'Document request'));
  const line = 'Please send: ' + b.dataset.request;
  if (!f.msg.value.includes(line)) f.msg.value = (f.msg.value ? f.msg.value + '\n' : '') + line;
  $('#engage').scrollIntoView({behavior: reduce ? 'auto' : 'smooth'});
  setTimeout(() => f.first.focus({preventScroll: true}), reduce ? 0 : 600);
}));

$$('[data-topic-link]').forEach(a => a.addEventListener('click', () => {
  const b = $$('.chips button').find(x => x.dataset.topic === a.dataset.topicLink); if (b) b.click();
}));

/* ---- every enquiry form posts to the same Supabase table ---- */
const cfg = window.ICON_CFG || {};
$$('form.enq').forEach(form => form.addEventListener('submit', async e => {
  e.preventDefault();
  const note = $('.note', form), btn = $('button[type=submit]', form), f = new FormData(form);
  const say = (t, c) => { note.textContent = t; note.className = 'note ' + (c || ''); };
  if (!form.checkValidity()) return say('Please add your first name, surname and a valid email address.', 'err');
  if (f.get('website')) { form.reset(); return say('Thank you. Your enquiry has been received.', 'ok'); }
  if (!cfg.SUPABASE_URL || cfg.SUPABASE_URL.startsWith('PASTE')) return say('This form is not connected yet.', 'err');
  const topic = (f.get('topic') || '').trim(), msg = (f.get('msg') || '').trim();
  const message = [topic && '[' + topic + ']', msg].filter(Boolean).join(' ') || null;
  btn.disabled = true; say('Sending…');
  try {
    const r = await fetch(cfg.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/enquiries', {
      method: 'POST',
      headers: {'apikey': cfg.SUPABASE_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal'},
      body: JSON.stringify({
        first_name: f.get('first').trim(), surname: f.get('last').trim(), email: f.get('email').trim(),
        mobile: (f.get('mobile') || '').trim() || null, represents: f.get('who'),
        message, page: location.href.slice(0, 300)
      })
    });
    if (!r.ok) throw new Error(r.status + ' ' + await r.text());
    form.reset(); say('Thank you. Your enquiry has been received and the relevant ICON team will be in touch.', 'ok');
  } catch (err) { console.error('Enquiry failed', err); say('Sorry, your enquiry could not be sent. Please try again shortly.', 'err'); }
  finally { btn.disabled = false; }
}));
})();
