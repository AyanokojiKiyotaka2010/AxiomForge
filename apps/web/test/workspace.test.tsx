// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Workspace } from "../components/layout/Workspace";

afterEach(cleanup);
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

it("renders the three regions with unbuilt controls disabled", () => {
  render(<Workspace />);
  expect(screen.getByRole("main")).toBeTruthy();
  expect(screen.getAllByRole("complementary")).toHaveLength(2);
  for (const name of ["Open folder", "Open ZIP"]) expect(button(name).disabled).toBe(false);
  for (const name of ["Analyze", "Export", "Pull requests", "Settings", "Folder", "Code"])
    expect(button(name).disabled).toBe(true);
});

it("switches tabs", () => {
  render(<Workspace />);
  fireEvent.click(screen.getByRole("tab", { name: "Recents" }));
  expect(screen.getByRole("tab", { name: "Recents" }).getAttribute("aria-selected")).toBe("true");
  expect(screen.getByText(/No recent sessions/)).toBeTruthy();
});

it("checks an address and resets", () => {
  render(<Workspace />);
  const input = screen.getByLabelText<HTMLInputElement>("Repository", { selector: "input" });
  fireEvent.change(input, { target: { value: "facebook/react" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByRole("status").textContent).toContain("Recognised facebook/react");
  fireEvent.click(button("Reset"));
  expect(input.value).toBe("");
});

it("opens and closes a drawer", () => {
  render(<Workspace />);
  fireEvent.click(button("Inspector"));
  expect(button("Inspector").getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(screen.getAllByRole("button", { name: "Close" })[1]!);
  expect(button("Inspector").getAttribute("aria-expanded")).toBe("false");
});
