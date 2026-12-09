# @nairaramp/react API Reference

`@nairaramp/react` provides React components and hooks for integrating Pay with Naira fiat-to-crypto ramps powered by `@nairaramp/core`.

This document is the contract for client applications and demo implementations (including `nairaramp-demo`).

---

## Exports Overview

Exported from `@nairaramp/react`:
- `VERSION`
- `NairaRampProvider`
- `useNairaRamp`
- `usePayWithNaira`
- `PayWithNaira`
- `useCashOutToNaira`
- `CashOutToNaira`
- `useRampQuote`
- `useAnchors`
- `useTransactionStatus`
- `StatusTimeline`
- `ERROR_MESSAGES`, `getErrorMessage`
- `getStellarExplorerUrl`
- Supporting TypeScript types and constants:
  - `NairaRampProviderProps`
  - `UsePayWithNairaOptions`, `UsePayWithNairaResult`, `PayWithNairaPhase`
  - `PayWithNairaProps`
  - `UseCashOutToNairaOptions`, `UseCashOutToNairaResult`, `CashOutToNairaPhase`
  - `CashOutToNairaProps`
  - `UseRampQuoteOptions`, `UseRampQuoteResult`
  - `UseAnchorsOptions`, `UseAnchorsResult`, `SupportedSep`
  - `UseTransactionStatusOptions`, `UseTransactionStatusResult`
  - `StatusTimelineProps`, `TimelineStep`, `StatusMapping`, `StepStatusMapping`, `FailureStatusLabel`, `FailureStatusMapping`, `TIMELINE_STEPS`, `STATUS_MAP`
  - `YORUBA_LABELS`, `HAUSA_LABELS`, `IGBO_LABELS`, `PIDGIN_LABELS`
  - `ThemeMode`

---

## 1. `VERSION`

```typescript
const VERSION = "0.2.0";
```

Package semver string representing the installed `@nairaramp/react` version.

---

## 2. `usePayWithNaira`

React hook that manages the end-to-end lifecycle of a Pay with Naira ramp transaction: starting the deposit, tracking hosted interactive flow URLs, monitoring status updates, and cleaning up watchers.

### Signature

```typescript
function usePayWithNaira(options: UsePayWithNairaOptions): UsePayWithNairaResult;
```

### Parameters

```typescript
interface UsePayWithNairaOptions {
  ramp?: Ramp;
  assetCode: string;
}
```

- `ramp`: Optional `Ramp` client instance from `@nairaramp/core` (`createRamp`) when wrapped in `<NairaRampProvider>`.
- `assetCode`: The target on-chain asset to purchase (e.g., `"SRT"`, `"USDC"`).

### Return Value

```typescript
interface UsePayWithNairaResult {
  start: (amount?: string) => Promise<{ id: string; url: string } | undefined>;
  phase: PayWithNairaPhase;
  status: TransactionStatus | string | undefined;
  transactionId: string | undefined;
  transaction: AnchorTransaction | undefined;
  stellarTransactionId: string | undefined;
  url: string | undefined;
  error: NairaRampError | undefined;
  reset: () => void;
}
```

- `start(amount?)`: Initiates a deposit. Returns `{ id, url }` on success, or `undefined` if deposit fails or if the hook is not in `"idle"` phase.
- `phase`: Current high-level lifecycle phase (`PayWithNairaPhase`).
- `status`: Low-level anchor transaction status (`TransactionStatus` or string).
- `transactionId`: Anchor transaction ID returned by `ramp.deposit`.
- `transaction`: Latest `AnchorTransaction` payload received from the watcher (`amount_in`, `amount_out`, `message`, `stellar_transaction_id`, etc.).
- `stellarTransactionId`: On-chain Stellar transaction hash once reported by the anchor.
- `url`: Hosted anchor URL for user interaction.
- `error`: Normalized `NairaRampError` if an error occurred during deposit or polling.
- `reset()`: Resets hook state back to `"idle"` and cancels any active watcher.

### Lifecycle Phases (`PayWithNairaPhase`)

```typescript
type PayWithNairaPhase =
  | "idle"
  | "starting"
  | "awaiting_user"
  | "processing"
  | "completed"
  | "failed";
```

| Phase | Description |
| --- | --- |
| `idle` | Initial state. Ready to initiate a payment via `start()`. |
| `starting` | In-flight deposit request with `ramp.deposit({ assetCode, amount })`. |
| `awaiting_user` | Deposit initiated; `id` and `url` stored. Watcher running. Non-terminal statuses `"pending_user_transfer_start"` and `"incomplete"` keep this phase. |
| `processing` | User submitted payment; anchor is processing (`"pending_user_transfer_complete"`, `"pending_external"`, `"pending_anchor"`, `"pending_stellar"`, `"pending_trust"`, `"pending_user"`). |
| `completed` | Transaction terminal success (`"completed"`). |
| `failed` | Transaction terminal failure or deposit error (`"refunded"`, `"expired"`, `"no_market"`, `"too_small"`, `"too_large"`, `"error"`, or thrown exception). |

### Watcher Cleanup & Safety

- Active watcher subscriptions are stopped automatically on component unmount and when `reset()` is called.
- State updates arriving after component unmount are ignored to prevent memory leaks and React warnings.
- Calling `start()` while the hook is not in `idle` phase is a no-op that returns `undefined`.

### Example

```tsx
import { usePayWithNaira } from "@nairaramp/react";
import type { Ramp } from "@nairaramp/core";

function CustomRampFlow({ ramp }: { ramp: Ramp }) {
  const { start, phase, url, error, reset } = usePayWithNaira({
    ramp,
    assetCode: "USDC",
  });

  return (
    <div>
      {phase === "idle" && (
        <button type="button" onClick={() => start("5000")}>
          Pay ₦5,000 with Naira
        </button>
      )}
      {phase === "starting" && <p>Connecting...</p>}
      {phase === "awaiting_user" && url && (
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open payment window
        </a>
      )}
      {phase === "processing" && <p>Processing payment...</p>}
      {phase === "completed" && <p>Payment complete!</p>}
      {phase === "failed" && (
        <div>
          <p>Error: {error?.message}</p>
          <button type="button" onClick={reset}>Try again</button>
        </div>
      )}
    </div>
  );
}
```

---

## 3. `PayWithNaira`

A drop-in UI component providing a complete payment button, anchor popup launcher, fallback link for blocked popups, and live status updates.

### Props

```typescript
interface PayWithNairaProps {
  ramp?: Ramp;
  assetCode: string;
  amount?: string;
  onComplete?: () => void;
  onError?: (error: NairaRampError) => void;
  label?: string;
  theme?: ThemeMode;
  className?: string;
  style?: CSSProperties;
}
```

- `ramp` *(optional when wrapped in `<NairaRampProvider>`)*: `Ramp` instance from `@nairaramp/core`.
- `assetCode` *(required)*: Stellar asset code (e.g., `"USDC"`).
- `amount` *(optional)*: Fiat or crypto amount passed to `ramp.deposit`.
- `onComplete` *(optional)*: Callback invoked exactly once when the transaction completes.
- `onError` *(optional)*: Callback invoked exactly once when the transaction fails.
- `label` *(optional)*: Button label in idle state (defaults to `"Pay with Naira"`).
- `theme` *(optional)*: `"light" | "dark" | "system"` (defaults to `"system"`).
- `className` *(optional)*: CSS class applied to the root container `<div>`.
- `style` *(optional)*: Inline `CSSProperties` merged onto the root container `<div>`.

### Behavior per Phase

- **`idle`**: Renders a primary button with `label` (defaults to `"Pay with Naira"`). On click, synchronously calls `window.open("", "nairaramp_anchor")` *before* awaiting deposit initiation. When the URL arrives, redirects the popup via `popup.location.href = url`. If `start()` fails, closes the popup.
- **`starting`**: Renders a disabled button with text `"Connecting..."`.
- **`awaiting_user`**: Displays `"Complete the steps in the anchor window"`. If popup was blocked (`window.open` returned `null`), renders fallback link `"Continue to the anchor"` (`target="_blank" rel="noopener noreferrer"`).
- **`processing`**: Displays `"Processing your payment"`.
- **`completed`**: Displays `"Payment completed"`. Fires `onComplete` callback once.
- **`failed`**: Displays the failure message and a `"Try again"` button that invokes `reset()`. Fires `onError` callback once.

### Accessibility Notes

- **Visible Focus**: All interactive buttons and links feature visible focus outlines compliant with WCAG 2.4.7.
- **Button Semantics**: All buttons specify `type="button"`.
- **Screen Reader Announcements**: Status transitions are announced via an `aria-live="polite"` region with `aria-atomic="true"`.
- **Responsive Sizing**: Inline styles specify `width: "100%"`, `maxWidth: "420px"`, and `boxSizing: "border-box"`, remaining legible and functional on 360px mobile viewports.

### Example

```tsx
import { PayWithNaira } from "@nairaramp/react";
import type { Ramp } from "@nairaramp/core";

function Checkout({ ramp }: { ramp: Ramp }) {
  return (
    <PayWithNaira
      ramp={ramp}
      assetCode="USDC"
      amount="10000"
      label="Fund with NGN"
      onComplete={() => console.log("Payment successful!")}
      onError={(err) => console.error("Payment failed:", err.message)}
    />
  );
}
```

---

## 4. `StatusTimeline`

Visual progress timeline component displaying the 6 sequential steps of an on-chain ramp transaction or a failure notification.

### Props

```typescript
interface StatusTimelineProps {
  status: TransactionStatus | string | undefined;
  message?: string;
  labels?: Partial<Record<TimelineStep, string>>;
  failureLabels?: Partial<Record<FailureStatusLabel, string>>;
  theme?: ThemeMode;
  className?: string;
  style?: CSSProperties;
}
```

- `status` *(required)*: Current transaction status from `@nairaramp/core`, a string (unrecognized values safely fall back to an `"Unknown status"` alert), or `undefined` (defaults to `"Started"` step active).
- `message` *(optional)*: Human-readable status or error message from the anchor.
- `labels` *(optional)*: Custom label map for translating timeline steps (pre-built dictionaries exported: `YORUBA_LABELS`, `HAUSA_LABELS`, `IGBO_LABELS`, `PIDGIN_LABELS`).
- `failureLabels` *(optional)*: Custom label map for translating terminal failure labels (`"Refunded" | "Expired" | "No market" | "Too small" | "Too large" | "Error" | "Unknown status"`).
- `theme` *(optional)*: `"light" | "dark" | "system"` (defaults to `"system"`).
- `className` *(optional)*: CSS class applied to the root container `<div>`.
- `style` *(optional)*: Inline `CSSProperties` merged onto the root container `<div>`.

### Ordered Steps (`TIMELINE_STEPS`)

```typescript
type TimelineStep =
  | "Started"
  | "Waiting for your payment"
  | "Payment received"
  | "Anchor processing"
  | "Sending on Stellar"
  | "Completed";

const TIMELINE_STEPS: readonly TimelineStep[] = [
  "Started",
  "Waiting for your payment",
  "Payment received",
  "Anchor processing",
  "Sending on Stellar",
  "Completed",
] as const;
```

### Status Mapping (`STATUS_MAP`)

All 15 `TransactionStatus` values are mapped through the typed `STATUS_MAP: Record<TransactionStatus, StatusMapping>`:

| Status | Mapping Type | Step Index | Default Label |
| --- | --- | --- | --- |
| `incomplete` | Step | 0 | Started |
| `pending_user_transfer_start` | Step | 1 | Waiting for your payment |
| `pending_user_transfer_complete` | Step | 2 | Payment received |
| `pending_external` | Step | 2 | Payment received |
| `pending_anchor` | Step | 3 | Anchor processing |
| `pending_stellar` | Step | 4 | Sending on Stellar |
| `pending_trust` | Step | 4 | Sending on Stellar |
| `pending_user` | Step | 1 | Waiting for your payment |
| `completed` | Step | 5 | Completed |
| `refunded` | Failure | — | Refunded |
| `expired` | Failure | — | Expired |
| `no_market` | Failure | — | No market |
| `too_small` | Failure | — | Too small |
| `too_large` | Failure | — | Too large |
| `error` | Failure | — | Error |

### Step States

- **Done** (`index < activeIndex`): Displayed with completed green checkmark (`✓`).
- **Active** (`index === activeIndex`): Highlighted in primary color; marked with `aria-current="step"`.
- **Pending** (`index > activeIndex`): Subdued gray styling.

### Failure State

Terminal failure statuses (`refunded`, `expired`, `no_market`, `too_small`, `too_large`, `error`) render a plain failure block with `role="alert"` showing the failure label and the optional anchor `message`.

### Accessibility Notes

- Semantic `<ol aria-label="Payment status timeline">` container.
- Active step element explicitly carries `aria-current="step"`.
- Step number and checkmark badges carry `aria-hidden="true"`.
- Failure container carries `role="alert"`.

### Example

```tsx
import { StatusTimeline } from "@nairaramp/react";
import type { TransactionStatus } from "@nairaramp/core";

function PaymentStatus({ status }: { status: TransactionStatus }) {
  return (
    <StatusTimeline
      status={status}
      message="Waiting for Nigerian bank transfer confirmation"
      labels={{
        "Waiting for your payment": "En attente de paiement",
        "Payment received": "Paiement reçu",
      }}
    />
  );
}
```

---

## 5. `useCashOutToNaira`

React hook that manages the end-to-end lifecycle of a Cash Out to Naira off-ramp withdrawal: calling `ramp.withdraw`, tracking the interactive URL, watching status updates, and automatically invoking `ramp.completeWithdrawal(id)` when the status reaches `"pending_user_transfer_start"`.

```typescript
function useCashOutToNaira(options: UseCashOutToNairaOptions): UseCashOutToNairaResult;
```

- **Phases (`CashOutToNairaPhase`)**: `"idle" | "starting" | "awaiting_user" | "completing" | "processing" | "completed" | "failed"`.
- **Return**: `{ start, phase, status, transactionId, transaction, url, txHash, error, reset }`.

---

## 6. `CashOutToNaira`

Drop-in off-ramp withdrawal button component mirroring `PayWithNaira` for SEP-24 withdrawals (`ramp.withdraw` + `ramp.completeWithdrawal`).

```typescript
interface CashOutToNairaProps {
  ramp?: Ramp;
  assetCode: string;
  amount?: string;
  onComplete?: (txHash?: string) => void;
  onError?: (error: NairaRampError) => void;
  label?: string;
  theme?: ThemeMode;
  className?: string;
  style?: CSSProperties;
}
```

- `ramp` *(optional when wrapped in `<NairaRampProvider>`)*: `Ramp` instance from `@nairaramp/core`.
- `assetCode`, `amount`, `onComplete`, `onError`, `label`, `theme`, `className`, `style`: Mirrors `PayWithNairaProps`, with `onComplete` receiving the Stellar `txHash` when available.

---

## 7. `useRampQuote`

React hook wrapping `ramp.getPrice(options)` with debouncing, optional polling, and stale-request protection. Clears `quote` and `error` when `enabled` is `false` or both amounts are empty.

```typescript
interface UseRampQuoteOptions {
  ramp?: Ramp;
  sellAsset: string;
  buyAsset: string;
  sellAmount?: string;
  buyAmount?: string;
  context?: "sep6" | "sep24" | "sep31";
  debounceMs?: number;
  pollIntervalMs?: number;
  enabled?: boolean;
}

interface UseRampQuoteResult {
  quote: Quote | undefined;
  loading: boolean;
  error: NairaRampError | undefined;
  refresh: () => Promise<void>;
}
```

---

## 8. `NairaRampProvider` & `useNairaRamp`

Optional React Context provider that supplies a `Ramp` instance to descendant hooks and components (`PayWithNaira`, `CashOutToNaira`, `usePayWithNaira`, `useCashOutToNaira`, `useRampQuote`) so `ramp` does not need to be passed to every prop. An explicit `ramp` prop/option always overrides the context value.

```typescript
interface NairaRampProviderProps {
  ramp: Ramp;
  children: ReactNode;
}

function NairaRampProvider(props: NairaRampProviderProps): ReactElement;
function useNairaRamp(overrideRamp?: Ramp): Ramp;
```

---

## 9. `useAnchors`

Memoized React hook wrapping `@nairaramp/core`'s `listAnchors()` with optional client-side filtering by Stellar `assetCode` and supported `sep`.

```typescript
interface UseAnchorsOptions {
  network?: "testnet" | "mainnet";
  country?: string;
  assetCode?: string;
  sep?: "sep6" | "sep10" | "sep12" | "sep24" | "sep38";
}

interface UseAnchorsResult {
  anchors: AnchorEntry[];
  getAnchorById: (id: string) => AnchorEntry | undefined;
}

function useAnchors(options?: UseAnchorsOptions): UseAnchorsResult;
```

---

## 10. Error Guidance & Stellar Explorer Helpers

```typescript
const ERROR_MESSAGES: Record<NairaRampErrorCode, string>;

function getErrorMessage(
  error: NairaRampError | undefined,
  overrides?: Partial<Record<NairaRampErrorCode, string>>
): string | undefined;

function getStellarExplorerUrl(
  txHash: string | undefined,
  network?: "testnet" | "mainnet"
): string | undefined;
```

- `ERROR_MESSAGES` / `getErrorMessage`: Maps all 11 `@nairaramp/core` error codes to concise user-facing guidance with optional per-code overrides.
- `getStellarExplorerUrl`: Validates a 64-character hex Stellar transaction hash and returns a Stellar Expert URL (`testnet` or `public`), or `undefined` if invalid.


---

## `useTransactionStatus`

React hook for resuming status polling on an existing SEP-24 `transactionId` (e.g. after a page reload) without starting a new deposit or withdrawal.

```typescript
import { useTransactionStatus } from "@nairaramp/react";

const { status, transaction, stellarTransactionId, isTerminal, error, stop } =
  useTransactionStatus({ transactionId: savedTxId });
```

### Options (`UseTransactionStatusOptions`)

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `ramp` | `Ramp` | From `NairaRampProvider` | Optional explicit `Ramp` instance. |
| `transactionId` | `string \| undefined` | Required | Existing SEP-24 transaction ID to watch. Polling pauses when undefined or blank. |
| `enabled` | `boolean` | `true` | Set to `false` to pause watching. |

### Return Value (`UseTransactionStatusResult`)

| Field | Type | Description |
| --- | --- | --- |
| `status` | `TransactionStatus \| string \| undefined` | Latest reported SEP-24 transaction status. |
| `transaction` | `AnchorTransaction \| undefined` | Latest full transaction payload from the anchor. |
| `stellarTransactionId` | `string \| undefined` | On-chain Stellar transaction hash when available. |
| `isTerminal` | `boolean` | `true` once `status` reaches any terminal SEP-24 state. |
| `error` | `NairaRampError \| undefined` | Error from the watcher or non-completed terminal state. |
| `stop` | `() => void` | Immediately stops the active watcher and ignores stale callbacks. |
