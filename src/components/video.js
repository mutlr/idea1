import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { playerHeight } from '../lib/video.js';
import { t } from '../i18n/index.js';
import { Button, C, Icon, T } from './ui';
import { toast } from './screen';
import { VideoPlayer } from './video-player';

/** The recipe's video. Free for everyone: YouTube doesn't allow charging for its player. Nothing loads from YouTube before the tap. */
export function Video({ video, title }) {
  const [playing, setPlaying] = useState(false), [failed, setFailed] = useState(false), [width, setWidth] = useState(0);
  const watch = t('video.watch', { platform: t(`platform.${video.platform}`) });
  const out = <Button wide icon="open" title={watch} onPress={() => Linking.openURL(video.url).catch(() => toast(t('cloud.err.failed')))} style={{ marginTop: 10 }} />;
  if (!video.embed) return out;
  return (
    <View testID="video" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ marginTop: 16 }}>
      {playing && !failed && width ? <VideoPlayer src={video.embed} title={title} height={playerHeight(width, video.tall)} onFail={() => setFailed(true)} />
        : failed ? <T color={C.soft}>{t('video.failed')}</T>
          : <Pressable accessibilityRole="button" accessibilityLabel={t('video.play')} onPress={() => setPlaying(true)} style={({ pressed }) => [x.play, pressed && { opacity: 0.7 }]}>
            <View style={x.disc}><Icon name="play" size={26} color={C.white} /></View><View style={{ flex: 1 }}><T weight={700} color={C.navy}>{t('video.play')}</T><T size={14} color={C.soft}>{t('video.playHint')}</T></View>
          </Pressable>}
      {playing ? out : null}
    </View>
  );
}
const x = StyleSheet.create({
  play: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 88, padding: 16, borderRadius: 14, backgroundColor: C.wash },
  disc: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.navy },
});
