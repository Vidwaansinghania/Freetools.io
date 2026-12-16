import type { ToolMeta } from '../../types/tool';
import { DEV_META } from './dev';
import { UTIL_META } from './utils';
import { DATA_META } from './data';
import { TEXT_META } from './text';
import { SEC_META } from './sec';
import { DESIGN_META, SOCIAL_META } from './designsocial';
import { BUSINESS_META, FILES_META, CAREER_META } from './bizfiles';

/** Tools built on the shared spec engines (text, calculator, reference) and their small siblings. */
export const EASY_META: ToolMeta[] = [...DEV_META, ...UTIL_META, ...DATA_META, ...TEXT_META, ...SEC_META, ...DESIGN_META, ...SOCIAL_META, ...BUSINESS_META, ...FILES_META, ...CAREER_META];
