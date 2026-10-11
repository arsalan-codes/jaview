import { getService } from "@/config/services";
import {
  ServiceLanding,
  serviceMetadata,
} from "@/components/services/service-landing";

export const metadata = serviceMetadata(getService("aerial-photography")!);

export default function AerialPhotographyPage() {
  return <ServiceLanding service={getService("aerial-photography")!} />;
}
