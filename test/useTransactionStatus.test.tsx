import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useTransactionStatus } from "../src/useTransactionStatus";
import {
  type Ramp,
  type AnchorTransaction,
  type TransactionStatus,
  NairaRampError,
} from "@nairaramp/core";

interface WatchCallbacks {
  onStatus?: (status: TransactionStatus | string, tx?: AnchorTransaction) => void;
  onComplete?: (tx?: AnchorTransaction) => void;
  onError?: (err: NairaRampError) => void;
}

function makeTx(partial: Record<string, unknown>): AnchorTransaction {
  return partial as unknown as AnchorTransaction;
}

function createFakeRamp() {
  const watchers: Array<{ id: string; callbacks: WatchCallbacks; stop: ReturnType<typeof vi.fn> }> = [];
  const watch = vi.fn((id: string, callbacks: WatchCallbacks) => {
    const stop = vi.fn();
    watchers.push({ id, callbacks, stop });
    return { stop };
  });
  const ramp = {
    authenticate: vi.fn(),
    deposit: vi.fn(),
    withdraw: vi.fn(),
    getTransaction: vi.fn(),
    completeWithdrawal: vi.fn(),
    getPrice: vi.fn(),
    watch,
  } as unknown as Ramp;
  return { ramp, watch, watchers };
}

describe("useTransactionStatus", () => {
  it("does not subscribe when transactionId is undefined, blank, or disabled", () => {
    const { ramp, watch } = createFakeRamp();

    const { rerender } = renderHook(
      ({ transactionId, enabled }: { transactionId?: string; enabled?: boolean }) =>
        useTransactionStatus({ ramp, transactionId, enabled }),
      { initialProps: { transactionId: undefined as string | undefined, enabled: true } }
    );
    expect(watch).not.toHaveBeenCalled();

    rerender({ transactionId: "   ", enabled: true });
    expect(watch).not.toHaveBeenCalled();

    rerender({ transactionId: "tx-1", enabled: false });
    expect(watch).not.toHaveBeenCalled();
  });

  it("subscribes, tracks status/tx/stellarTransactionId, and completes", () => {
    const { ramp, watch, watchers } = createFakeRamp();
    const { result } = renderHook(() =>
      useTransactionStatus({ ramp, transactionId: "tx-100" })
    );

    expect(watch).toHaveBeenCalledTimes(1);
    const w0 = watchers[0]!;
    expect(w0.id).toBe("tx-100");
    expect(result.current.isTerminal).toBe(false);

    act(() => {
      w0.callbacks.onStatus?.(
        "pending_anchor",
        makeTx({ id: "tx-100", kind: "deposit", status: "pending_anchor" })
      );
    });
    expect(result.current.status).toBe("pending_anchor");
    expect(result.current.isTerminal).toBe(false);

    act(() => {
      w0.callbacks.onComplete?.(
        makeTx({
          id: "tx-100",
          kind: "deposit",
          status: "completed",
          stellar_transaction_id: "a".repeat(64),
        })
      );
    });
    expect(result.current.status).toBe("completed");
    expect(result.current.isTerminal).toBe(true);
    expect(result.current.stellarTransactionId).toBe("a".repeat(64));
    expect(result.current.error).toBeUndefined();
    expect(w0.stop).toHaveBeenCalledTimes(1);
  });

  it("sets TRANSACTION_FAILED error on non-completed terminal status", () => {
    const { ramp, watchers } = createFakeRamp();
    const { result } = renderHook(() =>
      useTransactionStatus({ ramp, transactionId: "tx-fail" })
    );
    const w0 = watchers[0]!;

    act(() => {
      w0.callbacks.onStatus?.(
        "error",
        makeTx({
          id: "tx-fail",
          kind: "deposit",
          status: "error",
          message: "Bank rejected transfer",
        })
      );
    });

    expect(result.current.status).toBe("error");
    expect(result.current.isTerminal).toBe(true);
    expect(result.current.error?.code).toBe("TRANSACTION_FAILED");
    expect(result.current.error?.message).toContain("Bank rejected transfer");
    expect(w0.stop).toHaveBeenCalledTimes(1);
  });

  it("handles watcher onError and wraps errors safely", () => {
    const { ramp, watchers } = createFakeRamp();
    const { result } = renderHook(() =>
      useTransactionStatus({ ramp, transactionId: "tx-err" })
    );
    const w0 = watchers[0]!;

    act(() => {
      w0.callbacks.onError?.(new NairaRampError("ANCHOR_UNREACHABLE", "offline"));
    });

    expect(result.current.error?.code).toBe("ANCHOR_UNREACHABLE");
    expect(w0.stop).toHaveBeenCalledTimes(1);
  });

  it("cleans up on transactionId change, stop(), and unmount, ignoring stale callbacks", () => {
    const { ramp, watchers } = createFakeRamp();
    const { result, rerender, unmount } = renderHook(
      ({ transactionId }: { transactionId?: string }) =>
        useTransactionStatus({ ramp, transactionId }),
      { initialProps: { transactionId: "tx-old" } }
    );

    rerender({ transactionId: "tx-new" });
    expect(watchers).toHaveLength(2);
    const w0 = watchers[0]!;
    const w1 = watchers[1]!;
    expect(w0.stop).toHaveBeenCalledTimes(1);

    act(() => {
      w0.callbacks.onStatus?.(
        "completed",
        makeTx({ id: "tx-old", kind: "deposit", status: "completed" })
      );
    });
    expect(result.current.status).toBeUndefined();

    act(() => {
      result.current.stop();
    });
    expect(w1.stop).toHaveBeenCalledTimes(1);
    act(() => {
      w1.callbacks.onStatus?.("pending_anchor");
    });
    expect(result.current.status).toBeUndefined();

    unmount();
  });
});
