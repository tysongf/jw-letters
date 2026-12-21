// Central web configuration loaded from the repository root `project.config.json`.
// Update that single file when transferring ownership to a new domain, repository, or package ID.
import projectConfig from '../../project.config.json';

/** @type {{ siteUrl: string, repoUrl: string, androidPackageId: string }} */
export const PROJECT_CONFIG = projectConfig;

export const SITE_URL = projectConfig.siteUrl;
export const REPO_URL = projectConfig.repoUrl;
export const ANDROID_PACKAGE_ID = projectConfig.androidPackageId;

/** Display names shown in the language selector (always written in the language itself). */
export const LANGUAGE_NAMES = {
  en: 'English',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
};

/**
 * Representative flag code shown beside each language option as a visual convention.
 * The written language name is always displayed alongside the flag.
 */
export const LANGUAGE_FLAGS = {
  en: 'GB',
  fr: 'FR',
  de: 'DE',
  es: 'ES',
};

/** Mapping from website page identifiers to their relative HTML file paths. */
export const PAGE_PATHS = {
  home: './',
  privacy: 'privacy.html',
  terms: 'terms.html',
  support: 'support.html',
  sources: 'sources.html',
};

