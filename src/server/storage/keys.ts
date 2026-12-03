/** Storage keys group files by brand: brands/<brandId>/<kind>/<random>-<safe name>. */
export function buildAssetKey(brandId: string, kind: string, fileName: string): string {
  const safe = fileName
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 80);
  return `brands/${brandId}/${kind}/${crypto.randomUUID()}-${safe || "file"}`;
}
