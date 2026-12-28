// Fórmulas de preço de venda. Sem tela e sem dependências: o futuro aplicativo pode usar este mesmo arquivo.
// Margem e taxa são porcentagens SOBRE O PREÇO DE VENDA, e não acréscimos sobre o custo:
//   preço = custo por unidade ÷ (1 − taxa − margem)
(() => {
  const TETO = 999999;

  // Lê números como a pessoa digita: "25", "25,50", "25.50", "1.250,00", "R$ 25".
  // Devolve null se estiver vazio e NaN se não for um número.
  const ler = texto => {
    const t = String(texto ?? '').replace(/R\$|%|\s/g, '');
    if (!t) return null;
    if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(t)) return +t.replace(/\./g, '').replace(',', '.');
    if (/^-?\d+([.,]\d+)?$/.test(t)) return +t.replace(',', '.');
    return NaN;
  };

  // Arredonda para cima no centavo, para o preço nunca ficar abaixo do necessário.
  const centavoAcima = v => Math.ceil(v * 100 - 1e-6) / 100;

  const reais = (v, curto) => new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency: 'BRL', minimumFractionDigits: curto && Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2
  }).format(Math.abs(v) < 0.005 ? 0 : v);

  const REGRAS = {
    ingredientes: { obrigatorio: 'Informe quanto gastou com ingredientes.', zero: 'O gasto com ingredientes precisa ser maior que zero.' },
    rendimento: { obrigatorio: 'Informe quantas unidades a receita rende.', zero: 'O rendimento precisa ser de pelo menos 1 unidade.', inteiro: 'Use um número inteiro, como 1 ou 12.' },
    embalagem: {},
    outros: {},
    horas: { obrigatorio: 'Informe o tempo de preparo.' },
    valorHora: { obrigatorio: 'Informe quanto quer receber por hora. Pode ser 0.' },
    margem: { obrigatorio: 'Informe a margem desejada. Pode ser 0.', cem: 1 },
    taxa: { cem: 1 }
  };

  // Devolve a mensagem de erro do campo, ou '' se estiver certo.
  const valida = (campo, v) => {
    const r = REGRAS[campo];
    if (v === null || v === undefined) return r.obrigatorio || '';
    if (typeof v !== 'number' || !Number.isFinite(v)) return 'Digite só números, como 25 ou 25,50.';
    if (v < 0) return 'O valor não pode ser negativo.';
    if (v === 0 && r.zero) return r.zero;
    if (r.inteiro && !Number.isInteger(v)) return r.inteiro;
    if (r.cem && v >= 100) return 'A porcentagem precisa ser menor que 100.';
    if (v > TETO) return 'Esse valor é alto demais. Confira o que digitou.';
    return '';
  };

  const calcula = dados => {
    const erros = {};
    for (const c in REGRAS) { const e = valida(c, dados[c]); if (e) erros[c] = e; }
    const d = {}; for (const c in REGRAS) d[c] = dados[c] ?? 0;
    if (!erros.margem && !erros.taxa && d.margem + d.taxa >= 100)
      erros.margem = 'Margem e taxas somadas precisam ficar abaixo de 100% do preço.';
    if (Object.keys(erros).length) return { ok: false, erros };

    const u = d.rendimento, maoReceita = d.horas * d.valorHora;
    const ingredientesUn = d.ingredientes / u, outrosUn = d.outros / u, maoUn = maoReceita / u;
    const custoUn = ingredientesUn + outrosUn + d.embalagem + maoUn;
    const r = {
      ok: true, ...d, ingredientesUn, outrosUn, maoUn, custoUn,
      custoReceita: d.ingredientes + d.outros + d.embalagem * u + maoReceita,
      producaoUn: ingredientesUn + outrosUn,
      minimo: centavoAcima(custoUn / (1 - d.taxa / 100)),
      sugerido: centavoAcima(custoUn / (1 - (d.taxa + d.margem) / 100))
    };
    return { ...r, ...avalia(r, r.sugerido) };
  };

  // O que sobra com um preço qualquer, inclusive um que a pessoa digitou.
  const avalia = (r, preco) => {
    const taxaValor = preco * r.taxa / 100, lucro = preco - taxaValor - r.custoUn;
    return { taxaValor, lucro, margemReal: lucro / preco * 100, abaixoDoMinimo: preco < r.minimo };
  };

  // Simulação da página: só faturamento e horas. Não calcula lucro.
  const simula = (preco, porSemana, horas) => {
    const certo = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= TETO;
    if (![preco, porSemana, horas].every(certo) || !preco || !porSemana || !Number.isInteger(porSemana)) return null;
    return { semana: preco * porSemana, quatro: preco * porSemana * 4, horas: porSemana * horas };
  };

  globalThis.Preco = { ler, reais, valida, calcula, avalia, simula };
})();
