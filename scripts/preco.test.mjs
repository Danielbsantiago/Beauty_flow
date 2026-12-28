// node --test scripts/preco.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/ganhedinheiro/preco.js';
const { ler, reais, valida, calcula, avalia, simula } = globalThis.Preco;
const L = { ingredientes: 25, rendimento: 1, embalagem: 3, outros: 2, horas: 2, valorHora: 15, margem: 30, taxa: 0 };
const perto = (a, b, d = 1e-9) => assert.ok(Math.abs(a - b) <= d, `${a} != ${b}`);

test('exemplo da lasanha', () => {
  const r = calcula(L);
  assert.equal(r.custoReceita, 60); assert.equal(r.producaoUn, 27); assert.equal(r.maoUn, 30);
  assert.equal(r.custoUn, 60); assert.equal(r.minimo, 60); assert.equal(r.sugerido, 85.72); perto(r.lucro, 25.72);
});
test('margem é sobre o preço, não acréscimo sobre o custo', () => {
  const r = calcula(L); assert.notEqual(r.sugerido, 78); perto(r.margemReal, 30, 0.01);
});
test('taxa entra no mínimo e no sugerido', () => {
  const r = calcula({ ...L, taxa: 10 });
  assert.equal(r.minimo, 66.67); assert.equal(r.sugerido, 100); perto(r.taxaValor, 10); perto(r.lucro, 30);
});
test('rendimento divide receita e trabalho, mas não a embalagem', () => {
  const r = calcula({ ...L, rendimento: 10, embalagem: 0.5 });
  perto(r.custoUn, 6.2); perto(r.custoReceita, 62); perto(r.custoUn * 10, r.custoReceita);
});
test('preço é sempre custo + taxa + lucro, e nunca fica abaixo da margem', () => {
  for (const rendimento of [1, 3, 7, 100]) for (const margem of [0, 15, 30, 70]) for (const taxa of [0, 4.99, 12, 27]) {
    const r = calcula({ ...L, ingredientes: 37.9, rendimento, margem, taxa });
    perto(r.custoUn + r.taxaValor + r.lucro, r.sugerido, 1e-9);
    assert.ok(r.lucro / r.sugerido * 100 >= margem - 1e-6); assert.ok(r.minimo <= r.sugerido);
    assert.ok(avalia(r, r.minimo).lucro >= -1e-6);
  }
});
test('opcionais vazios valem zero', () => {
  const r = calcula({ ...L, embalagem: null, outros: null, taxa: null }); assert.ok(r.ok); assert.equal(r.custoUn, 55);
});
test('entradas impossíveis são recusadas', () => {
  const erra = (m, campo) => { const r = calcula({ ...L, ...m }); assert.equal(r.ok, false); assert.ok(r.erros[campo]); };
  erra({ rendimento: 0 }, 'rendimento'); erra({ rendimento: 1.5 }, 'rendimento'); erra({ rendimento: null }, 'rendimento');
  erra({ ingredientes: 0 }, 'ingredientes'); erra({ ingredientes: Infinity }, 'ingredientes');
  for (const c of ['ingredientes', 'rendimento', 'embalagem', 'outros', 'horas', 'valorHora', 'margem', 'taxa']) { erra({ [c]: -1 }, c); erra({ [c]: NaN }, c); }
  erra({ margem: 100 }, 'margem'); erra({ margem: 80, taxa: 20 }, 'margem'); erra({ taxa: 100 }, 'taxa');
  assert.ok(calcula({ ...L, margem: 80, taxa: 19 }).ok);
});
test('preço digitado abaixo do mínimo dá prejuízo', () => {
  const a = avalia(calcula(L), 50); assert.ok(a.abaixoDoMinimo); assert.equal(a.lucro, -10);
});
test('leitura de números brasileiros', () => {
  for (const [t, v] of [['25', 25], ['25,50', 25.5], ['25.50', 25.5], ['1.250', 1250], ['1.250,90', 1250.9], ['R$ 25', 25], ['30%', 30], ['0.500', .5], ['-3', -3], ['', null], ['  ', null]]) assert.equal(ler(t), v, t);
  for (const t of ['abc', '1,2,3', '1e5', '2h', '1,250.00', '--1']) assert.ok(Number.isNaN(ler(t)), t);
  assert.equal(valida('embalagem', null), '');
});
test('simulação da página', () => {
  assert.deepEqual(simula(79, 4, 2), { semana: 316, quatro: 1264, horas: 8 });
  for (const x of [[0, 4, 2], [79, 0, 2], [79, 1.5, 2], [79, 4, -1], [NaN, 4, 2], [null, 4, 2]]) assert.equal(simula(...x), null);
  assert.equal(reais(1264, 1).replace(/\s/g, ' '), 'R$ 1.264'); assert.equal(reais(85.72, 1).replace(/\s/g, ' '), 'R$ 85,72');
});
