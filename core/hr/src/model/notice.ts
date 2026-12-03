/**
 * Notices on the web (team-app-requests-notices R3.1–R3.2): the shapes come from
 * `@inventory-platform/attendance-protocol`, shared with the Stockkart Team app; the labels are
 * the web's.
 */
import type {
  CreateNoticeRequest,
  NoticeAudience,
  NoticeRecipientResponse,
  NoticeResponse,
  NoticeStatus,
  NoticesPageResponse,
} from '@inventory-platform/attendance-protocol';

export { NOTICE_MAX_BODY, NOTICE_MAX_TITLE } from '@inventory-platform/attendance-protocol';
export type {
  CreateNoticeRequest,
  NoticeAudience,
  NoticeRecipientResponse,
  NoticeResponse,
  NoticeStatus,
  NoticesPageResponse,
};

export const NOTICE_AUDIENCE_LABELS: Record<NoticeAudience, string> = {
  EVERYONE: 'Everyone',
  CHOSEN: 'Chosen employees',
};

export const NOTICE_STATUS_LABELS: Record<NoticeStatus, string> = {
  ACTIVE: 'Sent',
  WITHDRAWN: 'Withdrawn',
};

/** "3 of 5 read", "Nobody yet" when none of them has. */
export function noticeReadText(readCount: number, recipientCount: number): string {
  if (recipientCount > 0 && readCount === 0) return `None of ${recipientCount} read yet`;
  return `${readCount} of ${recipientCount} read`;
}

/** Query params of `GET /hr/notices`. */
export interface NoticeListParams {
  page?: number;
  size?: number;
}
