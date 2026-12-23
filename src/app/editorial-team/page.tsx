import { permanentRedirect } from "next/navigation";

// The editorial team now lives on the Books page. Keep the old URL working.
export default function EditorialTeamPage() {
  permanentRedirect("/books#editorial-team");
}
