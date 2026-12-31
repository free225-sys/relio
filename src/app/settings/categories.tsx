import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Banner, TextField } from '@/components/form';
import { Icon } from '@/components/Icon';
import { Card, Page } from '@/components/page';
import { createCategory, deleteCategory, listAllCategories, updateCategory } from '@/data/categories';
import { useData, useQuery } from '@/data/DataProvider';
import type { Category, CategoryKind } from '@/data/model';
import { DomainError } from '@/data/repo';
import { CATEGORY_ICON_KEYS, categoryStyle } from '@/theme/categories';
import { Reveal } from '@/components/Reveal';
import { colors } from '@/theme/tokens';

type Editing = { id: string | null; name: string; iconKey: string } | null;

export default function CategoriesScreen() {
  const { db, userId, newId, changed } = useData();
  const { data: all } = useQuery((d) => listAllCategories(d));
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [editing, setEditing] = useState<Editing>(null);
  const [error, setError] = useState<string | null>(null);

  const switchKind = (k: CategoryKind) => {
    setKind(k);
    setEditing(null);
  };

  const list = (all ?? []).filter((c) => c.category_kind === kind);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      changed();
      return true;
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Action impossible.');
      return false;
    }
  };

  const save = async () => {
    if (!db || !userId || !editing) return;
    const ok = await run(() =>
      editing.id
        ? updateCategory(db, editing.id, { name: editing.name, iconKey: editing.iconKey }, newId)
        : createCategory(db, userId, { name: editing.name, kind, iconKey: editing.iconKey }, newId),
    );
    if (ok) setEditing(null);
  };

  const actions = (c: Category & { uses: number }) => {
    if (!db) return;
    Alert.alert(c.name, c.uses > 0 ? `Utilisée dans ${c.uses} transaction${c.uses > 1 ? 's' : ''}.` : 'Jamais utilisée.', [
      { text: 'Modifier', onPress: () => setEditing({ id: c.id, name: c.name, iconKey: c.icon_key }) },
      c.is_archived
        ? { text: 'Réactiver', onPress: () => run(() => updateCategory(db, c.id, { archived: false }, newId)) }
        : { text: 'Archiver', onPress: () => run(() => updateCategory(db, c.id, { archived: true }, newId)) },
      ...(c.uses === 0 ? [{ text: 'Supprimer', style: 'destructive' as const, onPress: () => run(() => deleteCategory(db, c.id, newId)) }] : []),
      { text: 'Annuler', style: 'cancel' as const },
    ]);
  };

  return (
    <Page title="Catégories">
      <View style={styles.chips}>
        <Chip label="Dépenses" on={kind === 'expense'} onPress={() => switchKind('expense')} />
        <Chip label="Revenus" on={kind === 'income'} onPress={() => switchKind('income')} />
      </View>
      {error && <Banner tone="error" text={error} />}

      {editing ? (
        <Reveal key={editing.id ?? 'nouvelle'}>
          <Card style={styles.form}>
            <AppText variant="heading">{editing.id ? 'Modifier la catégorie' : kind === 'expense' ? 'Nouvelle catégorie de dépense' : 'Nouvelle catégorie de revenu'}</AppText>
            <TextField label="Nom" icon="label" value={editing.name} onChangeText={(name) => setEditing({ ...editing, name })} maxLength={40} autoFocus />
            <View style={styles.icons}>
              {CATEGORY_ICON_KEYS.map((k) => {
                const s = categoryStyle(k);
                const on = editing.iconKey === k;
                return (
                  <Pressable
                    key={k}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`Icône ${k}`}
                    onPress={() => setEditing({ ...editing, iconKey: k })}
                    style={[styles.iconCell, { backgroundColor: on ? s.color : s.tint }]}>
                    <Icon name={s.icon} size={19} color={on ? colors.textOnPrimary : s.color} />
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.row}>
              <Button label="Annuler" variant="secondary" style={styles.flex} onPress={() => setEditing(null)} />
              <Button label="Enregistrer" style={styles.flex} disabled={!editing.name.trim()} onPress={save} />
            </View>
          </Card>
        </Reveal>
      ) : (
        <Button
          label={kind === 'expense' ? 'Ajouter une catégorie de dépense' : 'Ajouter une catégorie de revenu'}
          variant="secondary"
          onPress={() => setEditing({ id: null, name: '', iconKey: kind === 'expense' ? 'shopping-bag' : 'store' })}
        />
      )}

      <Card style={styles.list}>
        {list.map((c, i) => {
          const s = categoryStyle(c.icon_key);
          return (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              disabled={!!c.is_system}
              onPress={() => actions(c)}
              style={({ pressed }) => [styles.item, i < list.length - 1 && styles.divider, !!c.is_archived && styles.archived, pressed && { opacity: 0.6 }]}>
              <View style={[styles.itemIcon, { backgroundColor: s.tint }]}>
                <Icon name={s.icon} size={18} color={s.color} />
              </View>
              <AppText variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                {c.name}
              </AppText>
              <AppText variant="caption" color={colors.textSecondary}>
                {c.is_system ? 'Par défaut' : c.is_archived ? 'Archivée' : 'Personnelle'}
              </AppText>
              {!c.is_system && <Icon name="more-vert" size={19} color={colors.textTertiary} />}
            </Pressable>
          );
        })}
      </Card>
      <AppText variant="caption" color={colors.textSecondary}>
        Les catégories par défaut ne se modifient pas. Une catégorie archivée n’est plus proposée à la saisie mais reste dans l’historique.
      </AppText>
    </Page>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: 8 },
  form: { gap: 12 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconCell: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  list: { paddingVertical: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  archived: { opacity: 0.55 },
  itemIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
