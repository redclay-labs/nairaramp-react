import { renderToString } from "react-dom/server";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import {
  StatusTimeline,
  STATUS_MAP,
  TIMELINE_STEPS,
  YORUBA_LABELS,
  HAUSA_LABELS,
  IGBO_LABELS,
  PIDGIN_LABELS,
  type TimelineStep,
} from "../src/StatusTimeline";
import type { TransactionStatus } from "@nairaramp/core";

const ALL_STATUSES: readonly TransactionStatus[] = [
  "incomplete",
  "pending_user_transfer_start",
  "pending_user_transfer_complete",
  "pending_external",
  "pending_anchor",
  "pending_stellar",
  "pending_trust",
  "pending_user",
  "completed",
  "refunded",
  "expired",
  "no_market",
  "too_small",
  "too_large",
  "error",
] as const;

describe("StatusTimeline Component", () => {
  afterEach(() => {
    cleanup();
  });
  it("renders and shows the expected label for every TransactionStatus (loop over the full list)", () => {
    for (const status of ALL_STATUSES) {
      const mapping = STATUS_MAP[status];
      const { unmount } = render(
        <StatusTimeline status={status} message={`Message for ${status}`} />
      );

      // Verify the expected label for this status is rendered in the document
      expect(screen.getByText(mapping.label)).toBeTruthy();

      if (mapping.kind === "step") {
        // Must render the <ol> timeline
        const ol = screen.getByRole("list", { name: "Payment status timeline" });
        expect(ol).toBeTruthy();

        // The step corresponding to activeIndex must have aria-current="step"
        const activeItem = screen.getByText(mapping.label).closest("li");
        expect(activeItem).toBeTruthy();
        expect(activeItem?.getAttribute("aria-current")).toBe("step");

        // Verify earlier steps do NOT have aria-current="step"
        const allItems = screen.getAllByRole("listitem");
        expect(allItems).toHaveLength(6);

        for (let i = 0; i < 6; i++) {
          const item = allItems[i]!;
          if (i === mapping.stepIndex) {
            expect(item.getAttribute("aria-current")).toBe("step");
          } else {
            expect(item.getAttribute("aria-current")).toBeNull();
          }
        }
      } else {
        // Failure status: must render plain failure line plus anchor message
        expect(screen.getByText(`Message for ${status}`)).toBeTruthy();
        // Failure status must NOT render the <ol> timeline
        expect(
          screen.queryByRole("list", { name: "Payment status timeline" })
        ).toBeNull();
      }

      unmount();
      cleanup();
    }
  });

  it("renders default Started step as active when status is undefined", () => {
    const { container } = render(<StatusTimeline status={undefined} />);

    const ol = screen.getByRole("list", { name: "Payment status timeline" });
    expect(ol).toBeTruthy();

    const activeItem = screen.getByText("Started").closest("li");
    expect(activeItem?.getAttribute("aria-current")).toBe("step");

    // Container width constraints
    const rootDiv = container.firstChild as HTMLElement;
    expect(rootDiv.style.width).toBe("100%");
    expect(rootDiv.style.maxWidth).toBe("420px");
  });

  it("supports custom translations via the optional labels prop", () => {
    const customLabels: Partial<Record<TimelineStep, string>> = {
      Started: "Iniciado",
      "Waiting for your payment": "En attente de paiement",
      "Anchor processing": "Traitement de l'ancre",
    };

    render(
      <StatusTimeline
        status="pending_anchor"
        labels={customLabels}
      />
    );

    // Custom translated label should appear
    expect(screen.getByText("Traitement de l'ancre")).toBeTruthy();
    expect(screen.getByText("Iniciado")).toBeTruthy();
    expect(screen.getByText("En attente de paiement")).toBeTruthy();

    // Untranslated step should use default English label
    expect(screen.getByText("Payment received")).toBeTruthy();
    expect(screen.getByText("Sending on Stellar")).toBeTruthy();
    expect(screen.getByText("Completed")).toBeTruthy();

    // Active step should correspond to Anchor processing ("Traitement de l'ancre")
    const activeItem = screen.getByText("Traitement de l'ancre").closest("li");
    expect(activeItem?.getAttribute("aria-current")).toBe("step");
  });

  it("renders failure statuses with role='alert' and anchor message when provided", () => {
    render(
      <StatusTimeline
        status="expired"
        message="The deposit window expired after 24 hours."
      />
    );

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Expired")).toBeTruthy();
    expect(
      screen.getByText("The deposit window expired after 24 hours.")
    ).toBeTruthy();
  });

  it("renders failure status without message when message is not given", () => {
    render(<StatusTimeline status="too_small" />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Too small")).toBeTruthy();
  });

  it("renders message on in-progress status when provided", () => {
    render(
      <StatusTimeline
        status="pending_stellar"
        message="Stellar transaction submitted to network"
      />
    );

    expect(
      screen.getByText("Stellar transaction submitted to network")
    ).toBeTruthy();
    expect(screen.getByText("Sending on Stellar")).toBeTruthy();
  });

  it("exports Nigerian language label sets covering all 6 timeline steps", () => {
    const labelSets = [YORUBA_LABELS, HAUSA_LABELS, IGBO_LABELS, PIDGIN_LABELS];

    for (const labelSet of labelSets) {
      expect(Object.keys(labelSet)).toEqual([...TIMELINE_STEPS]);
      const { unmount } = render(
        <StatusTimeline status="pending_anchor" labels={labelSet} />
      );
      for (const step of TIMELINE_STEPS) {
        expect(screen.getByText(labelSet[step])).toBeTruthy();
      }
      unmount();
      cleanup();
    }
  });

  it("applies light and dark theme styles across step and failure states", () => {
    const { container, rerender } = render(
      <StatusTimeline status="pending_anchor" theme="dark" />
    );

    const darkRoot = container.firstChild as HTMLElement;
    expect(darkRoot.style.color).toBe("rgb(249, 250, 251)");

    rerender(<StatusTimeline status="error" theme="dark" message="Failed" />);
    const darkAlert = container.firstChild as HTMLElement;
    expect(darkAlert.style.backgroundColor).toBe("rgb(69, 10, 10)");

    rerender(<StatusTimeline status="error" theme="light" message="Failed" />);
    const lightAlert = container.firstChild as HTMLElement;
    expect(lightAlert.style.backgroundColor).toBe("rgb(254, 242, 242)");
  });

  it("applies custom className and style overrides in both step and failure views", () => {
    const { container, rerender } = render(
      <StatusTimeline
        status="pending_anchor"
        className="timeline-box"
        style={{ marginBottom: "20px", maxWidth: "600px" }}
      />
    );

    const stepRoot = container.firstChild as HTMLElement;
    expect(stepRoot.className).toBe("timeline-box");
    expect(stepRoot.style.marginBottom).toBe("20px");
    expect(stepRoot.style.maxWidth).toBe("600px");
    expect(stepRoot.style.width).toBe("100%");

    rerender(
      <StatusTimeline
        status="error"
        className="timeline-failure-box"
        style={{ marginBottom: "24px" }}
      />
    );

    const failureRoot = container.firstChild as HTMLElement;
    expect(failureRoot.className).toBe("timeline-failure-box");
    expect(failureRoot.style.marginBottom).toBe("24px");
  });

  it("renders safe fallback alert for unknown runtime status strings", () => {
    const { rerender } = render(
      <StatusTimeline status="custom_anchor_hold" message="Manual review" />
    );

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Unknown status")).toBeTruthy();
    expect(screen.getByText("Manual review")).toBeTruthy();

    // Prototype property names should also fall back safely
    rerender(<StatusTimeline status="toString" />);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Unknown status")).toBeTruthy();
  });

  it("exports all 6 timeline steps in correct order", () => {
    expect(TIMELINE_STEPS).toEqual([
      "Started",
      "Waiting for your payment",
      "Payment received",
      "Anchor processing",
      "Sending on Stellar",
      "Completed",
    ]);
  });

  it("supports custom failureLabels for terminal failure and unknown statuses", () => {
    const { rerender } = render(
      <StatusTimeline
        status="expired"
        failureLabels={{ Expired: "Akoko ti pari" }}
      />
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Akoko ti pari")).toBeTruthy();

    rerender(
      <StatusTimeline
        status="custom_unknown"
        failureLabels={{ "Unknown status": "Ipo aimọ" }}
      />
    );
    expect(screen.getByText("Ipo aimọ")).toBeTruthy();
  });

  it("renders a Stellar Expert link when stellarTransactionId is a valid 64-char hex hash", () => {
    const validHash = "a".repeat(64);
    const { rerender } = render(
      <StatusTimeline
        status="completed"
        stellarTransactionId={validHash}
        theme="light"
      />
    );
    const link = screen.getByRole("link", { name: "View on Stellar Expert" });
    expect(link.getAttribute("href")).toBe(
      `https://stellar.expert/explorer/testnet/tx/${validHash}`
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");

    rerender(
      <StatusTimeline
        status="completed"
        stellarTransactionId={validHash}
        network="mainnet"
        theme="dark"
      />
    );
    const mainnetLink = screen.getByRole("link", {
      name: "View on Stellar Expert",
    });
    expect(mainnetLink.getAttribute("href")).toBe(
      `https://stellar.expert/explorer/public/tx/${validHash}`
    );
  });

  it("omits the Stellar Expert link when stellarTransactionId is undefined or invalid", () => {
    const { rerender } = render(<StatusTimeline status="completed" />);
    expect(screen.queryByRole("link")).toBeNull();

    rerender(
      <StatusTimeline status="completed" stellarTransactionId="not-a-valid-hash" />
    );
    expect(screen.queryByRole("link")).toBeNull();

    rerender(
      <StatusTimeline status="completed" stellarTransactionId={"g".repeat(64)} />
    );
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("renders the Stellar Expert link cleanly during SSR (renderToString)", () => {
    const validHash = "f".repeat(64);
    const html = renderToString(
      <StatusTimeline
        status="completed"
        stellarTransactionId={validHash}
        network="mainnet"
        theme="dark"
      />
    );
    expect(html).toContain(
      `https://stellar.expert/explorer/public/tx/${validHash}`
    );
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
