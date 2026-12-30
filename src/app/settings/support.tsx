import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Banner } from '@/components/form';
import { Icon } from '@/components/Icon';
import { Card, Page } from '@/components/page';
import { openSupport, supportAvailable, type SupportSession } from '@/support/store';
import { supportErrorMessage, toOffers, type SupportId, type SupportOffer } from '@/support/support';
import { colors } from '@/theme/tokens';

type Notice = { tone: 'error' | 'success' | 'info'; text: string };

export default function SupportScreen() {
  const session = useRef<SupportSession | null>(null);
  const [offers, setOffers] = useState<SupportOffer[] | null>(supportAvailable ? null : []);
  const [busy, setBusy] = useState<SupportId | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const fail = useCallback((code: string | undefined) => {
    setBusy(null);
    const text = supportErrorMessage(code);
    setNotice(text ? { tone: 'error', text } : null);
  }, []);

  useEffect(() => {
    if (!supportAvailable) return;
    let active = true;
    openSupport({
      settled: (r) => {
        if (!active) return;
        setBusy(null);
        if (r.finished > 0) setNotice({ tone: 'success', text: 'Merci ! Votre soutien a bien été reçu.' });
        else if (r.pending > 0) setNotice({ tone: 'info', text: 'Votre paiement est en attente. Google Play vous préviendra quand il sera validé.' });
      },
      failed: (code) => active && fail(code),
    })
      .then((s) => {
        if (!active) return s.close();
        session.current = s;
        setOffers(toOffers(s.offers));
      })
      .catch(() => active && setOffers([]));
    return () => {
      active = false;
      session.current?.close();
      session.current = null;
    };
  }, [fail]);

  const buy = async (id: SupportId) => {
    if (!session.current) return;
    setNotice(null);
    setBusy(id);
    try {
      await session.current.buy(id);
    } catch (e) {
      fail((e as { code?: string }).code);
    }
  };

  return (
    <Page title="Soutenir RELIO">
      <Card style={styles.card}>
        <Icon name="favorite-border" size={30} color={colors.primary} />
        <AppText variant="heading">RELIO est gratuit.</AppText>
        <AppText color={colors.textSecondary}>
          Si l’application vous est utile, vous pouvez aider Relais IT à payer l’hébergement et l’entretien du service.
        </AppText>
      </Card>

      {notice && <Banner tone={notice.tone} text={notice.text} />}

      {offers === null ? (
        <AppText color={colors.textSecondary}>Connexion à Google Play…</AppText>
      ) : offers.length === 0 ? (
        <Banner tone="info" text="Le soutien n’est pas disponible pour le moment. Vous pouvez continuer à utiliser RELIO normalement." />
      ) : (
        <View style={styles.offers}>
          {offers.map((o) => (
            <Button key={o.id} label={`${o.label} · ${o.price}`} variant="secondary" loading={busy === o.id} disabled={busy !== null} onPress={() => buy(o.id)} />
          ))}
        </View>
      )}

      <AppText variant="caption" color={colors.textSecondary} style={styles.small}>
        Paiement unique et facultatif, sans abonnement. Il ne débloque aucune fonction. Le paiement est traité par Google Play :
        RELIO ne voit pas vos moyens de paiement et n’enregistre pas votre soutien dans votre compte.
      </AppText>
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  offers: { gap: 10 },
  small: { lineHeight: 18 },
});
