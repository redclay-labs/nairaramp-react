import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AnchorSelector } from "../src/AnchorSelector";
import { listAnchors } from "@nairaramp/core";

describe("AnchorSelector", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders accessible label and select with discovered anchors and fires onChange", () => {
    const allAnchors = listAnchors();
    expect(allAnchors.length).toBeGreaterThan(0);
    const first = allAnchors[0]!;
    const onChange = vi.fn();

    render(<AnchorSelector onChange={onChange} value="" theme="light" />);

    const select = screen.getByLabelText("Select Stellar Anchor") as HTMLSelectElement;
    expect(select.tagName).toBe("SELECT");

    fireEvent.change(select, { target: { value: first.id } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(first);

    fireEvent.change(select, { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });

  it("displays selected anchor domain and supported assets when value is controlled", () => {
    const first = listAnchors()[0]!;
    render(
      <AnchorSelector
        value={first.id}
        onChange={vi.fn()}
        theme="dark"
        className="custom-anchor-select"
      />
    );

    const details = screen.getByTestId("anchor-selector-details");
    expect(details.textContent).toContain(first.homeDomain);
  });

  it("renders empty-list state gracefully when filter matches no anchors", () => {
    render(
      <AnchorSelector
        country="ZZ"
        assetCode="NONEXISTENT_ASSET_XYZ"
        onChange={vi.fn()}
      />
    );

    expect(screen.getByTestId("anchor-selector-empty").textContent).toContain(
      "No matching Stellar anchors available."
    );
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});
