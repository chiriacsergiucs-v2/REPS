// SCR-145 Inquiries on the phone (Task 1069, F-078; web: InquiriesScreen): the way to a trainer's profile by its link,
// then the received inquiries and the sent ones with their status. The links to another domain's screens come from the
// route.
import { inquiryData } from '@reps/domain-discovery';
import { t } from '@reps/i18n';
import { tS3 } from '@reps/i18n/screens-s3';
import { AppText, BackControl, Button, Card, OfflineBanner, Screen, StatusBanner } from '@reps/ui-native';
import { router, type Href } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { InquiryCard } from './InquiryCard.tsx';
import { OpenProfileCard } from './OpenProfileCard.tsx';
import { useKeptRead } from './use-discovery-read.ts';

const PAGE = 10;

const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));

export function InquiriesScreen({ connectionsHref, pendingHref }: { connectionsHref: Href; pendingHref: Href | null }) {
  const { id: accountId } = useAccount();
  const online = useOnline();
  const read = useKeptRead(useCallback(() => inquiryData.listInquiries(), []));
  const [list, reload, refresh] = useLoad(read);
  // What the last command did, under the heading of its list.
  const [notice, setNotice] = useState<{ sent: boolean; message: string } | null>(null);
  const [shown, setShown] = useState({ received: PAGE, sent: PAGE });
  const onDone = (sent: boolean, message: string) => {
    setNotice({ sent, message });
    reload();
  };
  return (
    <Screen scroll refreshControl={<PullToRefresh onRefresh={refresh} />}>
      <BackControl label={t('action.back')} onPress={back} />
      <AppText variant="title">{tS3('discovery.inquiry.title')}</AppText>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <OpenProfileCard />
      {list.status === 'loading' ? <LoadingLine /> : null}
      {list.status === 'error' ? <RetryBlock error={list.error} onRetry={reload} /> : null}
      {list.status === 'ready'
        ? ([false, true] as const).map((sent) => {
            const key = sent ? 'sent' : 'received';
            const rows = list.value.filter((q) => q.sent === sent);
            return (
              <Fragment key={key}>
                <AppText accessibilityRole="header" size={18}>
                  {tS3(sent ? 'discovery.inquiry.sent' : 'discovery.inquiry.received')}
                </AppText>
                {notice?.sent === sent ? <StatusBanner message={notice.message} /> : null}
                {rows.length === 0 ? (
                  <Card>
                    <AppText color="muted">
                      {tS3(sent ? 'discovery.inquiry.sentEmpty' : 'discovery.inquiry.receivedEmpty')}
                    </AppText>
                  </Card>
                ) : null}
                {rows.slice(0, shown[key]).map((inquiry) => (
                  <InquiryCard
                    key={inquiry.id}
                    inquiry={inquiry}
                    accountId={accountId}
                    connectionsHref={connectionsHref}
                    pendingHref={pendingHref}
                    onStart={() => setNotice(null)}
                    onDone={onDone}
                  />
                ))}
                {rows.length > shown[key] ? (
                  <Button
                    variant="secondary"
                    label={t('action.showMore')}
                    onPress={() => setShown((before) => ({ ...before, [key]: before[key] + PAGE }))}
                  />
                ) : null}
              </Fragment>
            );
          })
        : null}
    </Screen>
  );
}
