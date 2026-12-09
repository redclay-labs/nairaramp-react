import type { CSSProperties } from "react";
import type { Ramp } from "@nairaramp/core";
import { useRampQuote } from "./useRampQuote";
import { getErrorMessage } from "./errorMessages";
import { useResolvedTheme, type ThemeMode } from "./theme";

export interface QuotePreviewProps {
  ramp?: Ramp;
  sellAsset: string;
  buyAsset: string;
  sellAmount?: string;
  buyAmount?: string;
  context?: "sep6" | "sep24" | "sep31";
  debounceMs?: number;
  pollIntervalMs?: number;
  enabled?: boolean;
  theme?: ThemeMode;
  className?: string;
  style?: CSSProperties;
}

export function QuotePreview({
  ramp,
  sellAsset,
  buyAsset,
  sellAmount,
  buyAmount,
  context,
  debounceMs = 300,
  pollIntervalMs,
  enabled = true,
  theme = "system",
  className,
  style,
}: QuotePreviewProps) {
  const tokens = useResolvedTheme(theme);
  const hasAmount =
    (sellAmount !== undefined && sellAmount.trim() !== "") ||
    (buyAmount !== undefined && buyAmount.trim() !== "");

  const { quote, loading, error, refresh } = useRampQuote({
    ramp,
    sellAsset,
    buyAsset,
    sellAmount,
    buyAmount,
    context,
    debounceMs,
    pollIntervalMs,
    enabled,
  });

  const containerStyle: CSSProperties = {
    fontFamily: "system-ui, -apple-system, sans-serif",
    color: tokens.text,
    border: `1px solid ${tokens.retryBtnBorder}`,
    borderRadius: "8px",
    padding: "12px",
    maxWidth: "100%",
    boxSizing: "border-box",
    ...style,
  };

  const rowStyle: CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    fontSize: "14px",
    lineHeight: 1.4,
    marginBottom: "6px",
    flexWrap: "wrap",
  };

  const buttonStyle: CSSProperties = {
    backgroundColor: tokens.retryBtnBg,
    color: tokens.retryBtnText,
    border: `1px solid ${tokens.retryBtnBorder}`,
    borderRadius: "6px",
    padding: "6px 12px",
    fontSize: "13px",
    fontWeight: 500,
    cursor: loading ? "not-allowed" : "pointer",
    opacity: loading ? 0.65 : 1,
  };

  return (
    <div
      className={className}
      style={containerStyle}
      aria-live="polite"
      data-testid="quote-preview"
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "8px",
          marginBottom: "8px",
        }}
      >
        <span style={{ fontWeight: 600, fontSize: "14px", color: tokens.text }}>
          Quote Preview
        </span>
        {hasAmount && enabled && (
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            style={buttonStyle}
            aria-label="Refresh quote"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        )}
      </div>

      {!hasAmount ? (
        <p style={{ margin: 0, fontSize: "13px", color: tokens.mutedText }}>
          Enter an amount to preview live rate and fees.
        </p>
      ) : loading && !quote ? (
        <p style={{ margin: 0, fontSize: "13px", color: tokens.mutedText }}>
          Fetching indicative quote...
        </p>
      ) : error ? (
        <div
          role="alert"
          style={{
            backgroundColor: tokens.failureBg,
            border: `1px solid ${tokens.failureBorder}`,
            borderRadius: "6px",
            padding: "8px 10px",
            fontSize: "13px",
            color: tokens.failureTitle,
          }}
        >
          {getErrorMessage(error)}
        </div>
      ) : quote ? (
        <div>
          <div style={rowStyle}>
            <span style={{ color: tokens.mutedText }}>Sell amount</span>
            <span style={{ fontWeight: 500 }} data-testid="quote-sell-amount">
              {quote.sellAmount}
            </span>
          </div>
          <div style={rowStyle}>
            <span style={{ color: tokens.mutedText }}>Buy amount</span>
            <span style={{ fontWeight: 600, color: tokens.doneText }} data-testid="quote-buy-amount">
              {quote.buyAmount}
            </span>
          </div>
          <div style={rowStyle}>
            <span style={{ color: tokens.mutedText }}>Exchange rate</span>
            <span data-testid="quote-price">{quote.price}</span>
          </div>
          <div style={{ ...rowStyle, marginBottom: 0 }}>
            <span style={{ color: tokens.mutedText }}>Total fee</span>
            <span data-testid="quote-fee">
              {quote.totalFee} {quote.feeAsset}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
