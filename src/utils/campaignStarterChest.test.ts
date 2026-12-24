import { beforeEach, describe, expect, it } from 'vitest';
import { defaultCampaignState, loadCampaignState, saveCampaignState } from './localStorage';

const KEY = 'bloodmage_1995_campaign_state';
const oldSave = {
  gameMode: 'campaign',
  currentZone: 'gloomy_woods',
  chapter: 1,
  storyFlags: { maelen_intro_seen: true },
  quests: {},
  discoveredZones: ['safe_house', 'gloomy_woods'],
  unlockedSpellIds: ['blood_bolt'],
};

describe('starterChestOpened no save da campanha', () => {
  beforeEach(() => localStorage.clear());

  it('BA-4 um save sem o campo continua válido e conta como baú fechado', () => {
    localStorage.setItem(KEY, JSON.stringify(oldSave));
    const loaded = loadCampaignState();
    expect(loaded).toMatchObject(oldSave);
    expect(loaded.starterChestOpened ?? false).toBe(false);
  });

  it('BA-4 um valor inválido vira false sem perder o resto do save', () => {
    localStorage.setItem(KEY, JSON.stringify({ ...oldSave, starterChestOpened: 'sim' }));
    expect(loadCampaignState()).toEqual({ ...oldSave, starterChestOpened: false });
  });

  it('BA-4 o campo gravado volta igual', () => {
    saveCampaignState({ ...defaultCampaignState, starterChestOpened: true });
    expect(loadCampaignState().starterChestOpened).toBe(true);
  });
});
