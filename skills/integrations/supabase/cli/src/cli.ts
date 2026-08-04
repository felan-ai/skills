import { executeReadOnlyQuery } from './client';
import {
  buildInspectSql,
  parseRowLimit,
  parseSchemas,
  validateStatement,
  wrapQuery,
} from './sql';

type OptionSpec = Record<string, 'boolean' | 'value'>;

const HELP = `supabase-cli — Read-only customer Supabase database CLI

Usage:
  supabase-cli query --sql "SELECT ..." [--row-limit N]
  supabase-cli inspect [--schemas public,other] [--include-columns]

Commands:
  query      Run one SELECT or WITH statement with a bounded row limit
  inspect    List tables, or columns when --include-columns is set

Environment Variables:
  CUSTOMER_SUPABASE_ACCESS_TOKEN  Supabase Management API access token
  CUSTOMER_SUPABASE_PROJECT_REF   20-character lowercase alphanumeric project ref

Options:
  --sql <statement>       SQL for query (required, maximum 8 KiB)
  --row-limit <N>         Result row limit from 1 to 100 (default: 50)
  --schemas <list>        1 to 8 comma-separated schemas (default: public)
  --include-columns       Inspect columns instead of tables
  --help, -h              Show this help message`;

export function parseOptions(args: string[], spec: OptionSpec): Record<string, string | boolean> {
  const options: Record<string, string | boolean> = {};

  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (!arg.startsWith('--')) {
      throw new Error('Unexpected argument. Use --help for usage.');
    }

    const name = arg.slice(2);
    const kind = spec[name];
    if (!kind) {
      throw new Error('Unknown option. Use --help for usage.');
    }
    if (name in options) {
      throw new Error(`Option may only be provided once: --${name}`);
    }

    if (kind === 'boolean') {
      options[name] = true;
      continue;
    }

    const value = args[index + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Option requires a value: --${name}`);
    }
    options[name] = value;
    index++;
  }

  return options;
}

function printJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

export async function run(args: string[]): Promise<void> {
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    process.stdout.write(`${HELP}\n`);
    return;
  }

  const command = args[0];
  if (command === 'query') {
    const options = parseOptions(args.slice(1), {
      sql: 'value',
      'row-limit': 'value',
    });
    const statement = validateStatement(options.sql as string | undefined);
    const limit = parseRowLimit(options['row-limit'] as string | undefined);
    printJson(await executeReadOnlyQuery(wrapQuery(statement, limit)));
    return;
  }

  if (command === 'inspect') {
    const options = parseOptions(args.slice(1), {
      schemas: 'value',
      'include-columns': 'boolean',
    });
    const schemas = parseSchemas(options.schemas as string | undefined);
    const sql = buildInspectSql(schemas, options['include-columns'] === true);
    printJson(await executeReadOnlyQuery(sql));
    return;
  }

  throw new Error('Unknown command. Use --help for usage.');
}

run(process.argv.slice(2)).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unexpected error';
  process.stderr.write(`${JSON.stringify({ error: message })}\n`);
  process.exitCode = 1;
});
