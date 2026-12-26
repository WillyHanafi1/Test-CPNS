import { buildNoIndexMetadata } from "@/lib/seo";
import { Lab } from "@/features/latihan/Lab";
import Reflection from "@/features/latihan/Reflection";
export const metadata = buildNoIndexMetadata("Refleksi kebiasaan kerja");
export default function Page() {
  return (
    <Lab cat="reflection">
      <Reflection />
    </Lab>
  );
}
