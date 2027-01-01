/**
 * @file The grammar of EIP-4361 (Sign-In with Ethereum), with the parts of RFC 3986 it takes. Sign-In with Solana has the
 * same for its fields.
 *
 * A wallet shows its sign-in window only for a text that keeps to it in every field, and some show nothing at all for
 * another, so a message is neither written nor read otherwise.
 *
 * @see {@link https://eips.ethereum.org/EIPS/eip-4361 EIP-4361}
 * @see {@link https://github.com/phantom/sign-in-with-solana Sign-In with Solana}
 */

import { DATE_TIME_REGEX, timeOfDate } from './dates';
import type { SiwxMessageFields } from './types';

const UNRESERVED = String.raw`A-Za-z0-9\-._~`;
const SUB_DELIMS = "!$&'()*+,;=";
const PERCENT_ENCODED = '%[0-9A-Fa-f]{2}';
/** A character of a path (`pchar`). */
const PATH_CHAR = `(?:[${UNRESERVED}${SUB_DELIMS}:@]|${PERCENT_ENCODED})`;
/** A character of the name of a host. */
const HOST_CHAR = `(?:[${UNRESERVED}${SUB_DELIMS}]|${PERCENT_ENCODED})`;
const USER = `(?:(?:[${UNRESERVED}${SUB_DELIMS}:]|${PERCENT_ENCODED})*@)?`;
const IP = String.raw`\[(?<ip>[0-9A-Fa-f:.]+)\]`;
const PORT = '(?::[0-9]*)?';
const QUERY = `(?:${PATH_CHAR}|[/?])*`;

const REQUEST_ID_REGEX = new RegExp(`^${PATH_CHAR}*$`);
/** `[ user "@" ] host [ ":" port ]`, with a host. */
const DOMAIN_REGEX = new RegExp(`^${USER}(?:${IP}|${HOST_CHAR}+)${PORT}$`);
/** `scheme ":" [ "//" authority ] path [ "?" query ] [ "#" fragment ]` */
const URI_REGEX = new RegExp(
  String.raw`^[A-Za-z][A-Za-z0-9+\-.]*:` +
    `(?://${USER}(?:${IP}|${HOST_CHAR}*)${PORT}(?:/${PATH_CHAR}*)*|/?(?:${PATH_CHAR}+(?:/${PATH_CHAR}*)*)?)` +
    String.raw`(?:\?${QUERY})?(?:#${QUERY})?$`,
);

const STATEMENT_CHAR = new RegExp(`^[${UNRESERVED}${SUB_DELIMS}${String.raw`:/?#[\]@ `}]$`);
const URI_CHAR = new RegExp(`^[${UNRESERVED}${SUB_DELIMS}${String.raw`:/?#[\]@%`}]$`);
const REQUEST_ID_CHAR = new RegExp(`^[${UNRESERVED}${SUB_DELIMS}:@%]$`);
const DOMAIN_CHAR = new RegExp(`^[${UNRESERVED}${SUB_DELIMS}${String.raw`:[\]@%`}]$`);

/** Whether a value has the form, and an IPv6 address in it is one. */
function hasForm(value: string, form: RegExp): boolean {
  const match = form.exec(value);
  if (!match) return false;
  const ip = match.groups?.['ip'];
  if (ip === undefined) return true;
  try {
    return Boolean(new URL(`http://[${ip}]`));
  } catch {
    return false;
  }
}

/** The characters a field may hold, the form of its value, and its rule in words. */
interface FieldGrammar {
  char: RegExp;
  form?: RegExp;
  rule: string;
}

/** What a value has that its field may not hold, with the rule of the field, or `undefined` when it keeps to the grammar. */
function errorOf(
  name: string,
  value: string,
  { char, form, rule }: FieldGrammar,
  standard: string,
): string | undefined {
  const other = Array.from(value).find((character) => !char.test(character));
  if (other !== undefined) return `${name} holds ${JSON.stringify(other)}, which ${standard} does not allow. ${rule}`;
  if (!form || hasForm(value, form)) return undefined;
  return `${name} is none that ${standard} allows. ${rule} Got: ${JSON.stringify(value)}`;
}

const STATEMENT: FieldGrammar = {
  char: STATEMENT_CHAR,
  rule: `A statement is ASCII only: letters, digits, spaces and -._~:/?#[]@!$&'()*+,;=`,
};
const DOMAIN: FieldGrammar = {
  char: DOMAIN_CHAR,
  form: DOMAIN_REGEX,
  rule: 'A domain is the host and port of the page, such as "app.example.com" or "localhost:3000".',
};
const URI: FieldGrammar = {
  char: URI_CHAR,
  form: URI_REGEX,
  rule: 'A URI begins with its scheme and has any other character percent-encoded (RFC 3986).',
};
const REQUEST_ID: FieldGrammar = {
  char: REQUEST_ID_CHAR,
  form: REQUEST_ID_REGEX,
  rule: 'A request ID has any other character percent-encoded, as in the path of a URI.',
};

const dateError = (name: string, value: string | undefined) =>
  !value || (DATE_TIME_REGEX.test(value) && !Number.isNaN(timeOfDate(value)))
    ? undefined
    : `${name} must be a date and time that exists, such as 2026-08-06T08:00:00Z. Got: ${JSON.stringify(value)}`;

/**
 * What of the message fields the text cannot hold. The address and the chain are not looked at.
 *
 * @param fields - The message fields, none of the required ones empty.
 * @param standard - The standard of the text, for the errors: EIP-4361 or Sign-In with Solana.
 * @returns An error for each field, with the character that is not allowed; none when the fields keep to the grammar.
 */
export function grammarErrors(fields: SiwxMessageFields, standard: string): string[] {
  const { statement, requestId, resources = [] } = fields;
  return [
    errorOf('domain', fields.domain, DOMAIN, standard),
    statement ? errorOf('statement', statement, STATEMENT, standard) : undefined,
    errorOf('uri', fields.uri, URI, standard),
    String(fields.version) === '1' ? undefined : `version must be "1". Got: ${JSON.stringify(fields.version)}`,
    /^[A-Za-z0-9]{8,}$/.test(fields.nonce)
      ? undefined
      : `nonce must be at least 8 letters and digits. Got: ${JSON.stringify(fields.nonce)}`,
    dateError('issuedAt', fields.issuedAt),
    dateError('expirationTime', fields.expirationTime),
    dateError('notBefore', fields.notBefore),
    requestId ? errorOf('requestId', requestId, REQUEST_ID, standard) : undefined,
    ...resources.map((resource, index) => errorOf(`resources[${index}]`, resource, URI, standard)),
  ].filter((error) => error !== undefined);
}
