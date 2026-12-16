import {
  Binary, Braces, Code2, Link2, Hash, KeyRound, Network, Terminal, GitBranch, GitCommit, Globe, FileCode2, Fingerprint, Shuffle, Regex, Lock,
  Eraser, Type, Ruler, Percent, Sigma, ListChecks, BookOpen, Search, CaseSensitive, CaseUpper, FileText, Shield, Clock, Pilcrow,
} from 'lucide-react';
import type { ToolMeta } from '../../types/tool';
import { maker } from './helpers';

const { t, c, r, e } = maker('developer');

export const DEV_META: ToolMeta[] = [
  // Encoders
  t('hex-encode', Binary, 'Hex Encoder', 'Turn text into hexadecimal bytes', ['hex', 'bytes', 'utf-8']),
  t('hex-decode', Binary, 'Hex Decoder', 'Turn hexadecimal bytes back into text', ['hex', 'bytes']),
  t('text-binary', Binary, 'Text ⇄ Binary', 'Convert text to 0s and 1s and back', ['binary', 'bits', '01']),
  t('text-ascii', Hash, 'Text ⇄ ASCII Codes', 'Convert text to character codes and back', ['ascii', 'char code', 'decimal']),
  t('text-octal', Hash, 'Text ⇄ Octal', 'Convert text to octal byte values and back', ['octal', 'base 8']),
  t('unicode-escape', Code2, 'Unicode Escape Converter', 'Escape text as \\u sequences, HTML or CSS, and decode it', ['unicode', 'escape', 'u+', 'entity']),
  t('text-codepoints', Hash, 'Text ⇄ Unicode Code Points', 'See the U+ code point of every character', ['codepoint', 'u+', 'emoji']),
  t('base32', Binary, 'Base32 Encode / Decode', 'RFC 4648 Base32 for text', ['base32', 'totp', 'rfc4648']),
  t('rot13', Shuffle, 'ROT13', 'Rotate letters by 13, any shift, or ROT47', ['caesar', 'cipher', 'rot47']),
  t('morse', Binary, 'Morse Code Translator', 'Translate text to Morse and back', ['morse', 'dots', 'dashes', 'sos']),
  t('unicode-inspector', Search, 'Unicode Character Inspector', 'Code point, category and UTF-8 bytes of each character', ['unicode', 'character', 'utf-8', 'utf-16']),

  // URLs
  t('url-parser', Link2, 'URL Parser', 'Split a URL into protocol, host, path, query and hash', ['url', 'uri', 'parts']),
  t('url-cleaner', Eraser, 'URL Cleaner', 'Strip tracking parameters such as utm_ and fbclid', ['tracking', 'privacy', 'fbclid', 'gclid']),
  t('utm-cleaner', Eraser, 'UTM Cleaner', 'Remove only the utm_ parameters from links', ['utm', 'campaign']),
  t('query-builder', Link2, 'Query String Builder', 'Build an encoded query string from key=value lines', ['query', 'params', 'encode']),
  t('query-parser', Link2, 'Query String Parser', 'Break a query string or URL into decoded pairs', ['query', 'params', 'decode']),
  c('utm-builder', Link2, 'UTM Link Builder', 'Tag a link with campaign parameters', ['utm', 'campaign', 'marketing']),
  t('slug-generator', Type, 'Slug Generator', 'Make URL-friendly slugs from titles', ['slug', 'permalink', 'seo']),

  // Formatters
  t('sql-formatter', Braces, 'SQL Formatter', 'Lay out SQL with clause breaks and indentation', ['sql', 'format', 'beautify']),
  t('sql-minifier', Braces, 'SQL Minifier', 'Strip comments and extra whitespace from SQL', ['sql', 'minify', 'compress']),
  t('yaml-formatter', FileCode2, 'YAML Formatter', 'Re-indent and normalize YAML', ['yaml', 'yml', 'format']),
  t('xml-formatter', FileCode2, 'XML Formatter', 'Pretty-print XML with indentation', ['xml', 'format', 'beautify']),
  t('xml-validator', ListChecks, 'XML Validator', 'Check that XML is well formed', ['xml', 'validate', 'well-formed']),
  t('html-formatter', FileCode2, 'HTML Formatter', 'Indent HTML so the structure is easy to read', ['html', 'format', 'beautify']),
  t('html-minifier', FileCode2, 'HTML Minifier', 'Remove comments and extra whitespace from HTML', ['html', 'minify', 'compress']),
  t('css-formatter', FileCode2, 'CSS Formatter', 'Format CSS one declaration per line', ['css', 'format', 'beautify']),
  t('css-minifier', FileCode2, 'CSS Minifier', 'Shrink CSS by removing comments and whitespace', ['css', 'minify', 'compress']),
  t('sql-in-clause', Braces, 'SQL IN Clause Generator', 'Turn a list of values into an IN (...) clause', ['sql', 'in', 'list']),

  // Inspectors
  t('user-agent-inspector', Globe, 'User-Agent Inspector', 'Read the browser, engine and OS from a User-Agent string', ['ua', 'browser', 'device', 'bot']),
  c('browser-info', Globe, 'Browser Info', 'Screen, language, time zone and other facts your browser reports', ['navigator', 'screen', 'viewport', 'locale']),

  // Regex
  t('regex-escape', Regex, 'Regex Escape', 'Escape special characters so text matches literally', ['regex', 'escape', 'literal']),
  t('regex-split', Regex, 'Regex Splitter', 'Split text on a regular expression', ['regex', 'split', 'tokenize']),
  t('regex-extract', Regex, 'Regex Match Extractor', 'Pull every match or capture group out of text', ['regex', 'extract', 'match', 'group']),
  r('regex-patterns', Regex, 'Regex Patterns', 'Ready-made patterns for emails, dates, IDs and more', ['regex', 'cheatsheet', 'pattern']),

  // Text utilities
  t('whitespace-visualizer', Pilcrow, 'Whitespace Visualizer', 'Show spaces, tabs and line breaks as visible marks', ['whitespace', 'invisible', 'tab', 'newline']),
  t('lowercase', CaseSensitive, 'lowercase', 'Make all text lowercase', ['lower', 'case']),
  t('uppercase', CaseUpper, 'UPPERCASE', 'Make all text uppercase', ['upper', 'caps', 'case']),

  // HTTP and request code
  t('curl-converter', Terminal, 'cURL Converter', 'Turn a curl command into fetch, axios, Python or HTTPie', ['curl', 'convert', 'fetch', 'requests']),
  c('curl-generator', Terminal, 'cURL Generator', 'Build a curl command from a method, URL, headers and body', ['curl', 'command']),
  c('fetch-generator', Code2, 'fetch() Code Generator', 'Generate JavaScript fetch code for a request', ['fetch', 'javascript', 'request']),
  c('axios-generator', Code2, 'Axios Code Generator', 'Generate axios code for a request', ['axios', 'javascript', 'request']),
  c('httpie-generator', Terminal, 'HTTPie Command Generator', 'Generate an HTTPie command for a request', ['httpie', 'http', 'cli']),
  r('http-status-codes', Network, 'HTTP Status Codes', 'Every status code with a plain-English meaning', ['http', 'status', '404', '500']),
  r('http-headers', Network, 'HTTP Headers Reference', 'Common request and response headers and what they do', ['http', 'headers', 'cors', 'cache']),
  r('mime-types', FileText, 'MIME Type Lookup', 'Find the MIME type for a file extension', ['mime', 'content-type', 'extension']),

  // Git
  r('git-commands', GitBranch, 'Git Command Reference', 'Everyday git commands grouped by task', ['git', 'cheatsheet', 'commands']),
  c('gitignore-generator', GitBranch, 'Gitignore Generator', 'Build a .gitignore from language, editor and OS templates', ['gitignore', 'git', 'ignore']),
  c('commit-builder', GitCommit, 'Conventional Commit Builder', 'Write commit messages in the Conventional Commits format', ['commit', 'conventional', 'changelog']),
  c('branch-name', GitBranch, 'Git Branch Name Generator', 'Make a clean branch name from a ticket and description', ['branch', 'git', 'slug']),
  c('semver-calculator', Sigma, 'SemVer Calculator', 'Bump a version and compare two versions', ['semver', 'version', 'bump', 'compare']),
  t('semver-parser', Sigma, 'SemVer Parser', 'Split a semantic version into its parts', ['semver', 'version', 'parse']),
  t('github-url-parser', GitBranch, 'GitHub URL Parser', 'Owner, repo, branch and path from a GitHub link, plus clone and raw URLs', ['github', 'repo', 'clone', 'raw']),

  // Network
  c('cidr-calculator', Network, 'Subnet / CIDR Calculator', 'Network, broadcast, host range and mask for an IPv4 block', ['cidr', 'subnet', 'netmask', 'ip']),
  c('subnet-splitter', Network, 'Subnet Splitter', 'Divide a network into smaller subnets', ['subnet', 'split', 'cidr', 'vlsm']),
  c('ip-range-cidr', Network, 'IP Range to CIDR', 'Cover an IPv4 range with the fewest CIDR blocks', ['ip', 'range', 'cidr']),
  c('ipv6-calculator', Network, 'IPv6 Calculator', 'Expand, compress and size an IPv6 address or block', ['ipv6', 'prefix', 'compress']),
  c('ip-converter', Network, 'IP Address Converter', 'Convert an IPv4 address to decimal, hex, binary and IPv6 forms', ['ip', 'decimal', 'hex', 'binary']),
  c('chmod-calculator', Lock, 'chmod Calculator', 'Tick permissions and get the octal and symbolic modes', ['chmod', 'permissions', 'unix', 'linux']),

  // CSS numbers
  c('css-clamp', Ruler, 'CSS clamp() Generator', 'Fluid font sizes that scale between two viewport widths', ['clamp', 'fluid', 'responsive', 'typography']),
  c('px-rem-converter', Ruler, 'px ⇄ rem / em Converter', 'Convert pixels, rem, em and points', ['px', 'rem', 'em', 'pt']),
  c('viewport-units', Ruler, 'Viewport Unit Calculator', 'Convert pixels to vw, vh, vmin and vmax', ['vw', 'vh', 'vmin', 'viewport']),
  c('grid-8px', Ruler, '8px Grid Calculator', 'Snap sizes to an 8px (or any) grid', ['8pt', 'grid', 'spacing', 'snap']),
  c('golden-ratio', Percent, 'Golden Ratio Calculator', 'Split a length by the golden ratio', ['phi', 'golden', '1.618']),

  // Crypto and random
  c('jwt-signer', KeyRound, 'JWT Generator / Signer', 'Sign a JWT with HS256, HS384 or HS512', ['jwt', 'token', 'hmac', 'sign']),
  c('totp-generator', Clock, '2FA Code Generator (TOTP)', 'Make one-time codes from a Base32 secret, per RFC 6238', ['totp', '2fa', 'otp', 'authenticator']),
  c('keypair-generator', KeyRound, 'Key Pair Generator', 'ECDSA, Ed25519 or RSA key pairs in PEM', ['key', 'pem', 'public', 'private', 'ecdsa']),
  c('rsa-generator', Shield, 'RSA Key Generator', 'RSA public and private keys in PEM and JWK', ['rsa', 'pem', 'jwk']),
  c('ssh-keygen', Terminal, 'SSH Key Generator', 'Ed25519 or RSA SSH keys with the authorized_keys line', ['ssh', 'authorized_keys', 'ed25519']),
  c('random-string', Shuffle, 'Random String Generator', 'Random strings with the character sets you choose', ['random', 'string', 'token', 'id']),
  c('secret-key', Fingerprint, 'Secret Key Generator', 'Random 128 to 512-bit keys as hex or Base64', ['secret', 'key', 'api key', 'hmac']),

  r('ascii-table', BookOpen, 'ASCII Table', 'Decimal, hex, octal and binary for every ASCII character', ['ascii', 'codes', 'chars']),
  t('mock-json', Braces, 'Mock JSON Generator', 'Fake JSON objects from a simple field list', ['mock', 'json', 'fake', 'sample']),
  e('hexview', 'hex-viewer', Binary, 'Hex Viewer', 'Offsets, hex bytes and ASCII for any file or text', ['hex', 'dump', 'bytes', 'binary']),
  e('keys', 'keyboard-inspector', Terminal, 'Keyboard Inspector', 'See key, code and keyCode for any key press', ['keyboard', 'keycode', 'event', 'shortcut']),
  e('playground', 'css-playground', Code2, 'CSS Playground', 'Write HTML and CSS and see the result live', ['css', 'html', 'playground', 'sandbox', 'preview']),
  e('social', 'og-image', Globe, 'Open Graph Image (1200×630)', 'The link-preview image for sharing a page', ['open graph', 'og:image', 'link preview', 'share card'], { w: 1200, h: 630 }),
  e('codeimg', 'code-to-image', FileCode2, 'Code to Image', 'Turn a snippet into a polished PNG for slides and posts', ['code', 'screenshot', 'carbon', 'image', 'snippet']),
];


