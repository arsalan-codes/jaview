import { getService } from "@/config/services";
import {
  ServiceLanding,
  serviceMetadata,
} from "@/components/services/service-landing";

export const metadata = serviceMetadata(getService("architecture")!);

export default function ArchitectureServicePage() {
  return <ServiceLanding service={getService("architecture")!} />;
}
