import { Grid3x3, Hash, KeyRound, ScanSearch, Binary } from 'lucide-react';
import type { ToolMeta } from '../../types/tool';
import { maker } from './helpers';

const { c } = maker('security');

export const SEC_META: ToolMeta[] = [
  c('passphrase-generator', KeyRound, 'Passphrase Generator', 'Memorable multi-word passphrases with the entropy shown', ['passphrase', 'diceware', 'words', 'password']),
  c('random-hex', Hash, 'Random Hex Generator', 'Random hex strings of any length from the secure random source', ['hex', 'random', 'token', 'nonce']),
  c('random-base64', Binary, 'Random Base64 Key', 'Random Base64 or Base64URL keys of 128 to 512 bits', ['base64', 'key', 'secret', 'random']),
  c('pin-generator', Grid3x3, 'PIN Generator', 'Random PINs that skip easy patterns', ['pin', 'code', 'random', 'numeric']),
  c('token-inspector', ScanSearch, 'Token Inspector', 'Identify a token, check its entropy and decode JWT dates', ['token', 'api key', 'jwt', 'entropy', 'secret']),
];
