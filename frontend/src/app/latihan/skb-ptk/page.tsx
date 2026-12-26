import { buildNoIndexMetadata } from "@/lib/seo";
import { Lab } from "@/features/latihan/Lab";
import Cat from "@/features/latihan/Cat";
export const metadata = buildNoIndexMetadata("SKB CAT PTK");
export default function Page() {
  return (
    <Lab cat={true}>
      <Cat />
    </Lab>
  );
}
