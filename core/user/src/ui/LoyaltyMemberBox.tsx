import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNotify } from '@inventory-platform/session';
import { Button, FormField, Input, Stack, Text } from '@inventory-platform/ui-kit';
import { loyaltyApi } from '../api/loyalty.api';
import { partyNameHasLetters } from '../api/customers.api';
import { useLoyaltyMemberQuery, useLoyaltySettingsQuery } from '../queries/hooks';
import type { LoyaltyBill } from '../model/loyalty.types';
import { loyaltyKeys } from '../queries/keys';

export interface LoyaltyMemberBoxProps {
  /** The phone on the bill, as typed. */
  phone: string;
  /** The customer name on the bill. */
  name: string;
  /** The open bill; unset until it has been saved. */
  purchaseId?: string;
}

/** The last 10 digits of a typed Indian mobile, or '' while it is incomplete. */
function tenDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^(91(?=\d{10}$)|0(?=\d{10}$))/, '');
  return digits.length === 10 ? digits : '';
}

/** Says whether the customer on the bill is a loyalty member, and joins them if not. */
export function LoyaltyMemberBox({ phone, name, purchaseId }: LoyaltyMemberBoxProps) {
  const settings = useLoyaltySettingsQuery();
  const number = tenDigits(phone);
  const on = Boolean(settings.data?.enabled && settings.data.available);
  const member = useLoyaltyMemberQuery(number, on && number !== '');

  if (!on || !number || !member.data) return null;
  if (member.data.member) {
    return (
      <Stack gap="sm">
        <Text color="secondary">Loyalty member</Text>
        {purchaseId ? (
          <UseLoyalty key={`${purchaseId}-${number}`} purchaseId={purchaseId} />
        ) : (
          <Text color="secondary">Add an item to the bill to use loyalty.</Text>
        )}
      </Stack>
    );
  }
  if (!partyNameHasLetters(name)) {
    return <Text color="secondary">Add the customer's name to join them to loyalty.</Text>;
  }
  // keyed by phone, so a code typed for one customer never stays on screen for the next
  return <JoinLoyalty key={number} phone={number} name={name.trim()} />;
}

const BILL_MESSAGES: Record<LoyaltyBill['status'], string> = {
  MATCHED: 'This bill earns points.',
  EMAIL_MISMATCH: 'Email does not match. The bill goes through without points.',
  NOT_MEMBER: 'Save this customer on the bill first, then try again.',
  OFF: 'Loyalty is off for this shop.',
};

/** A member earns only with their email, typed fresh on each bill. */
function UseLoyalty({ purchaseId }: { purchaseId: string }) {
  const [email, setEmail] = useState('');
  const [bill, setBill] = useState<LoyaltyBill | null>(null);
  const [busy, setBusy] = useState(false);

  const use = async () => {
    setBusy(true);
    try {
      setBill(await loyaltyApi.attach(purchaseId, email.trim()));
    } catch (error) {
      useNotify.error(error instanceof Error ? error.message : 'Loyalty is not available');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack gap="sm">
      <FormField label="Email for loyalty" htmlFor="email-for-loyalty">
        <Input
          id="email-for-loyalty"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </FormField>
      <Button variant="outline" disabled={busy || !email.trim()} onClick={() => void use()}>
        Use loyalty
      </Button>
      {bill ? (
        <Text color="secondary">
          {BILL_MESSAGES[bill.status]}
          {bill.status === 'MATCHED' ? ` ${bill.balance ?? 0} points so far.` : ''}
        </Text>
      ) : null}
    </Stack>
  );
}

function JoinLoyalty({ phone, name }: LoyaltyMemberBoxProps) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      useNotify.error(error instanceof Error ? error.message : 'Loyalty is not available');
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      await loyaltyApi.sendJoinCode({ name, phone, email: email.trim() });
      setSentTo(email.trim());
      setCode('');
    });

  const join = () =>
    run(async () => {
      await loyaltyApi.join(sentTo, code.trim());
      useNotify.success('Joined the loyalty program');
      await queryClient.invalidateQueries({ queryKey: loyaltyKeys.member(phone) });
    });

  return (
    <Stack gap="sm">
      <FormField label="Email for loyalty" htmlFor="email-for-loyalty">
        <Input
          id="email-for-loyalty"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </FormField>
      <Button variant="outline" disabled={busy || !email.trim()} onClick={() => void sendCode()}>
        Send code
      </Button>
      {sentTo ? (
        <>
          <Text color="secondary">
            Ask the customer for the code sent to {sentTo}. By giving it they agree to join.
          </Text>
          <FormField label="Code" htmlFor="code">
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </FormField>
          <Button disabled={busy || code.trim().length !== 6} onClick={() => void join()}>
            Join
          </Button>
        </>
      ) : null}
    </Stack>
  );
}
