import assert from 'node:assert/strict';
import test from 'node:test';
import {availablePersonalThemes,selectedPersonalTheme,personalThemePeriod,christmasBackgroundOverride,resolveLiquidGlassMaterial} from '../src/lib/personalThemePolicy.ts';
const at=(date:string)=>Date.parse(date+'+08:00');
test('Liquid Glass uses terrazzo for missing, unsupported and retired material preferences',()=>{
  for(const saved of [undefined,null,'glaze','weave','terrazzo']) assert.equal(resolveLiquidGlassMaterial(saved),'terrazzo');
  assert.equal(resolveLiquidGlassMaterial('paper'),'paper');
  assert.equal(resolveLiquidGlassMaterial('ink'),'ink');
});
test('Birthday Glass is an override for a single celebration and keeps the ordinary material', () => {
  assert.equal(resolveLiquidGlassMaterial('paper', 'birthday:42:2026', 'birthday:42:2026'), 'birthday');
  assert.equal(resolveLiquidGlassMaterial('paper', 'birthday:42:2027', 'birthday:42:2026'), 'paper');
  assert.equal(resolveLiquidGlassMaterial('paper', undefined, 'birthday:42:2026'), 'paper');
  assert.equal(resolveLiquidGlassMaterial('christmas', 'birthday:42:2026', null), 'christmas');
});
test('Christmas covers personal backgrounds unless explicitly switched off',()=>{
  for(const saved of [undefined,null,{}, {christmasBackgroundOverride:true}, {christmasBackgroundOverride:'false'}])assert.equal(christmasBackgroundOverride(saved),true);
  assert.equal(christmasBackgroundOverride({christmasBackgroundOverride:false}),false);
});
test('Christmas unlocks at Beijing midnight on November 26 and expires January 1',()=>{
  const available=(date:string)=>availablePersonalThemes(at(date),false).some(theme=>theme.theme==='christmas-2026');
  assert.equal(available('2026-11-25T23:59:59'),false);
  assert.equal(available('2026-11-26T00:00:00'),true);
  assert.equal(available('2026-12-31T23:59:59'),true);
  assert.equal(available('2027-01-01T00:00:00'),false);
});
test('Liquid Glass is the default after loading an account without a saved choice',()=>{
  for(const date of ['2026-12-01T12:00:00','2027-01-01T00:00:00']) {
    const available=availablePersonalThemes(at(date),true,'birthday',{id:42,theme:'christmas-2026'});
    assert.equal(available[0].theme,'liquid-glass');
    assert.equal(selectedPersonalTheme(available,null),'liquid-glass');
  }
});
test('the saved Classic choice survives new unlocks and seasonal boundaries',()=>{
  const holiday=availablePersonalThemes(at('2026-12-01T12:00:00'),false);
  const saved={period:'default|christmas:2026',theme:'default'};
  assert.equal(personalThemePeriod(holiday),saved.period);
  assert.equal(selectedPersonalTheme(holiday,saved),'default');
  const birthday=availablePersonalThemes(at('2026-12-01T12:00:00'),true,'2026-birthday');
  assert.equal(selectedPersonalTheme(birthday,saved),'default');
  assert.equal(selectedPersonalTheme(availablePersonalThemes(at('2027-12-01T12:00:00'),false),saved),'default');
});
test('unlock identities distinguish celebrations and Christmas years for discovery',()=>{
  const now=at('2026-12-01T12:00:00');
  assert.deepEqual(availablePersonalThemes(now,true,'occasion-1').map(x=>x.token),['liquid-glass','default','christmas:2026','birthday:occasion-1']);
  assert.deepEqual(availablePersonalThemes(at('2027-01-01T00:00:00'),false).map(x=>x.token),['liquid-glass','default']);
});

test('Liquid Glass remains selected across seasonal, birthday and space availability changes',()=>{
  const saved={period:'default|christmas:2026',theme:'liquid-glass'};
  assert.equal(selectedPersonalTheme(availablePersonalThemes(at('2027-01-01T00:00:00'),false),saved),'liquid-glass');
  assert.equal(selectedPersonalTheme(availablePersonalThemes(at('2027-01-01T12:00:00'),true,'birthday',{id:42,theme:'christmas-2026'}),saved),'liquid-glass');
});

test('an unresolved account preference never activates a seasonal theme', () => {
  const unlocks = availablePersonalThemes(at('2026-12-03T12:00:00'), false, null, {id:42, theme:'christmas-2026'});
  assert.equal(selectedPersonalTheme(unlocks, undefined), 'default');
  assert.equal(selectedPersonalTheme(unlocks, {theme:'liquid-glass'}), 'liquid-glass');
  assert.equal(selectedPersonalTheme(unlocks, null), 'liquid-glass');
});

test('an enabled space Christmas theme unlocks immediately outside seasonal dates',()=>{
  const now=at('2026-11-20T12:00:00');
  const enabled=availablePersonalThemes(now,false,null,{id:42,theme:'christmas-2026'});
  assert.deepEqual(enabled.map(x=>x.token),['liquid-glass','default','christmas:space:42']);
  assert.equal(selectedPersonalTheme(enabled,null),'liquid-glass');
  assert.equal(selectedPersonalTheme(enabled,{period:personalThemePeriod(enabled),theme:'christmas-2026'}),'christmas-2026');
});

test('a seasonal selection stays active through other unlocks and expires with its own unlock',()=>{
  const now=at('2026-11-20T12:00:00');
  const enabled=availablePersonalThemes(now,false,null,{id:42,theme:'christmas-2026'});
  const saved={period:personalThemePeriod(enabled),theme:'christmas-2026'};
  assert.equal(selectedPersonalTheme(availablePersonalThemes(now,true,'birthday', {id:42,theme:'christmas-2026'}),saved),'christmas-2026');
  assert.equal(selectedPersonalTheme(availablePersonalThemes(now,false,null,{id:42,theme:'default'}),saved),'liquid-glass');
  assert.equal(selectedPersonalTheme(availablePersonalThemes(now,false,null,{id:43,theme:'default'}),saved),'liquid-glass');
  const seasonal=availablePersonalThemes(at('2026-12-01T12:00:00'),false,null,{id:42,theme:'christmas-2026'});
  assert.equal(seasonal.filter(x=>x.theme==='christmas-2026').length,1);
});
