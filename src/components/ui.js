/** Shared pieces of interface: text, buttons, fields, chips, icons and pictures. */
import { Fragment, memo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import paths from './icon-paths.js';
import { recipeArt } from '../lib/art.js';
import { t } from '../i18n/index.js';

export const C = { enamel: '#F1F5F7', white: '#FFFFFF', ink: '#14233A', soft: '#51607A', line: '#CFDAE2', navy: '#1D3F6E', lingon: '#BE1E3C', cloud: '#FCE9BE', wash: '#E2EBF1', field: '#8A9AAE', hint: '#66758C' };
export const PAD = 18;
const FAMILY = { 400: 'FamiljenGrotesk-Regular', 500: 'FamiljenGrotesk-Medium', 600: 'FamiljenGrotesk-SemiBold', 700: 'FamiljenGrotesk-Bold' };
export const font = (weight = 400, size = 17, lines = 1.4) => ({ fontFamily: FAMILY[weight], fontSize: size, lineHeight: Math.round(size * lines) });

export function T({ size = 17, weight = 400, color = C.ink, lines = 1.4, style, ...rest }) {
  return <Text {...rest} style={[font(weight, size, lines), { color }, style]} />;
}
export const H1 = (p) => <T accessibilityRole="header" size={30} weight={700} lines={1.12} {...p} style={[{ letterSpacing: -0.7 }, p.style]} />;
export const H2 = (p) => <T accessibilityRole="header" aria-level={2} size={21} weight={700} lines={1.2} {...p} style={[{ letterSpacing: -0.3 }, p.style]} />;
export const H3 = (p) => <T accessibilityRole="header" aria-level={3} size={16} weight={600} {...p} style={[{ marginTop: 20, marginBottom: 8 }, p.style]} />;
export const Hint = (p) => <T size={15} color={C.soft} {...p} style={[{ marginTop: 8 }, p.style]} />;
export const ErrorText = ({ children }) => (children ? <T accessibilityRole="alert" accessibilityLiveRegion="polite" size={16} weight={500} color={C.lingon} style={{ marginTop: 6 }}>{children}</T> : null);

const iconXml = {};
export function Icon({ name, size = 22, color = C.navy }) {
  iconXml[name] ??= `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  return <SvgXml xml={iconXml[name]} width={size} height={size} color={color} />;
}
// A recipe book with a bite taken out.
const LOGO = '<svg viewBox="0 0 48 48"><mask id="bite" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><path d="M0 0h48v48H0z" fill="#fff"/><circle cx="43" cy="10.5" r="5" fill="#000"/><circle cx="37" cy="7.5" r="4.2" fill="#000"/><circle cx="44.5" cy="17.5" r="3.8" fill="#000"/></mask><g fill="#BE1E3C" mask="url(#bite)"><path d="M22.6 13.2C18.4 9.6 12 8.4 5 9.2V36.4c7-.8 13.4.4 17.6 4z"/><path d="M25.4 13.2C29.6 9.6 36 8.4 43 9.2V36.4c-7-.8-13.4.4-17.6 4z"/></g></svg>';
export const Logo = ({ size = 30 }) => <SvgXml xml={LOGO} width={size} height={size} />;

const pressed = (base, down = { opacity: 0.6 }) => ({ pressed: p }) => [base, p && down];

export function Button({ title, icon, kind = 'plain', small, wide, busy, disabled, style, onPress, ...rest }) {
  const color = kind === 'primary' ? C.white : kind === 'danger' || kind === 'saved' ? C.lingon : C.navy;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: Boolean(disabled || busy) }} disabled={disabled || busy} onPress={onPress} {...rest}
      style={({ pressed: p }) => [s.btn, small && s.small, wide && { alignSelf: 'stretch' }, kind === 'primary' && { backgroundColor: C.navy }, kind === 'quiet' && { borderColor: 'transparent', backgroundColor: 'transparent' }, (kind === 'danger' || kind === 'saved') && { borderColor: C.lingon }, p && { opacity: 0.7 }, (disabled || busy) && { opacity: 0.55 }, style]}>
      {busy ? <ActivityIndicator color={color} size="small" /> : icon ? <Icon name={icon} size={small ? 19 : 22} color={color} /> : null}
      <T size={small ? 16 : 17} weight={600} color={color} lines={1.2} style={{ textAlign: 'center', flexShrink: 1 }}>{title}</T>
    </Pressable>
  );
}
export function IconButton({ icon, label, onPress, disabled, color = C.navy, style }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: Boolean(disabled) }} disabled={disabled} onPress={onPress} style={({ pressed: p }) => [s.iconBtn, p && { backgroundColor: C.wash }, disabled && { opacity: 0.35 }, style]}>
      <Icon name={icon} color={color} />
    </Pressable>
  );
}
export const Notice = ({ children, style }) => <View style={[s.notice, style]}>{typeof children === 'string' ? <T size={16}>{children}</T> : children}</View>;
export const Badge = ({ children, dark, style }) => <View style={[s.badge, dark && { backgroundColor: C.ink }, style]}><T size={13} weight={600} color={dark ? C.white : C.navy}>{children}</T></View>;

export function Field({ label, error, hint, style, inputStyle, inputRef, ...input }) {
  return (
    <View style={[{ marginTop: 14 }, style]}>
      {label ? <T size={16} weight={600} style={{ marginBottom: 5 }}>{label}</T> : null}
      <TextInput ref={inputRef} accessibilityLabel={label} placeholderTextColor={C.hint} selectionColor={C.navy} {...input} style={[s.input, font(400, 17, 1.3), input.multiline && { minHeight: 76, textAlignVertical: 'top' }, error && { borderColor: C.lingon }, inputStyle]} />
      <ErrorText>{error}</ErrorText>
      {hint ? <Hint>{hint}</Hint> : null}
    </View>
  );
}

/** Toggle chips. `selected` is a list when `multi`, otherwise one value. */
export function Choices({ options, selected, onChange, multi, label, style }) {
  const on = (v) => (multi ? selected.includes(v) : selected === v);
  const pick = (v) => onChange(multi ? (on(v) ? selected.filter((x) => x !== v) : [...selected, v]) : v);
  return (
    <View accessibilityLabel={label} style={[s.wrap, style]}>
      {options.map(([v, text]) => (
        <Pressable key={String(v)} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityLabel={text} accessibilityState={{ checked: on(v) }} aria-checked={on(v)} onPress={() => pick(v)} style={pressed([s.choice, on(v) && s.choiceOn])}>
          <T size={16} weight={500} color={on(v) ? C.white : C.ink}>{text}</T>
        </Pressable>
      ))}
    </View>
  );
}
export function Segment({ options, value, onChange, label, full }) {
  return (
    <View accessibilityLabel={label} style={[s.segment, full && { alignSelf: 'stretch', marginTop: 12 }]}>
      {options.map(([v, text]) => (
        <Pressable key={v} accessibilityRole="button" accessibilityLabel={text} accessibilityState={{ selected: v === value }} aria-pressed={v === value} onPress={() => onChange(v)} style={[s.segmentBtn, full && { flex: 1 }, v === value && s.segmentOn]}>
          <T size={16} weight={600} color={v === value ? C.navy : C.soft}>{text}</T>
        </Pressable>
      ))}
    </View>
  );
}
export const Chip = ({ label, onRemove }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={t('discover.remove', { label })} onPress={onRemove} style={pressed(s.chip)}>
    <T size={15} weight={600} style={{ flexShrink: 1 }}>{label}</T><Icon name="close" size={16} color={C.ink} />
  </Pressable>
);

export const Empty = ({ title, hint, children }) => (
  <View style={s.empty}><H2 style={{ textAlign: 'center' }}>{title}</H2>{hint ? <T color={C.soft} style={{ textAlign: 'center', marginTop: 8, marginBottom: 18, maxWidth: 300 }}>{hint}</T> : null}{children}</View>
);

export function RecipeBadge({ r, style }) {
  const shared = r.id.startsWith('lib-') && /^(youtube|tiktok|instagram)$/.test(r.source.platform);
  if (shared) return <Badge style={style}>{t(`platform.${r.source.platform}`)}</Badge>;
  return r.source.type === 'sample' ? <Badge style={style}>{t('badge.sample')}</Badge> : null;
}
export const RecipeCard = memo(function RecipeCard({ r, reason }) {
  const router = useRouter(), n = r.nutrition;
  const meta = [n.calories != null && t('n.kcal', { n: n.calories }), r.timeMinutes && t('n.min', { n: r.timeMinutes })].filter(Boolean).join(' · ');
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={r.title} testID="card" onPress={() => router.push(`/recipe/${r.id}`)} style={({ pressed: p }) => [{ flex: 1 }, p && { opacity: 0.8 }]}>
      <View style={s.art}><SvgXml xml={recipeArt(r)} width="100%" height="100%" /><RecipeBadge r={r} style={{ position: 'absolute', left: 8, top: 8 }} /></View>
      <T weight={700} lines={1.2} numberOfLines={4}>{r.title}</T>
      {r.creator.name ? <T size={14} color={C.soft} style={{ marginTop: 3 }}>{r.creator.name}</T> : null}
      {n.protein != null ? <T weight={700} color={C.lingon} style={{ marginTop: 4 }}>{t('n.protein', { n: n.protein })}</T> : null}
      {meta ? <T size={14} color={C.soft}>{meta}</T> : null}
      {reason ? <T size={15} lines={1.3} style={{ marginTop: 6 }}>{reason}</T> : null}
    </Pressable>
  );
});
/** Two cards side by side: as rows for a long Page, or all at once with Grid for a short list. */
export const gridRows = (items, group = '') => items.flatMap((_, i) => (i % 2 ? [] : [items.slice(i, i + 2)]))
  .map((row) => ({ key: `${group}/${row[0].r.id}`, node: <View style={s.pair}>{row.map((x) => <RecipeCard key={x.r.id} {...x} />)}{row.length === 1 ? <View style={{ flex: 1 }} /> : null}</View> }));
export const Grid = ({ items }) => gridRows(items).map(({ key, node }) => <Fragment key={key}>{node}</Fragment>);

/** A field that opens a list of choices. */
export function Select({ label, value, options, onChange, compact, style }) {
  const [open, setOpen] = useState(false);
  const inset = useSafeAreaInsets();
  const text = options.find(([v]) => v === value)?.[1] ?? '';
  return (
    <View style={style}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${text}`} onPress={() => setOpen(true)} style={pressed(compact ? s.selectCompact : [s.input, s.select])}>
        <T weight={compact ? 600 : 400} color={compact ? C.navy : C.ink} numberOfLines={1} style={{ flexShrink: 1 }}>{text}</T><Icon name="down" size={18} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityLabel={t('common.close')} style={s.shade} onPress={() => setOpen(false)}>
          <Pressable style={[s.menu, { marginTop: inset.top + 20, marginBottom: inset.bottom + 20 }]}>
            <T size={16} weight={600} color={C.soft} style={{ paddingHorizontal: 18, paddingVertical: 10 }}>{label}</T>
            <ScrollView style={{ flexGrow: 0 }}>
              {options.map(([v, x]) => (
                <Pressable key={v} accessibilityRole="menuitem" accessibilityLabel={x} aria-label={x} onPress={() => { setOpen(false); onChange(v); }} style={pressed(s.option, { backgroundColor: C.wash })}>
                  <T weight={v === value ? 700 : 400} color={v === value ? C.navy : C.ink} style={{ flex: 1 }}>{x}</T>{v === value ? <Icon name="check" size={18} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, paddingHorizontal: 18, paddingVertical: 8, borderWidth: 1.5, borderColor: C.navy, borderRadius: 24, backgroundColor: C.white },
  small: { minHeight: 44, paddingHorizontal: 15 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  notice: { marginTop: 14, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.cloud },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 2, borderRadius: 11, backgroundColor: C.white },
  input: { minHeight: 48, paddingVertical: 10, paddingHorizontal: 13, borderWidth: 1.5, borderColor: C.field, borderRadius: 10, backgroundColor: C.white, color: C.ink },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  selectCompact: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderWidth: 1.5, borderColor: C.line, borderRadius: 22, backgroundColor: C.white },
  choiceOn: { backgroundColor: C.navy, borderColor: C.navy },
  segment: { flexDirection: 'row', alignSelf: 'flex-start', padding: 3, borderRadius: 25, backgroundColor: C.wash },
  segmentBtn: { minHeight: 44, paddingHorizontal: 15, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  segmentOn: { backgroundColor: C.white, borderColor: C.navy },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 40, maxWidth: '100%', paddingLeft: 14, paddingRight: 10, borderRadius: 20, backgroundColor: C.cloud },
  empty: { alignItems: 'center', paddingVertical: 44, paddingHorizontal: 12 },
  art: { aspectRatio: 1, borderRadius: 14, overflow: 'hidden', marginBottom: 9, backgroundColor: C.wash },
  pair: { flexDirection: 'row', gap: 14, marginBottom: 24 },
  shade: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(12,26,46,0.5)' },
  menu: { flexShrink: 1, alignSelf: 'center', width: '100%', maxWidth: 420, paddingVertical: 8, borderRadius: 18, backgroundColor: C.white, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 18 },
});
