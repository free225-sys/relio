import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { checkSupabaseHealth, supabaseProjectRef, type SupabaseHealth } from '@/lib/supabase';
import { colors, radius, spacing } from '@/theme/tokens';

type Display = { icon: IconName; color: string; tint: string; text: string };

function describe(health: SupabaseHealth | null): Display {
  if (!health) return { icon: 'sync', color: colors.textSecondary, tint: colors.chip, text: 'Vérification de Supabase…' };
  switch (health.state) {
    case 'joignable':
      return { icon: 'check-circle', color: colors.positive, tint: colors.positiveTint, text: 'Supabase est branché et répond.' };
    case 'refuse':
      return { icon: 'error', color: colors.danger, tint: colors.dangerTint, text: `Supabase refuse la clé (HTTP ${health.status}).` };
    case 'injoignable':
      return { icon: 'wifi-off', color: colors.info, tint: colors.infoTint, text: 'Supabase est injoignable : vérifiez la connexion internet.' };
    case 'non_configure':
      return { icon: 'settings', color: colors.warningText, tint: colors.warningTint, text: 'Supabase n’est pas configuré (fichier .env).' };
  }
}

/** Contrôle de branchement affiché pendant le développement, sur l'écran de démarrage. */
export function SupabaseStatus() {
  const [health, setHealth] = useState<SupabaseHealth | null>(null);

  useEffect(() => {
    let active = true;
    checkSupabaseHealth().then((result) => {
      if (active) setHealth(result);
    });
    return () => {
      active = false;
    };
  }, []);

  const d = describe(health);
  return (
    <View style={[styles.box, { backgroundColor: d.tint }]} accessibilityLiveRegion="polite">
      <Icon name={d.icon} size={18} color={d.color} />
      <View style={styles.texts}>
        <AppText variant="label" color={colors.text}>
          {d.text}
        </AppText>
        {supabaseProjectRef && (
          <AppText variant="caption" color={colors.textSecondary}>
            Projet {supabaseProjectRef}
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', borderRadius: radius.md, padding: spacing.md },
  texts: { flex: 1, gap: 2 },
});
