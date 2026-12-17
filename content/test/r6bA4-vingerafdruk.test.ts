// The fingerprint of the sensitivity analysis (R6b-A.4) covers the IC registers only. A change in an OK register
// (or.json, needles.json, mv.json) must not make the stored analysis stale; a change in an IC register must.
import { describe, expect, it } from 'vitest';
import { REGISTER_FILES } from '@dsim/parameters';
import { BUITEN_ANALYSE_GROEPEN, IC_REGISTER_FILES, OK_REGISTER_GROEPEN, leesResultaat, modelVingerafdruk, registerVingerafdruk, isOkWaarde } from './r6bA4-analyse';
import { SCENARIOS } from '../index';

const kopie = (): { group: string; parameters: { id: string; [k: string]: unknown }[] }[] => JSON.parse(JSON.stringify(REGISTER_FILES));
const bestand = (f: ReturnType<typeof kopie>, groep: string) => {
  const b = f.find((x) => x.group === groep);
  if (!b) throw new Error(`register ${groep} ontbreekt`);
  return b;
};
/** Change one value of the first parameter of a file, in a way that any hash notices. */
const wijzig = (b: ReturnType<typeof bestand>) => {
  const p = b.parameters[0] as Record<string, unknown>;
  p.__proef = (p.__proef as number | undefined ?? 0) + 1;
  p.description = `${String(p.description)} (gewijzigd)`;
};

describe('vingerafdruk R6bA4: alleen de IC-registers', () => {
  const basis = registerVingerafdruk(REGISTER_FILES);

  it.each(['or', 'needles', 'mv'].map((g) => [g === 'needles' ? 'naald' : g]))('een wijziging in het OK-register %s verandert de vingerafdruk niet', (groep) => {
    const f = kopie();
    wijzig(bestand(f, groep));
    expect(registerVingerafdruk(f)).toBe(basis);
  });

  it('een nieuwe parameter in een OK-register verandert de vingerafdruk niet', () => {
    const f = kopie();
    bestand(f, 'or').parameters.push({ id: 'or.nieuwe_proefwaarde', value: 1 });
    expect(registerVingerafdruk(f)).toBe(basis);
  });

  it('elk IC-register telt mee: een wijziging in elk niet-OK-bestand verandert de vingerafdruk', () => {
    const groepen = kopie().map((x) => x.group);
    for (const groep of groepen) {
      const f = kopie();
      wijzig(bestand(f, groep));
      expect(registerVingerafdruk(f) === basis, `bestand ${groep}`).toBe(BUITEN_ANALYSE_GROEPEN.includes(groep));
    }
  });

  it('de OK-groepen zijn precies de OK-registers, en alle andere bestanden zijn IC', () => {
    expect([...OK_REGISTER_GROEPEN].sort()).toEqual(['mv', 'naald', 'or']);
    const groepen = (REGISTER_FILES as { group: string }[]).map((x) => x.group);
    expect(IC_REGISTER_FILES.length).toBe(groepen.filter((g) => !BUITEN_ANALYSE_GROEPEN.includes(g)).length);
    expect(IC_REGISTER_FILES.length).toBeLessThan(REGISTER_FILES.length);
  });

  it('T1 blijft rood bij een IC-wijziging: de vingerafdruk wijkt dan af van de opgeslagen analyse', () => {
    const doc = leesResultaat();
    expect(modelVingerafdruk().register).toBe(doc.model.register);
    const f = kopie();
    wijzig(f.find((x) => !BUITEN_ANALYSE_GROEPEN.includes(x.group))!);
    expect(registerVingerafdruk(f)).not.toBe(doc.model.register);
    const g = kopie();
    wijzig(bestand(g, 'or'));
    expect(registerVingerafdruk(g)).toBe(doc.model.register);
  });
});

describe('vingerafdruk R6bA4: het register van de dienst (ronde 15.2)', () => {
  it('de dienst leest geen patiëntmodel: een wijziging in dienst.json verandert de vingerafdruk niet', () => {
    expect([...BUITEN_ANALYSE_GROEPEN].sort()).toEqual(['dienst', 'mv', 'naald', 'or']);
    const f = kopie();
    wijzig(bestand(f, 'dienst'));
    expect(registerVingerafdruk(f)).toBe(registerVingerafdruk(REGISTER_FILES));
  });
});

describe('screening: OK-waarden tellen niet mee voor de versheid', () => {
  it('isOkWaarde herkent waarden uit or, mv en naald en laat IC-waarden met rust', () => {
    const s = SCENARIOS[0]!;
    expect(isOkWaarde(s, 'or.needle_radius_mm')).toBe(true);
    expect(isOkWaarde(s, 'bestaat.niet')).toBe(false);
    expect(isOkWaarde(s, 'ecg.rbbb.dur_ms')).toBe(false);
  });
});
