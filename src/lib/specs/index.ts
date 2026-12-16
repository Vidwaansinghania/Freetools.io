import type { CalcSpec, RefSpec, TransformSpec } from './types';
import { DEV1_C, DEV1_T } from './dev1';
import { DEV2_C, DEV2_C_MORE, DEV2_C_SEMVER, DEV2_T } from './dev2';
import { DEV3_C } from './dev3';
import { DEV3B_C } from './dev3b';
import { REFS as REF_TABLES } from './refs';
import { U1_C, U1_UNITS } from './utils1';
import { U2_C, U2_T } from './utils2';
import { DATA_C, DATA_T } from './data';
import { TEXT_T } from './text';
import { SEC_C } from './security';
import { DESIGN_C, DESIGN_R, DESIGN_T } from './design';
import { SOCIAL_C, SOCIAL_T } from './social';
import { BIZ_C } from './business';
import { CAREER_T } from './career';

export const TRANSFORMS: Record<string, TransformSpec> = {
  ...DEV1_T,
  ...DEV2_T,
  ...U2_T,
  ...DATA_T,
  ...TEXT_T,
  ...DESIGN_T,
  ...SOCIAL_T,
  ...CAREER_T,
};

export const CALCS: Record<string, CalcSpec> = {
  ...DEV1_C,
  ...DEV2_C,
  ...DEV2_C_MORE,
  ...DEV2_C_SEMVER,
  ...DEV3_C,
  ...DEV3B_C,
  ...U1_C,
  ...U1_UNITS,
  ...U2_C,
  ...DATA_C,
  ...SEC_C,
  ...DESIGN_C,
  ...SOCIAL_C,
  ...BIZ_C,
};

export const REFS: Record<string, RefSpec> = {
  ...REF_TABLES,
  ...DESIGN_R,
};