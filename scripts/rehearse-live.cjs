const { chromium } = require(process.cwd() + "/node_modules/playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const login = async (role) => {
      await p.getByLabel("Demo account").selectOption(role);
      await p.getByLabel("Password").fill("demo-" + role);
      await click("Sign in");
    };
    await p.goto("http://127.0.0.1:15174");
    await login("officer");
    await p.getByLabel("Data mode").selectOption("published");
    await click("Import selected mode");
    await p.getByText(/Import complete: READY_FOR_REVIEW/).waitFor();
    await click("Submit for review");
    await p.getByText("Snapshot submitted.").waitFor();
    await click("Sign out");
    await login("reviewer");
    await p.getByText("238 / 234").waitFor();
    await click("Approve and publish");
    await p.getByText("Snapshot published.").waitFor();
    await click("Sign out");
    await login("analyst");
    await p.getByText(/OpenDOSM · NRES/).waitFor();
    assert.equal(await p.locator("tbody tr").count(), 234);
    await p.getByLabel("Year (optional)").fill("2023");
    await click("Apply year");
    await p.getByText("Not available", { exact: true }).waitFor();
    assert.equal(
      await p.getByRole("cell", { name: "estimated", exact: true }).count(),
      5,
    );
    await p.screenshot({ path: "artifacts/opendosm.png", fullPage: true });
    await p.getByLabel("Data mode").selectOption("synthetic");
    await p.getByText(/Fabricated sample ·/).waitFor();
    assert.equal(
      await p.getByRole("cell", { name: "estimated", exact: true }).count(),
      0,
    );
    console.log("Live isolated browser workflow passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
