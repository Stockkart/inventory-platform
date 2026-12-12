/** WhatsApp Marketing tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const WHATSAPP_GUIDE_ID = 'whatsapp-marketing';

export const WHATSAPP_MARKS = {
  template: 'whatsapp-marketing.template',
  recipients: 'whatsapp-marketing.recipients',
  send: 'whatsapp-marketing.send',
} as const;

export const WHATSAPP_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(WHATSAPP_MARKS.template),
    title: 'Pick a message',
    body: 'Choose a ready message or create your own. {{name}} is replaced with each customer’s name.',
  },
  {
    target: guideTarget(WHATSAPP_MARKS.recipients),
    title: 'Pick customers',
    body: 'Search and tick the customers to message. Customers without a phone cannot be picked.',
  },
  {
    target: guideTarget(WHATSAPP_MARKS.send),
    title: 'Send',
    body: 'Shows how many customers will get it. Sending is not switched on yet; for now it only shows a preview.',
  },
];
