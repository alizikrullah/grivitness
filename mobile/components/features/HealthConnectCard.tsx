import { ArrowsClockwiseIcon, WatchIcon } from 'phosphor-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, IconCircle, Text } from '@/components/ui';
import { colors, metricColors } from '@/constants/colors';
import { spacing } from '@/constants/theme';
import { bukaPengaturan } from '@/lib/health-connect';
import { useHealthConnectStore } from '@/stores/health-connect.store';
import { timeWIB } from '@/utils/date';

/**
 * Sambungan jam tangan lewat Health Connect, di halaman Profil.
 *
 * Langkah, kalori aktif jam, dan olahraga masuk sendiri setiap app dibuka.
 * Keterangan cuma muncul kalau ada yang perlu dilakukan: belum tersambung,
 * Health Connect tidak ada, atau sinkron gagal.
 */
export const HealthConnectCard = () => {
  const status = useHealthConnectStore((s) => s.status);
  const syncing = useHealthConnectStore((s) => s.syncing);
  const lastSync = useHealthConnectStore((s) => s.lastSync);
  const error = useHealthConnectStore((s) => s.error);
  const periksa = useHealthConnectStore((s) => s.periksa);
  const sambungkan = useHealthConnectStore((s) => s.sambungkan);
  const sinkron = useHealthConnectStore((s) => s.sinkron);

  useEffect(() => {
    void periksa();
  }, [periksa]);

  const tersambung = status === 'tersambung';

  return (
    <Card padding="md">
      <View style={styles.row}>
        <IconCircle size={40}>
          <WatchIcon size={18} color={metricColors.device} weight="duotone" />
        </IconCircle>

        <View style={styles.text}>
          <Text variant="label">Health Connect</Text>
          <Text variant="caption" tone={tersambung ? 'secondary' : 'warning'}>
            {status === 'memeriksa'
              ? 'Memeriksa Health Connect'
              : status === 'tidak-ada'
                ? 'Health Connect tidak tersedia di HP ini'
                : !tersambung
                  ? 'Belum tersambung'
                  : syncing
                    ? 'Menyinkronkan'
                    : lastSync
                      ? 'Sinkron terakhir ' + timeWIB(lastSync)
                      : 'Tersambung lewat Health Connect'}
          </Text>
        </View>

        {tersambung ? (
          <IconCircle size={40} onPress={() => void sinkron({ paksa: true })}>
            <ArrowsClockwiseIcon size={18} color={colors.textPrimary} weight="bold" />
          </IconCircle>
        ) : null}
      </View>

      {status === 'perlu-izin' ? (
        <View style={styles.aksi}>
          <Text variant="caption" tone="secondary">
            Langkah, kalori aktif, dan olahraga dari jam masuk sendiri setiap app dibuka. Data jam
            dibaca dari Health Sync; tidur tetap kamu catat sendiri.
          </Text>
          <Button label="Sambungkan" onPress={() => void sambungkan()} size="sm" />
        </View>
      ) : null}

      {error ? (
        <View style={styles.aksi}>
          <Text variant="caption" tone="warning">
            {error}
          </Text>
          {tersambung ? (
            <Button
              label="Buka pengaturan Health Connect"
              onPress={bukaPengaturan}
              variant="secondary"
              size="sm"
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xs },
  aksi: { marginTop: spacing.md, gap: spacing.sm },
});
