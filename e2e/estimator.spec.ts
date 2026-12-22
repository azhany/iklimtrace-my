import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("analyst creates and retrieves a separate electricity estimate", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Demo account").selectOption("analyst");
  await page.getByLabel("Password").fill("demo-analyst");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Electricity estimator" }).click();
  await expect(
    page.getByText("Separate from national inventory."),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Year", exact: true })
    .selectOption("2024");
  await page.getByLabel("Grid region").selectOption("peninsular");
  await page
    .getByLabel("Factor version")
    .selectOption("st-2022-2024-provisional");
  await expect(page.getByText("0.740 kg CO₂e/kWh")).toBeVisible();
  await page.getByLabel("Electricity consumption (kWh)").fill("1000");
  await page.getByRole("button", { name: "Calculate and save" }).click();
  await expect(
    page.getByText("740.000", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByText("0.740", { exact: false }).first()).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download receipt JSON" }).click();
  const file = await download;
  const receipt = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(receipt.kg_co2e).toBe("740.000");
  expect(receipt.t_co2e).toBe("0.740");
  expect(receipt.boundary).toBe("illustrative_grid_electricity");
  await page.getByLabel("Retrieve an earlier receipt by ID").fill(receipt.id);
  await page.getByRole("button", { name: "Retrieve receipt" }).click();
  await expect(page.getByText(receipt.id, { exact: true })).toBeVisible();
  await page.getByLabel("Retrieve an earlier receipt by ID").fill("invalid");
  await page.getByRole("button", { name: "Retrieve receipt" }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid ID");
  await expect(
    page.getByRole("button", { name: "Download receipt JSON" }),
  ).toHaveCount(0);
  await page.getByLabel("Electricity consumption (kWh)").fill("-1");
  await page.getByRole("button", { name: "Calculate and save" }).click();
  await expect(page.getByRole("alert")).toContainText("non-negative decimal");
});
