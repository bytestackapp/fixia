/* /api/app — every signed-in action. To add a feature: write the function, add one line below. */
import { requireUser } from './_lib/auth.js';
import { route } from './_lib/http.js';
import * as P from './_lib/actions/providers.js';
import * as S from './_lib/actions/saved.js';
import * as B from './_lib/actions/bookings.js';
import * as A from './_lib/actions/account.js';
import * as Pay from './_lib/actions/payments.js';
import * as R from './_lib/referral.js';
import * as C from './_lib/actions/chat.js';

export default route({
  'home': P.home, 'providers.list': P.list, 'providers.get': P.get, 'providers.contact': P.contact,
  'saved.list': S.list, 'saved.set': S.set,
  'bookings.list': B.list, 'bookings.create': B.create, 'bookings.cancel': B.cancel, 'bookings.dispute': B.dispute,
  'bookings.providerCancel': B.providerCancel, 'bookings.accept': B.accept, 'bookings.done': B.markDone, 'bookings.complete': B.complete,
  'chat.list': C.list, 'chat.send': C.send, 'chat.clear': C.clear, 'chat.inbox': C.inbox, 'chat.readAll': C.readAll, 'chat.clearAll': C.clearAll,
  'notifications.list': B.notifications, 'notifications.read': B.markRead, 'notifications.clear': B.clearRead, 'notifications.dismiss': B.dismiss, 'counts': B.counts,
  'profile.get': A.profile, 'profile.update': A.updateProfile, 'password.change': A.changePassword, 'avatar.set': A.setAvatar, 'avatar.remove': A.removeAvatar,
  'plans.list': A.plans, 'upgrade.calc': A.upgradeCalc, 'upgrade.manual': A.upgradeManual,
  'pay.checkout': Pay.checkout, 'pay.verify': Pay.verify, 'boost.checkout': Pay.boostCheckout, 'boost.manual': Pay.boostManual,
  'referral.redeem': R.redeem, 'referral.clear': R.clear, 'featured.renew': A.featuredRenew,
  'listings.mine': A.listingsMine, 'listings.save': A.listingSave, 'listings.toggle': A.listingToggle, 'listings.delete': A.listingDelete, 'reviews.mine': A.reviewsMine,
  'change.cooldown': A.changeCooldown, 'change.submit': A.changeSubmit, 'change.pending': A.changePending, 'change.verify': A.changeVerify, 'report.submit': A.reportSubmit,
  'push.key': A.pushKey, 'push.subscribe': A.pushSubscribe, 'push.subscribeNative': A.pushSubscribeNative,
  'messages.pending': A.messagesPending, 'messages.ack': A.messageAck,
  'ads.list': A.adsList, 'ads.track': A.adsTrack,
}, { guard: (req) => requireUser(req) });
