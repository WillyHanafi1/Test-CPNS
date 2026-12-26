import { buildNoIndexMetadata } from "@/lib/seo";
import { Lab } from "@/features/latihan/Lab";
import Training from "@/features/latihan/Training";
export const metadata = buildNoIndexMetadata("Simulasi psikotes");
export default function Page() {
  return (
    <Lab>
      <Training mode="battery" />
    </Lab>
  );
}
