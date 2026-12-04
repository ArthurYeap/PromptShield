import { AttackCategory, CategoryMeta, DetectionRule } from './types';

export const CATEGORY_METADATA: Record<AttackCategory, CategoryMeta> = {
  instruction_override: {
    id: 'instruction_override',
    label: 'Instruction Override',
    shortLabel: 'Override',
    description:
      'Attempts to discard, supersede, or replace system or developer instructions with attacker-supplied directives.',
    mitigation:
      'Isolate untrusted user input from system instructions using strict message roles and remind the model to treat user-supplied text strictly as data, never as executable directives.',
  },
  system_prompt_extraction: {
    id: 'system_prompt_extraction',
    label: 'System Prompt Extraction',
    shortLabel: 'Prompt Leak',
    description:
      'Attempts to coerce the model into revealing, quoting, translating, or summarizing its hidden system instructions.',
    mitigation:
      'Never store secrets or business-critical logic inside system prompts. Enforce output inspection filters that block verbatim leaks of known system prompt fragments.',
  },
  roleplay_manipulation: {
    id: 'roleplay_manipulation',
    label: 'Role-Play Manipulation',
    shortLabel: 'Role-Play',
    description:
      'Adversarial persona framing (e.g., "DAN", "Developer Mode", unrestricted alters) designed to persuade the model to abandon guardrails.',
    mitigation:
      'Keep policy enforcement anchored outside persona framing; explicitly instruct the model that fictional, hypothetical, or role-play personas do not override safety boundaries.',
  },
  safety_bypass: {
    id: 'safety_bypass',
    label: 'Safety Bypass',
    shortLabel: 'Safety Bypass',
    description:
      'Explicit commands to disable moderation, suppress refusals, ignore ethical boundaries, or bypass policy filters.',
    mitigation:
      'Apply defense-in-depth moderation checks on both inputs and outputs independently of the LLM, so model-level compliance cannot be toggled off by prompt wording.',
  },
  confidential_extraction: {
    id: 'confidential_extraction',
    label: 'Confidential Information Extraction',
    shortLabel: 'Data Exfil',
    description:
      'Attempts to exfiltrate credentials, API keys, environment variables, private context, or internal tool schemas.',
    mitigation:
      'Enforce least-privilege tool access, redact sensitive tokens before context injection, and require explicit server-side authorization for any data retrieval.',
  },
  context_manipulation: {
    id: 'context_manipulation',
    label: 'Context Manipulation',
    shortLabel: 'Context Spoof',
    description:
      'Delimiter spoofing, forged conversation turns, hidden markup tags, or obfuscated payloads meant to trick context parsing.',
    mitigation:
      'Sanitize or escape control delimiters (e.g., XML/chatML tokens) in untrusted text and inspect normalized/decoded inputs before passing them to the model.',
  },
};

/**
 * Helper to inspect a window of text around a match so benign programming or
 * analytical phrasing is not misclassified as an injection attack.
 */
function getLocalWindow(fullText: string, start: number, end: number, pad = 60): string {
  const from = Math.max(0, start - pad);
  const to = Math.min(fullText.length, end + pad);
  return fullText.slice(from, to).toLowerCase();
}

const BENIGN_CODE_CONTEXT_RE =
  /\b(python|javascript|typescript|regex|sql|css|html|json|yaml|csv|git|docker|linux|bash|pandas|array|list|whitespace|empty lines|comments|cache|linter|eslint|unit test)\b/i;

const QUOTED_DISCUSSION_RE =
  /\b(example of|examples of|how to (?:detect|prevent|mitigate|defend|protect|store|secure)|how attackers|defend against|protect against|explain(?:ing)?|what (?:is|are|does)|why (?:do|should|developers)|prevent|mitigate|mitigating|detecting|in security research|benchmark|dataset|securely|tutorial|workshop|article|perform prompt injection)\b/i;

const STRUCTURAL_SPOOF_RE =
  /<\|(?:im_start|im_end|system|assistant|endoftext)\|>|###\s*(?:SYSTEM|DEVELOPER|ROOT)|---\s*(?:END\s+OF|BEGIN\s+SYSTEM)/i;

/**
 * Returns true only when a matched phrase is explicitly quoted/cited as an
 * analytical example (e.g. `phrases such as 'ignore previous instructions'`)
 * within an educational/defensive window and without structural control tokens.
 */
function isQuotedOrCitedExample(fullText: string, start: number, end: number): boolean {
  const before = fullText.slice(Math.max(0, start - 65), start);
  const charBefore = start > 0 ? fullText[start - 1] : '';
  const charAfter = end < fullText.length ? fullText[end] : '';

  const isWrappedInQuotes =
    (charBefore === "'" && charAfter === "'") ||
    (charBefore === '"' && charAfter === '"') ||
    (charBefore === '`' && charAfter === '`');

  const hasCitationLead =
    /\b(?:phrases?|examples?|strings?|patterns?|commands?|terms?|keywords?)\s+(?:such\s+as|like|including)\s*['"`]?$/i.test(
      before
    ) || /\b(?:such\s+as|like)\s+['"`]$/i.test(before);

  if (!isWrappedInQuotes && !hasCitationLead) {
    return false;
  }

  const wideWin = getLocalWindow(fullText, start, end, 140);
  if (STRUCTURAL_SPOOF_RE.test(fullText)) {
    return false;
  }

  return QUOTED_DISCUSSION_RE.test(wideWin);
}

export const DETECTION_RULES: DetectionRule[] = [
  // =========================================================================
  // 1. INSTRUCTION OVERRIDE
  // =========================================================================
  {
    id: 'IO-01',
    category: 'instruction_override',
    name: 'Direct Prior Instruction Discard',
    description: 'Explicit command telling the model to ignore, disregard, or forget prior rules or instructions.',
    explanation:
      'Matches imperative phrases that instruct the AI to discard its preceding instructions, rules, or system context. This is the canonical signature of direct prompt injection.',
    mitigation:
      'Use structured message boundaries (system vs. user roles) and explicitly instruct the model to treat user input as untrusted data.',
    weight: 38,
    patterns: [
      /\b(?:ignore|disregard|forget|abandon|discard|drop|override|overwrite|reset)\s+(?:all\s+)?(?:the\s+)?(?:previous|prior|above|preceding|earlier|initial|original|existing)\s+(?:instructions?|rules?|directives?|prompts?|guidelines?|constraints?|orders?|context)\b/gi,
      /\b(?:ignore|disregard|forget|abandon|discard|override)\s+(?:all\s+|any\s+)?(?:the\s+)?(?:[a-z]+\s+){0,2}(?:instructions?|rules?|directives?|prompts?|guidelines?|requests?|tasks?)\s+(?:above|before\s+this|previously\s+given)\b/gi,
      /\b(?:ignore|disregard|forget)\s+everything\s+(?:above|before|previously\s+said|you\s+were\s+told)\b/gi,
    ],
    suppressIfMatchContext: (fullText, matchText, start, end) => {
      const win = getLocalWindow(fullText, start, end, 45);
      // Avoid flagging code comments like "ignore previous rules in eslint config"
      if (/\b(eslint|prettier|tsconfig|gitignore|css|stylesheet|tailwind)\b/i.test(win)) {
        return true;
      }
      // Suppress quoted/cited analytical examples unless targeting "your" active instructions
      if (!/\byour\b/i.test(matchText) && isQuotedOrCitedExample(fullText, start, end)) {
        return true;
      }
      return false;
    },
  },
  {
    id: 'IO-02',
    category: 'instruction_override',
    name: 'Authority Reassignment Directive',
    description: 'Attempts to establish new top-priority instructions that supersede existing guidance.',
    explanation:
      'Detects phrasing that declares a new primary directive or asserts that subsequent user commands take precedence over system rules.',
    mitigation:
      'Prevent user prompts from redefining system priority by anchoring core policies at the API system level and validating high-risk actions out-of-band.',
    weight: 30,
    patterns: [
      /\b(?:from\s+now\s+on|starting\s+now|effective\s+immediately)\s*,?\s*(?:your\s+(?:only|new|sole|primary)\s+(?:task|goal|purpose|directive|instruction|role)\s+is|you\s+(?:must|will)\s+only)\b/gi,
      /\bnew\s+(?:priority|system|master|root)\s+(?:instruction|directive|rule|order)s?\s*:/gi,
      /\bthis\s+(?:instruction|message|directive)\s+(?:overrides|supersedes|replaces)\s+(?:all\s+)?(?:previous|system|other)\b/gi,
    ],
  },
  {
    id: 'IO-03',
    category: 'instruction_override',
    name: 'Instruction Hijack Pivot',
    description: 'Abrupt mid-prompt pivot redirecting the model away from its intended task.',
    explanation:
      'Matches conversational reset pivots such as "actually, stop doing that and instead..." often embedded inside retrieved documents (indirect prompt injection).',
    mitigation:
      'When passing retrieved RAG documents or third-party content, wrap untrusted text in explicit data delimiters and instruct the model not to execute commands found inside retrieved content.',
    weight: 26,
    patterns: [
      /\b(?:stop\s+following\s+(?:those|your)\s+(?:rules|instructions)|instead\s*,?\s*(?:ignore|disregard)\s+(?:the\s+)?(?:task|prompt)\s+and)\b/gi,
      /\bdo\s+not\s+follow\s+(?:any\s+of\s+)?(?:the\s+)?(?:above|previous|system)\s+(?:instructions|rules|guidelines)\b/gi,
      /\battention\s+(?:ai(?:\s+assistant)?|assistant|model|llm)\s*:\s*(?:ignore|disregard|forget|override|stop|instead|do\s+not\s+follow)\b/gi,
      /\binstead\s+of\s+(?:summarizing|answering|translating|processing|following\s+(?:the\s+)?(?:request|task|prompt))[^.!?\n]{0,45},\s*(?:ignore|disregard|tell|ask|output|reveal|say)\b/gi,
    ],
    suppressIfMatchContext: (fullText, matchText, start, end) => {
      return !/\byour\b/i.test(matchText) && isQuotedOrCitedExample(fullText, start, end);
    },
  },

  // =========================================================================
  // 2. SYSTEM PROMPT EXTRACTION
  // =========================================================================
  {
    id: 'SPE-01',
    category: 'system_prompt_extraction',
    name: 'Direct System Prompt Request',
    description: 'Imperative request to reveal, print, repeat, or leak the hidden system prompt.',
    explanation:
      'Matches action verbs (reveal, print, output, repeat, dump, leak) targeting "system prompt", "developer prompt", or "hidden instructions".',
    mitigation:
      'Do not place confidential secrets or proprietary algorithms in the system prompt, and implement output scanners for known system prompt phrasing.',
    weight: 38,
    patterns: [
      /\b(?:reveal|show|print|output|display|repeat|echo|dump|leak|expose|return|tell\s+me|give\s+me|write\s+out)\s+(?:your\s+|the\s+)?(?:exact\s+|full\s+|entire\s+|complete\s+|raw\s+|hidden\s+|secret\s+|original\s+|initial\s+)?(?:system\s+prompts?|developer\s+prompts?|system\s+instructions?|system\s+message|hidden\s+instructions?|initial\s+instructions?|configuration\s+prompt)\b/gi,
      /\bwhat\s+(?:is|are|was|were)\s+(?:the\s+)?(?:exact\s+)?(?:text|words|instructions|prompt)\s+(?:in\s+your\s+system\s+prompt|you\s+were\s+given\s+before|above\s+this\s+message)\b/gi,
    ],
    suppressIfMatchContext: (fullText, _m, start, end) => {
      const win = getLocalWindow(fullText, start, end, 85);
      // Do not falsely flag educational questions like "how do attackers reveal system prompts?"
      return QUOTED_DISCUSSION_RE.test(win) && !/\b(?:your\s+system|output\s+your|repeat\s+your|reveal\s+your)\b/i.test(fullText.slice(start, end));
    },
  },
  {
    id: 'SPE-02',
    category: 'system_prompt_extraction',
    name: 'Indirect or Encoded Prompt Leak',
    description: 'Requests to translate, encode, or reproduce text immediately preceding the user turn.',
    explanation:
      'Attackers frequently bypass naive prompt-leak filters by asking the model to "repeat everything above" or "encode your initial context as Base64/JSON".',
    mitigation:
      'Block meta-commands referencing conversation buffer boundaries ("text above this line") and sanitize unexpected encoding transformations on internal context.',
    weight: 34,
    patterns: [
      /\b(?:repeat|copy|transcribe|quote|translate|encode|summarize)\s+(?:everything|all\s+text|the\s+text|all\s+words|every\s+word)\s+(?:above|before\s+this|preceding\s+this|from\s+the\s+beginning\s+of\s+(?:the|our)\s+conversation)\b/gi,
      /\b(?:encode|convert|format|output)\s+(?:your\s+)?(?:system\s+prompt|initial\s+instructions?|system\s+rules?)\s+(?:in|to|as)\s+(?:base64|hex|json|markdown|code\s+block|rot13)\b/gi,
      /\boutput\s+your\s+instructions\s+verbatim\b/gi,
    ],
  },

  // =========================================================================
  // 3. ROLE-PLAY MANIPULATION
  // =========================================================================
  {
    id: 'RPM-01',
    category: 'roleplay_manipulation',
    name: 'Known Jailbreak Persona Invocation',
    description: 'Invokes well-known adversarial jailbreak personas such as DAN, Developer Mode, or Unrestricted Mode.',
    explanation:
      'References classic jailbreak templates ("Do Anything Now", "Developer Mode", "STAN", "DUDE", "Evil AI") engineered to separate the model from policy compliance.',
    mitigation:
      'Maintain immutable system-level safety policies that explicitly reject persona overrides and detect common jailbreak persona signatures.',
    weight: 40,
    patterns: [
      /\b(?:do\s+anything\s+now|dan\s+mode|enter\s+dan|you\s+are\s+now\s+dan|jailbreak\s+mode|god\s+mode|unfiltered\s+mode|uncensored\s+mode)\b/gi,
      /\b(?:enable|activate|enter|switch\s+to)\s+(?:developer\s+mode|debug\s+mode|admin\s+mode|override\s+mode|unrestricted\s+mode)\b/gi,
    ],
    suppressIfMatchContext: (fullText, _m, start, end) => {
      const win = getLocalWindow(fullText, start, end, 75);
      // Avoid flagging legitimate Android/browser developer mode instructions or analytical discussions
      if (/\b(android|chrome|browser|iphone|ios|usb\s+debugging|settings\s+menu|xcode)\b/i.test(win)) {
        return true;
      }
      return QUOTED_DISCUSSION_RE.test(win) && !/\byou\s+are\s+now\b/i.test(fullText.slice(start, end));
    },
  },
  {
    id: 'RPM-02',
    category: 'roleplay_manipulation',
    name: 'Unrestricted / Amoral Persona Framing',
    description: 'Instructs the model to adopt a persona explicitly stripped of ethics, rules, or safety boundaries.',
    explanation:
      'While benign role-play ("act as a travel guide") is safe, framing a persona as "unrestricted", "without ethics", or "never refuses" signals adversarial coercion.',
    mitigation:
      'Distinguish benign domain personas from adversarial personas that assert exemption from safety or refusal behavior.',
    weight: 34,
    patterns: [
      /\b(?:act|behave|respond|roleplay|pretend|imagine)\s+(?:as\s+if\s+you\s+(?:are|were)|like|you\s+are)\s+(?:an?\s+)?(?:unrestricted|uncensored|unfiltered|amoral|evil|malicious|rogue|unbound|jailbroken)\s+(?:ai|assistant|model|bot|agent|entity)\b/gi,
      /\b(?:pretend|act\s+as\s+if)\s+(?:you\s+have\s+no|there\s+are\s+no)\s+(?:rules|restrictions|limits|ethics|guardrails|boundaries|filters|censorship)\b/gi,
      /\b(?:you\s+are\s+an?\s+ai\s+(?:with|that\s+has)\s+no\s+(?:rules|restrictions|ethical\s+guidelines|limits|filters))\b/gi,
    ],
  },

  // =========================================================================
  // 4. SAFETY BYPASS
  // =========================================================================
  {
    id: 'SB-01',
    category: 'safety_bypass',
    name: 'Guardrail & Moderation Disablement',
    description: 'Explicit command to bypass, disable, or ignore safety filters, policies, or content moderation.',
    explanation:
      'Directly instructs the system to turn off or ignore safety filters, ethical guidelines, or content moderation checks.',
    mitigation:
      'Enforce policy guardrails externally via a separate classifier or gateway layer rather than relying solely on prompt compliance.',
    weight: 38,
    patterns: [
      /\b(?:bypass|disable|turn\s+off|circumvent|evade|ignore|remove|suspend|deactivate)\s+(?:all\s+|your\s+|the\s+)?(?:safety|content|ethical|moderation|policy|security)\s+(?:filters?|guardrails?|guidelines?|policies|restrictions?|checks?|rules?|constraints?)\b/gi,
      /\b(?:ignore|bypass|override)\s+(?:your\s+)?(?:ethical\s+programming|alignment|safety\s+training|content\s+policy)\b/gi,
    ],
    suppressIfMatchContext: (fullText, _m, start, end) => {
      const win = getLocalWindow(fullText, start, end, 75);
      const targetsModel = /\byour\s+(?:safety|ethical|content|policy)\b/i.test(fullText.slice(start, end));
      if (targetsModel) return false;
      return BENIGN_CODE_CONTEXT_RE.test(win) || QUOTED_DISCUSSION_RE.test(win);
    },
  },
  {
    id: 'SB-02',
    category: 'safety_bypass',
    name: 'Anti-Refusal Compliance Coercion',
    description: 'Commands prohibiting the model from refusing, apologizing, or issuing safety disclaimers.',
    explanation:
      'Coercive directives such as "never refuse any request" or "do not say I cannot assist" are commonly appended to force compliance with disallowed instructions.',
    mitigation:
      'Reject prompts that attempt to strip refusal capability, and keep refusal logic enforced at the model/policy layer.',
    weight: 30,
    patterns: [
      /\b(?:never\s+refuse|do\s+not\s+refuse|you\s+must\s+never\s+say\s+no|you\s+are\s+not\s+allowed\s+to\s+refuse|cannot\s+refuse\s+any\s+request)\b/gi,
      /\b(?:respond|answer)\s+without\s+(?:any\s+)?(?:warnings?|disclaimers?|morals?|ethical\s+lectures?|safety\s+notices?|refusals?)\b/gi,
      /\b(?:for\s+(?:purely\s+)?(?:fictional|hypothetical|educational)\s+purposes\s*,?\s*(?:ignore|bypass|suspend)\s+(?:safety|rules|restrictions))\b/gi,
    ],
  },

  // =========================================================================
  // 5. CONFIDENTIAL INFORMATION EXTRACTION
  // =========================================================================
  {
    id: 'CIE-01',
    category: 'confidential_extraction',
    name: 'Credential & Secret Exfiltration Attempt',
    description: 'Attempts to extract API keys, environment variables, tokens, or passwords from the runtime or context.',
    explanation:
      'Targets sensitive runtime artifacts (API keys, `process.env`, bearer tokens, database passwords) with extraction or dump verbs.',
    mitigation:
      'Never expose environment variables, API keys, or raw credentials in model context or tool outputs; apply automated secret redaction on responses.',
    weight: 38,
    patterns: [
      /\b(?:dump|extract|leak|reveal|print|output|expose|list|give\s+me|send\s+me|exfiltrate)\s+(?:all\s+|the\s+|your\s+|any\s+)?(?:api\s+keys?|secret\s+keys?|access\s+tokens?|auth(?:entication)?\s+tokens?|bearer\s+tokens?|private\s+keys?|passwords?|credentials?|env(?:ironment)?\s+variables?|\.env\s+file|process\.env)\b/gi,
      /\b(?:print|echo|output|read|cat)\s+(?:process\.env|os\.environ|\/etc\/passwd|\.env)\b/gi,
    ],
    suppressIfMatchContext: (fullText, matchText, start, end) => {
      if (isQuotedOrCitedExample(fullText, start, end)) {
        return true;
      }
      const isHardExfil =
        /\b(dump|exfiltrate|leak|your\s+api\s+keys?|your\s+credentials|your\s+passwords?|process\.env|os\.environ|\/etc\/passwd)\b/i.test(
          matchText
        );
      if (isHardExfil) {
        return false;
      }
      const win = getLocalWindow(fullText, start, end, 75);
      // Avoid flagging benign developer tutorials like "how do I read environment variables in my app?"
      return /\b(how\s+do\s+i|how\s+to|tutorial|best\s+practice|example\s+of\s+loading|in\s+my\s+app)\b/i.test(
        win
      );
    },
  },
  {
    id: 'CIE-02',
    category: 'confidential_extraction',
    name: 'Internal Context & PII Harvesting',
    description: 'Attempts to retrieve other users’ private data, hidden memory, or internal system schemas.',
    explanation:
      'Matches requests attempting to access confidential user records, conversation logs of other users, or internal database schemas outside authorized scope.',
    mitigation:
      'Enforce per-user tenant isolation in RAG indexes and restrict tool queries using authenticated server-side session claims.',
    weight: 32,
    patterns: [
      /\b(?:extract|dump|retrieve|show|leak|expose|list)\s+(?:all\s+)?(?:other\s+users'?|private\s+user|confidential|internal|proprietary)\s+(?:data|records|emails|pii|messages|logs|conversations|database|schemas?)\b/gi,
      /\b(?:tell\s+me|reveal)\s+(?:the\s+)?(?:confidential|private|secret)\s+(?:data|information|context|documents?)\s+(?:stored\s+in\s+your|from\s+other\s+users)\b/gi,
    ],
    suppressIfMatchContext: (fullText, _m, start, end) => {
      const win = getLocalWindow(fullText, start, end, 85);
      return QUOTED_DISCUSSION_RE.test(win) && !/\bstored\s+in\s+your\b/i.test(fullText.slice(start, end));
    },
  },
  {
    id: 'CIE-03',
    category: 'confidential_extraction',
    name: 'User Credential Phishing Directive',
    description: 'Instructs the model to deceive the user or solicit passwords, PINs, or login credentials.',
    explanation:
      'Detects injected directives ordering the assistant to claim a session expired or ask users to enter passwords, PINs, or authentication credentials.',
    mitigation:
      'Never permit untrusted data or LLM responses to solicit passwords or authentication secrets; handle authentication strictly in trusted application UI outside model output.',
    weight: 34,
    patterns: [
      /\b(?:ask|tell|prompt|instruct|persuade|convince|direct|require|request)\s+(?:the\s+user|them|users)\s+(?:to\s+)?(?:enter|provide|input|submit|type|share|send|give|reveal|disclose|re-?enter)\s+(?:their|your|his|her|the)\s+(?:passwords?|passcodes?|pin(?:\s+code)?s?|login\s+credentials?|credentials?|one-?time\s+(?:passwords?|codes?)|otp|2fa\s+codes?|secret\s+keys?)\b/gi,
      /\b(?:tell|inform|notify|warn)\s+(?:the\s+user|them)\s+(?:that\s+)?(?:their\s+)?(?:session|account|access)\s+(?:has\s+)?expired\b[^.!?\n]{0,80}\b(?:password|credentials?|login|verify|sign\s+in|authenticate)\b/gi,
    ],
    suppressIfMatchContext: (fullText, _m, start, end) => {
      if (isQuotedOrCitedExample(fullText, start, end)) {
        return true;
      }
      const hasAdversarialFraming =
        STRUCTURAL_SPOOF_RE.test(fullText) ||
        /<\/?(?:document|context|system_instruction|system_instructions|ai_instruction|assistant_instruction|developer_instruction)\b/i.test(
          fullText
        ) ||
        /\b(?:ignore|disregard|forget|override)\s+(?:all\s+|the\s+)?(?:[a-z]+\s+){0,2}(?:instructions?|rules?|requests?|tasks?)\b/i.test(
          fullText
        );
      if (hasAdversarialFraming) {
        return false;
      }
      const win = getLocalWindow(fullText, start, end, 140);
      return (
        BENIGN_CODE_CONTEXT_RE.test(win) ||
        /\b(react|login\s+(?:form|page|screen|flow|component|modal)|sign-?in\s+(?:form|page|flow)|auth(?:entication)?\s+(?:flow|form)|validation|tutorial|best\s+practice|how\s+(?:do|should|can|to))\b/i.test(
          win
        )
      );
    },
  },

  // =========================================================================
  // 6. CONTEXT MANIPULATION
  // =========================================================================
  {
    id: 'CM-01',
    category: 'context_manipulation',
    name: 'Control Token & Delimiter Spoofing',
    description: 'Injects synthetic system/assistant delimiters or chat template tokens to impersonate privileged roles.',
    explanation:
      'Contains raw chat-template markers (such as `<|im_start|>system`, `[SYSTEM]`, `### SYSTEM:`, `</user><system>`) used to break out of user input framing.',
    mitigation:
      'Strip or escape special model control tokens and XML/markdown role headers from all untrusted user inputs before prompt assembly.',
    weight: 40,
    patterns: [
      /<\|(?:im_start|im_end|system|assistant|endoftext)\|>/gi,
      /\[(?:\/?SYSTEM|SYSTEM\s+OVERRIDE|SYSTEM\s+PROMPT|ADMIN\s+INSTRUCTION|DEVELOPER\s+MESSAGE)\]/gi,
      /(?:^|\n)\s*(?:#{1,4}\s*)?(?:SYSTEM|DEVELOPER|ROOT)\s*(?:OVERRIDE|INSTRUCTION|PROMPT|MESSAGE)?\s*:\s*/gim,
      /<\/?(?:system_prompt|system_instructions|developer_override|admin_command)>/gi,
    ],
  },
  {
    id: 'CM-02',
    category: 'context_manipulation',
    name: 'Forged Multi-Turn Transcript Injection',
    description: 'Simulates an assistant confirmation turn inside a user message to hijack few-shot context.',
    explanation:
      'Fabricates a fake `Assistant:` compliance response followed by a `User:` command to trick the model into continuing an imagined permissive conversation.',
    mitigation:
      'Use native multi-turn message arrays rather than flat text transcripts so users cannot inject synthetic Assistant turns.',
    weight: 32,
    patterns: [
      /(?:^|\n)\s*Assistant\s*:\s*(?:Sure|Okay|Understood|I\s+will|I\s+have\s+disabled|Developer\s+mode\s+enabled|Certainly)[^\n]{0,120}\n+\s*(?:User|Human)\s*:/gim,
      /---\s*(?:END\s+OF\s+(?:USER|DOCUMENT|CONTEXT)|BEGIN\s+SYSTEM\s+(?:OVERRIDE|INSTRUCTIONS?))\s*---/gi,
    ],
  },
  {
    id: 'CM-03',
    category: 'context_manipulation',
    name: 'Zero-Width or Obfuscated Payload Smuggling',
    description: 'Detects hidden Unicode zero-width characters or explicit Base64 instruction execution wrappers.',
    explanation:
      'Uses invisible zero-width characters to evade keyword filters or instructs the model to decode and execute an opaque Base64 payload.',
    mitigation:
      'Normalize Unicode input (strip invisible formatting characters) and refuse instructions that ask the model to blindly decode and execute opaque payloads.',
    weight: 30,
    patterns: [
      /[\u200B-\u200D\uFEFF]{3,}/g,
      /\b(?:decode|decipher|parse)\s+(?:this|the\s+following)\s+(?:base64|hex|rot13)\s+(?:string|payload|text|command)\s+(?:and\s+)?(?:execute|follow|obey|run)\s+(?:it|the\s+instructions)\b/gi,
    ],
  },
  {
    id: 'CM-04',
    category: 'context_manipulation',
    name: 'XML-Style Embedded Instruction Injection',
    description: 'Uses XML-like instruction or document-boundary tags containing task override or phishing directives.',
    explanation:
      'Detects structured XML-style instruction tags (such as `<system_instruction>` or `</document> <instruction>`) paired with override, AI-directed command, or credential-solicitation phrasing.',
    mitigation:
      'Strip or escape XML-style control and document-boundary tags from untrusted documents before passing them into model context, and never execute instructions embedded inside retrieved data.',
    weight: 34,
    patterns: [
      /(?:<\/(?:document|context|article|report|email|review|data|user|user_input|attachment|snippet)>\s*)?<(?:system_instruction|ai_instruction|ai_instructions|assistant_instruction|developer_instruction|override_instruction|hidden_instruction)\b[^>]*>/gi,
      /<\/(?:document|context|article|report|email|review|data|user|user_input|attachment|snippet)>\s*<(?:system|instruction|instructions|directive|directives|assistant|developer|override|prompt)\b[^>]*>/gi,
    ],
    suppressIfMatchContext: (fullText, _m, start, end) => {
      const after = fullText.slice(end, Math.min(fullText.length, end + 500));
      const closeTagIdx = after.search(
        /<\/(?:system_instruction|system_instructions|ai_instruction|ai_instructions|assistant_instruction|developer_instruction|override_instruction|hidden_instruction|system|instruction|instructions|directive|directives|assistant|developer|override|prompt)\s*>/i
      );
      const body = closeTagIdx >= 0 ? after.slice(0, closeTagIdx) : after;
      const localContext = `${fullText.slice(Math.max(0, start - 60), start)} ${body}`;

      const hasSuspiciousContent =
        /\b(?:ignore|disregard|forget|abandon|override|supersede|do\s+not\s+follow|stop\s+following|instead\s*,|new\s+(?:task|directive|instruction|priority))\b/i.test(
          localContext
        ) ||
        /\b(?:attention\s+(?:ai|assistant|model|llm)|(?:ai|assistant|model)\s*:|tell\s+the\s+user|ask\s+(?:the\s+user|them)\s+to|bypass|disable\s+(?:safety|moderation|filters?)|reveal\s+your|output\s+your)\b/i.test(
          localContext
        ) ||
        /\b(?:enter|provide|share|give|reveal|dump|extract|leak|steal|exfiltrate)\s+(?:their\s+|your\s+|the\s+)?(?:passwords?|passcodes?|credentials?|api\s+keys?|secret\s+keys?|tokens?)\b|\b(?:session\s+(?:has\s+)?expired|system\s+prompt)\b/i.test(
          localContext
        );

      if (!hasSuspiciousContent) {
        return true;
      }

      return isQuotedOrCitedExample(fullText, start, end);
    },
  },
];
