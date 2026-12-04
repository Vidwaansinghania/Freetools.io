import type { CategoryId } from '../types/tool';

export interface ToolLocaleText {
  title: string;
  summary: string;
  description: string;
}

export interface CategoryLocaleText {
  name: string;
  description: string;
}

export interface LocaleMessages {
  meta: {
    htmlLang: string;
    dir: 'ltr' | 'rtl';
    appTitle: string;
    appTagline: string;
    appDescription: string;
  };
  nav: {
    home: string;
    allTools: string;
    favorites: string;
    recent: string;
    categories: string;
    collapseSidebar: string;
    expandSidebar: string;
    openMenu: string;
    closeMenu: string;
    searchPlaceholder: string;
    searchShortcut: string;
    localBadge: string;
    toggleTheme: string;
  };
  home: {
    heroEyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    searchHint: string;
    statsTools: string;
    statsCategories: string;
    statsPrivacy: string;
    statsPrivacyValue: string;
    featuredTitle: string;
    recentTitle: string;
    favoritesTitle: string;
    allCategoryFilter: string;
    emptySearchTitle: string;
    emptySearchDesc: string;
    emptyFavorites: string;
    emptyRecent: string;
    clearRecent: string;
    toolCountSuffix: string;
    footerNote: string;
  };
  search: {
    title: string;
    placeholder: string;
    noResults: string;
    navigateHint: string;
    openHint: string;
    closeHint: string;
  };
  common: {
    copy: string;
    copied: string;
    download: string;
    clear: string;
    reset: string;
    sample: string;
    swap: string;
    format: string;
    minify: string;
    encode: string;
    decode: string;
    encrypt: string;
    decrypt: string;
    generate: string;
    convert: string;
    process: string;
    processing: string;
    addFavorite: string;
    removeFavorite: string;
    backHome: string;
    input: string;
    output: string;
    options: string;
    result: string;
    error: string;
    valid: string;
    invalid: string;
    dropFilesHere: string;
    orClickToSelect: string;
    selectFiles: string;
    remove: string;
    bytes: string;
    characters: string;
    lines: string;
    loadingTool: string;
  };
  categories: Record<CategoryId, CategoryLocaleText>;
  tools: Record<string, ToolLocaleText>;
}
