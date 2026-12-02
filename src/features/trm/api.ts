import type { TrmRegistro } from "./types";

const TRM_URL = "https://www.datos.gov.co/resource/32sa-8pi3.json";

export async function fetchTrm(dias: number): Promise<TrmRegistro[]> {
  const params = new URLSearchParams({
    $order: "vigenciadesde DESC",
    $limit: String(dias),
  });

  const response = await fetch(`${TRM_URL}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`datos.gov.co respondió ${response.status} al consultar la TRM`);
  }
  return response.json();
}
