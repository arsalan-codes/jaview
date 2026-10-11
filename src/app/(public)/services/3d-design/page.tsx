import { getService } from "@/config/services";
import {
  ServiceLanding,
  serviceMetadata,
} from "@/components/services/service-landing";

export const metadata = serviceMetadata(getService("3d-design")!);

export default function ThreeDdesignPage() {
  return <ServiceLanding service={getService("3d-design")!} />;
}
