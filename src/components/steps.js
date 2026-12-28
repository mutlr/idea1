/** The steps of a recipe. A tap ticks one off, and the screen stays on while cooking. */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { convertTemperatures } from '../lib/units.js';
import { t } from '../i18n/index.js';
import { C, Icon, T } from './ui';

const AWAKE_MS = 60 * 60 * 1000; // counted from the last tick, so a forgotten phone still goes dark

export function Steps({ steps, system }) {
  const [done, setDone] = useState([]);
  useEffect(() => {
    if (!steps.length) return undefined;
    activateKeepAwakeAsync('cooking').catch(() => {}); // a browser may refuse
    const off = () => deactivateKeepAwake('cooking').catch(() => {}), timer = setTimeout(off, AWAKE_MS);
    return () => { clearTimeout(timer); off(); };
  }, [steps.length, done]);
  if (!steps.length) return <T>{t('recipe.noSteps')}</T>;
  return (
    <>
      <T size={15} color={C.soft} style={{ marginBottom: 6 }}>{t('recipe.stepsHint')}</T>
      {steps.map((step, i) => {
        const on = done.includes(i);
        return (
          <Pressable key={i} testID="step" accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${i + 1}. ${convertTemperatures(step, system)}`} onPress={() => setDone(on ? done.filter((n) => n !== i) : [...done, i])} style={x.step}>
            <View style={[x.num, on && { backgroundColor: C.navy }]}>{on ? <Icon name="check" size={17} color={C.white} /> : <T size={15} weight={700} color={C.navy} lines={1.3}>{i + 1}</T>}</View>
            <T style={{ flex: 1 }} color={on ? C.soft : C.ink}>{convertTemperatures(step, system)}</T>
          </Pressable>
        );
      })}
    </>
  );
}
const x = StyleSheet.create({
  step: { flexDirection: 'row', gap: 14, paddingVertical: 9, minHeight: 44 },
  num: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: C.navy, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
});
