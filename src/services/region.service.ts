import {
  findAllProvinces,
  findCitiesByProvince,
  findDistrictsByCity,
  findNeighborhoodsByDistrict,
  findPopularCities,
} from "@/repositories/region.repo";

/**
 * Region service — thin orchestration for the region tree.
 */

export async function getRegionsTree() {
  const [provinces, popularCities] = await Promise.all([
    findAllProvinces(),
    findPopularCities(12),
  ]);
  return { provinces, popularCities };
}

export async function getProvinces() {
  return findAllProvinces();
}

export async function getCities(provinceSlug?: string) {
  if (!provinceSlug) return findPopularCities(24);
  return findCitiesByProvince(provinceSlug);
}

export async function getDistricts(citySlug: string) {
  return findDistrictsByCity(citySlug);
}

export async function getNeighborhoods(districtSlug: string) {
  return findNeighborhoodsByDistrict(districtSlug);
}
