import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";

import { useAuthStore } from "@/features/auth/hooks/use-auth";
import { usePrivacyStore } from "@/hooks/use-privacy";
import { createAccountSummary, createRequestLogEntry, createRequestLogsResponse } from "@/test/mocks/factories";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils";
import ActivityPage from "./activity-page";
import { RouteMap } from "./route-map";

vi.mock("./routing-brain", () => ({
  RoutingBrain: ({ creates, streams }: { creates: number; streams: number }) =>
    <output aria-label="Brain input">{creates}/{streams}</output>,
}));

beforeEach(() => {
  server.use(
    http.get("/api/dashboard/activity/signals", () => HttpResponse.json([])),
    http.get("/api/dashboard/activity/quotes", () => HttpResponse.json({ "alternate-model": 0.0027 })),
  );
});

it("drives the visual from current leases and shows recorded reasoning separately", async () => {
  server.use(
    http.get("/api/dashboard/activity", () => HttpResponse.json([{ accountId: "route-a", creates: 1, streams: 2 }])),
    http.get("/api/request-logs", () => HttpResponse.json(createRequestLogsResponse([
      createRequestLogEntry({ reasoningEffort: "high", reasoningTokens: 317 }),
    ], 1, false))),
  );
  renderWithProviders(<ActivityPage />);
  expect(await screen.findByText("route-a")).toBeVisible();
  expect(screen.getByLabelText("Brain input")).toHaveTextContent("1/2");
  expect(await screen.findByText("317")).toBeVisible();
  expect(screen.getByLabelText("Reasoning effort · high")).toBeVisible();
  expect(await screen.findByText("$0.0027")).toBeVisible();
});

it("shows the client independently of the account, request kind and socket owner", async () => {
  server.use(
    http.get("/api/dashboard/activity", () => HttpResponse.json([])),
    http.get("/api/request-logs", () => HttpResponse.json(createRequestLogsResponse([
      createRequestLogEntry({ accountId: null, useragentGroup: "codex_vscode", requestKind: "prewarm", connectionOwner: "helper.exe (PID 42)" }),
      ...["codex-tui", "opencode", null].map((useragentGroup, i) => createRequestLogEntry({ requestId: String(i), useragentGroup })),
    ], 4, false))),
  );
  renderWithProviders(<ActivityPage />);
  expect(await screen.findByRole("cell", { name: "VS Code extension" })).toBeVisible();
  expect(screen.getByRole("cell", { name: "Codex CLI" })).toBeVisible();
  expect(screen.getByRole("cell", { name: "opencode" })).toBeVisible();
  expect(screen.getByRole("cell", { name: "Unknown client" })).toBeVisible();
  expect(screen.getByText("VS Code extension · Prewarm")).toBeVisible();
  expect(screen.getByText("helper.exe (PID 42)")).toBeVisible();
});

it("distinguishes a failed snapshot from an idle router", async () => {
  server.use(http.get("/api/dashboard/activity", () => new HttpResponse(null, { status: 503 })));
  renderWithProviders(<ActivityPage />);
  expect((await screen.findAllByText("Live data unavailable")).length).toBeGreaterThan(0);
  expect(screen.queryByText("Idle")).toBeNull();
  expect(screen.getByLabelText("Brain input")).toHaveTextContent("0/0");
});

it("blurs Activity account labels while keeping quota, balances and banked resets readable", async () => {
  const permissions = useAuthStore.getState().permissions;
  const blurred = usePrivacyStore.getState().blurred;
  useAuthStore.setState({ permissions: ["accounts:read:all"] });
  usePrivacyStore.setState({ blurred: true });
  server.use(
    http.get("/api/dashboard/activity", () => HttpResponse.json([])),
    http.get("/api/request-logs", () => HttpResponse.json(createRequestLogsResponse([createRequestLogEntry()], 1, false))),
    http.get("/api/accounts", () => HttpResponse.json({ accounts: [createAccountSummary({
      availableResetCredits: 3, remainingCreditsSecondary: 104.25, creditsBalance: 7.5,
    })] })),
  );
  const view = renderWithProviders(<ActivityPage />);
  try {
    expect(await screen.findByText("104.25")).toBeVisible();
    expect(screen.getByText("7.50")).toBeVisible();
    expect(screen.getByText("Banked resets").nextElementSibling).toHaveTextContent("3");
    expect(screen.getByText("67.00%")).toBeVisible();
    const name = "primary@example.com";
    await waitFor(() => expect(screen.getAllByText(name)).toHaveLength(3));
    for (const label of screen.getAllByText(name)) expect(label).toHaveClass("privacy-blur");
    expect(screen.queryByTitle(name)).toBeNull();
    expect(screen.getByText("67.00%").closest(".privacy-blur")).toBeNull();

    act(() => usePrivacyStore.setState({ blurred: false }));
    for (const label of screen.getAllByText(name)) expect(label).not.toHaveClass("privacy-blur");
    expect(screen.getByTitle(name)).toBeVisible();
  } finally {
    view.unmount();
    useAuthStore.setState({ permissions });
    usePrivacyStore.setState({ blurred });
  }
});

it("remembers the comparison model across visits and requests without a quote", async () => {
  let prices: Record<string, number> = { "gpt-mini": 0.01, "saved-model": 0.02 };
  server.use(
    http.get("/api/dashboard/activity", () => HttpResponse.json([])),
    http.get("/api/request-logs", () => HttpResponse.json(createRequestLogsResponse([createRequestLogEntry()], 1, false))),
    http.get("/api/dashboard/activity/quotes", () => HttpResponse.json(prices)),
  );
  try {
    const first = renderWithProviders(<ActivityPage />);
    const user = userEvent.setup();
    await screen.findByText("$0.01");
    await user.click(screen.getByRole("combobox", { name: "Compare model" }));
    await user.click(await screen.findByRole("option", { name: "saved-model" }));
    expect(await screen.findByText("$0.02")).toBeVisible();
    first.unmount();

    prices = { "gpt-mini": 0.01 };
    const second = renderWithProviders(<ActivityPage />);
    expect(await screen.findByRole("combobox", { name: "Compare model" })).toHaveTextContent("saved-model");
    second.unmount();

    prices["saved-model"] = 0.03;
    renderWithProviders(<ActivityPage />);
    expect(await screen.findByText("$0.03")).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Compare model" })).toHaveTextContent("saved-model");
  } finally {
    window.localStorage.removeItem("codex-lb-activity-compare-model");
  }
});

it("keeps account colors on both halves of shared routes when live traffic reorders accounts", () => {
  const rows = ["alpha", "beta", "gamma"].map(accountId => createRequestLogEntry({ accountId }));
  const map = (active: string) => <RouteMap rows={rows} usage={[]} signals={[]} accounts={[]}
    leases={[{ accountId: active, creates: 1, streams: 0 }]} creates={1} streams={0} label={id => id ?? ""} />;
  const view = renderWithProviders(map("alpha"));
  function readRoutes() {
    const ports = new Set<string>();
    const colors = rows.map(row => {
      const node = screen.getByTitle(row.accountId!).closest("g")!;
      const color = node.style.color;
      expect(color).toBeTruthy();
      const incoming = node.querySelector("path")!.getAttribute("d")!;
      const end = incoming.split(" ").at(-1);
      const outgoing = Array.from(view.container.querySelectorAll<SVGPathElement>("path.route-wire"))
        .find(path => path.getAttribute("d")?.startsWith("M450 " + end + " "));
      expect(outgoing?.parentElement?.style.color).toBe(color);
      ports.add(end!);
      return color;
    });
    expect(ports.size).toBe(3);
    expect(new Set(colors).size).toBe(3);
    return colors;
  }
  const initial = readRoutes();
  view.rerender(map("gamma"));
  expect(readRoutes()).toEqual(initial);
});

it("keeps the comparison menu and feed rows mounted when newer requests arrive", async () => {
  const user = userEvent.setup();
  const first = createRequestLogEntry({ model: "first-model", tokens: 0 });
  const next = createRequestLogEntry({ requestId: "next", model: "next-model", tokens: 0, inputTokens: 900 });
  let recent = [first];
  server.use(
    http.get("/api/dashboard/activity", () => HttpResponse.json([])),
    http.get("/api/request-logs", () => HttpResponse.json(createRequestLogsResponse(recent, recent.length, false))),
    http.get("/api/dashboard/activity/quotes", ({ request }) => HttpResponse.json({
      "gpt-mini": 0.01,
      "compare-target": new URL(request.url).searchParams.get("input_tokens") === "900" ? 0.07 : 0.03,
    })),
  );
  const view = renderWithProviders(<ActivityPage />);
  try {
    await screen.findByText("$0.01");
    const existingRow = screen.getByRole("cell", { name: "first-model" }).closest("tr");
    await user.click(screen.getByRole("combobox", { name: "Compare model" }));
    const option = await screen.findByRole("option", { name: "compare-target" });
    const focus = document.activeElement;
    recent = [next, first];
    await act(async () => {
      await view.queryClient.refetchQueries({ queryKey: ["dashboard", "activity", "recent"] });
    });
    await waitFor(() => expect(view.container.querySelector("tbody tr")).toHaveTextContent("next-model"));
    expect(view.container.querySelectorAll("tbody tr")[1]).toBe(existingRow);
    expect(screen.getByRole("option", { name: "compare-target" })).toBe(option);
    expect(document.activeElement).toBe(focus);
    await user.click(option);
    expect(await screen.findByText("$0.07")).toBeVisible();
    expect(screen.queryByRole("listbox")).toBeNull();
  } finally {
    window.localStorage.removeItem("codex-lb-activity-compare-model");
  }
});
