/** Shop Users tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const SHOP_USERS_GUIDE_ID = 'shop-users';

export const SHOP_USERS_MARKS = {
  team: 'shop-users.team',
  roles: 'shop-users.roles',
  workers: 'shop-users.workers',
} as const;

export const SHOP_USERS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(SHOP_USERS_MARKS.team),
    title: 'Your team',
    body: 'Everyone who can sign in to this shop. Each person uses one user seat on your plan; add people from Invitations.',
  },
  {
    target: guideTarget(SHOP_USERS_MARKS.roles),
    title: 'Roles',
    body: 'Owners, admins and managers can see reports and accounts; cashiers sell. Invited means they joined by invite or request.',
  },
  {
    target: guideTarget(SHOP_USERS_MARKS.workers),
    title: 'Worker logins',
    body: 'Staff who use the Stockkart Team app for attendance. They do not use a user seat.',
  },
];
