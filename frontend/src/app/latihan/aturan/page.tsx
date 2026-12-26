import { buildNoIndexMetadata } from "@/lib/seo";
import { Lab } from "@/features/latihan/Lab";
import Training from "@/features/latihan/Training";
export const metadata = buildNoIndexMetadata("Pergantian aturan respons");
export default function Page() {
  return (
    <Lab>
      <Training mode="rule" />
    </Lab>
  );
}
