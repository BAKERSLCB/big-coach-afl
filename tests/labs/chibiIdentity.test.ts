import { describe, expect, it } from 'vitest';
import { appearanceFor, castLooks } from '../../src/art/prototype/player';
import { teamSheetFromSquad } from '../../src/match/league/sheets';
import { isSelectable } from '../../src/systems/lineup';
import { migrateState } from '../../src/core/save';
import type { GameState } from '../../src/core/state';
import { savedCareer, savedText } from '../helpers/savedCareer';
import { profileAppearanceKey } from '../../src/data/playerAppearance';
import { chibiLook, referenceLook, type Subject } from '../../src/labs/art/chibi/identity';

const profile = profileAppearanceKey('v1-local-043');

const weekSix = () => savedCareer('au-week-6');

describe('chibi identity adapter', () => {
  it('keeps a fixed profile look across career IDs and uses a generated rival name', () => {
    const first: Subject = { id: 'career-a:player-1', name: 'Dane Binnington', appearanceKey: profile, position: 'fullback' };
    const second: Subject = { id: 'career-b:player-9', name: 'Dane Binnington', appearanceKey: profile, position: 'fullback' };

    expect(first.id).not.toBe(second.id);
    expect(chibiLook(first)).toEqual(chibiLook(second));
    expect(chibiLook(first)).toEqual(appearanceFor(profile, 'fullback'));
    expect(chibiLook(first)).toMatchObject({ headwear: { kind: 'cap', color: 0x953f52 }, facialHair: 'stubble' });

    const rival: Subject = { name: 'Rival Prop', position: 'prop' };
    expect(chibiLook(rival)).toEqual(appearanceFor(rival.name, rival.position));
  });

  it('draws a player with no saved look from his id, the same after a reload', () => {
    // The capture's halfback, with an id that pins the look below and his profile look taken off.
    const id = 'p_1j3e39a_407240';
    const state = JSON.parse(savedText('au-week-6').split('opening:fx:v1-local-186').join(id)) as GameState;
    const halfback = (s: GameState) => s.squad.find(p => p.id === id)!;
    delete halfback(state).appearanceKey;
    const reloaded = migrateState(structuredClone(state));
    if (!reloaded.ok) throw new Error(reloaded.message);
    const afterReload = halfback(reloaded.state);
    expect(chibiLook(halfback(state))).toEqual(chibiLook(afterReload));
    expect(chibiLook(afterReload)).toEqual(appearanceFor(id, 'halfback'));
    expect(chibiLook(afterReload)).toMatchObject({ head: 'braids', jaw: 'narrow', facialHair: 'moustache' });
  });

  it('uses the original build when a real team sheet moves the fullback to prop or the bench', () => {
    const others = weekSix().squad.filter(p => isSelectable(p)).slice(0, 9);
    const player = {
      ...others[0], id: 'career-binnington', name: 'Dane Binnington', appearanceKey: profile, position: 'fullback' as const,
    };
    const playAt = (slot: number) => {
      const order = [...others];
      order.splice(slot, 0, player);
      return teamSheetFromSquad([player, ...others], 'harbour', 'Harbour', ['#263f73', '#e43146'], {
        starters: order.slice(0, 9), bench: order.slice(9), rotation: 'standard',
      });
    };
    const home = playAt(0);
    const outOfPosition = playAt(7);
    const substituted = playAt(9);
    expect(home.roster?.[0]).toMatchObject({ id: player.id, position: 'fullback' });
    expect(outOfPosition.roster?.[7]).toMatchObject({ id: player.id, position: 'prop' });
    expect(substituted.bench?.[0]).toMatchObject({ id: player.id, position: 'fullback' });
    const identity = appearanceFor(profile, 'fullback');
    expect(identity.build).toBe('lean');
    expect(chibiLook(player, castLooks([home]))).toEqual({ ...identity, number: 1 });
    expect(chibiLook(player, castLooks([outOfPosition]))).toEqual({ ...identity, number: 8 });
    expect(chibiLook(player, castLooks([substituted]))).toEqual({ ...identity, number: 10 });
  });

  it('keeps the demo tape attached to demo-792 and independent of another player’s mullet', () => {
    const demo = referenceLook('demo-792', 'halfback');
    const mullet = chibiLook({
      name: 'Ollie Whakarua', position: 'fullback', appearanceKey: profileAppearanceKey('v1-local-022'),
    });
    expect(demo.head).toBe('mullet');
    expect(mullet.head).toBe('mullet');
    expect(demo).toMatchObject({ reference: true, noseTape: true, cheekTape: true, legTape: true });
    expect([mullet.reference, mullet.noseTape, mullet.cheekTape, mullet.legTape]).toEqual([undefined, undefined, undefined, undefined]);
  });
});
