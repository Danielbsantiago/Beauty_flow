// Tela da simulação de vendas e da calculadora de preço. As contas ficam em preco.js.
(() => {
  const $ = i => document.getElementById(i), P = globalThis.Preco, { ler, reais } = P;
  const parado = matchMedia('(prefers-reduced-motion:reduce)');
  const numero = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const digitavel = v => Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',');

  /* ---------- simulação de vendas ---------- */
  const horasTxt = h => {
    const m = Math.round(h * 60), i = Math.floor(m / 60), r = m % 60;
    return r ? `${i}h${String(r).padStart(2, '0')}` : `${i} ${i === 1 ? 'hora' : 'horas'}`;
  };
  const rolando = new Map();
  const rola = (el, alvo, fmt) => {
    const de = rolando.get(el)?.v ?? alvo; clearTimeout(rolando.get(el)?.t);
    const fim = () => { rolando.set(el, { v: alvo }); el.textContent = fmt(alvo); };
    if (parado.matches || document.hidden || de === alvo) return fim();
    const ini = performance.now(), est = { v: de }; rolando.set(el, est);
    est.t = setTimeout(fim, 420);
    const passo = t => {
      if (rolando.get(el) !== est) return;
      const k = Math.min(1, Math.max(0, (t - ini) / 380)); est.v = de + (alvo - de) * (1 - (1 - k) ** 3);
      el.textContent = fmt(Math.round(est.v)); if (k < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  };
  let fala;
  const simula = () => {
    const r = P.simula(ler($('s-preco').value), ler($('s-qtd').value), ler($('s-hora').value)), av = $('s-av');
    clearTimeout(fala);
    if (!r) {
      for (const i of ['s-mes', 's-sem', 's-tot']) { clearTimeout(rolando.get($(i))?.t); rolando.delete($(i)); $(i).textContent = '–'; }
      av.textContent = 'Preencha preço, vendas (número inteiro) e horas para ver a conta.'; return;
    }
    const din = v => reais(v, 1);
    const cabe = (i, t) => $(i).style.setProperty('--k', Math.min(1, 8 / Math.max(8, t.length)));
    cabe('s-mes', din(r.quatro)); cabe('s-sem', din(r.semana)); cabe('s-tot', horasTxt(r.horas));
    rola($('s-mes'), r.quatro, din); rola($('s-sem'), r.semana, din); $('s-tot').textContent = horasTxt(r.horas);
    av.textContent = r.horas > 168 ? 'São mais horas do que uma semana tem. Diminua as vendas ou o tempo de preparo.' : '';
    fala = setTimeout(() => $('s-diz').textContent = `${din(r.semana)} por semana, ${din(r.quatro)} em quatro semanas, ${horasTxt(r.horas)} de produção por semana.`, 700);
  };
  document.querySelectorAll('.stp').forEach(s => {
    const c = s.querySelector('input'), min = c.id === 's-hora' ? 0.5 : 1;
    c.addEventListener('input', simula);
    s.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      const v = ler(c.value), max = c.id === 's-qtd' ? 9999 : c.id === 's-hora' ? 999 : 99999;
      c.value = digitavel(Math.min(max, Math.max(min, (Number.isFinite(v) ? v : 0) + +b.dataset.p))); simula();
    }));
  });
  simula();

  /* ---------- calculadora de preço ----------
     Versão simples da página: ingredientes, rendimento e a sobra desejada.
     preco.js também calcula embalagem, outros gastos, trabalho e taxas, para uso no aplicativo. */
  const dlg = $('calc'), cx = dlg.querySelector('.cx'), CAMPOS = ['ingredientes', 'rendimento'];
  let res = null, mexeu = false, base = null;
  const nome = () => $('c-nome').value.trim() || 'Seu produto';
  const checa = c => {
    const i = $('c-' + c), m = P.valida(c, ler(i.value));
    $('e-' + c).textContent = m; m ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid');
    return !m;
  };
  const vai = k => {
    cx.dataset.n = k; $('c-tit').textContent = k ? nome() : 'Quanto cobrar?';
    dlg.scrollTop = 0; $('c-tit').focus({ preventScroll: true });
  };
  const cria = (t, x = '') => Object.assign(document.createElement(t), { textContent: x });

  const mostra = () => {
    const preco = reais(res.sugerido, 1), un = res.rendimento > 1;
    $('r-preco').textContent = preco; $('r-preco').classList.toggle('m', preco.length > 9);
    $('r-un').textContent = un ? 'por unidade' : ''; $('r-un').hidden = !un;
    $('c-final').value = digitavel(res.sugerido); analisa();
  };
  // Barra, legenda e aviso acompanham o preço que a pessoa digitar.
  const analisa = () => {
    const v = ler($('c-final').value), d = $('r-diz'), bom = v > 0 && v <= 99999;
    $('c-usa').disabled = !bom; $('c-usa').style.opacity = bom ? '' : .5;
    d.className = 'diz ruim'; d.textContent = bom ? '' : 'Digite um preço entre R$ 0,01 e R$ 99.999.';
    if (!bom) return null;
    const a = P.avalia(res, v);
    if (a.abaixoDoMinimo) d.textContent = `Esse preço não cobre nem os ingredientes, que custam ${reais(res.custoUn)}.`;
    const partes = [['Ingredientes', res.custoUn, '#FF4F9A'], ['Sobra para você', a.lucro, '#F6C65B']];
    $('r-bar').replaceChildren(...partes.map(([, x, c]) => { const i = cria('i'); i.style.cssText = `flex:${Math.max(0, x)} 1 0;background:${c}`; return i; }));
    $('r-leg').replaceChildren(...partes.map(([t, x, c]) => { const l = cria('li'), i = cria('i'); i.style.background = c; l.append(i, cria('span', t), cria('b', reais(x))); return l; }));
    return v;
  };

  $('c-form').addEventListener('submit', e => {
    e.preventDefault();
    const ruim = CAMPOS.filter(c => !checa(c))[0];
    if (ruim) return $('c-' + ruim).focus();
    const r = P.calcula({
      ingredientes: ler($('c-ingredientes').value), rendimento: ler($('c-rendimento').value),
      margem: +$('c-form').elements.sobra.value, horas: 0, valorHora: 0
    });
    if (!r.ok) return;
    res = r; mostra(); vai(1);
  });
  for (const c of CAMPOS) $('c-' + c).addEventListener('input', () => { if ($('e-' + c).textContent) checa(c); });
  $('c-refaz').addEventListener('click', () => vai(0));
  $('c-fecha').addEventListener('click', () => dlg.close());
  $('c-final').addEventListener('input', analisa);
  $('c-usa').addEventListener('click', () => {
    let v = analisa(); if (v === null) return;
    v = Math.round(v * 100) / 100;
    // Entrega ao fluxo que já existe: os campos da demonstração atualizam foto, cardápio e texto.
    $('nome').value = base = nome(); $('preco').value = digitavel(v);
    $('preco').dispatchEvent(new Event('input')); mexeu = true; dlg.close();
    $('aviso2').textContent = `Pronto: ${nome()} por ${reais(v)}. A foto, o cardápio e o texto já usam esse preço.`;
    $('nome').closest('.cam').scrollIntoView({ block: 'start' }); $('preco').focus({ preventScroll: true });
  });

  const abre = () => {
    // Outro produto tem outros custos: começa uma conta nova. Se for o mesmo, continua de onde parou.
    if ($('nome').value !== base) {
      $('c-form').reset(); CAMPOS.forEach(c => { $('e-' + c).textContent = ''; $('c-' + c).removeAttribute('aria-invalid'); });
      $('c-nome').value = base = $('nome').value; cx.dataset.n = 0;
    }
    $('aviso2').textContent = ''; dlg.showModal(); vai(+cx.dataset.n);
  };
  $('abre-calc').addEventListener('click', abre);
  // Vindo da simulação, começa pela lasanha, a não ser que a pessoa já tenha escolhido outro prato.
  $('cta-preco').addEventListener('click', e => { e.preventDefault(); if (!mexeu) $('p-lasanha').click(); abre(); });
  for (const i of ['pratos', 'nome', 'preco']) $(i).addEventListener('input', e => { if (e.isTrusted) { mexeu = true; $('aviso2').textContent = ''; } });
  $('pratos').addEventListener('change', () => { $('aviso2').textContent = ''; });
})();
