import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "docs/qa/2026-12-01-figma-screen-manifest.json");
const inventoryPath = path.join(root, "docs/qa/2026-12-02-figma-control-inventory.json");
const targetPath = path.join(root, "docs/qa/2026-12-02-figma-target-node-metadata.json");

const [manifest, inventory, targetMetadata] = await Promise.all([
  readFile(manifestPath, "utf8").then(JSON.parse),
  readFile(inventoryPath, "utf8").then(JSON.parse),
  readFile(targetPath, "utf8").then(JSON.parse),
]);

manifest.design.androidAcceptance = {
  apiLevel: 28,
  androidVersion: "Android 9",
  device: "BlueStacks 5",
  emulatorBuild: "5.22.296.1002",
  deviceProfile: "SM-G998B (p3sxxx)",
  androidBuild: "G998BXXU4BULF",
  adbSerial: "127.0.0.1:5555",
  runtime: "Expo Go 58.0.6",
  physicalResolutionPx: { width: 540, height: 960 },
  densityDpi: 240,
  defaultViewportDp: { width: 360, height: 640 },
  testOverrideResolutionPx: { width: 585, height: 1266 },
  viewportDp: { width: 390, height: 844 },
  secondaryWidthDp: 360,
  largeFontScale: 1.3,
  agreedOn: "2026-12-02",
};

const screenRows = new Map(
  [...manifest.primary, ...manifest.supporting, ...manifest.variants].map(row => [row.id, row]),
);
const nodeToRow = new Map();
for (const frame of inventory.frames) {
  nodeToRow.set(frame.node, frame.row);
  if (frame.parent) nodeToRow.set(frame.parent, frame.row);
  for (const control of frame.controls) nodeToRow.set(control.node, frame.row);
}

function reactionEffect(reaction, row, control, targetRows) {
  const [trigger, action, targetNode] = reaction;
  const targetMetadata = targetNode ? targetMetadataMap[targetNode] : undefined;
  const base = { trigger, action, targetNode: targetNode ?? null };
  if (action === "NODE") {
    const destinationRow = targetRows[0] ?? nodeToRow.get(targetNode);
    return {
      ...base,
      effect: destinationRow ? "navigate-to-release-state" : "follow-prototype-node",
      destinationRow: destinationRow ?? null,
      targetName: targetMetadata?.name ?? null,
      targetDisposition: targetMetadata?.disposition ?? (destinationRow ? "release-state" : "target-not-captured"),
      payloadStatus: targetMetadata || destinationRow ? "captured" : "unresolved-target",
      followUpIssue: targetMetadata || destinationRow ? null : row.issue,
    };
  }
  if (action === "BACK") return { ...base, effect: "navigate-back", payloadStatus: "captured", followUpIssue: null };
  if (action === "CLOSE") return { ...base, effect: "dismiss-overlay", payloadStatus: "captured", followUpIssue: null };
  if (action === "AFTER_TIMEOUT") {
    const destinationRow = targetNode ? nodeToRow.get(targetNode) : undefined;
    return {
      ...base,
      effect: "transition-after-timeout",
      destinationRow: destinationRow ?? null,
      targetName: targetMetadata?.name ?? null,
      payloadStatus: destinationRow || targetMetadata ? "captured" : "unresolved-target",
      followUpIssue: destinationRow || targetMetadata ? null : row.issue,
    };
  }
  const effects = {
    SET_VARIABLE: "update-prototype-variable",
    SET_VARIABLE_MODE: "change-component-variant",
    CONDITIONAL: "evaluate-prototype-condition",
    URL: "open-external-url",
  };
  if (effects[action]) {
    return {
      ...base,
      effect: effects[action],
      payloadStatus: "unavailable-in-capture",
      followUpIssue: row.issue,
      unresolvedReason: `${action} reaction value is not present in the captured Figma reaction payload; inspect ${row.id}/${control.node} before binding a product mutation.`,
    };
  }
  return {
    ...base,
    effect: "unclassified-prototype-reaction",
    payloadStatus: "unavailable-in-capture",
    followUpIssue: row.issue,
    unresolvedReason: `No implementation mapping exists for reaction action ${action}.`,
  };
}

const capturedActions = JSON.parse(await readFile(path.join(root, "docs/qa/issue-66-prototype-actions.json"), "utf8"));
const targetMetadataMap = targetMetadata.unmanifestedPrototypeTargets;
const unresolvedByAction = {};
for (const frame of inventory.frames) {
  const row = screenRows.get(frame.row);
  if (!row) throw new Error(`Missing manifest row ${frame.row}`);
  for (const control of frame.controls) {
    control.contract.owner = row.owner;
    control.contract.ownerIssue = row.issue;
    control.contract.domainContractRef = row.apiGroup;
    const actions = (capturedActions[control.node] ?? []).flatMap(({ trigger, actions }) =>
      actions.map(action => ({ trigger, action })),
    );
    control.contract.prototypeEffects = (control.actions ?? []).map(reaction => {
      const effect = reactionEffect(reaction, row, control, control.contract.destinationRows ?? []);
      if (effect.payloadStatus === "unavailable-in-capture") {
        const index = actions.findIndex(item => item.trigger === reaction[0] && item.action.type === reaction[1]);
        if (index >= 0) {
          const { action } = actions.splice(index, 1)[0];
          return { trigger: effect.trigger, action: effect.action, targetNode: effect.targetNode, effect: effect.effect,
            prototypeAction: action, payloadStatus: "captured", followUpIssue: null };
        }
      }
      if (effect.payloadStatus === "unavailable-in-capture" || effect.payloadStatus === "unresolved-target") {
        unresolvedByAction[effect.action] = (unresolvedByAction[effect.action] ?? 0) + 1;
      }
      return effect;
    });
  }
}

inventory.controlContractVersion = 2;
inventory.targetNodeMetadata = targetMetadataMap;
inventory.unresolvedReactionAudit = {
  countedAt: "2026-12-02",
  unresolvedByAction,
  note: "A Figma reaction with an unavailable payload is explicitly blocked for its owning issue; no endpoint or field is inferred. Exact target nodes are retained and target metadata is linked when captured.",
};

await Promise.all([
  writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`),
  writeFile(inventoryPath, `${JSON.stringify(inventory)}\n`),
]);
console.log(JSON.stringify({ targetApi: 28, controlCount: inventory.coverage.controls, unresolvedByAction }));
