import { useEffect, useState } from 'react';
import { EditModal, FormField, Stack, Text, Textarea } from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  MAX_LEAVE_TEXT_LENGTH,
  formatDayRange,
  formatDays,
  type LeaveDecision,
  type LeaveRequestResponse,
} from '@inventory-platform/hr/types';
import { useLeaveDecisionMutation } from '../queries/hooks';

const TITLES: Record<LeaveDecision, string> = {
  approve: 'Approve leave',
  reject: 'Reject leave',
  cancel: 'Cancel leave',
  'approve-cancel': 'Approve cancellation',
  keep: 'Keep leave',
};
const DONE: Record<LeaveDecision, string> = {
  approve: 'Leave approved',
  reject: 'Leave rejected',
  cancel: 'Leave cancelled',
  'approve-cancel': 'Leave cancelled',
  keep: 'Leave stays approved',
};

/** What happens to the days, for the decisions that take back approved leave or keep it. */
function consequence(decision: LeaveDecision, request: LeaveRequestResponse): string | null {
  const approved = request.status === 'APPROVED' || request.status === 'CANCEL_REQUESTED';
  if (decision === 'approve-cancel' || (decision === 'cancel' && approved)) {
    return 'The days go back to the balance. Attendance for these days is worked out again from the punches.';
  }
  if (decision === 'keep') {
    return 'The leave stays approved and the employee is told.';
  }
  return null;
}

export interface LeaveDecisionModalProps {
  /** null = closed. */
  target: { request: LeaveRequestResponse; decision: LeaveDecision } | null;
  onClose: () => void;
}

/**
 * Approve, reject or cancel one request, or decide an employee's request to cancel approved leave,
 * with an optional note (R6.7, R6.11, team-app-fixes R8).
 */
export function LeaveDecisionModal({ target, onClose }: LeaveDecisionModalProps) {
  const [note, setNote] = useState('');
  const decide = useLeaveDecisionMutation();

  useEffect(() => {
    setNote('');
  }, [target]);

  if (!target) return null;
  const { request, decision } = target;
  const outcome = consequence(decision, request);

  const handleSave = () => {
    decide.mutate(
      { id: request.id, decision, note },
      {
        onSuccess: () => {
          useNotify.success(DONE[decision]);
          onClose();
        },
        // e.g. HR_LEAVE_STATE_CONFLICT ("already decided") or HR_PERIOD_LOCKED, in plain words.
        onError: (err) => useNotify.error(err.message || 'Could not update the leave'),
      },
    );
  };

  return (
    <EditModal
      open
      title={TITLES[decision]}
      onClose={onClose}
      onCancel={onClose}
      onSave={handleSave}
      saving={decide.isPending}
      saveLabel={TITLES[decision]}
    >
      <Stack gap="md">
        <Text>
          {request.employeeName ?? request.employeeCode ?? 'Employee'} ·{' '}
          {request.leaveTypeName ?? 'Leave'} · {formatDayRange(request.fromDate, request.toDate)}
          {request.halfDay ? ' (half day)' : ''} · {formatDays(request.days)}
        </Text>
        {request.cancelReason ? <Text>Why cancel: {request.cancelReason}</Text> : null}
        {outcome ? (
          <Text variant="caption" color="secondary">
            {outcome}
          </Text>
        ) : null}
        <FormField label="Note (optional)" id="hr-leave-decision-note">
          <Textarea
            id="hr-leave-decision-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={MAX_LEAVE_TEXT_LENGTH}
            rows={2}
            disabled={decide.isPending}
          />
        </FormField>
      </Stack>
    </EditModal>
  );
}
