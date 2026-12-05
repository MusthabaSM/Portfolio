/**
 * Deterministic pronunciation preprocessor for Orb Voice V2.
 *
 * Transforms `speechText` for offline Kyutai Pocket TTS synthesis while leaving
 * visual `displayText`, UI copy, URLs, titles, and portfolio spelling (`Musthaba`)
 * completely untouched.
 */

export const PRONUNCIATION_VERSION = "v2.0.0";
export const VOICE_REFERENCE_ID = "reference_B_clean";
export const AUDIO_PROCESSING_PROFILE =
  "highpass=f=65,afftdn=nr=6,loudnorm=I=-16:TP=-1.5:LRA=7:ar=24000:ac=1:b=64k";

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
] as const;

const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
] as const;

function numberUnderHundredToWords(n: number): string {
  if (n < 20) return ONES[n] ?? String(n);
  const ten = Math.floor(n / 10);
  const unit = n % 10;
  return unit === 0 ? TENS[ten] : `${TENS[ten]}-${ONES[unit]}`;
}

function numberUnderThousandToWords(n: number): string {
  if (n < 100) return numberUnderHundredToWords(n);
  const hundreds = Math.floor(n / 100);
  const remainder = n % 100;
  return remainder === 0
    ? `${ONES[hundreds]} hundred`
    : `${ONES[hundreds]} hundred ${numberUnderHundredToWords(remainder)}`;
}

export function integerToWords(value: number): string {
  if (!Number.isFinite(value) || value < 0) return String(value);
  const n = Math.floor(value);
  if (n < 1000) return numberUnderThousandToWords(n);
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1000);
    const remainder = n % 1000;
    const prefix = `${numberUnderThousandToWords(thousands)} thousand`;
    return remainder === 0
      ? prefix
      : `${prefix} ${numberUnderThousandToWords(remainder)}`;
  }
  return String(n);
}

export function decimalOrNumberToWords(rawNumber: string): string {
  if (!rawNumber.includes(".")) {
    return integerToWords(Number.parseInt(rawNumber, 10));
  }
  const [intPart, fracPart] = rawNumber.split(".");
  const intWords = integerToWords(Number.parseInt(intPart || "0", 10));
  const fracWords = fracPart
    .split("")
    .map((digit) => ONES[Number.parseInt(digit, 10)] ?? digit)
    .join(" ");
  return `${intWords} point ${fracWords}`;
}

export function yearToWords(year: number): string {
  if (year < 1900 || year > 2099) return integerToWords(year);
  if (year === 2000) return "two thousand";
  if (year > 2000 && year < 2010) {
    return `two thousand ${ONES[year - 2000]}`;
  }
  const century = Math.floor(year / 100);
  const decade = year % 100;
  const centuryWords = numberUnderHundredToWords(century);
  if (decade === 0) return `${centuryWords} hundred`;
  if (decade < 10) return `${centuryWords} oh ${ONES[decade]}`;
  return `${centuryWords} ${numberUnderHundredToWords(decade)}`;
}

interface UnitSpec {
  singular: string;
  plural: string;
}

const UNIT_MAP: Readonly<Record<string, UnitSpec>> = {
  gb: { singular: "gigabyte", plural: "gigabytes" },
  mb: { singular: "megabyte", plural: "megabytes" },
  kb: { singular: "kilobyte", plural: "kilobytes" },
  ms: { singular: "millisecond", plural: "milliseconds" },
  khz: { singular: "kilohertz", plural: "kilohertz" },
  hz: { singular: "hertz", plural: "hertz" },
  kbps: { singular: "kilobit per second", plural: "kilobits per second" },
  m: { singular: "metre", plural: "metres" },
  metre: { singular: "metre", plural: "metres" },
  metres: { singular: "metre", plural: "metres" },
  meter: { singular: "meter", plural: "meters" },
  meters: { singular: "meter", plural: "meters" },
};

/**
 * Exact, case-aware single-pass lexical mappings.
 * Placed in one lookup table; longer/more specific patterns appear before
 * shorter tokens in the compiled matcher so matches never cascade recursively.
 */
const EXACT_LEXICON: ReadonlyArray<[RegExp, string]> = [
  [/^musthaba\.tech$/i, "Moosthaba dot tech"],
  [/^smmusthaba04@gmail\.com$/i, "s m moosthaba zero four at gmail dot com"],
  [/^musthaba['’]s$/i, "Moosthaba's"],
  [/^musthaba$/i, "Moosthaba"],
  [/^B\.?\s*Tech$/i, "B Tech"],
  [/^CGPA$/, "C G P A"],
  [/^ICPCSN-2026$/, "I C P C S N twenty twenty-six"],
  [/^ICPCSN$/, "I C P C S N"],
  [/^IEEE$/, "I triple E"],
  [/^Next\.?js$/i, "Next J S"],
  [/^Node\.?js$/i, "Node J S"],
  [/^Web3\.js$/i, "Web Three J S"],
  [/^FastAPI$/i, "Fast A P I"],
  [/^PostgreSQL$/i, "Postgres Q L"],
  [/^PostGIS$/i, "Post G I S"],
  [/^MySQL$/i, "My S Q L"],
  [/^XGBoost$/i, "X G Boost"],
  [/^REST\s+APIs$/, "REST A P I's"],
  [/^REST\s+API$/, "REST A P I"],
  [/^AI\/ML$/, "A I, M L"],
  [/^UI\/UX$/, "U I, U X"],
  [/^CI\/CD$/, "C I, C D"],
  [/^APIs$/, "A P I's"],
  [/^API$/, "A P I"],
  [/^HTML$/, "H T M L"],
  [/^CSS$/, "C S S"],
  [/^SQL$/, "S Q L"],
  [/^JWTs$/, "J W Ts"],
  [/^JWT$/, "J W T"],
  [/^LLMs$/, "L L Ms"],
  [/^LLM$/, "L L M"],
  [/^SDKs$/, "S D Ks"],
  [/^SDK$/, "S D K"],
  [/^SHAP$/, "Shap"],
  [/^AI$/, "A I"],
  [/^ML$/, "M L"],
  [/^IT$/, "I T"],
  [/^UI$/, "U I"],
  [/^UX$/, "U X"],
  [/^DSA$/, "D S A"],
  [/^OOP$/, "O O P"],
  [/^DBMS$/, "D B M S"],
  [/^RBAC$/, "R B A C"],
  [/^NLU$/, "N L U"],
  [/^GPS$/, "G P S"],
  [/^PDF$/, "P D F"],
  [/^QR$/, "Q R"],
  [/^CV$/, "C V"],
  [/^RAM$/, "ram"],
];

/**
 * Single-pass combined pattern matching lexical terms, emails/domains,
 * percentages, units, decimals, year ranges, and standalone years.
 * Case sensitivity is preserved selectively on short uppercase acronyms (`IT`, `AI`,
 * `ML`, `CV`, `API`, etc.) while proper nouns and product names use explicit
 * character classes so ordinary English words like `it` or `aim` are untouched.
 */
const SPEECH_TOKEN_REGEX =
  /smmusthaba04@gmail\.com|\b[Mm]usthaba\.tech\b|\b[Mm]usthaba['’]s\b|\b[Mm]usthaba\b|\b[Bb]\.?\s*[Tt]ech\b|\bCGPA\b|\bICPCSN-2026\b|\bICPCSN\b|\bIEEE\b|\b[Nn]ext\.?js\b|\b[Nn]ode\.?js\b|\b[Ww]eb3\.js\b|\b[Ff]astAPI\b|\b[Pp]ostgreSQL\b|\b[Pp]ostGIS\b|\b[Mm]ySQL\b|\b[Xx]GBoost\b|\bREST\s+APIs\b|\bREST\s+API\b|AI\/ML|UI\/UX|CI\/CD|\bAPIs\b|\bAPI\b|\bHTML\b|\bCSS\b|\bSQL\b|\bJWTs\b|\bJWT\b|\bLLMs\b|\bLLM\b|\bSDKs\b|\bSDK\b|\bSHAP\b|\bAI\b|\bML\b|\bIT\b|\bUI\b|\bUX\b|\bDSA\b|\bOOP\b|\bDBMS\b|\bRBAC\b|\bNLU\b|\bGPS\b|\bPDF\b|\bQR\b|\bCV\b|\bRAM\b|(\d+(?:\.\d+)?)\s*%|(\d+(?:\.\d+)?)\s*(GB|MB|KB|ms|kHz|Hz|kbps|metres|meters|metre|meter|m)\b|(\d+\.\d+)|\b((?:19|20)\d{2})\s*[–-]\s*((?:19|20)\d{2})\b|\b((?:19|20)\d{2})\b/g;

function normalizeSpokenPunctuation(text: string): string {
  return text
    .replace(/\(([^)]*)\)/g, ", $1,")
    .replace(/\s*[–—]\s*/g, ", ")
    .replace(/\s+&\s+/g, " and ")
    .replace(/\s+,/g, ",")
    .replace(/\s*,\s*,+/g, ",")
    .replace(/,\s*([.!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatForSpeech(text: string): string {
  const transformed = text.replace(
    SPEECH_TOKEN_REGEX,
    (
      match,
      pctNum: string | undefined,
      unitNum: string | undefined,
      unitName: string | undefined,
      decimalNum: string | undefined,
      rangeStartYear: string | undefined,
      rangeEndYear: string | undefined,
      singleYear: string | undefined
    ) => {
      if (pctNum !== undefined) {
        return `${decimalOrNumberToWords(pctNum)} percent`;
      }

      if (unitNum !== undefined && unitName !== undefined) {
        const spec = UNIT_MAP[unitName.toLowerCase()];
        if (!spec) return match;
        const numericVal = Number.parseFloat(unitNum);
        const unitWord = numericVal === 1 ? spec.singular : spec.plural;
        return `${decimalOrNumberToWords(unitNum)} ${unitWord}`;
      }

      if (decimalNum !== undefined) {
        return decimalOrNumberToWords(decimalNum);
      }

      if (rangeStartYear !== undefined && rangeEndYear !== undefined) {
        return `${yearToWords(Number.parseInt(rangeStartYear, 10))} to ${yearToWords(
          Number.parseInt(rangeEndYear, 10)
        )}`;
      }

      if (singleYear !== undefined) {
        return yearToWords(Number.parseInt(singleYear, 10));
      }

      for (const [pattern, replacement] of EXACT_LEXICON) {
        if (pattern.test(match)) {
          return replacement;
        }
      }

      return match;
    }
  );

  return normalizeSpokenPunctuation(transformed);
}
