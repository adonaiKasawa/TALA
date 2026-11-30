import { timedTextAss } from './timed-text';
import { editRecipe } from './video.schema';
import { textMotion } from './text-motion';

test('les textes animés ne permettent pas l’injection de balises ASS', () => {
  const ass = timedTextAss([{ text: '{\\pos(0,0)}Bonjour', start: 0, end: 1, animation: 'pop', style: 'gold' }], 360, 640);
  expect(ass).toContain('\\fad(300,300)');
  expect(ass).toContain('\\fscx65');
  expect(ass).not.toContain('{\\pos(0,0)}');
  expect(ass).toContain('｛＼pos(0,0)｝Bonjour');
});
test('les animations restent bornées sur un texte de 0,1 seconde', () => {
  const layer = { start: 1, end: 1.1, animation: 'pop' as const };
  expect(textMotion(layer, 1).opacity).toBe(0);
  expect(textMotion(layer, 1.05).opacity).toBeCloseTo(1);
  expect(textMotion(layer, 1.1).opacity).toBe(0);
  expect(timedTextAss([{ ...layer, text: 'Court' }], 360, 640)).toContain('\\fad(50,50)');
});
test('le contrat conserve les anciens textes et refuse les animations arbitraires', () => {
  expect(editRecipe.safeParse({ timedTexts: [{ text: 'Ancien', start: 0, end: 1 }] }).success).toBe(true);
  expect(editRecipe.safeParse({ timedTexts: [{ text: 'Nouveau', start: 0, end: 1, animation: 'rise', style: 'neon' }] }).success).toBe(true);
  expect(editRecipe.safeParse({ timedTexts: [{ text: 'Refus', start: 0, end: 1, animation: 'arbitrary-filter' }] }).success).toBe(false);
});
