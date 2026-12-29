/** The frame of a screen, the bottom sheet and the short messages. */
import { useEffect, useState } from 'react';
import { Animated, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from './nav';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, H2, IconButton, PAD, T } from './ui';
import { t } from '../i18n/index.js';

const avoid = Platform.OS === 'web' ? undefined : 'padding';

export function BackButton({ to = '/', style }) {
  const router = useRouter();
  return <IconButton icon="back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace(to))} style={style} />;
}
/** Keeps scrolled content from showing behind the clock and the camera. Goes after the content, inside a view that fills the screen. */
export function BehindClock() {
  const { top } = useSafeAreaInsets();
  return <View testID="behind-clock" pointerEvents="none" style={[x.clock, { height: top }]} />;
}
/** A scrolling page. `dock` stays at the bottom, above the keyboard. Long lists go in `rows`, [{ key, node }]: only those near the screen are drawn.
 * `picture` is the height of a picture that starts behind the clock; the clock gets its own background once that has scrolled away. */
export function Page({ children, back, right, dock, tab, scrollRef, rows, picture = 0 }) {
  const inset = useSafeAreaInsets(), [past, setPast] = useState(false);
  const onScroll = picture ? (e) => setPast(e.nativeEvent.contentOffset.y > picture - inset.top) : undefined;
  const content = [x.page, { paddingTop: inset.top + PAD, paddingBottom: (tab || dock ? 0 : inset.bottom) + 32 }];
  return (
    <KeyboardAvoidingView behavior={avoid} style={{ flex: 1, backgroundColor: C.enamel }}>
      {rows ? <FlatList data={rows} renderItem={({ item }) => item.node} ListHeaderComponent={<View>{children}</View>} initialNumToRender={6} windowSize={7} keyboardShouldPersistTaps="handled" contentContainerStyle={content} /> : <ScrollView ref={scrollRef} onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" contentContainerStyle={content}>
        {back !== undefined ? <View style={x.top}><BackButton to={back || '/'} style={{ marginLeft: -10 }} />{right}</View> : null}
        {children}
      </ScrollView>}
      {picture && !past ? null : <BehindClock />}
      {dock ? <View style={[x.dock, { paddingBottom: inset.bottom + 12 }]}>{dock}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function Sheet({ title, onClose, children, footer }) {
  const inset = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={avoid} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no" aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,26,46,0.5)' }]} onPress={onClose} />
        <View accessibilityViewIsModal role="dialog" aria-label={title} style={[x.sheet, { marginTop: inset.top + 40 }]}>
          <View style={x.sheetHead}><H2 style={{ flex: 1 }}>{title}</H2><IconButton icon="close" label={t('common.close')} onPress={onClose} /></View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 22 }}>{children}</ScrollView>
          <View style={[x.sheetFoot, { paddingBottom: inset.bottom + 12 }]}>{footer}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

let show = () => {};
/** toast('Saved', { label: 'Undo', run }) */
export const toast = (text, action) => show({ text, action, key: Date.now() });
export function Toasts() {
  const inset = useSafeAreaInsets();
  const [now, setNow] = useState(null);
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => { show = setNow; return () => { show = () => {}; }; }, []);
  useEffect(() => {
    if (!now) return undefined;
    Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: Platform.OS !== 'web' }).start();
    const timer = setTimeout(() => setNow(null), now.action ? 6000 : 3500);
    return () => { clearTimeout(timer); fade.setValue(0); };
  }, [now, fade]);
  if (!now) return null;
  return (
    <Animated.View pointerEvents="box-none" style={[x.toastPlace, { bottom: inset.bottom + 80, opacity: fade }]}>
      <View testID="toast" accessibilityLiveRegion="polite" style={x.toast}>
        <T color={C.white} style={{ flex: 1 }}>{now.text}</T>
        {now.action ? <Pressable accessibilityRole="button" accessibilityLabel={now.action.label} onPress={() => { setNow(null); now.action.run(); }} style={x.toastBtn}><T weight={700} color="#FFD27A">{now.action.label}</T></Pressable> : null}
      </View>
    </Animated.View>
  );
}

const x = StyleSheet.create({
  page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: PAD },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: 14 },
  clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: C.enamel },
  dock: { paddingTop: 12, paddingHorizontal: PAD, backgroundColor: C.enamel, borderTopWidth: 1, borderTopColor: C.line },
  sheet: { flexShrink: 1, width: '100%', maxWidth: 640, alignSelf: 'center', borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: C.enamel, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: PAD, paddingRight: 8, paddingTop: 10, paddingBottom: 6 },
  sheetFoot: { flexDirection: 'row', gap: 10, paddingHorizontal: PAD, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  toastPlace: { position: 'absolute', left: 14, right: 14, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', maxWidth: 604, minHeight: 50, paddingVertical: 6, paddingLeft: 18, paddingRight: 10, borderRadius: 14, backgroundColor: C.ink },
  toastBtn: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
});
