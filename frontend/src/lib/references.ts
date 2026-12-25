import { canonicalUrl } from "./seo";

/**
 * Centralized official regulation and external reference links.
 *
 * KepmenPANRB 674/2026 is self-hosted as a verbatim copy of the official JDIH MenPANRB PDF
 * because `data-jdih.menpan.go.id` is decommissioned (DNS NXDOMAIN) and the document is
 * public-domain legislation under UU No. 28 Tahun 2014 Pasal 43 huruf a.
 */
export const KEPMENPANRB_674_2026_PDF_PATH = "/dokumen/2026kepmenpanrb674.pdf";

export function kepmenpanrb674Href(page?: number): string {
  if (typeof page === "number" && Number.isInteger(page) && page > 0) {
    return `${KEPMENPANRB_674_2026_PDF_PATH}#page=${page}`;
  }
  return KEPMENPANRB_674_2026_PDF_PATH;
}

export function kepmenpanrb674CanonicalUrl(page?: number): string {
  const base = canonicalUrl(KEPMENPANRB_674_2026_PDF_PATH);
  if (typeof page === "number" && Number.isInteger(page) && page > 0) {
    return `${base}#page=${page}`;
  }
  return base;
}

export const OFFICIAL_REGULATION_URLS = {
  kepmenpanrb674Pdf: KEPMENPANRB_674_2026_PDF_PATH,
  permenpanrb17_2024Pdf:
    "https://peraturan.bpk.go.id/Download/367447/2024permenpanrb017.pdf",
  permenpanrb17_2024Detail:
    "https://peraturan.bpk.go.id/Details/307108/permen-panrb-no-17-tahun-2024",
  uud1945:
    "https://peraturan.bpk.go.id/Details/101646/uud-no---uud-1945-dan-amandemen",
  sscasn: "https://sscasn.bkn.go.id/",
  catBkn: "https://cat.bkn.go.id/",
} as const;
