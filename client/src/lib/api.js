// Read-only client for the static reference JSON produced by `npm run build:data`.
// The manifest is always revalidated; data files are cached using `?v=<dataVersion>`.

const DATA_BASE_URL = `${import.meta.env.BASE_URL}data/v1/`;

/** @type {Promise<{ dataVersion: string }> | undefined} */
let manifestPromise;
/** @type {Promise<Array<object>> | undefined} */
let countriesPromise;

/**
 * Fetches JSON without credentials or referrer headers so requests stay strictly anonymous.
 * @param {string} url
 * @param {RequestInit} [options]
 */
async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    ...options,
  });
  if (!response.ok) {
    throw new Error(`Failed to load ${url} (HTTP ${response.status})`);
  }
  return response.json();
}

function getManifest() {
  manifestPromise ??= fetchJson(`${DATA_BASE_URL}manifest.json`, { cache: 'no-cache' });
  return manifestPromise;
}

/** @param {string} relativePath */
async function getVersionedJson(relativePath) {
  const { dataVersion } = await getManifest();
  return fetchJson(`${DATA_BASE_URL}${relativePath}?v=${dataVersion}`);
}

function getCountries() {
  countriesPromise ??= getVersionedJson('countries.json');
  return countriesPromise;
}

export const staticDataClient = {
  getCountries,

  /** @param {string} countryCode */
  async getRegions(countryCode) {
    const countries = await getCountries();
    return countries.find((country) => country.code === countryCode)?.regions ?? [];
  },

  /**
   * @param {string} countryCode
   * @param {string} regionCode
   */
  getRepresentatives(countryCode, regionCode) {
    const encodedCountry = encodeURIComponent(countryCode);
    const encodedRegion = encodeURIComponent(regionCode);
    return getVersionedJson(`reps/${encodedCountry}/${encodedRegion}.json`);
  },

  getContent() {
    return getVersionedJson('content.json');
  },
};
