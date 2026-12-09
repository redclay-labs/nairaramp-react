import { useState, useCallback, useRef, useEffect } from "react";
import {
  type Ramp,
  type TransactionStatus,
  type AnchorTransaction,
  TERMINAL_STATUSES,
  NairaRampError,
} from "@nairaramp/core";
import { ensureNairaRampError } from "./utils";
import { useNairaRamp } from "./NairaRampContext";

export interface UseTransactionStatusOptions {
  ramp?: Ramp;
  transactionId: string | undefined;
  enabled?: boolean;
}

export interface UseTransactionStatusResult {
  status: TransactionStatus | string | undefined;
  transaction: AnchorTransaction | undefined;
  stellarTransactionId: string | undefined;
  isTerminal: boolean;
  error: NairaRampError | undefined;
  stop: () => void;
}

function isTerminalStatus(status: TransactionStatus | string | undefined): boolean {
  if (!status) return false;
  return (TERMINAL_STATUSES as readonly string[]).includes(status);
}

export function useTransactionStatus({
  ramp: rampOption,
  transactionId,
  enabled = true,
}: UseTransactionStatusOptions): UseTransactionStatusResult {
  const ramp = useNairaRamp(rampOption);
  const [status, setStatus] = useState<TransactionStatus | string | undefined>(undefined);
  const [transaction, setTransaction] = useState<AnchorTransaction | undefined>(undefined);
  const [stellarTransactionId, setStellarTransactionId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<NairaRampError | undefined>(undefined);

  const subscriptionRef = useRef<{ stop: () => void } | undefined>(undefined);
  const isMountedRef = useRef<boolean>(true);
  const watchGenRef = useRef<number>(0);

  const stop = useCallback(() => {
    watchGenRef.current += 1;
    if (subscriptionRef.current) {
      subscriptionRef.current.stop();
      subscriptionRef.current = undefined;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stop();
    };
  }, [stop]);

  useEffect(() => {
    stop();

    const trimmedId = transactionId?.trim();
    if (!trimmedId || !enabled) {
      setStatus(undefined);
      setTransaction(undefined);
      setStellarTransactionId(undefined);
      setError(undefined);
      return;
    }

    const gen = ++watchGenRef.current;
    setStatus(undefined);
    setTransaction(undefined);
    setStellarTransactionId(undefined);
    setError(undefined);

    const subscription = ramp.watch(trimmedId, {
      onStatus: (nextStatus: TransactionStatus | string, tx?: AnchorTransaction) => {
        if (!isMountedRef.current || gen !== watchGenRef.current) return;
        setStatus(nextStatus);
        if (tx) {
          setTransaction(tx);
          if (tx.stellar_transaction_id) {
            setStellarTransactionId(tx.stellar_transaction_id);
          }
        }
        if (isTerminalStatus(nextStatus)) {
          if (subscriptionRef.current) {
            subscriptionRef.current.stop();
            subscriptionRef.current = undefined;
          }
          if (nextStatus !== "completed") {
            const detail = tx?.message
              ? `Transaction ${nextStatus}: ${tx.message}`
              : `Transaction ${nextStatus}`;
            setError(new NairaRampError("TRANSACTION_FAILED", detail));
          }
        }
      },
      onComplete: (tx?: AnchorTransaction) => {
        if (!isMountedRef.current || gen !== watchGenRef.current) return;
        if (subscriptionRef.current) {
          subscriptionRef.current.stop();
          subscriptionRef.current = undefined;
        }
        if (tx) {
          setTransaction(tx);
          if (tx.stellar_transaction_id) {
            setStellarTransactionId(tx.stellar_transaction_id);
          }
        }
        setStatus("completed");
      },
      onError: (err: NairaRampError) => {
        if (!isMountedRef.current || gen !== watchGenRef.current) return;
        if (subscriptionRef.current) {
          subscriptionRef.current.stop();
          subscriptionRef.current = undefined;
        }
        setError(ensureNairaRampError(err));
      },
    });

    subscriptionRef.current = subscription;

    return () => {
      if (gen === watchGenRef.current) {
        stop();
      }
    };
  }, [ramp, transactionId, enabled, stop]);

  return {
    status,
    transaction,
    stellarTransactionId,
    isTerminal: isTerminalStatus(status),
    error,
    stop,
  };
}
