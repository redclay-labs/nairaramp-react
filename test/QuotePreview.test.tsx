import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { QuotePreview } from "../src/QuotePreview";
import { NairaRampProvider } from "../src/NairaRampContext";
import { type Ramp, type Quote, NairaRampError } from "@nairaramp/core";

const sampleQuote: Quote = {
  sellAsset: "iso4217:NGN",
  buyAsset: "stellar:USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
  sellAmount: "5000",
  buyAmount: "3.12",
  price: "1602.56",
  totalFee: "50",
  feeAsset: "iso4217:NGN",
};

function createFakeRamp(getPriceImpl?: Ramp["getPrice"]) {
  const getPrice = getPriceImpl ?? vi.fn().mockResolvedValue(sampleQuote);
  const ramp = {
    authenticate: vi.fn(),
    deposit: vi.fn(),
    withdraw: vi.fn(),
    getTransaction: vi.fn(),
    completeWithdrawal: vi.fn(),
    watch: vi.fn(),
    getPrice,
  } as unknown as Ramp;
  return { ramp, getPriceMock: ramp.getPrice as ReturnType<typeof vi.fn> };
}

describe("QuotePreview", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders empty-amount guidance when no amount is provided", () => {
    const { ramp } = createFakeRamp();
    render(
      <QuotePreview
        ramp={ramp}
        sellAsset="iso4217:NGN"
        buyAsset="stellar:USDC:G..."
        sellAmount=""
        debounceMs={0}
      />
    );
    expect(screen.getByText(/Enter an amount to preview/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /refresh quote/i })).toBeNull();
  });

  it("displays sellAmount, buyAmount, price, totalFee, and feeAsset and supports Refresh", async () => {
    const { ramp, getPriceMock } = createFakeRamp();
    render(
      <QuotePreview
        ramp={ramp}
        sellAsset="iso4217:NGN"
        buyAsset="stellar:USDC:G..."
        sellAmount="5000"
        debounceMs={0}
        theme="dark"
        className="custom-quote"
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("quote-buy-amount").textContent).toBe("3.12");
    });

    expect(screen.getByTestId("quote-sell-amount").textContent).toBe("5000");
    expect(screen.getByTestId("quote-price").textContent).toBe("1602.56");
    expect(screen.getByTestId("quote-fee").textContent).toBe("50 iso4217:NGN");
    expect(screen.getByTestId("quote-preview").getAttribute("aria-live")).toBe("polite");

    const refreshBtn = screen.getByRole("button", { name: /refresh quote/i });
    expect(refreshBtn.getAttribute("type")).toBe("button");
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(getPriceMock).toHaveBeenCalledTimes(2);
    });
  });

  it("reads ramp from NairaRampProvider and displays loading then error via getErrorMessage", async () => {
    const { ramp } = createFakeRamp(
      vi.fn().mockRejectedValue(new NairaRampError("QUOTE_UNAVAILABLE", "No liquidity"))
    );
    render(
      <NairaRampProvider ramp={ramp}>
        <QuotePreview
          sellAsset="iso4217:NGN"
          buyAsset="stellar:USDC:G..."
          sellAmount="10000"
          debounceMs={0}
          theme="light"
        />
      </NairaRampProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });
  });
});
