import { getService } from "@/config/services";
import {
  ServiceLanding,
  serviceMetadata,
} from "@/components/services/service-landing";

export const metadata = serviceMetadata(getService("utm-surveying")!);

export default function UtmSurveyingPage() {
  return <ServiceLanding service={getService("utm-surveying")!} />;
}
