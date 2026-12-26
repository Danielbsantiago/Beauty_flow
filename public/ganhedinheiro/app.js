(() => {
  const { rastreamento: r } = JSON.parse(document.getElementById('config').textContent);
  const ler = (area, k) => { try { return window[area].getItem(k); } catch { return null; } };
  const gravar = (area, k, v) => { try { v === null ? window[area].removeItem(k) : window[area].setItem(k, v); } catch { /* navegação privada */ } };

  // ---------- UTMs: guarda na visita e repassa ao checkout ----------
  const CAMPOS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'src', 'sck'];
  const daUrl = {};
  new URLSearchParams(location.search).forEach((v, k) => { if (CAMPOS.includes(k) && v) daUrl[k] = v.slice(0, 200); });
  if (Object.keys(daUrl).length) gravar('sessionStorage', 'gd_origem', JSON.stringify(daUrl));
  let origem = daUrl;
  if (!Object.keys(daUrl).length) { try { origem = JSON.parse(ler('sessionStorage', 'gd_origem')) || {}; } catch { origem = {}; } }

  const comOrigem = (href) => {
    const u = new URL(href);
    for (const [k, v] of Object.entries(origem)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
    // A Hotmart mostra a origem da venda no campo "sck".
    if (/(^|\.)hotmart\.com$/.test(u.hostname) && !u.searchParams.has('sck')) {
      const sck = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].map((k) => origem[k]).filter(Boolean).join('|');
      if (sck) u.searchParams.set('sck', sck);
    }
    return u.href;
  };

  // ---------- Tags ----------
  const temTags = Boolean(r.gtmId || r.ga4Id || r.metaPixelId);
  let ativas = false;
  const script = (src) => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s); };

  function ligarTags() {
    if (ativas || !temTags) return;
    ativas = true;
    window.dataLayer = window.dataLayer || [];
    if (r.gtmId) { // com GTM, GA4 e Meta ficam dentro dele
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      script(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(r.gtmId)}`);
      return;
    }
    if (r.ga4Id) {
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', r.ga4Id); // envia page_view
      script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(r.ga4Id)}`);
    }
    if (r.metaPixelId) {
      const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      script('https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', r.metaPixelId);
      window.fbq('track', 'PageView');
    }
  }

  function enviar(nome, dados, meta) {
    if (!ativas) return;
    if (r.gtmId) { window.dataLayer.push({ event: nome, ...dados }); return; }
    if (r.ga4Id) window.gtag('event', nome, dados);
    if (r.metaPixelId) window.fbq(meta.padrao ? 'track' : 'trackCustom', meta.nome, dados);
  }

  // ---------- Consentimento ----------
  const faixa = document.querySelector('.consentimento');
  const escolha = ler('localStorage', 'gd_cookies');
  if (temTags) {
    if (!r.pedirConsentimento || escolha === 'sim') ligarTags();
    else if (escolha !== 'nao') faixa.hidden = false;
  }
  faixa.addEventListener('click', (e) => {
    const resposta = e.target.dataset.consentir;
    if (!resposta) return;
    gravar('localStorage', 'gd_cookies', resposta);
    faixa.hidden = true;
    if (resposta === 'sim') ligarTags();
  });
  document.querySelector('[data-rever-cookies]')?.addEventListener('click', () => { gravar('localStorage', 'gd_cookies', null); location.reload(); });

  // ---------- Botões ----------
  document.querySelectorAll('a[data-checkout]:not([data-pendente])').forEach((a) => { a.href = comOrigem(a.href); });

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-cta]');
    if (!a) return;
    enviar('cta_click', { cta_id: a.dataset.cta, cta_text: a.textContent.trim() }, { nome: 'CTAClick' });
    if (!('checkout' in a.dataset)) return;
    if ('pendente' in a.dataset) { e.preventDefault(); document.querySelector('.aviso-venda').showModal(); return; }
    // Início de checkout: no máximo uma vez por visita.
    if (ativas && r.enviarInicioDeCheckout && !ler('sessionStorage', 'gd_checkout_enviado')) {
      gravar('sessionStorage', 'gd_checkout_enviado', '1');
      enviar('begin_checkout', { cta_id: a.dataset.cta }, { nome: 'InitiateCheckout', padrao: true });
    }
    // Pequena espera para os eventos saírem antes da troca de página.
    if (ativas && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); setTimeout(() => { location.href = a.href; }, 250); }
  });
  // A compra NÃO é disparada aqui: quem confirma o pagamento é a plataforma (ver README).

  // ---------- Comparação antes/depois ----------
  const comparar = document.querySelector('.comparar');
  const controle = comparar?.querySelector('input');
  controle?.addEventListener('input', () => comparar.style.setProperty('--p', `${controle.value}%`));
  controle?.addEventListener('change', () => enviar('comparar_foto', {}, { nome: 'CompararFoto' }), { once: true });

  // ---------- Barra fixa do celular ----------
  const barra = document.querySelector('.barra');
  if (barra && 'IntersectionObserver' in window) {
    const visiveis = new Set();
    const io = new IntersectionObserver((itens) => {
      itens.forEach((i) => (i.isIntersecting ? visiveis.add(i.target) : visiveis.delete(i.target)));
      const mostrar = visiveis.size === 0;
      barra.classList.toggle('visivel', mostrar);
      barra.inert = !mostrar;
    });
    document.querySelectorAll('.hero, main .btn, #oferta, .final, .rodape').forEach((el) => io.observe(el));
  }
})();
