import { test, expect } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
test("officer imports and submits; reviewer publishes; analyst inspects and exports", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Demo account").selectOption("officer");
  await page.getByLabel("Password").fill("demo-officer");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByText("Synthetic sample — fabricated values"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Import selected mode" }).click();
  await expect(
    page.getByText(/Import complete: READY_FOR_REVIEW/),
  ).toBeVisible();
  await expect(page.getByText("MISSING_EXPECTED").first()).toBeVisible();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("Snapshot submitted.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Demo account").selectOption("reviewer");
  await page.getByLabel("Password").fill("demo-reviewer");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("button", { name: "Approve and publish" }),
  ).toBeEnabled();
  await page.getByLabel("Rejection reason").fill("Unsaved draft");
  await page.getByLabel("Data mode").selectOption("published");
  await expect(page.getByText("No imports in this mode.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Approve and publish" }),
  ).toHaveCount(0);
  await page.getByLabel("Data mode").selectOption("synthetic");
  await expect(page.getByLabel("Rejection reason")).toHaveValue("");
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Snapshot published.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Demo account").selectOption("analyst");
  await page.getByLabel("Password").fill("demo-analyst");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Inventory overview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "OpenDOSM source and metadata" }),
  ).toHaveCount(0);
  await page.getByLabel("Category").selectOption("net");
  await expect(
    page.getByRole("img", { name: "2023 · Not available" }),
  ).toBeVisible();
  await page.getByLabel("Year (optional)").fill("2023");
  await page.getByRole("button", { name: "Apply year" }).click();
  await expect(page.getByText("Not available", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Export pinned CSV" }),
  ).toHaveCount(0);
  await page.getByLabel("Category").selectOption("all");
  await expect(page.getByText("167", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "View row" }).first().click();
  await expect(page.getByText(/Source row/)).toBeVisible();
  await page.getByLabel("Category").selectOption("energy");
  await expect(page.getByText("Value lineage")).toHaveCount(0);
  await mkdir("artifacts", { recursive: true });
  await page.screenshot({ path: "artifacts/inventory.png", fullPage: true });
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export pinned CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("iklimtrace-inventory.csv");
  const csv = await readFile(await file.path(), "utf8");
  expect(csv).toContain("energy");
  expect(csv).not.toContain("waste");
  await page.getByLabel("Data mode").selectOption("published");
  await expect(
    page.getByText("No published snapshot for this mode."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Electricity estimator" }).click();
  await page
    .getByRole("combobox", { name: "Year", exact: true })
    .selectOption("2024");
  await page.getByLabel("Grid region").selectOption("peninsular");
  await page
    .getByLabel("Factor version")
    .selectOption("st-2022-2024-provisional");
  await page.getByLabel("Electricity consumption (kWh)").fill("1000");
  await page.getByRole("button", { name: "Calculate and save" }).click();
  await expect(
    page.getByText("740.000", { exact: false }).first(),
  ).toBeVisible();
  await mkdir("artifacts", { recursive: true });
  await page.screenshot({
    path: "artifacts/sprint04-demo.png",
    fullPage: true,
  });
});
