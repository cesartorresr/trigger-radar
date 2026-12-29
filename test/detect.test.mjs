import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classify, mentions, isNoise, ROLE, DEFAULT_REGION } from '../lib/detect.mjs';
import { compileBound } from '../lib/text.mjs';

describe('unicode word boundaries', () => {
  it('matches Spanish past-tense verbs that ASCII \\b misses', () => {
    assert.equal(/\bnombró\b/i.test('Cisco nombró a Ana'), false);
    assert.equal(compileBound('nombró').test('Cisco nombró a Ana'), true);
    assert.equal(compileBound('designó').test('designó a Luis'), true);
    assert.equal(DEFAULT_REGION.test('abre oficina en Perú'), true);
    assert.equal(DEFAULT_REGION.test('sede en Panamá'), true);
  });
});

describe('Spanish trigger detection', () => {
  const cases = [
    ['Cisco nombra a Abel Diego como Director General en México', 'appointment'],
    ['Cisco nombró a María Pérez como nueva gerente regional', 'appointment'],
    ['La compañía designa a Luis Soto como country manager', 'appointment'],
    ['Hikvision designó a Ana Ruiz como directora para Colombia', 'appointment'],
    ['Axis anuncia nuevo gerente para Chile', 'appointment'],
    ['Abel Diego Rodríguez asume la Dirección General de Cisco México', 'appointment'],
    ['Vertiv expande operaciones en Panamá', 'expansion'],
    ['Genetec abre oficina en Bogotá', 'expansion'],
    ['CommScope firma alianza con mayorista regional', 'channel'],
    ['El integrador adjudica contrato de videovigilancia', 'contract'],
  ];

  for (const [headline, key] of cases) {
    it(`classifies "${headline}" as ${key}`, () => {
      const cls = classify(headline);
      assert.ok(cls, `expected a trigger for: ${headline}`);
      assert.equal(cls.key, key);
    });
  }

  it('marks Mexico, Colombia, Panama, Brazil, Chile, and Peru as in-region', () => {
    for (const place of ['México', 'Colombia', 'Panamá', 'Brasil', 'Chile', 'Perú']) {
      const cls = classify(`Acme nombra a Ana López como directora en ${place}`);
      assert.equal(cls.regional, true, place);
      assert.ok(cls.score >= 140, place);
    }
  });
});

describe('Portuguese trigger detection', () => {
  it('classifies nomeia + diretora as an appointment', () => {
    const cls = classify('Axis Communications nomeia nova diretora para o Brasil');
    assert.equal(cls.key, 'appointment');
    assert.equal(cls.regional, true);
  });

  it('classifies expansão and escritório as expansion', () => {
    assert.equal(classify('Hikvision expande operações e abre escritório em São Paulo').key, 'expansion');
  });

  it('classifies parceria as channel', () => {
    assert.equal(classify('Intelbras firma parceria com distribuidor nacional').key, 'channel');
  });
});

describe('appointment precision', () => {
  it('demotes "named" when no role is present', () => {
    assert.equal(classify('Rockwell named a Global Lighthouse by the World Economic Forum'), null);
  });

  it('does not treat "se incorpora a" a campus as an appointment', () => {
    const cls = classify('Hikvision se incorpora a DFactory Barcelona');
    assert.notEqual(cls?.key, 'appointment');
  });

  it('requires a role word for a real hire', () => {
    assert.equal(ROLE.test('Director General en México'), true);
    assert.equal(ROLE.test('nova diretora para o Brasil'), true);
    assert.equal(classify('Cisco nombra a Abel Diego como Director General en México').key, 'appointment');
  });
});

describe('mentions and noise', () => {
  it('requires a sector word for short ambiguous names', () => {
    assert.equal(mentions('SITA', 'SITA reports quarterly results'), false);
    assert.equal(mentions('SITA', 'SITA wins airport security contract'), true);
  });

  it('matches a long first token of a multi-word brand', () => {
    assert.equal(mentions('Hikvision Digital', 'Hikvision nombra a nueva gerente en Chile'), true);
    assert.equal(mentions('Axis Communications', 'Axis Communications nombra a nueva gerente en Chile'), true);
  });

  it('drops financial aggregators', () => {
    assert.equal(isNoise('Yahoo Finanzas', 'Precio de las acciones de Cisco'), true);
    assert.equal(isNoise('Yahoo Finance', 'Cisco Systems (CSCO) Expands Into Managed Secure Networking'), true);
    assert.equal(isNoise('Infochannel', 'Cisco nombra a un director'), false);
  });

  it('does not treat a product or platform expansion as a regional move', () => {
    assert.equal(classify('Cisco Systems Expands Into Managed Secure Networking For AI'), null);
    assert.equal(classify('Anthropic Claude Mythos Expands Into Cisco and IBM Security Platforms'), null);
  });
});
