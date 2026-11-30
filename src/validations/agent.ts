import { z } from "zod";

export const agentProfileSchema = z.object({
  officeName: z.string().trim().max(120).default(""),
  officeAddress: z.string().trim().max(240).default(""),
  licenseNumber: z.string().trim().max(100).default(""),
  whatsapp: z.string().trim().max(40).default(""),
  website: z
    .string()
    .trim()
    .max(240)
    .refine((value) => !value || /^https:\/\//i.test(value), {
      message: "نشانی وب‌سایت باید با https:// شروع شود.",
    })
    .default(""),
  bio: z.string().trim().max(2000).default(""),
});

export type AgentProfileInput = z.infer<typeof agentProfileSchema>;
