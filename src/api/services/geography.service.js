/**
 * Geography reference data — Country → State → City.
 *
 * Read-only cascading lookups used by the org/company/branch forms. Shapes
 * (verified live): country `{ id, countryName, countryCode }`, state keyed by
 * countryId, city keyed by stateId.
 */

import { get } from "../client";

// Geography is effectively static — cache it so the country → state → city
// cascade is instant on every form after the first load.
export const getAllCountries = () => get("/org/country/all", { cache: true });
export const getStatesByCountryId = (countryId) =>
  get(`/org/state/all/${countryId}`, { cache: true });
export const getCitiesByStateId = (stateId) =>
  get(`/org/city/all/${stateId}`, { cache: true });
