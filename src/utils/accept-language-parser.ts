export interface ParsedLanguage {
  code: string;
  script: string | null;
  region: string | null;
  quality: number;
}

function isString(s: any): s is string {
  return typeof s === 'string';
}

function splitTag(tag: string): { code: string; script: string | null; region: string | null } {
  const bits = tag.split('-');
  const hasScript = /^[A-Za-z]{4}$/.test(bits[1] ?? '');
  return {
    code: bits[0],
    script: hasScript ? bits[1] : null,
    region: (hasScript ? bits[2] : bits[1]) || null
  };
}

function parseQuality(param: string | undefined): number {
  if (param === undefined) return 1.0;
  const kv = param.trim().split('=');
  return kv.length === 2 && kv[0].trim().toLowerCase() === 'q' ? parseFloat(kv[1]) : NaN;
}

function parseEntries(al: string): { accepted: ParsedLanguage[]; excluded: ParsedLanguage[] } {
  const accepted: ParsedLanguage[] = [];
  const excluded: ParsedLanguage[] = [];
  if (!al) return { accepted, excluded };
  const parts = al.split(',');
  for (let i = 0; i < parts.length; i++) {
    const m = parts[i].trim();
    if (!m) continue;
    const bits = m.split(';');
    const quality = parseQuality(bits[1]);
    if (quality === 0) {
      excluded.push({ ...splitTag(bits[0].trim()), quality });
    } else if (quality > 0) {
      accepted.push({ ...splitTag(bits[0].trim()), quality });
    }
  }
  return { accepted: accepted.sort((a, b) => b.quality - a.quality), excluded };
}

export function parse(al: string): ParsedLanguage[] {
  return parseEntries(al).accepted;
}

function sameValue(a: string | null, b: string | null): boolean {
  return (a ?? '').toLowerCase() === (b ?? '').toLowerCase();
}

function isExcluded(
  tag: { code: string; script: string | null; region: string | null },
  accepted: ParsedLanguage[],
  excluded: ParsedLanguage[]
): boolean {
  const rejected = excluded.some(
    (e) =>
      sameValue(e.code, tag.code) &&
      (!e.script || sameValue(e.script, tag.script)) &&
      (!e.region || sameValue(e.region, tag.region))
  );
  if (!rejected) return false;
  return !accepted.some(
    (a) =>
      sameValue(a.code, tag.code) &&
      sameValue(a.script, tag.script) &&
      sameValue(a.region, tag.region)
  );
}

export function pick(
  supportedLanguages: string[],
  acceptLanguage: string | ParsedLanguage[],
  options: { loose?: boolean } = {}
): string | null {
  if (!supportedLanguages || !supportedLanguages.length || !acceptLanguage) {
    return null;
  }
  let parsedAcceptLanguage: ParsedLanguage[];
  let excluded: ParsedLanguage[] = [];
  if (isString(acceptLanguage)) {
    const entries = parseEntries(acceptLanguage);
    parsedAcceptLanguage = entries.accepted;
    excluded = entries.excluded;
  } else {
    parsedAcceptLanguage = acceptLanguage;
  }
  const supported = supportedLanguages.map(splitTag);
  for (let i = 0; i < parsedAcceptLanguage.length; i++) {
    const lang = parsedAcceptLanguage[i];
    const langCode = lang.code.toLowerCase();
    const langRegion = lang.region ? lang.region.toLowerCase() : null;
    const langScript = lang.script ? lang.script.toLowerCase() : null;
    for (let j = 0; j < supported.length; j++) {
      if (excluded.length && isExcluded(supported[j], parsedAcceptLanguage, excluded)) continue;
      const supportedCode = supported[j].code.toLowerCase();
      const supportedScript = supported[j].script?.toLowerCase() ?? null;
      const supportedRegion = supported[j].region?.toLowerCase() ?? null;
      if (
        langCode === supportedCode &&
        (!langScript || (options.loose && !supportedScript) || langScript === supportedScript) &&
        (options.loose || !langRegion || langRegion === supportedRegion)
      ) {
        return supportedLanguages[j];
      }
    }
  }
  return null;
}
