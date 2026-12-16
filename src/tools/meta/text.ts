import {
  AtSign, Bold, CaseSensitive, Circle, Eraser, FileText, FlipVertical, Hash, Italic, Link2, ListOrdered, Mail, Pilcrow, Phone, Quote, Replace, Repeat, Shield, SpellCheck, Strikethrough,
  Type, Wand2, Code2, FileCode2, GitCompare, ArrowDownUp, Sparkles, Signature, ListTree, Link,
} from 'lucide-react';
import type { ToolMeta } from '../../types/tool';
import { maker } from './helpers';

const { t } = maker('text');

export const TEXT_META: ToolMeta[] = [
  t('lorem-ipsum', FileText, 'Lorem Ipsum Generator', 'Placeholder paragraphs, sentences or words', ['lorem', 'ipsum', 'placeholder', 'dummy text']),
  t('reverse-lines', ArrowDownUp, 'Reverse Lines', 'Reverse the order of lines, words or letters', ['reverse', 'flip', 'backwards']),
  t('extract-urls', Link2, 'Extract URLs', 'Pull every web link out of a block of text', ['url', 'links', 'extract']),
  t('extract-emails', Mail, 'Extract Emails', 'Pull every email address out of a block of text', ['email', 'extract', 'addresses']),
  t('extract-hashtags', Hash, 'Extract Hashtags', 'List every #hashtag in a text', ['hashtag', 'extract', 'social']),
  t('extract-mentions', AtSign, 'Extract Mentions', 'List every @mention in a text', ['mention', 'handle', 'extract']),
  t('extract-numbers', ListOrdered, 'Extract Numbers', 'List and add up the numbers in a text', ['numbers', 'extract', 'sum']),
  t('extract-phones', Phone, 'Extract Phone Numbers', 'Find phone numbers in a text', ['phone', 'extract', 'numbers']),
  t('find-replace', Replace, 'Find & Replace', 'Replace text, with regex and whole-word options', ['find', 'replace', 'regex', 'substitute']),
  t('line-numbers', ListOrdered, 'Line Numbers', 'Add line numbers to text, or strip them off', ['line numbers', 'number lines']),
  t('html-to-markdown', FileCode2, 'HTML to Markdown', 'Convert HTML into Markdown', ['html', 'markdown', 'convert']),
  t('markdown-toc', ListTree, 'Markdown TOC Generator', 'Build a table of contents from Markdown headings', ['markdown', 'toc', 'table of contents', 'readme']),
  t('markdown-links', Link, 'Markdown Link Extractor', 'List the links and images in a Markdown file', ['markdown', 'links', 'images', 'extract']),
  t('markdown-formatter', Wand2, 'Markdown Formatter', 'Tidy spacing, list markers, headings and tables', ['markdown', 'format', 'lint']),
  t('duplicate-words', SpellCheck, 'Duplicate Word Finder', 'Catch "the the" and see which words repeat', ['duplicate', 'repeated words', 'proofread']),
  t('repeated-phrases', Repeat, 'Repeated Phrase Finder', 'Find phrases that repeat across your text', ['repeated', 'phrases', 'ngram', 'writing']),
  t('remove-extra-spaces', Eraser, 'Remove Extra Spaces', 'Collapse spaces, trim lines and drop blank lines', ['spaces', 'whitespace', 'trim', 'clean']),
  t('strip-html', Code2, 'Strip HTML Tags', 'Get the plain text out of HTML', ['html', 'strip', 'tags', 'plain text']),
  t('smart-quotes', Quote, 'Smart Quotes to Straight', 'Replace curly quotes and fancy dashes with plain ones', ['quotes', 'curly', 'straight', 'apostrophe']),
  t('sentence-counter', Pilcrow, 'Sentence Counter', 'Count sentences and check readability', ['sentences', 'readability', 'flesch']),
  t('markdown-diff', GitCompare, 'Markdown Diff', 'Compare two Markdown texts line by line', ['markdown', 'diff', 'compare']),
  t('fancy-text', Sparkles, 'Fancy Text Generator', 'Every Unicode text style at once, ready to copy', ['fancy', 'unicode', 'font', 'style', 'instagram']),
  t('bold-text', Bold, 'Bold Text Generator', 'Bold lettering you can paste anywhere', ['bold', 'unicode', 'social']),
  t('italic-text', Italic, 'Italic Text Generator', 'Italic lettering you can paste anywhere', ['italic', 'unicode', 'social']),
  t('cursive-text', Signature, 'Cursive Text Generator', 'Script lettering you can paste anywhere', ['cursive', 'script', 'unicode']),
  t('strikethrough-text', Strikethrough, 'Strikethrough Text', 'Cross out, underline or slash text', ['strikethrough', 'cross out', 'underline']),
  t('upside-down-text', FlipVertical, 'Upside Down Text', 'Flip text upside down', ['upside down', 'flip', 'mirror']),
  t('small-caps-text', CaseSensitive, 'Small Caps Text', 'ꜱᴍᴀʟʟ ᴄᴀᴘɪᴛᴀʟꜱ for any text', ['small caps', 'unicode']),
  t('bubble-text', Circle, 'Bubble Text', 'Letters in circles or squares', ['bubble', 'circled', 'squared']),
  t('fancy-to-plain', Type, 'Fancy Text to Plain Text', 'Turn fancy Unicode lettering back into normal text', ['plain', 'normalize', 'unicode', 'reverse']),
  t('text-redactor', Shield, 'Text Redactor', 'Black out emails, phone numbers and words you choose', ['redact', 'privacy', 'censor', 'hide']),
];
