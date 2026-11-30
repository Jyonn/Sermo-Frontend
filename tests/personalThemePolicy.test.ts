import assert from 'node:assert/strict';
import test from 'node:test';
import {availablePersonalThemes,selectedPersonalTheme,personalThemePeriod,christmasBackgroundOverride,resolveLiquidGlassMaterial} from '../src/lib/personalThemePolicy.ts';
const at=(date:string)=>Date.parse(date+'+08:00');
const auto=(date:string,birthday=false)=>selectedPersonalTheme(availablePersonalThemes(at(date),birthday),null);
test('Liquid Glass uses terrazzo for missing, unsupported and retired material preferences',()=>{
  for(const saved of [undefined,null,'glaze','weave','terrazzo']) assert.equal(resolveLiquidGlassMaterial(saved),'terrazzo');
  assert.equal(resolveLiquidGlassMaterial('paper'),'paper');
  assert.equal(resolveLiquidGlassMaterial('ink'),'ink');
});
test('Christmas covers personal backgrounds unless explicitly switched off',()=>{
  for(const saved of [undefined,null,{}, {christmasBackgroundOverride:true}, {christmasBackgroundOverride:'false'}])assert.equal(christmasBackgroundOverride(saved),true);
  assert.equal(christmasBackgroundOverride({christmasBackgroundOverride:false}),false);
});
test('Christmas unlocks at Beijing midnight on November 26 and expires January 1',()=>{
  assert.equal(auto('2026-11-25T23:59:59'),'default');
  assert.equal(auto('2026-11-26T00:00:00'),'christmas-2026');
  assert.equal(auto('2026-12-31T23:59:59'),'christmas-2026');
  assert.equal(auto('2027-01-01T00:00:00'),'default');
});
test('birthday takes priority, then falls back to Christmas or default',()=>{
  assert.equal(auto('2026-12-01T12:00:00',true),'birthday-botanical');
  assert.equal(auto('2026-12-02T00:00:00'),'christmas-2026');
  assert.equal(auto('2026-07-01T12:00:00',true),'birthday-botanical');
  assert.equal(auto('2026-07-02T00:00:00'),'default');
});
test('manual choices survive reopening within the period; new unlocks switch automatically',()=>{
  const holiday=availablePersonalThemes(at('2026-12-01T12:00:00'),false);
  const saved={period:'default|christmas:2026',theme:'default'};
  assert.equal(personalThemePeriod(holiday),saved.period);
  assert.equal(selectedPersonalTheme(holiday,saved),'default');
  const birthday=availablePersonalThemes(at('2026-12-01T12:00:00'),true,'2026-birthday');
  assert.equal(selectedPersonalTheme(birthday,saved),'birthday-botanical');
  assert.equal(selectedPersonalTheme(availablePersonalThemes(at('2027-12-01T12:00:00'),false),saved),'christmas-2026');
  assert.equal(selectedPersonalTheme(holiday,{period:saved.period,theme:'birthday-botanical'}),'christmas-2026');
});
test('unlock identities distinguish celebrations and Christmas years for discovery',()=>{
  const now=at('2026-12-01T12:00:00');
  assert.deepEqual(availablePersonalThemes(now,true,'occasion-1').map(x=>x.token),['default','liquid-glass','christmas:2026','birthday:occasion-1']);
  assert.deepEqual(availablePersonalThemes(at('2027-01-01T00:00:00'),false).map(x=>x.token),['default','liquid-glass']);
});

test('Liquid Glass remains selected across seasonal, birthday and space availability changes',()=>{
  const saved={period:'default|christmas:2026',theme:'liquid-glass'};
  assert.equal(selectedPersonalTheme(availablePersonalThemes(at('2027-01-01T00:00:00'),false),saved),'liquid-glass');
  assert.equal(selectedPersonalTheme(availablePersonalThemes(at('2027-01-01T12:00:00'),true,'birthday',{id:42,theme:'christmas-2026'}),saved),'liquid-glass');
});

test('an enabled space Christmas theme unlocks immediately outside seasonal dates',()=>{
  const now=at('2026-11-20T12:00:00');
  const before=availablePersonalThemes(now,false);
  const saved={period:personalThemePeriod(before),theme:'default'};
  const enabled=availablePersonalThemes(now,false,null,{id:42,theme:'christmas-2026'});
  assert.equal(selectedPersonalTheme(enabled,saved),'christmas-2026');
  assert.deepEqual(enabled.map(x=>x.token),['default','liquid-glass','christmas:space:42']);
  assert.equal(selectedPersonalTheme(availablePersonalThemes(at('2027-01-01T12:00:00'),false,null,{id:42,theme:'christmas-2026'}),null),'christmas-2026');
});

test('space theme changes retain birthday priority and remove revoked unlocks',()=>{
  const now=at('2026-11-20T12:00:00');
  const enabled=availablePersonalThemes(now,false,null,{id:42,theme:'christmas-2026'});
  const saved={period:personalThemePeriod(enabled),theme:'christmas-2026'};
  assert.equal(selectedPersonalTheme(availablePersonalThemes(now,true,'birthday', {id:42,theme:'christmas-2026'}),saved),'birthday-botanical');
  assert.equal(selectedPersonalTheme(availablePersonalThemes(now,false,null,{id:42,theme:'default'}),saved),'default');
  assert.equal(selectedPersonalTheme(availablePersonalThemes(now,false,null,{id:43,theme:'default'}),saved),'default');
  const seasonal=availablePersonalThemes(at('2026-12-01T12:00:00'),false,null,{id:42,theme:'christmas-2026'});
  assert.equal(seasonal.filter(x=>x.theme==='christmas-2026').length,1);
});
