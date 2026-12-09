import { useId, type CSSProperties } from "react";
import type { AnchorEntry } from "@nairaramp/core";
import { useAnchors, type SupportedSep } from "./useAnchors";
import { useResolvedTheme, type ThemeMode } from "./theme";

export interface AnchorSelectorProps {
  network?: "mainnet" | "testnet";
  country?: string;
  assetCode?: string;
  sep?: SupportedSep;
  value?: string;
  onChange: (anchor: AnchorEntry | undefined) => void;
  label?: string;
  emptyMessage?: string;
  theme?: ThemeMode;
  className?: string;
  style?: CSSProperties;
}

export function AnchorSelector({
  network,
  country,
  assetCode,
  sep,
  value = "",
  onChange,
  label = "Select Stellar Anchor",
  emptyMessage = "No matching Stellar anchors available.",
  theme = "system",
  className,
  style,
}: AnchorSelectorProps) {
  const selectId = useId();
  const tokens = useResolvedTheme(theme);
  const { anchors, getAnchorById } = useAnchors({
    network,
    country,
    assetCode,
    sep,
  });

  const selectedAnchor = value ? getAnchorById(value) : undefined;

  const containerStyle: CSSProperties = {
    fontFamily: "system-ui, -apple-system, sans-serif",
    color: tokens.text,
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    maxWidth: "100%",
    boxSizing: "border-box",
    ...style,
  };

  const selectStyle: CSSProperties = {
    width: "100%",
    padding: "8px 10px",
    fontSize: "14px",
    borderRadius: "6px",
    border: `1px solid ${tokens.retryBtnBorder}`,
    backgroundColor: tokens.retryBtnBg,
    color: tokens.retryBtnText,
    boxSizing: "border-box",
  };

  return (
    <div className={className} style={containerStyle} data-testid="anchor-selector">
      <label
        htmlFor={selectId}
        style={{ fontSize: "14px", fontWeight: 600, color: tokens.text }}
      >
        {label}
      </label>

      {anchors.length === 0 ? (
        <p
          role="status"
          data-testid="anchor-selector-empty"
          style={{ margin: 0, fontSize: "13px", color: tokens.mutedText }}
        >
          {emptyMessage}
        </p>
      ) : (
        <>
          <select
            id={selectId}
            value={value}
            onChange={(e) => {
              const nextId = e.target.value;
              onChange(nextId ? getAnchorById(nextId) : undefined);
            }}
            style={selectStyle}
          >
            <option value="">Choose an anchor...</option>
            {anchors.map((anchor) => {
              const assetCodes = anchor.assets.map((a) => a.code).join(", ");
              return (
                <option key={anchor.id} value={anchor.id}>
                  {anchor.name} ({anchor.homeDomain}){assetCodes ? ` — ${assetCodes}` : ""}
                </option>
              );
            })}
          </select>

          {selectedAnchor && (
            <div
              data-testid="anchor-selector-details"
              style={{ fontSize: "12px", color: tokens.mutedText }}
            >
              <span>{selectedAnchor.homeDomain}</span>
              {selectedAnchor.assets.length > 0 && (
                <span>
                  {" · "}
                  Assets: {selectedAnchor.assets.map((a) => a.code).join(", ")}
                </span>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
