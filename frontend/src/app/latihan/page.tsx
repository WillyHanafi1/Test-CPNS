import { buildNoIndexMetadata } from "@/lib/seo";
import { Lab } from "@/features/latihan/Lab";
import Visual from "@/features/latihan/Visual";
export const metadata = buildNoIndexMetadata("Latihan kecermatan psikotes");
export default function Page() {
  return (
    <Lab cat={false}>
      <Visual />
    </Lab>
  );
}
