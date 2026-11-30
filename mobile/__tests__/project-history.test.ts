import { ProjectHistory, type ProjectSnapshot } from '../src/video/project-history';
import { emptyArtwork } from '../src/video/artwork';

const project = (): ProjectSnapshot => {
  const clips = ['a', 'b'].map(path => ({
    path, duration: 10, size: 100, width: 360, height: 640, thumbnails: [],
    edit: { start: 0, end: 10, speed: 1 as const, muted: false },
  }));
  return {
    clips, selected: 'a', transition: 'cut',
    compositions: Object.fromEntries(clips.map(clip => [clip.path, {
      edit: clip.edit, duration: 10, cover: 0, art: emptyArtwork(),
    }])),
  };
};
test('annuler une suppression restaure le média et sa recette, refaire restaure la suppression', () => {
  const history = new ProjectHistory(), initial = project();
  history.reset(initial);
  const removed = { ...initial, clips: initial.clips.slice(1), selected: 'b' };
  history.record(removed);
  expect(history.undo()).toEqual(initial);
  expect(history.redo()).toEqual(removed);
  expect(initial.clips).toHaveLength(2);
});
test('sélection et retour au même clip ne créent pas une modification', () => {
  const history = new ProjectHistory(), initial = project();
  history.reset(initial);
  history.record({ ...initial, selected: 'b' });
  expect(history.canUndo).toBe(false);
  history.record({ ...initial, transition: 'fade' });
  expect(history.undo()?.selected).toBe('b');
});
test('regrouper un geste, séparer une commande, invalider redo après une nouvelle modification', () => {
  const history = new ProjectHistory(), initial = project();
  history.reset(initial);
  const edit = (end: number) => ({ ...initial, compositions: {
    ...initial.compositions,
    a: { ...initial.compositions.a, edit: { ...initial.compositions.a.edit, end } },
  } });
  history.record(edit(9), 'trim:a', 0);
  history.record(edit(8), 'trim:a', 200);
  expect(history.undo()).toEqual(initial);
  expect(history.canUndo).toBe(false);
  history.record(edit(7), 'trim:a', 600);
  expect(history.canRedo).toBe(false);
  history.record({ ...edit(7), clips: [...initial.clips].reverse() });
  expect(history.undo()?.compositions.a.edit.end).toBe(7);
  expect(history.undo()).toEqual(initial);
});
test('la découverte de la durée initiale ne permet pas de revenir à un clip invalide', () => {
  const history = new ProjectHistory(), initial = project();
  history.reset({ ...initial, compositions: { ...initial.compositions,
    a: { ...initial.compositions.a, edit: { ...initial.compositions.a.edit, end: 0 } },
  } });
  history.record(initial);
  expect(history.canUndo).toBe(false);
});
test('historique borné à 40 commandes et réinitialisé pour le nouveau projet', () => {
  const history = new ProjectHistory(), initial = project();
  history.reset(initial);
  for (let i = 1; i <= 80; i++) {
    history.record({ ...initial, compositions: { ...initial.compositions,
      a: { ...initial.compositions.a, cover: i / 10 },
    } });
  }
  let count = 0;
  while (history.undo()) count++;
  expect(count).toBe(40);
  history.reset(initial);
  expect(history.canRedo).toBe(false);
  expect(history.canUndo).toBe(false);
});

test('vitesse et son restent deux commandes même lors de clics rapprochés', () => {
  const history = new ProjectHistory(), initial = project();
  history.reset(initial);
  const faster = { ...initial, compositions: { ...initial.compositions,
    a: { ...initial.compositions.a, edit: { ...initial.compositions.a.edit, speed: 2 as const } },
  } };
  history.record(faster, 'edit:a', 10);
  history.record({ ...faster, compositions: { ...faster.compositions,
    a: { ...faster.compositions.a, edit: { ...faster.compositions.a.edit, muted: true } },
  } }, 'edit:a', 50);
  expect(history.undo()).toEqual(faster);
  expect(history.undo()).toEqual(initial);
});
