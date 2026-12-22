'use client';

import { useCallback, useState } from 'react';
import {
  reconcileScopedPinState,
  type ScopedPinState,
} from '@/modules/orders/pos-edit-rules';

/**
 * BUG-037: Shared scoped PIN hook used by PaymentModal, DiscountModal, VoidModal,
 * and UncertainPinRetryBox.
 *
 * Physically clears `pinState.value` to `''` whenever `scopeKey` or `resetSeq` changes
 * (including when the field is hidden or overlaid -> `scopeKey === null`), so returning
 * to a previous approval scope can NEVER restore an earlier PIN.
 */
export function useScopedPin(params: {
  scopeKey: string | null;
  resetSeq?: number;
}): {
  pin: string;
  setPin: (next: string) => void;
  clearPin: () => void;
} {
  const { scopeKey, resetSeq = 0 } = params;
  const [pinState, setPinState] = useState<ScopedPinState>(() => ({
    value: '',
    boundKey: scopeKey,
    boundSeq: resetSeq,
  }));

  const reconciled = reconcileScopedPinState(pinState, scopeKey, resetSeq);
  if (reconciled.changed) {
    setPinState({
      value: reconciled.value,
      boundKey: reconciled.boundKey,
      boundSeq: reconciled.boundSeq,
    });
  }

  const setPin = useCallback(
    (next: string) => {
      if (scopeKey === null) {
        setPinState({ value: '', boundKey: null, boundSeq: resetSeq });
        return;
      }
      setPinState({ value: next, boundKey: scopeKey, boundSeq: resetSeq });
    },
    [resetSeq, scopeKey],
  );

  const clearPin = useCallback(() => {
    setPinState({ value: '', boundKey: scopeKey, boundSeq: resetSeq });
  }, [resetSeq, scopeKey]);

  return {
    pin: reconciled.value,
    setPin,
    clearPin,
  };
}
