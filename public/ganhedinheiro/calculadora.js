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

  /* ---------- calculadora de preço ---------- */
  const dlg = $('calc'), cx = dlg.querySelector('.cx');
  const ETAPAS = [
    ['Vamos começar pela receita', 'São quatro etapas rápidas. Valores aproximados já ajudam.', ['ingredientes', 'rendimento']],
    ['O que mais entra na conta?', 'Gastos pequenos também saem do seu bolso.', ['embalagem', 'outros']],
    ['Seu trabalho também tem valor', 'Seu tempo entra na conta como um custo.', ['horas', 'valorHora']],
    ['Quanto você quer lucrar?', 'O lucro é o que sobra além do pagamento pelo seu trabalho.', ['margem', 'taxa']],
    ['', '', []]
  ];
  let n = 0, res = null, mexeu = false, base = null;

  const tempo = () => {
    const h = ler($('c-h').value), m = ler($('c-min').value);
    if (h === null && m === null) return null;
    if (m !== null && !(m >= 0 && m < 60)) return m < 0 ? m : NaN;
    return h < 0 ? h : (h ?? 0) + (m ?? 0) / 60;
  };
  const valor = c => c === 'horas' ? tempo() : ler($('c-' + c).value);
  const alvos = c => c === 'horas' ? [$('c-h'), $('c-min')] : [$('c-' + c)];
  const erro = (c, msg) => { $('e-' + c).textContent = msg; alvos(c).forEach(i => msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid')); };
  const checa = c => {
    let m = P.valida(c, valor(c));
    if (c === 'horas' && Number.isNaN(tempo())) m = 'Confira o tempo. Os minutos vão de 0 a 59.';
    erro(c, m); return !m;
  };
  const nome = () => $('c-nome').value.trim() || 'Seu produto';

  const vai = (k, foco = true) => {
    n = k; cx.dataset.n = k;
    $('c-tit').textContent = k < 4 ? ETAPAS[k][0] : nome(); $('c-ex').textContent = ETAPAS[k][1]; $('c-ex').hidden = k === 4;
    cx.querySelectorAll('.cab li').forEach((l, i) => l.classList.toggle('f', i <= k));
    $('c-nav').hidden = k === 4; $('c-nav').style.display = k === 4 ? 'none' : ''; $('c-volta').textContent = k ? 'Voltar' : 'Cancelar';
    $('c-segue').textContent = k === 3 ? 'Ver meu preço' : 'Continuar';
    dlg.scrollTop = 0; if (foco) $('c-tit').focus({ preventScroll: true });
  };

  const CORES = ['#FF4F9A', '#FFB3D3', '#A8577C', '#FFF6F1', '#8E7C86', '#F6C65B'];
  const mostra = () => {
    const r = res, un = r.rendimento > 1;
    $('r-preco').textContent = reais(r.sugerido, 1); $('r-preco').classList.toggle('m', reais(r.sugerido, 1).length > 9);
    $('r-un').textContent = un ? 'por unidade' : ''; $('r-un').hidden = !un;
    $('r-min').textContent = reais(r.minimo); $('r-custo').textContent = reais(r.custoUn); $('r-lucro').textContent = reais(r.lucro);
    const partes = [['Ingredientes', r.ingredientesUn], ['Embalagem', r.embalagem], ['Outros gastos', r.outrosUn], ['Seu trabalho', r.maoUn], ['Taxas da venda', r.taxaValor], ['Lucro estimado', r.lucro]]
      .map((p, i) => [...p, CORES[i]]).filter(p => p[1] > 0);
    const cria = (t, x = '') => Object.assign(document.createElement(t), { textContent: x });
    $('r-bar').replaceChildren(...partes.map(([, v, c]) => { const i = cria('i'); i.style.cssText = `flex:${v / r.sugerido} 1 0;background:${c}`; return i; }));
    $('r-leg').replaceChildren(...partes.map(([t, v, c]) => { const l = cria('li'), i = cria('i'); i.style.background = c; l.append(i, cria('span', t), cria('b', reais(v))); return l; }));
    const pct = r.taxa + r.margem;
    const conta = [
      ['Custo total da receita', reais(r.custoReceita), 'ingredientes, outros gastos, embalagens e seu trabalho.'],
      ['Produção por unidade', reais(r.producaoUn), `ingredientes e outros gastos ÷ ${numero(r.rendimento)}.`],
      ['Seu trabalho por unidade', reais(r.maoUn), `${horasTxt(r.horas)} × ${reais(r.valorHora)} ÷ ${numero(r.rendimento)}.`],
      ['Custo total por unidade', reais(r.custoUn), `produção + trabalho + ${reais(r.embalagem)} de embalagem.`],
      ['Preço mínimo', reais(r.minimo), r.taxa ? `custo ÷ ${numero(100 - r.taxa)}%, porque ${numero(r.taxa)}% do preço vai para taxas.` : 'igual ao custo, porque não há taxa.'],
      ['Preço sugerido', reais(r.sugerido), pct ? `custo ÷ ${numero(100 - pct)}%. Os outros ${numero(pct)}% do preço são margem${r.taxa ? ' e taxas' : ''}.` : 'igual ao custo, porque a margem e a taxa são zero.'],
      ['Lucro estimado', reais(r.lucro), `preço − custo − ${reais(r.taxaValor)} de taxas. O pagamento do seu trabalho já saiu.`]
    ];
    $('r-conta').replaceChildren(...conta.map(([t, v, x]) => { const l = cria('li'); l.append(cria('b', `${t}: ${v}`), document.createElement('br'), x); return l; }));
    $('c-final').value = digitavel(r.sugerido); $('esc').hidden = false; $('cfm').hidden = true; analisa();
  };
  const analisa = () => {
    const v = ler($('c-final').value), d = $('r-diz'), bom = v > 0 && v <= 99999;
    $('c-usa').disabled = !bom; $('c-usa').style.opacity = bom ? '' : .5;
    if (!bom) { d.className = 'diz ruim'; d.textContent = 'Digite um preço entre R$ 0,01 e R$ 99.999.'; return null; }
    const a = P.avalia(res, v); d.className = a.abaixoDoMinimo ? 'diz ruim' : 'diz';
    d.textContent = a.abaixoDoMinimo ? `Abaixo do preço mínimo de ${reais(res.minimo)}. Faltariam ${reais(-a.lucro)} por unidade para cobrir seus custos e seu trabalho.`
      : `Com esse preço, o lucro estimado é ${reais(a.lucro)} por unidade (${numero(Math.round(a.margemReal * 10) / 10)}% do preço).`;
    return v;
  };

  $('c-form').addEventListener('submit', e => {
    e.preventDefault();
    const ruins = ETAPAS[n][2].filter(c => !checa(c));
    if (ruins.length) return alvos(ruins[0])[0].focus();
    if (n < 3) return vai(n + 1);
    const dados = {}; for (const c of ETAPAS.flatMap(x => x[2])) dados[c] = valor(c);
    const r = P.calcula(dados);
    if (!r.ok) {
      const c = Object.keys(r.erros)[0]; vai(ETAPAS.findIndex(x => x[2].includes(c)), false); erro(c, r.erros[c]); return alvos(c)[0].focus();
    }
    res = r; mostra(); vai(4);
  });
  for (const c of ETAPAS.flatMap(x => x[2])) alvos(c).forEach(i => i.addEventListener('input', () => { if ($('e-' + c).textContent) checa(c); }));
  $('c-volta').addEventListener('click', () => n ? vai(n - 1) : dlg.close());
  $('c-refaz').addEventListener('click', () => vai(0));
  $('c-fecha').addEventListener('click', () => dlg.close());
  $('c-exemplo').addEventListener('click', () => {
    const ex = { nome: 'Lasanha bolonhesa', ingredientes: 25, rendimento: 1, embalagem: 3, outros: 2, h: 2, min: '', valorHora: 15, margem: 30, taxa: '' };
    for (const c in ex) $('c-' + c).value = ex[c];
    ETAPAS.flatMap(x => x[2]).forEach(c => erro(c, '')); $('c-segue').focus();
  });
  $('c-final').addEventListener('input', analisa);
  $('c-usa').addEventListener('click', () => {
    const v = analisa(); if (v === null) return;
    const atual = ler($('preco').value);
    $('c-perg').textContent = `Usar ${reais(v)} como preço de ${nome()}?` + (atual > 0 ? ` O preço de agora é ${reais(atual)}.` : '');
    $('esc').hidden = true; $('cfm').hidden = false; $('c-perg').focus();
  });
  $('c-nao').addEventListener('click', () => { $('cfm').hidden = true; $('esc').hidden = false; $('c-final').focus(); });
  $('c-sim').addEventListener('click', () => {
    const v = Math.round(ler($('c-final').value) * 100) / 100;
    // Entrega ao fluxo que já existe: os campos da demonstração atualizam foto, cardápio e texto.
    $('nome').value = base = nome(); $('preco').value = digitavel(v);
    $('preco').dispatchEvent(new Event('input')); mexeu = true; dlg.close();
    $('aviso2').textContent = `Pronto: ${nome()} por ${reais(v)}. A foto, o cardápio e o texto já usam esse preço.`;
    $('nome').closest('.cam').scrollIntoView({ block: 'start' }); $('preco').focus({ preventScroll: true });
  });

  const abre = () => {
    // Outro produto tem outros custos: começa uma conta nova. Se for o mesmo, continua de onde parou.
    if ($('nome').value !== base) { $('c-form').reset(); ETAPAS.flatMap(x => x[2]).forEach(c => erro(c, '')); $('c-nome').value = base = $('nome').value; n = 0; }
    $('esc').hidden = false; $('cfm').hidden = true; $('aviso2').textContent = '';
    dlg.showModal(); vai(n);
  };
  $('abre-calc').addEventListener('click', abre);
  // Vindo da simulação, começa pela lasanha, a não ser que a pessoa já tenha escolhido outro prato.
  $('cta-preco').addEventListener('click', e => { e.preventDefault(); if (!mexeu) $('p-lasanha').click(); abre(); });
  for (const i of ['pratos', 'nome', 'preco']) $(i).addEventListener('input', e => { if (e.isTrusted) { mexeu = true; $('aviso2').textContent = ''; } });
  $('pratos').addEventListener('change', () => { $('aviso2').textContent = ''; });
})();
