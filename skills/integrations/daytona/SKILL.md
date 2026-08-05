---
name: daytona
description: Manage customer-owned Daytona Cloud sandboxes, snapshots, and volumes through the bounded Daytona control-plane CLI.
---

# Customer Daytona Control Plane

Use this skill only for the connected customer Daytona Cloud account. Felan's
platform runtime account uses separate `DAYTONA_*` variables and is outside
this skill.

## Bundled CLI

Run the bundled CLI from this skill directory:

```bash
node ./cli/dist/cli.js --help
```

The CLI reads only `CUSTOMER_DAYTONA_API_KEY` and the optional
`CUSTOMER_DAYTONA_TARGET`. It uses the official Daytona TypeScript SDK, a
fixed Daytona Cloud API URL, finite operation timeouts, and bounded sanitized
JSON output. Never put credentials in command arguments, prompts, files, or
output.

## Supported operations

Reads:

```bash
daytona-cli sandbox list --limit 20
daytona-cli sandbox get --id <sandbox-id-or-name>
daytona-cli snapshot list --limit 20
daytona-cli snapshot get --id <snapshot-name>
daytona-cli volume list --limit 20
daytona-cli volume get --id <volume-name>
```

Mutations:

```bash
daytona-cli sandbox create [--name <name>] [--snapshot <name> | --image <image>] [--language <language>]
daytona-cli sandbox start --id <sandbox-id-or-name>
daytona-cli sandbox stop --id <sandbox-id-or-name>
daytona-cli sandbox delete --id <sandbox-id-or-name>
daytona-cli snapshot create --name <name> --image <image>
daytona-cli snapshot delete --id <snapshot-name>
daytona-cli volume create --name <name>
daytona-cli volume delete --id <volume-name>
```

The CLI intentionally has no arbitrary API, workload shell, filesystem, Git,
port, session, resize, lifecycle-setting, secret, registry, runner, region,
or audit-log passthrough.

## Workflow

1. Confirm that the required identifiers and the requested operation are in
   scope. Use list/get before mutating an existing resource.
2. For every mutation, explain the exact Daytona resource and action, then ask
   for clear user confirmation immediately before running the CLI command.
3. If the user declines, cancels, or does not clearly confirm, stop without
   invoking the CLI. Do not retry a cancelled mutation.
4. After a confirmed mutation, report only the sanitized CLI result and any
   operation-specific blocker. Provider errors must remain sanitized.

Use least-privilege customer API keys and verify the result in the connected
customer Daytona organization. This integration manages the customer account
only; it never provisions, replaces, configures, or funds Felan's own runtime
sandboxes.
