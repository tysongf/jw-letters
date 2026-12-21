import { ref } from 'vue';

/**
 * Loads the generated flag manifest (`public/flags/index.json`) once and provides
 * helpers that return a flag image URL (or an empty string when no flag exists).
 * Disputed territories such as Crimea intentionally have no flag file.
 */
export function useFlags() {
  const baseUrl = import.meta.env.BASE_URL;
  const flagIndex = ref({ countries: [], regions: {} });

  function loadFlagIndex() {
    fetch(`${baseUrl}flags/index.json`, { credentials: 'omit' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.countries && data?.regions) {
          flagIndex.value = data;
        }
      })
      .catch(() => {
        // Flag images are decorative; fail silently so the dropdowns still work.
      });
  }

  /** @param {string} countryCode */
  function countryFlagUrl(countryCode) {
    if (!countryCode || !flagIndex.value.countries.includes(countryCode)) {
      return '';
    }
    return `${baseUrl}flags/${countryCode}.svg`;
  }

  /**
   * @param {string} countryCode
   * @param {string} regionCode
   */
  function regionFlagUrl(countryCode, regionCode) {
    if (!countryCode || !regionCode) {
      return '';
    }
    const regionFiles = flagIndex.value.regions[countryCode] ?? [];
    const match = regionFiles.find((fileName) => {
      const code = fileName.slice(0, fileName.lastIndexOf('.'));
      return code === regionCode;
    });
    return match ? `${baseUrl}flags/${countryCode}/${match}` : '';
  }

  return {
    loadFlagIndex,
    countryFlagUrl,
    regionFlagUrl,
  };
}

