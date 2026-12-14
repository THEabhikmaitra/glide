import vm from "node:vm";
import type { Page } from "patchright";

const FORBIDDEN_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "process access", regex: /\bprocess\b/ },
  { label: "global/globalThis access", regex: /\b(global|globalThis)\b/ },
  { label: "require() call", regex: /\brequire\s*\(/ },
  { label: "dynamic import()", regex: /\bimport\s*\(/ },
  { label: "eval() call", regex: /\beval\s*\(/ },
  { label: "Function constructor", regex: /\b(new\s+)?Function\s*\(/ },
  { label: "child_process reference", regex: /\bchild_process\b/ },
  { label: "node: builtin import", regex: /\bnode:/ },
  { label: "prototype pollution", regex: /(__proto__|prototype\s*\[|constructor\s*\.\s*constructor)/ },
  { label: "Reflect API", regex: /\bReflect\b/ },
];

function stripCommentsAndStrings(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\r\n]*/g, " ")
    .replace(/(["'`])(?:\\.|(?!\1)[^\\\r\n])*\1/g, '""');
}

export function validateScriptSafety(script: string): void {
  const sanitized = stripCommentsAndStrings(script);
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(sanitized)) {
      throw new Error(`Sandbox blocked unsafe script construct: ${rule.label}`);
    }
  }
}

export function preprocessBlindAutofill(script: string): string {
  return script.replace(
    /^\s*\/\/\s*AUTOFILL:([^\s\r\n]+)\s*$/gim,
    (_m, domain: string) => `await autofill(${JSON.stringify(domain.trim())});`,
  );
}

export async function executeSandboxedScript(
  page: Page,
  script: string,
  helpers: {
    autofill: (domain: string) => Promise<boolean>;
    log: (msg: string) => void;
  },
): Promise<unknown> {
  const executableBody = preprocessBlindAutofill(script);
  validateScriptSafety(executableBody);

  const waitHelper = (ms: number) => page.waitForTimeout(Math.min(Math.max(ms, 0), 15_000));

  const sandbox = {
    page,
    autofill: helpers.autofill,
    blindAutofill: helpers.autofill,
    log: helpers.log,
    wait: waitHelper,
    JSON,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Map,
    Set,
    Promise,
    URL,
    URLSearchParams,
    Error,
    process: undefined,
    global: undefined,
    globalThis: undefined,
    require: undefined,
    Buffer: undefined,
    module: undefined,
    exports: undefined,
  };

  const wrapped = `(async function(page, autofill, blindAutofill, log, wait) {\n${executableBody}\n})`;
  const runner = vm.runInNewContext(wrapped, sandbox, {
    timeout: 5_000,
    filename: "glide-sandbox-step.js",
  }) as (
    page: Page,
    autofill: (domain: string) => Promise<boolean>,
    blindAutofill: (domain: string) => Promise<boolean>,
    log: (msg: string) => void,
    wait: (ms: number) => Promise<void>,
  ) => Promise<unknown>;

  return await runner(page, helpers.autofill, helpers.autofill, helpers.log, waitHelper);
}
