export function getRequestCardState(status, isSubmitting = false) {
  if (isSubmitting) {
    return { label: 'Sending…', disabled: true, badge: null };
  }

  if (status === 'pending') {
    return { label: 'Requested ✓', disabled: true, badge: 'Request Pending' };
  }

  if (status === 'approved') {
    return { label: 'Approved ✓', disabled: true, badge: 'Request Approved' };
  }

  return { label: 'Request food', disabled: false, badge: null };
}
