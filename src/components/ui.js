/** Shared pieces of interface: text, buttons, fields, chips, icons and pictures. */
import { Fragment, memo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from './nav';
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
// An M with a bite taken out.
/** The bitten M is the first letter of the name. Never put the M beside the whole name. The other letters are Familjen Grotesk Bold. */
const LOGO = '<svg viewBox="202 240 3575 540"><mask id="m1" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><path d="M0 0H1024V1024H0Z" fill="#fff"/><circle cx="712" cy="232" r="66" fill="#000"/><circle cx="800" cy="290" r="72" fill="#000"/><circle cx="838" cy="392" r="62" fill="#000"/></mask><path mask="url(#m1)" d="M202 772V252H372L512 486L652 252H822V772H664V520L562 690H462L360 520V772Z" fill="#1D3F6E"/><path d="M1027.3 781.9Q961.1 781.9 927.3 740.2Q893.5 698.5 893.5 627V374.6H1000.8V609.1Q1000.8 649.5 1015.4 672Q1029.9 694.5 1062.4 694.5Q1101.5 694.5 1122.7 664Q1143.8 633.6 1143.8 589.2V374.6H1251.1V772H1154.4V712.4H1138.6Q1128.6 742.2 1102.1 762.1Q1075.6 781.9 1027.3 781.9ZM1322 772V374.6H1421.4V434.2H1437.3Q1449.2 404.4 1474 384.6Q1498.9 364.7 1547.2 364.7Q1613.5 364.7 1646.6 406.4Q1679.7 448.1 1679.7 519.7V772H1572.4V537.5Q1572.4 496.5 1557.8 474.3Q1543.2 452.1 1510.1 452.1Q1471.7 452.1 1450.5 482.2Q1429.3 512.4 1429.3 557.4V772ZM1907.5 781.9Q1815.5 781.9 1767.1 725.6Q1718.8 669.3 1718.8 573.3Q1718.8 472 1770.1 418.3Q1821.4 364.7 1908.9 364.7Q1987.7 364.7 2032.7 406.4Q2077.8 448.1 2086.4 520.3H1980.4Q1975.8 481.3 1957.2 460.7Q1938.7 440.2 1909.5 440.2Q1871.1 440.2 1850.6 474.6Q1830.1 509.1 1830.1 573.3Q1830.1 637.6 1850.3 672Q1870.5 706.4 1908.9 706.4Q1938.7 706.4 1957.2 685.6Q1975.8 664.7 1980.4 626.3H2086.4Q2077.1 697.2 2031.7 739.5Q1986.4 781.9 1907.5 781.9ZM2128.8 772V242.2H2236.1V422.3H2252Q2265.2 397.1 2288.7 380.9Q2312.2 364.7 2354 364.7Q2420.2 364.7 2453.3 406.4Q2486.4 448.1 2486.4 519.7V772H2379.1V537.5Q2379.1 496.5 2364.6 474.3Q2350 452.1 2316.9 452.1Q2278.5 452.1 2257.3 482.2Q2236.1 512.4 2236.1 557.4V772ZM2584.5 772Q2565.9 750.8 2558.3 724Q2550.7 697.2 2550.7 653.4V242.2H2658V642.2Q2658 692.5 2669.3 720.7Q2680.5 748.8 2699.1 768V772ZM2902.4 781.9Q2803.7 781.9 2755.1 725.3Q2706.4 668.7 2706.4 573.3Q2706.4 477.9 2755.1 421.3Q2803.7 364.7 2902.4 364.7Q3001.1 364.7 3049.8 421.3Q3098.5 477.9 3098.5 573.3Q3098.5 668.7 3049.8 725.3Q3001.1 781.9 2902.4 781.9ZM2902.4 710.4Q2946.1 710.4 2966.7 676Q2987.2 641.5 2987.2 572.6Q2987.2 504.4 2966.7 470.3Q2946.1 436.2 2902.4 436.2Q2858.7 436.2 2838.2 470.3Q2817.6 504.4 2817.6 572.6Q2817.6 641.5 2838.2 676Q2858.7 710.4 2902.4 710.4ZM3141.5 772V374.6H3239.6V447.5H3255.5Q3259.4 427.6 3270.4 410.1Q3281.3 392.5 3303.8 381.6Q3326.3 370.6 3364.1 370.6H3385.3V467.3H3356.1Q3299.8 467.3 3274.3 495.8Q3248.8 524.3 3248.8 581.3V772ZM3593.3 781.9Q3499.2 781.9 3449.9 725.6Q3400.5 669.3 3400.5 572.6Q3400.5 507.7 3422.7 461.4Q3444.9 415 3487.6 389.9Q3530.3 364.7 3591.9 364.7Q3680.7 364.7 3728 418.3Q3775.4 472 3775.4 576V598.5H3505.2Q3508.5 648.8 3531.3 677.6Q3554.2 706.4 3593.3 706.4Q3624.4 706.4 3643.3 687.9Q3662.1 669.3 3668.1 644.8H3770.1Q3764.1 681.3 3743.6 712.4Q3723.1 743.5 3686 762.7Q3648.9 781.9 3593.3 781.9ZM3505.2 530.9H3670.8Q3668.1 485.9 3648.2 461.1Q3628.4 436.2 3591.3 436.2Q3554.9 436.2 3532.7 459.7Q3510.5 483.2 3505.2 530.9Z" fill="#1D3F6E"/></svg>';
export const Logo = ({ height = 27 }) => <View accessible accessibilityRole="image" accessibilityLabel={t('app.name')}><SvgXml xml={LOGO} width={height * 6.620} height={height} /></View>;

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
