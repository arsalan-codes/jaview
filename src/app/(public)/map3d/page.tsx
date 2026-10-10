import { permanentRedirect } from "next/navigation";

/**
 * /map3d — merged into /map (the interactive map now carries the 3D
 * engine, the city picker and the satellite toggle in one place).
 * Old links land on the Tehran 3D view; permanent so search engines
 * fold the URL away.
 */
export default function Map3DRedirectPage() {
  permanentRedirect("/map?city=tehran");
}
