import { beforeEach, describe, expect, it } from 'vitest';
import { ID } from '../../domain/graph';
import { actions, initialState, useStore } from '../store';

const state = () => useStore.getState();
const CONTEXT = 'ctx_terrassa_matalonga';
beforeEach(() => useStore.setState({ ...initialState, view: 'tree' }, true));

describe('árvore', () => {
  it('climbs, steps back and stops at the start', () => {
    actions.focusPerson(ID.joseMaria);
    actions.focusPerson(ID.fernanda);
    expect(state()).toMatchObject({ focus: ID.fernanda, trail: [ID.lourenco, ID.joseMaria, ID.fernanda] });
    actions.stepBack();
    expect(state().focus).toBe(ID.joseMaria);
    actions.stepBack();
    actions.stepBack();
    expect(state()).toMatchObject({ focus: ID.lourenco, trail: [ID.lourenco] });
  });
  it('follows a relative chosen in the open record, and stays', () => {
    actions.openDossier(ID.joana);
    expect(state()).toMatchObject({ view: 'tree', selected: ID.joana, focus: ID.joana, dossierExpanded: true });
    actions.select(ID.karin);
    expect(state()).toMatchObject({ view: 'tree', selected: ID.karin, focus: ID.karin });
    actions.focusPerson(ID.joana);
    expect(state().selected).toBe(ID.joana);
  });
  it('opens on whoever was selected on the mesh, and hands them back', () => {
    actions.showInAstrolabe(ID.dinis);
    expect(state()).toMatchObject({ view: 'astrolabe', selected: ID.dinis });
    actions.setView('tree');
    expect(state()).toMatchObject({ view: 'tree', selected: null, focus: ID.dinis });
    expect(state().trail[0]).toBe(ID.lourenco);
  });
  it('leaves for the mesh when a path, house or the royal line is asked for', () => {
    for (const act of [() => actions.openPath(), actions.ignite, actions.toggleRoyal, () => actions.setSolo('matalonga')]) {
      useStore.setState({ ...initialState, view: 'tree', fio: 'matalonga', moreOpen: true }, true);
      act();
      expect(state()).toMatchObject({ view: 'astrolabe', fio: null });
    }
  });
  it('returns to Lourenço when the person in focus is hidden', () => {
    actions.focusPerson(CONTEXT);
    expect(state().focus).toBe(CONTEXT);
    actions.toggleVerified();
    expect(state()).toMatchObject({ focus: ID.lourenco, trail: [ID.lourenco] });
    actions.focusPerson(CONTEXT);
    expect(state().focus).toBe(ID.lourenco);
  });
});

describe('dismiss', () => {
  it('closes the menu, then the thread, then the record', () => {
    actions.openFio('sousa-lopes');
    actions.openDossier(ID.joana);
    actions.setMore(true);
    actions.dismiss();
    expect(state()).toMatchObject({ moreOpen: false, fio: 'sousa-lopes' });
    actions.dismiss();
    expect(state()).toMatchObject({ fio: null, selected: ID.joana });
    actions.dismiss();
    expect(state()).toMatchObject({ selected: null, dossierExpanded: false, view: 'tree', focus: ID.joana });
  });
});
