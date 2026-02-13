const DEFAULT_PAGE_NOTES_MODULE_KEY = "sales";

export function getDefaultPageNotesModuleKey() {
  return DEFAULT_PAGE_NOTES_MODULE_KEY;
}

export function getPageNotesModuleKey(options = {}) {
  if (options.moduleKey) {
    return options.moduleKey;
  }
  return DEFAULT_PAGE_NOTES_MODULE_KEY;
}

export default {
  getDefaultPageNotesModuleKey,
  getPageNotesModuleKey,
};
