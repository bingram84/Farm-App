import React, { useEffect, useState } from 'react';
import { useFarmSharing } from '../context/FarmSharingContext';
import { usePersonalSubscription } from '../context/SubscriptionContext';
import { CenteredOverlay } from './CenteredOverlay';

export const FarmSharingModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { available, userId, selectedFarm, farms, members, invitations, invitationToken,
    error, selectFarm, invite, accept, removeMember, revokeInvitation } = useFarmSharing();
  const { subscription, isLifetimeAccess } = usePersonalSubscription();
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const eligible = isLifetimeAccess || (subscription.billingVerified === true &&
    (subscription.plan === 'pro_unlimited' || subscription.plan === 'pro_unlimited_yearly') &&
    Date.parse(subscription.currentPeriodEnd) > Date.now());

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage(null);
    try { await action(); }
    catch (caught) { setMessage(caught instanceof Error ? caught.message : 'The request failed. Try again.'); }
    finally { setBusy(false); }
  };
  const createInvite = () => run(async () => {
    const url = await invite(email);
    setLink(url);
    setEmail('');
  });

  return (
    <CenteredOverlay isOpen={isOpen} onClose={onClose} ariaLabel="Shared farms"
      panelClassName="max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto bg-[#12161f] border border-stone-700 p-5 text-white">
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg">Shared farms</h2>
          <button type="button" onClick={onClose} aria-label="Close shared farms">Close</button>
        </div>
        {invitationToken && (
          <div className="rounded-lg border border-emerald-700 p-3 space-y-2">
            <p>You have a farm invitation. Sign in with the Google account the owner invited.</p>
            <button type="button" disabled={!userId || busy || !available} onClick={() => void run(accept)}
              className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold disabled:opacity-50">
              Accept invitation
            </button>
          </div>
        )}
        {error && <p role="alert" className="text-amber-300">{error}</p>}
        {message && <p role="alert" className="text-amber-300">{message}</p>}
        {userId && !available && !error && <p>Farm sharing is not available yet.</p>}
        {userId && available && (
          <>
            <section className="space-y-2">
              <h3 className="font-semibold">Choose a farm</h3>
              <button type="button" onClick={() => { selectFarm(null); onClose(); }}
                className="block w-full text-left rounded-lg bg-stone-800 p-2">
                My farm {!selectedFarm && '(selected)'}
              </button>
              {farms.map((farm) => (
                <button key={farm.ownerId} type="button" onClick={() => { selectFarm(farm.ownerId); onClose(); }}
                  className="block w-full text-left rounded-lg bg-stone-800 p-2">
                  {farm.farmName} {selectedFarm?.ownerId === farm.ownerId && '(selected)'}
                </button>
              ))}
            </section>
            {!selectedFarm && (
              <section className="space-y-2 border-t border-stone-700 pt-3">
                <h3 className="font-semibold">Invite helpers to my farm</h3>
                <p className="text-xs text-stone-300">Helpers can view, add and edit records, but cannot delete them. Up to 10 helpers or pending invitations.</p>
                {!eligible ? <p className="text-xs text-amber-300">Lifetime or Pro Unlimited is required to invite helpers.</p> : (
                  <form onSubmit={(event) => { event.preventDefault(); void createInvite(); }} className="flex gap-2">
                    <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)}
                      aria-label="Helper Google account email" placeholder="Helper's Google email"
                      className="min-w-0 flex-1 rounded-lg bg-stone-900 border border-stone-600 px-2 py-2" />
                    <button disabled={busy} type="submit" className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold disabled:opacity-50">Create link</button>
                  </form>
                )}
                {link && <div className="space-y-2">
                  <p className="text-xs">Send this link to the invited person. It expires in seven days.</p>
                  <input readOnly value={link} aria-label="Invitation link" className="w-full rounded-lg bg-stone-900 border border-stone-600 p-2 text-xs" />
                  <button type="button" onClick={() => void run(async () => {
                    await navigator.clipboard.writeText(link);
                    setMessage('Invitation link copied.');
                  })} className="rounded-lg bg-stone-700 px-3 py-2">Copy link</button>
                </div>}
                {members.map((member) => <div key={member.userId} className="flex items-center justify-between gap-2 text-xs">
                  <span>{member.email}</span>
                  <button type="button" disabled={busy} onClick={() => void run(() => removeMember(member.userId))}
                    className="text-rose-300">Remove</button>
                </div>)}
                {invitations.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                  <span>{item.email} (pending)</span>
                  <button type="button" disabled={busy} onClick={() => void run(() => revokeInvitation(item.id))}
                    className="text-rose-300">Cancel invitation</button>
                </div>)}
              </section>
            )}
          </>
        )}
      </div>
    </CenteredOverlay>
  );
};

export const FarmInvitationPrompt: React.FC = () => {
  const { invitationToken, userId } = useFarmSharing();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (invitationToken) setOpen(true); }, [invitationToken, userId]);
  return <FarmSharingModal isOpen={open} onClose={() => setOpen(false)} />;
};
