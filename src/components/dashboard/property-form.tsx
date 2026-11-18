"use client";

import * as React from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  Upload,
  MapPin,
} from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PersianNumberInput } from "@/components/ui/persian-number-input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LocationPicker } from "@/components/property/location-picker";
import {
  boundaryAreaSquareMetres,
  followPinWithBoundary,
} from "@/lib/geo/boundary";
import { CITY_COORDINATES } from "../../../prisma/seed-data";
import {
  ModelUpload,
  type ModelAsset,
} from "@/components/dashboard/model-upload";
import { PlacementEditor } from "@/components/dashboard/placement-editor";
import { DEFAULT_PLACEMENT, type Placement } from "@/lib/map3d/placement";
import {
  baseInfoSchema,
  locationSchema,
  detailsSchema,
  pricingSchema,
  amenitiesSchema,
  propertyImagesSchema,
  createPropertySchema,
  pricingRefinement,
} from "@/validations/property";
import {
  AMENITY_FILTER_KEYS,
} from "@/lib/form-helpers";
import {
  PROPERTY_TYPES,
  TRANSACTION_TYPES,
} from "@/config/catalog";
import { formatArea, formatPrice } from "@/lib/format";
import { toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Multi-step property create/edit form (spec §15, §16, §17).
 *
 * Steps: ۱ اطلاعات پایه → ۲ موقعیت → ۳ مشخصات → ۴ قیمت →
 * ۵ امکانات و تصاویر → ۶ مدل سه‌بعدی → ۷ تنظیم روی نقشه →
 * ۸ بازبینی و ثبت
 *
 * The model and placement steps own their state outside react-hook-form
 * because the placement is *not* part of `createPropertySchema`: on a
 * create the property does not exist yet, so the transform is staged
 * here and persisted right after the property comes back with a slug.
 */

export type PropertyFormValues = z.infer<typeof createPropertySchema>;

export type RegionTree = Array<{
  id: string;
  name: string;
  slug: string;
  cities: Array<{
    id: string;
    name: string;
    slug: string;
    districts: Array<{
      id: string;
      name: string;
      slug: string;
      neighborhoods: Array<{ id: string; name: string; slug: string }>;
    }>;
  }>;
}>;

export type AmenityOption = { id: string; name: string; icon: string | null };

export type FormImage = {
  url: string;
  key?: string;
  alt?: string;
  isPrimary: boolean;
};

const STEPS = [
  { title: "اطلاعات پایه", description: "عنوان و نوع ملک" },
  { title: "موقعیت", description: "استان، شهر و نقشه" },
  { title: "مشخصات", description: "متراژ و اتاق‌ها" },
  { title: "قیمت", description: "قیمت یا اجاره" },
  { title: "امکانات و تصاویر", description: "ویژگی‌ها و گالری" },
  { title: "مدل سه‌بعدی", description: "فایل GLB یا glTF" },
  { title: "تنظیم روی نقشه", description: "جای‌گذاری مدل" },
  { title: "بازبینی", description: "بررسی نهایی و ثبت" },
];

/** Which wizard step owns each top-level form field (submit jump-to). */
const FIELD_STEP: Record<string, number> = {
  title: 0,
  transactionType: 0,
  propertyType: 0,
  description: 0,
  provinceId: 1,
  cityId: 1,
  districtId: 1,
  neighborhoodId: 1,
  address: 1,
  latitude: 1,
  longitude: 1,
  locationConfirmed: 1,
  area: 2,
  bedrooms: 2,
  bathrooms: 2,
  parking: 2,
  floor: 2,
  totalFloors: 2,
  yearBuilt: 2,
  price: 3,
  deposit: 3,
  rent: 3,
  hasElevator: 4,
  hasStorage: 4,
  hasBalcony: 4,
  hasPool: 4,
  isFurnished: 4,
  amenityIds: 4,
  images: 4,
};

export function PropertyForm({
  regions,
  amenities,
  initialData,
  submitLabel = "ثبت آگهی",
  isEdit = false,
  propertySlug,
}: {
  regions: RegionTree;
  amenities: AmenityOption[];
  initialData?: PropertyFormValues;
  submitLabel?: string;
  isEdit?: boolean;
  propertySlug?: string;
}) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [pending, setPending] = React.useState(false);
  const [images, setImagesState] = React.useState<FormImage[]>(
    initialData?.images ?? [],
  );
  const [uploading, setUploading] = React.useState(false);
  const [amenityQuery, setAmenityQuery] = React.useState("");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // 3D model + placement (see the note on the component).
  const [modelAsset, setModelAsset] = React.useState<ModelAsset | null>(null);
  const [placement, setPlacement] = React.useState<Placement>({
    ...DEFAULT_PLACEMENT,
    anchorPoint: [0, 0, 0],
  });
  const [placementVersion, setPlacementVersion] = React.useState(0);
  const [placementConfirmed, setPlacementConfirmed] = React.useState(false);
  // Latched after a successful create so a retry (e.g. the placement save
  // failed) updates that same listing instead of creating a duplicate.
  const [createdSlug, setCreatedSlug] = React.useState<string | null>(null);

  const form = useForm<PropertyFormValues>({
    resolver: zodResolver(createPropertySchema) as never,
    defaultValues: initialData ?? {
      title: "",
      transactionType: undefined,
      propertyType: undefined,
      description: "",
      provinceId: "",
      cityId: "",
      districtId: undefined,
      neighborhoodId: undefined,
      address: "",
      latitude: null,
      longitude: null,
      boundary: null,
      locationConfirmed: false,
      area: 0,
      bedrooms: 0,
      bathrooms: 0,
      parking: 0,
      floor: null,
      totalFloors: null,
      yearBuilt: null,
      price: undefined,
      deposit: undefined,
      rent: undefined,
      hasElevator: false,
      hasStorage: false,
      hasBalcony: false,
      hasPool: false,
      isFurnished: false,
      amenityIds: [],
      images: [],
      submitAs: "PENDING",
    },
    mode: "onChange",
  });

  // useWatch is the compiler-safe way to subscribe to
  // individual form values (avoids stale-closure traps).
  const watchedTransaction = useWatch({
    control: form.control,
    name: "transactionType",
  });
  const watchedProvince = useWatch({
    control: form.control,
    name: "provinceId",
  });
  const watchedCity = useWatch({
    control: form.control,
    name: "cityId",
  });
  const watchedDistrict = useWatch({
    control: form.control,
    name: "districtId",
  });
  const watchedLatitude = useWatch({
    control: form.control,
    name: "latitude",
  });
  const watchedLongitude = useWatch({
    control: form.control,
    name: "longitude",
  });
  const watchedBoundary = useWatch({
    control: form.control,
    name: "boundary",
  });
  const watchedLocationConfirmed = useWatch({
    control: form.control,
    name: "locationConfirmed",
  });
  const watchedSubmitAs = useWatch({
    control: form.control,
    name: "submitAs",
  });

  const hasCoordinates =
    typeof watchedLatitude === "number" &&
    typeof watchedLongitude === "number" &&
    Number.isFinite(watchedLatitude) &&
    Number.isFinite(watchedLongitude);

  const hasBoundary = Array.isArray(watchedBoundary) && watchedBoundary.length >= 3;
  const boundaryArea = hasBoundary
    ? boundaryAreaSquareMetres(watchedBoundary)
    : null;

  // In edit mode the saved placement — and the version the next save must
  // echo back — lives behind its own endpoint, so load it once on mount.
  React.useEffect(() => {
    if (!isEdit || !propertySlug) return;
    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch(`/api/properties/${propertySlug}/placement`);
        if (!res.ok) return;
        const payload = (await res.json()) as {
          data?: {
            placement?: {
              version: number;
              transformVersion: number;
              confirmed: boolean;
              anchorType: Placement["anchorType"];
              anchorPoint: [number, number, number];
              unitCorrection: Placement["unitCorrection"];
              scale: number;
              headingDegrees: number;
              frontAxis: Placement["frontAxis"];
              elevationOffset: number;
              eastOffset: number;
              northOffset: number;
              asset: ModelAsset | null;
            } | null;
          };
        };
        const saved = payload.data?.placement;
        if (cancelled || !saved) return;

        setPlacementVersion(saved.version);
        setPlacementConfirmed(saved.confirmed);
        setPlacement({
          anchorType: saved.anchorType,
          anchorPoint: saved.anchorPoint,
          unitCorrection: saved.unitCorrection,
          scale: saved.scale,
          headingDegrees: saved.headingDegrees,
          frontAxis: saved.frontAxis,
          elevationOffset: saved.elevationOffset,
          eastOffset: saved.eastOffset,
          northOffset: saved.northOffset,
          transformVersion: saved.transformVersion,
        });
        if (saved.asset) setModelAsset(saved.asset);
      } catch {
        // Offline or a transient error: the editor just starts empty
        // rather than guessing at stored values.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isEdit, propertySlug]);

  // One choke point for invalidation: whenever the pin moves — from the
  // map or the manual inputs — any earlier confirmation is void (spec:
  // changing the location invalidates the confirmation).
  const coordsKey = `${watchedLatitude ?? "n"},${watchedLongitude ?? "n"}`;
  const lastCoordsKey = React.useRef(coordsKey);
  React.useEffect(() => {
    if (coordsKey === lastCoordsKey.current) return;
    lastCoordsKey.current = coordsKey;
    if (form.getValues("locationConfirmed")) {
      form.setValue("locationConfirmed", false, { shouldDirty: true });
    }
  }, [coordsKey, form]);

  // Keep the footprint glued to a pin edited by hand. The picker does
  // this itself while its map is live; this effect is the fallback for
  // WebGL-less browsers and for moments when the map is not ready yet.
  // If the map already moved the ring, its centroid matches the new pin
  // and no longer matches the previous one — then we leave it alone, so
  // the same drag is never applied twice.
  const lastPin = React.useRef<{
    latitude: number;
    longitude: number;
  } | null>(
    hasCoordinates
      ? {
          latitude: watchedLatitude as number,
          longitude: watchedLongitude as number,
        }
      : null,
  );
  React.useEffect(() => {
    if (!hasCoordinates) return;
    const next = {
      latitude: watchedLatitude as number,
      longitude: watchedLongitude as number,
    };
    const previous = lastPin.current;
    lastPin.current = next;
    if (
      !previous ||
      (previous.latitude === next.latitude &&
        previous.longitude === next.longitude)
    ) {
      return;
    }

    const nextBoundary = followPinWithBoundary(
      form.getValues("boundary"),
      previous,
      next,
    );
    if (!nextBoundary) return;

    form.setValue("boundary", nextBoundary, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }, [hasCoordinates, watchedLatitude, watchedLongitude, form]);

  const province = regions.find((p) => p.id === watchedProvince);
  const city = province?.cities.find((c) => c.id === watchedCity);
  const district = city?.districts.find((d) => d.id === watchedDistrict);

  // The location map opens on the selected city: slug → approximate
  // county centre (WGS84) from the regions data.
  const cityCenter = React.useMemo(() => {
    if (!city) return undefined;
    const coords = CITY_COORDINATES[city.slug];
    return coords ? { lng: coords[1], lat: coords[0] } : undefined;
  }, [city]);

  // Keep the RHF `images` field in sync with the local gallery state
  // so zodResolver's createPropertySchema validation sees uploads
  // on submit.
  const { setValue } = form;
  const syncImages = React.useCallback(
    (next: FormImage[]) => {
      setImagesState(next);
      setValue("images", next, { shouldDirty: true });
    },
    [setValue],
  );

  // Index-aligned with STEPS. The model and placement steps are optional
  // and carry their own UI-side validation, so they contribute no schema
  // (`validateStep` treats a missing schema as "nothing to check").
  // Step 4 also enforces the gallery: without that, an empty-gallery
  // listing tripped the final resolver with NO visible message and the
  // submit button seemed dead.
  const stepSchemas = [
    baseInfoSchema,
    locationSchema,
    detailsSchema,
    pricingSchema,
    amenitiesSchema.extend({ images: propertyImagesSchema.shape.images }),
    null,
    null,
    propertyImagesSchema, // review step has no "next" — kept for symmetry
  ];

  async function validateStep(index: number): Promise<boolean> {
    const schema = stepSchemas[index];
    if (!schema) return true;
    const values = form.getValues();
    const result = await schema.safeParseAsync({
      ...values,
      images,
    });
    if (!result.success) {
      const first = result.error.issues[0];
      if (first) {
        const path = first.path[0];
        if (typeof path === "string") {
          form.setError(path as never, {
            type: "manual",
            message: first.message,
          });
        }
        toast.error(first.message);
      }
      return false;
    }
    return true;
  }

  async function next() {
    if (!(await validateStep(step))) return;
    setStep((value) => Math.min(STEPS.length - 1, value + 1));
  }

  function back() {
    setStep((value) => Math.max(0, value - 1));
  }

  // -------------------------------------------------------------------------
  // Image upload
  // -------------------------------------------------------------------------

  async function onFilesSelected(files: FileList | File[]) {
    const list = Array.from(files).slice(
      0,
      10 - images.length,
    );
    if (list.length === 0) return;

    setUploading(true);
    try {
      const formData = new FormData();
      list.forEach((file) => formData.append("files", file));

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json();

      if (!res.ok) {
        toast.error(payload.error?.message ?? "آپلود تصویر ناموفق بود");
        return;
      }

      const uploaded: FormImage[] = (payload.data?.images ?? []).map(
        (image: { url: string; key: string }, i: number) => ({
          url: image.url,
          key: image.key,
          isPrimary: images.length === 0 && i === 0,
        }),
      );
      syncImages([...images, ...uploaded]);
      if (images.length === 0 && uploaded.length > 0) {
        toast.success("تصاویر آپلود شد");
      }
    } catch {
      toast.error("خطا در آپلود تصویر");
    } finally {
      setUploading(false);
    }
  }

  function removeImage(index: number) {
    const next = images.filter((_, i) => i !== index);
    if (next.length > 0 && !next.some((image) => image.isPrimary)) {
      next[0] = { ...next[0], isPrimary: true };
    }
    syncImages(next);
  }

  function setPrimary(index: number) {
    syncImages(images.map((image, i) => ({ ...image, isPrimary: i === index })));
  }

  function moveImage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    syncImages(next);
  }

  // A different file means a different silhouette and bounding box —
  // whatever was confirmed before no longer describes what will render.
  function handleModelChange(next: ModelAsset | null) {
    setModelAsset(next);
    setPlacementConfirmed(false);
  }

  // -------------------------------------------------------------------------
  // Submit
  // -------------------------------------------------------------------------

  async function onSubmit() {
    const values = form.getValues();

    // Cross-field pricing rules.
    if (!pricingRefinement({ ...values } as never)) {
      toast.error("برای این نوع معامله، مبلغ مربوطه الزامی است.");
      setStep(3);
      return;
    }

    if (images.length === 0) {
      toast.error("حداقل یک تصویر برای آگهی الزامی است.");
      setStep(4);
      return;
    }

    // A model with nowhere to stand cannot be placed; sending the uploader
    // back to the map is cheaper than storing an orphaned transform.
    if (modelAsset && !hasCoordinates) {
      toast.error("برای ثبت مدل سه‌بعدی، ابتدا موقعیت ملک را روی نقشه مشخص کنید.");
      setStep(1);
      return;
    }

    const payload = {
      ...values,
      images,
      // Honour the review step's «پیش‌نویس» choice — the schema exempts
      // drafts from the location gate, so overriding it here would make
      // the checkbox a lie.
      submitAs: values.submitAs ?? "PENDING",
    };

    setPending(true);
    try {
      // A retry after a failed placement save must PATCH the listing that
      // already exists instead of POSTing a second copy of it.
      const slug = createdSlug ?? propertySlug ?? null;
      const url = slug ? `/api/properties/${slug}` : "/api/properties";
      const method = slug ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const response = await res.json();

      if (!res.ok) {
        toast.error(response.error?.message ?? "ثبت آگهی ناموفق بود");
        return;
      }

      const savedSlug: string | undefined =
        slug ?? response.data?.property?.slug;
      if (!savedSlug) {
        toast.error("آگهی ثبت شد اما شناسه آن دریافت نشد؛ دوباره تلاش کنید.");
        return;
      }
      if (!createdSlug) setCreatedSlug(savedSlug);

      // The placement can only be attached once the property exists — on a
      // create, this is the first moment its slug is known.
      if (modelAsset) {
        const sendPlacement = (version: number) =>
          fetch(`/api/properties/${savedSlug}/placement`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              assetId: modelAsset.id,
              version,
              anchorType: placement.anchorType,
              anchorPoint: placement.anchorPoint,
              unitCorrection: placement.unitCorrection,
              scale: placement.scale,
              headingDegrees: placement.headingDegrees,
              frontAxis: placement.frontAxis,
              elevationOffset: placement.elevationOffset,
              eastOffset: placement.eastOffset,
              northOffset: placement.northOffset,
            }),
          });

        const placementRes = await sendPlacement(placementVersion);

        // A concurrent edit (another tab) answers 409. Adopt the version
        // the server now expects and explain, instead of leaving every
        // later attempt stuck on the same stale number.
        if (placementRes.status === 409) {
          const fresh = (await fetch(`/api/properties/${savedSlug}/placement`)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)) as {
            data?: { placement?: { version?: number } };
          } | null;
          const version = fresh?.data?.placement?.version;
          if (typeof version === "number") setPlacementVersion(version);
          toast.error(
            "جای‌گذاری در برگه دیگری ویرایش شده است؛ نسخهٔ به‌روز بارگذاری شد. دوباره «ثبت آگهی» را بزنید تا تنظیمات شما جایگزین شود.",
          );
          return;
        }

        if (!placementRes.ok) {
          const problem = await placementRes.json().catch(() => null);
          toast.error(
            problem?.error?.message ??
              "ذخیره جای‌گذاری مدل ناموفق بود؛ آگهی خود ذخیره شد.",
          );
          setStep(6);
          return;
        }
        const saved = (await placementRes.json().catch(() => null)) as {
          data?: { placement?: { version?: number } };
        } | null;
        if (typeof saved?.data?.placement?.version === "number") {
          setPlacementVersion(saved.data.placement.version);
        }

        // Success is only claimed once the server confirms the pairing —
        // and only while the location itself is confirmed. A boundary or
        // pin edit revokes that confirmation, so asking for a placement
        // confirmation would fail (400) and strand a perfectly saved
        // draft on the placement step.
        if (placementConfirmed && values.locationConfirmed) {
          const confirmRes = await fetch(
            `/api/properties/${savedSlug}/placement/confirm`,
            { method: "POST" },
          );
          if (!confirmRes.ok) {
            const problem = await confirmRes.json().catch(() => null);
            toast.error(
              problem?.error?.message ??
                "آگهی ذخیره شد اما تأیید جای‌گذاری انجام نشد.",
            );
            setStep(6);
            return;
          }
        }
      }

      toast.success(
        isEdit ? "آگهی با موفقیت ویرایش شد" : "آگهی شما ثبت و در انتظار تأیید است",
      );
      router.push("/dashboard/properties");
      router.refresh();
    } catch {
      toast.error("خطایی رخ داد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  /**
   * The resolver checks every field, but its errors land on fields the
   * uploader may not be looking at — the confirmation toggle lives on
   * step ۲ while the gate fires on step ۸. Intercept the submit so an
   * unconfirmed location explains itself and jumps back to the map
   * instead of failing silently.
   */
  const submittingRef = React.useRef(false);
  const submitGestureRef = React.useRef(false);

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    // A double click (slow network, impatient tap) must not run the
    // create + placement dance twice — the second POST/AJAX pair raced
    // the first one's toast and orphaned work.
    if (submittingRef.current || pending) {
      event.preventDefault();
      return;
    }

    const values = form.getValues();
    const latitude = values.latitude;
    const longitude = values.longitude;
    const hasPoint =
      typeof latitude === "number" &&
      typeof longitude === "number" &&
      Number.isFinite(latitude) &&
      Number.isFinite(longitude);

    // Drafts are exempt — exactly what the server-side gate allows.
    if (values.submitAs !== "DRAFT" && (!values.locationConfirmed || !hasPoint)) {
      event.preventDefault();
      toast.error(
        hasPoint
          ? "برای ارسال آگهی، ابتدا موقعیت ملک را روی نقشه تأیید کنید."
          : "ابتدا نقطه ملک را روی نقشه انتخاب و سپس تأیید کنید.",
      );
      setStep(1);
      return;
    }

    submittingRef.current = true;
    void form
      .handleSubmit(onSubmit, onSubmitInvalid)(event)
      .finally(() => {
        submittingRef.current = false;
      });
  }

  /**
   * A resolver failure used to be silent at the review step — no toast,
   * no jump, the button looked dead. Name the first broken field and
   * bring the uploader to its step instead.
   */
  function onSubmitInvalid() {
    const errors = form.formState.errors;
    const firstKey = Object.keys(errors)[0];
    if (!firstKey) return;
    const first = errors[firstKey as keyof typeof errors] as
      | { message?: unknown }
      | undefined;
    toast.error(
      typeof first?.message === "string"
        ? first.message
        : "بخشی از فرم کامل یا معتبر نیست؛ مراحل را بازبینی کنید.",
    );
    const stepFor = FIELD_STEP[firstKey];
    if (typeof stepFor === "number") setStep(stepFor);
  }

  const filteredAmenities = amenities.filter((amenity) =>
    amenity.name.includes(amenityQuery),
  );

  const selectedAmenityIds = useWatch({
    control: form.control,
    name: "amenityIds",
  });
  const watchedDescription = useWatch({
    control: form.control,
    name: "description",
  });
  const watchedPrice = useWatch({
    control: form.control,
    name: "price",
  });

  return (
    <form
      onSubmit={handleFormSubmit}
      className="space-y-6"
      noValidate
    >
      {/* Progress (spec §15) */}
      <div className="mb-1 text-center text-xs font-bold text-muted sm:hidden" aria-live="polite">
        مرحله {toPersianDigits(step + 1)} از {toPersianDigits(STEPS.length)} — {STEPS[step]?.title}
      </div>
      <ol className="flex items-center gap-1" aria-label="مراحل ثبت آگهی">
        {STEPS.map((stepItem, index) => (
          <li key={stepItem.title} className="flex flex-1 items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => index < step && setStep(index)}
              disabled={index > step}
              className="flex min-h-11 w-full flex-col items-center justify-center gap-1 py-1"
              aria-current={index === step ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors sm:size-9",
                  index < step
                    ? "border-success-container bg-success-container text-on-success-container"
                    : index === step
                      ? "border-accent-600 bg-accent-600 text-white"
                      : "border-border-soft bg-surface text-muted",
                )}
              >
                {index < step ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  toPersianDigits(index + 1)
                )}
              </span>
              <span
                className={cn(
                  "hidden text-center text-[10px] sm:block",
                  index === step
                    ? "font-bold text-secondary"
                    : "text-muted",
                )}
              >
                {stepItem.title}
              </span>
            </button>
            {index < STEPS.length - 1 ? (
              <span
                className={cn(
                  "h-0.5 flex-1 rounded",
                  index < step ? "bg-success" : "bg-border-soft",
                )}
                aria-hidden="true"
              />
            ) : null}
          </li>
        ))}
      </ol>

      <p className="text-xs text-muted">
        مرحله {toPersianDigits(step + 1)} از {toPersianDigits(STEPS.length)}:{" "}
        <span className="font-bold text-foreground">
          {STEPS[step].title}
        </span>{" "}
        — {STEPS[step].description}
      </p>

      {/* ----------------------------------------------------------------- */}
      {/* Step 1 — base info                                                */}
      {/* ----------------------------------------------------------------- */}
      {step === 0 ? (
        <div className="space-y-4 rounded-card border border-border-soft bg-surface p-5 shadow-card">
          <div className="space-y-2">
            <Label htmlFor="title">عنوان آگهی *</Label>
            <Input
              id="title"
              aria-invalid={!!form.formState.errors.title}
              aria-describedby={
                form.formState.errors.title ? "title-error" : undefined
              }
              {...form.register("title")}
              placeholder="مثلاً: آپارتمان ۹۰ متری نوساز در سعادت‌آباد"
            />
            <FieldError form={form} name="title" />
            <p className="text-[11px] text-muted">
              عنوان شامل متراژ، محله و ویژگی اصلی ملک باشد (۱۰ تا ۱۲۰ حرف).
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="transactionType">نوع معامله *</Label>
              <Controller
                control={form.control}
                name="transactionType"
                render={({ field }) => (
                  <Select
                    id="transactionType"
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      // Reset money fields when transaction type changes.
                      form.setValue("price", undefined);
                      form.setValue("deposit", undefined);
                      form.setValue("rent", undefined);
                    }}
                    options={TRANSACTION_TYPES}
                    placeholder="نوع معامله را انتخاب کنید"
                  />
                )}
              />
              <FieldError form={form} name="transactionType" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="propertyType">نوع ملک *</Label>
              <Controller
                control={form.control}
                name="propertyType"
                render={({ field }) => (
                  <Select
                    id="propertyType"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={PROPERTY_TYPES}
                    placeholder="نوع ملک را انتخاب کنید"
                  />
                )}
              />
              <FieldError form={form} name="propertyType" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">توضیحات</Label>
            <Textarea
              id="description"
              rows={5}
              {...form.register("description")}
              placeholder="ویژگی‌ها، امکانات، شرایط معامله و دلایل علاقه‌مندی به این ملک را بنویسید..."
            />
            <div className="flex justify-between text-[11px] text-muted">
              <span>تا ۵۰۰۰ حرف</span>
              <span>
                {toPersianDigits(watchedDescription?.length ?? 0)} حرف
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* ----------------------------------------------------------------- */}
      {/* Step 2 — location                                                 */}
      {/* ----------------------------------------------------------------- */}
      {step === 1 ? (
        <div className="space-y-4 rounded-card border border-border-soft bg-surface p-5 shadow-card">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="provinceId">استان *</Label>
              <Controller
                control={form.control}
                name="provinceId"
                render={({ field }) => (
                  <Select
                    id="provinceId"
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("cityId", "");
                      form.setValue("districtId", undefined);
                      form.setValue("neighborhoodId", undefined);
                    }}
                    options={regions.map((item) => ({
                      value: item.id,
                      label: item.name,
                    }))}
                    placeholder="استان را انتخاب کنید"
                  />
                )}
              />
              <FieldError form={form} name="provinceId" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="cityId">شهر *</Label>
              <Controller
                control={form.control}
                name="cityId"
                render={({ field }) => (
                  <Select
                    id="cityId"
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("districtId", undefined);
                      form.setValue("neighborhoodId", undefined);
                      // The old pin belongs to the previous city — drop it
                      // so the map re-centres on the newly chosen city and
                      // the user picks a fresh location.
                      form.setValue("latitude", null);
                      form.setValue("longitude", null);
                      form.setValue("boundary", null);
                      form.setValue("locationConfirmed", false);
                    }}
                    disabled={!province}
                    options={(province?.cities ?? []).map((item) => ({
                      value: item.id,
                      label: item.name,
                    }))}
                    placeholder={
                      province ? "شهر را انتخاب کنید" : "ابتدا استان را انتخاب کنید"
                    }
                  />
                )}
              />
              <FieldError form={form} name="cityId" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="districtId">منطقه / بخش</Label>
              <Controller
                control={form.control}
                name="districtId"
                render={({ field }) => (
                  <Select
                    id="districtId"
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!city}
                    options={(city?.districts ?? []).map((item) => ({
                      value: item.id,
                      label: item.name,
                    }))}
                    placeholder={
                      city ? "منطقه را انتخاب کنید (اختیاری)" : "ابتدا شهر را انتخاب کنید"
                    }
                  />
                )}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="neighborhoodId">محله</Label>
              <Controller
                control={form.control}
                name="neighborhoodId"
                render={({ field }) => (
                  <Select
                    id="neighborhoodId"
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!district}
                    options={(district?.neighborhoods ?? []).map(
                      (item) => ({ value: item.id, label: item.name }),
                    )}
                    placeholder={
                      district
                        ? "محله را انتخاب کنید (اختیاری)"
                        : "ابتدا منطقه را انتخاب کنید"
                    }
                  />
                )}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">آدرس دقیق</Label>
            <Input
              id="address"
              {...form.register("address")}
              placeholder="مثلاً: خیابان ولیعصر، کوچه شیراز، پلاک ۱۲"
            />
          </div>

          {/* The map and the manual inputs below are two views of one
              state: form.latitude / form.longitude. */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>موقعیت ملک روی نقشه *</Label>
              <span className="text-[11px] text-muted">
                نقطه را انتخاب کنید یا محدودهٔ ملک را ترسیم کنید
              </span>
            </div>

            <LocationPicker
              latitude={watchedLatitude ?? null}
              longitude={watchedLongitude ?? null}
              boundary={watchedBoundary ?? null}
              center={cityCenter}
              onChange={(latitude, longitude) => {
                form.setValue("latitude", latitude, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
                form.setValue("longitude", longitude, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              }}
              onBoundaryChange={(next) => {
                form.setValue("boundary", next, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
                // Reshaping the footprint changes the location just as
                // moving the pin does — the old confirmation no longer
                // describes what will be published.
                if (form.getValues("locationConfirmed")) {
                  form.setValue("locationConfirmed", false, {
                    shouldDirty: true,
                  });
                }
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="latitude">عرض جغرافیایی (دستی)</Label>
              <Input
                id="latitude"
                type="number"
                step="any"
                dir="ltr"
                {...form.register("latitude", { valueAsNumber: true })}
                placeholder="38.1987"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="longitude">طول جغرافیایی (دستی)</Label>
              <Input
                id="longitude"
                type="number"
                step="any"
                dir="ltr"
                {...form.register("longitude", { valueAsNumber: true })}
                placeholder="44.7666"
              />
            </div>
          </div>

          {/* The uploader's explicit statement that the pin is right —
              publishing is gated on it (see handleFormSubmit). */}
          <label className="flex items-start gap-2.5 rounded-lg border border-border-soft bg-primary-container p-3">
            <Controller
              control={form.control}
              name="locationConfirmed"
              render={({ field }) => (
                <Checkbox
                  checked={field.value === true}
                  disabled={!hasCoordinates}
                  onCheckedChange={(checked) =>
                    field.onChange(checked === true)
                  }
                  className="mt-0.5"
                />
              )}
            />
            <span className="text-sm text-foreground">
              موقعیت ملک را تأیید می‌کنم
              <span className="block text-[11px] text-muted">
                {hasCoordinates
                  ? "با جابه‌جایی نقطه یا تغییر محدوده، این تأیید به‌صورت خودکار باطل می‌شود و باید دوباره تأیید کنید."
                  : "برای تأیید، ابتدا نقطه‌ای روی نقشه انتخاب کنید."}
              </span>
            </span>
          </label>
          <FieldError form={form} name="locationConfirmed" />

          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <MapPin className="size-3.5" aria-hidden="true" />
            با وارد کردن مختصات، ملک شما روی نقشه و در مدل سه‌بعدی نمایش داده
            می‌شود.
          </p>
        </div>
      ) : null}

      {/* ----------------------------------------------------------------- */}
      {/* Step 3 — details                                                  */}
      {/* ----------------------------------------------------------------- */}
      {step === 2 ? (
        <div className="space-y-4 rounded-card border border-border-soft bg-surface p-5 shadow-card">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="area">متراژ (متر مربع) *</Label>
              <Controller
                control={form.control}
                name="area"
                render={({ field }) => (
                  <PersianNumberInput
                    id="area"
                    value={field.value ?? null}
                    onCommit={(value) => field.onChange(value ?? undefined)}
                    min={1}
                    placeholder="مثلاً ۸۵"
                    aria-invalid={!!form.formState.errors.area}
                    aria-describedby={
                      form.formState.errors.area ? "area-error" : undefined
                    }
                  />
                )}
              />
              <FieldError form={form} name="area" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="yearBuilt">سال ساخت</Label>
              <Controller
                control={form.control}
                name="yearBuilt"
                render={({ field }) => (
                  <PersianNumberInput
                    id="yearBuilt"
                    value={field.value ?? null}
                    onCommit={(value) => field.onChange(value ?? undefined)}
                    min={1300}
                    max={1500}
                    placeholder="مثلاً ۱۳۹۸"
                  />
                )}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="bedrooms">تعداد اتاق</Label>
              <Input
                id="bedrooms"
                type="number"
                min={0}
                max={30}
                {...form.register("bedrooms", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bathrooms">تعداد سرویس</Label>
              <Input
                id="bathrooms"
                type="number"
                min={0}
                max={30}
                {...form.register("bathrooms", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="parking">تعداد پارکینگ</Label>
              <Input
                id="parking"
                type="number"
                min={0}
                max={50}
                {...form.register("parking", { valueAsNumber: true })}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="floor">طبقه</Label>
              <Input
                id="floor"
                type="number"
                min={0}
                max={200}
                {...form.register("floor", { valueAsNumber: true })}
                placeholder="بدون طبقه برای خانه/زمین"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="totalFloors">تعداد طبقات ساختمان</Label>
              <Input
                id="totalFloors"
                type="number"
                min={0}
                max={200}
                {...form.register("totalFloors", { valueAsNumber: true })}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* ----------------------------------------------------------------- */}
      {/* Step 4 — pricing                                                  */}
      {/* ----------------------------------------------------------------- */}
      {step === 3 ? (
        <div className="space-y-4 rounded-card border border-border-soft bg-surface p-5 shadow-card">
          {!watchedTransaction ? (
            <p className="text-sm text-muted">
              ابتدا در مرحله اول نوع معامله را انتخاب کنید.
            </p>
          ) : watchedTransaction === "SALE" ? (
            <div className="space-y-2">
              <Label htmlFor="price">قیمت کل (تومان) *</Label>
              <Controller
                control={form.control}
                name="price"
                render={({ field }) => (
                  <PersianNumberInput
                    id="price"
                    value={field.value ?? null}
                    onCommit={(value) => field.onChange(value ?? undefined)}
                    min={0}
                    placeholder="مثلاً ۴۵۰۰۰۰۰۰۰۰"
                    aria-invalid={!!form.formState.errors.price}
                    aria-describedby={
                      form.formState.errors.price ? "price-error" : undefined
                    }
                  />
                )}
              />
              <FieldError form={form} name="price" />
              {watchedPrice ? (
                <p className="text-sm font-bold text-primary">
                  {formatPrice(String(watchedPrice))}
                </p>
              ) : null}
            </div>
          ) : watchedTransaction === "RENT" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="deposit">ودیعه (تومان) *</Label>
                <Controller
                  control={form.control}
                  name="deposit"
                  render={({ field }) => (
                    <PersianNumberInput
                      id="deposit"
                      value={field.value ?? null}
                      onCommit={(value) => field.onChange(value ?? undefined)}
                      min={0}
                      aria-invalid={!!form.formState.errors.deposit}
                      aria-describedby={
                        form.formState.errors.deposit
                          ? "deposit-error"
                          : undefined
                      }
                    />
                  )}
                />
                <FieldError form={form} name="deposit" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rent">اجاره ماهانه (تومان)</Label>
                <Controller
                  control={form.control}
                  name="rent"
                  render={({ field }) => (
                    <PersianNumberInput
                      id="rent"
                      value={field.value ?? null}
                      onCommit={(value) => field.onChange(value ?? undefined)}
                      min={0}
                      aria-invalid={!!form.formState.errors.rent}
                      aria-describedby={
                        form.formState.errors.rent ? "rent-error" : undefined
                      }
                    />
                  )}
                />
                <FieldError form={form} name="rent" />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="deposit">مبلغ رهن (تومان) *</Label>
              <Controller
                control={form.control}
                name="deposit"
                render={({ field }) => (
                  <PersianNumberInput
                    id="deposit"
                    value={field.value ?? null}
                    onCommit={(value) => field.onChange(value ?? undefined)}
                    min={0}
                    aria-invalid={!!form.formState.errors.deposit}
                    aria-describedby={
                      form.formState.errors.deposit
                        ? "deposit-error"
                        : undefined
                    }
                  />
                )}
              />
              <FieldError form={form} name="deposit" />
              <p className="text-[11px] text-muted">
                برای رهن، مبلغ رهن الزامی است.
              </p>
            </div>
          )}
        </div>
      ) : null}

      {/* ----------------------------------------------------------------- */}
      {/* Step 5 — amenities + images                                       */}
      {/* ----------------------------------------------------------------- */}
      {step === 4 ? (
        <div className="space-y-6">
          {/* Facility checkboxes */}
          <div className="rounded-card border border-border-soft bg-surface p-5 shadow-card">
            <h3 className="mb-4 text-sm font-bold text-foreground">
              امکانات اصلی
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {AMENITY_FILTER_KEYS.map((key) => (
                <Controller
                  key={key.name}
                  control={form.control}
                  name={key.name as never}
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                      <Checkbox
                        checked={Boolean(field.value)}
                        onCheckedChange={(checked) =>
                          field.onChange(Boolean(checked))
                        }
                      />
                      {key.label}
                    </label>
                  )}
                />
              ))}
            </div>
          </div>

          {/* Amenity catalog */}
          <div className="rounded-card border border-border-soft bg-surface p-5 shadow-card">
            <h3 className="mb-1 text-sm font-bold text-foreground">
              امکانات ملک
            </h3>
            <p className="mb-3 text-[11px] text-muted">
              امکانات بیشتر را انتخاب کنید (اختیاری).
            </p>
            <Input
              value={amenityQuery}
              onChange={(event) => setAmenityQuery(event.target.value)}
              placeholder="جست‌وجو در امکانات..."
              className="mb-3"
              aria-label="جست‌وجو در امکانات"
            />
            <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
              {filteredAmenities.map((amenity) => {
                const selected = selectedAmenityIds.includes(amenity.id);
                return (
                  <label
                    key={amenity.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border-soft px-3 py-2 text-sm transition-colors hover:bg-primary-container"
                  >
                    <Checkbox
                      checked={selected}
                      onCheckedChange={(checked) => {
                        const current = form.getValues("amenityIds");
                        form.setValue(
                          "amenityIds",
                          checked
                            ? [...current, amenity.id]
                            : current.filter((id) => id !== amenity.id),
                          { shouldDirty: true },
                        );
                      }}
                    />
                    {amenity.name}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Images */}
          <div className="rounded-card border border-border-soft bg-surface p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-foreground">
                تصاویر آگهی
              </h3>
              <span className="text-[11px] text-muted">
                {toPersianDigits(images.length)} از{" "}
                {toPersianDigits(10)} تصویر
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(event) => {
                if (event.target.files?.length) {
                  void onFilesSelected(event.target.files);
                }
                event.target.value = "";
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || images.length >= 10}
              className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border-soft bg-primary-container/50 py-8 text-sm text-muted transition-colors hover:border-accent-500 hover:text-secondary disabled:opacity-50"
              aria-label="آپلود تصاویر"
            >
              {uploading ? (
                <Loader2
                  className="size-6 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <ImagePlus className="size-6" aria-hidden="true" />
              )}
              {uploading
                ? "در حال آپلود..."
                : "کلیک کنید یا تصاویر را اینجا رها کنید"}
              <span className="text-[10px]">
                jpg، png یا webp — حداکثر ۱۰ مگابایت برای هر تصویر
              </span>
            </button>

            {images.length > 0 ? (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {images.map((image, index) => (
                  <li
                    key={image.url}
                    className={cn(
                      "group relative overflow-hidden rounded-lg border-2 bg-primary-container",
                      image.isPrimary
                        ? "border-accent-600"
                        : "border-border-soft",
                    )}
                  >
                    <div className="relative aspect-[4/3]">
                      <Image
                        src={image.url}
                        alt={image.alt ?? `تصویر ${index + 1}`}
                        fill
                        sizes="(min-width: 1024px) 33vw, 50vw"
                        className="object-cover"
                      />
                      {image.isPrimary ? (
                        <span className="absolute start-2 top-2 flex items-center gap-1 rounded-full bg-accent-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          <Star
                            className="size-2.5 fill-white"
                            aria-hidden="true"
                          />
                          تصویر اصلی
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-center gap-1 p-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => moveImage(index, -1)}
                        disabled={index === 0}
                        aria-label="انتقال به راست"
                      >
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => moveImage(index, 1)}
                        disabled={index === images.length - 1}
                        aria-label="انتقال به چپ"
                      >
                        <ArrowLeft className="size-3.5" aria-hidden="true" />
                      </Button>
                      {!image.isPrimary ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setPrimary(index)}
                          aria-label="تنظیم به‌عنوان تصویر اصلی"
                        >
                          <Star className="size-3.5" aria-hidden="true" />
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeImage(index)}
                        className="text-danger hover:bg-danger-container"
                        aria-label="حذف تصویر"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ----------------------------------------------------------------- */}
      {/* Step 6 — 3D model                                                  */}
      {/* ----------------------------------------------------------------- */}
      {step === 5 ? (
        <div className="space-y-4 rounded-card border border-border-soft bg-surface p-5 shadow-card">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              مدل سه‌بعدی ملک
            </h3>
            <p className="mt-1 text-[11px] leading-5 text-muted">
              خروجی موتور سه‌بعدی خود را با پسوند
              <span dir="ltr" className="mx-1 font-bold">
                .glb
              </span>
              بگیرید و تکسچرها را داخل همان فایل جاسازی کنید. فایل‌های
              چندتکه‌ای (glTF با تصویر یا مدل جدا) پذیرفته نمی‌شوند؛ در
              خروجی GLB با تکسچرهای جاسازی‌شده بگیرید. حداکثر حجم ۳۰
              مگابایت و صحت‌سنجی نهایی بر عهده سرور است.
            </p>
          </div>

          <ModelUpload value={modelAsset} onChange={handleModelChange} />

          {!modelAsset ? (
            <p className="text-[11px] text-muted">
              این مرحله اختیاری است؛ بدون مدل هم می‌توانید آگهی را ثبت
              کنید.
            </p>
          ) : (
            <p className="text-[11px] text-success">
              فایل از سوی سرور بررسی شد. در مرحله بعد جای مدل را روی نقشه
              تنظیم می‌کنید.
            </p>
          )}
        </div>
      ) : null}

      {/* ----------------------------------------------------------------- */}
      {/* Step 7 — placement                                                 */}
      {/* ----------------------------------------------------------------- */}
      {step === 6 ? (
        <div className="space-y-4 rounded-card border border-border-soft bg-surface p-5 shadow-card">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              تنظیم مدل روی نقشه
            </h3>
            <p className="mt-1 text-[11px] leading-5 text-muted">
              نقطه اتصال، مقیاس، جهت‌گیری و ارتفاع را طوری تنظیم کنید که
              مدل درست روی زمین ملک بنشیند. هر تغییری پس از «تأیید
              جای‌گذاری»، آن تأیید را باطل می‌کند.
            </p>
          </div>

          <PlacementEditor
            asset={modelAsset}
            latitude={hasCoordinates ? (watchedLatitude as number) : null}
            longitude={hasCoordinates ? (watchedLongitude as number) : null}
            value={placement}
            onChange={(next) => {
              setPlacement(next);
              setPlacementConfirmed(false);
            }}
            confirmed={placementConfirmed}
            onConfirm={() => {
              if (!modelAsset || !hasCoordinates) return;
              const next = !placementConfirmed;
              setPlacementConfirmed(next);
              if (next) {
                toast.success(
                  "جای‌گذاری تأیید شد؛ هنگام ثبت آگهی ذخیره می‌شود.",
                );
              }
            }}
          />
        </div>
      ) : null}

      {/* ----------------------------------------------------------------- */}
      {/* Step 8 — review                                                   */}
      {/* ----------------------------------------------------------------- */}
      {step === 7 ? (
        <div className="space-y-4 rounded-card border border-border-soft bg-surface p-5 shadow-card">
          <h3 className="text-sm font-bold text-foreground">
            بازبینی اطلاعات آگهی
          </h3>

          {/* The gate, made visible: sending as PENDING needs a confirmed
              pin — «پیش‌نویس» is the only way around it. */}
          {watchedSubmitAs !== "DRAFT" &&
          (!watchedLocationConfirmed || !hasCoordinates) ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning-container p-3">
              <p className="text-xs font-bold text-warning">
                {hasCoordinates
                  ? "موقعیت ملک هنوز تأیید نشده است؛ تا تأیید آن، ارسال آگهی ممکن نیست."
                  : "هنوز نقطه‌ای برای ملک انتخاب نشده است؛ ابتدا موقعیت را روی نقشه مشخص کنید."}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep(1)}
              >
                رفتن به مرحله موقعیت
              </Button>
            </div>
          ) : null}

          <div className="overflow-hidden rounded-lg border border-border-soft">
            <div className="relative aspect-[16/6] bg-primary-container">
              {images[0] ? (
                <Image
                  src={images[0].url}
                  alt={form.getValues("title")}
                  fill
                  sizes="(min-width: 1024px) 66vw, 100vw"
                  className="object-cover"
                />
              ) : null}
            </div>
            <dl className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-2">
              <ReviewRow label="عنوان" value={form.getValues("title")} />
              <ReviewRow
                label="نوع معامله"
                value={
                  TRANSACTION_TYPES.find(
                    (t) => t.value === watchedTransaction,
                  )?.label ?? "—"
                }
              />
              <ReviewRow
                label="نوع ملک"
                value={
                  PROPERTY_TYPES.find(
                    (t) => t.value === form.getValues("propertyType"),
                  )?.label ?? "—"
                }
              />
              <ReviewRow
                label="متراژ"
                value={formatArea(form.getValues("area") ?? 0)}
              />
              <ReviewRow
                label="اتاق / سرویس / پارکینگ"
                value={`${toPersianDigits(form.getValues("bedrooms") ?? 0)} / ${toPersianDigits(form.getValues("bathrooms") ?? 0)} / ${toPersianDigits(form.getValues("parking") ?? 0)}`}
              />
              <ReviewRow
                label="قیمت"
                value={
                  watchedTransaction === "SALE"
                    ? formatPrice(String(form.getValues("price") ?? 0))
                    : watchedTransaction === "RENT"
                      ? `ودیعه ${formatPrice(String(form.getValues("deposit") ?? 0))}${form.getValues("rent") ? ` + اجاره ماهانه ${formatPrice(String(form.getValues("rent")))}` : ""}`
                      : formatPrice(String(form.getValues("deposit") ?? 0))
                }
              />
              <ReviewRow
                label="موقعیت"
                value={[
                  province?.name,
                  city?.name,
                  district?.name,
                ]
                  .filter(Boolean)
                  .join(" - ")}
              />
              <ReviewRow
                label="تصاویر"
                value={`${toPersianDigits(images.length)} تصویر`}
              />
              <ReviewRow
                label="موقعیت روی نقشه"
                value={
                  !hasCoordinates
                    ? "تعیین‌نشده"
                    : watchedLocationConfirmed
                      ? "تأیید شده"
                      : "تأیید نشده"
                }
              />
              <ReviewRow
                label="محدودهٔ ملک"
                value={
                  boundaryArea !== null
                    ? `${formatArea(boundaryArea)} مربع — ترسیم‌شده`
                    : "فقط نقطه (بدون محدوده)"
                }
              />
              <ReviewRow
                label="مدل سه‌بعدی"
                value={
                  !modelAsset
                    ? "ندارد (اختیاری)"
                    : placementConfirmed
                      ? `${modelAsset.name} — جای‌گذاری تأیید شد`
                      : `${modelAsset.name} — جای‌گذاری تأیید نشده`
                }
              />
            </dl>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border-soft bg-primary-container/50 p-3">
            <Controller
              control={form.control}
              name="submitAs"
              render={({ field }) => (
                <Checkbox
                  checked={field.value === "DRAFT"}
                  onCheckedChange={(checked) =>
                    field.onChange(checked ? "DRAFT" : "PENDING")
                  }
                />
              )}
            />
            <span className="text-sm text-foreground">
              ذخیره به‌عنوان پیش‌نویس
              <span className="block text-[11px] text-muted">
                آگهی تأییدشده، تا بررسی تیم ما، منتشر نمی‌شود.
              </span>
            </span>
          </label>
        </div>
      ) : null}

      {/* Navigation */}
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={back}
          disabled={step === 0}
        >
          <ArrowRight className="size-4" aria-hidden="true" />
          مرحله قبل
        </Button>

        {step < STEPS.length - 1 ? (
          <Button type="button" onClick={next}>
            مرحله بعد
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Button>
        ) : (
          /* Root-cause fix for the accidental-submit bug: this button is
             NOT type="submit", so the form has no submit control at all —
             nothing can fire implicit submission (Enter-in-input or the
             mid-gesture toolbar swap at step 6→7). Real submission only
             happens via requestSubmit from a gesture that began on this
             button (pointerdown) or from keyboard activation. */
          <Button
            type="button"
            disabled={pending}
            onPointerDownCapture={() => {
              submitGestureRef.current = true;
            }}
            onClick={(event) => {
              if (event.detail !== 0 && !submitGestureRef.current) {
                // A click whose pointer started elsewhere (the swapped
                // toolbar slot) must not submit — treat it as nothing.
                return;
              }
              submitGestureRef.current = false;
              event.currentTarget.form?.requestSubmit();
            }}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-4" aria-hidden="true" />
            )}
            {pending ? "در حال ثبت..." : submitLabel}
          </Button>
        )}
      </div>
    </form>
  );
}

function FieldError({
  form,
  name,
}: {
  form: ReturnType<typeof useForm<PropertyFormValues>>;
  name: keyof PropertyFormValues;
}) {
  const message = form.formState.errors[name]?.message;
  if (!message) return null;
  return (
    <p
      id={`${String(name)}-error`}
      role="alert"
      className="text-xs text-danger"
    >
      {message}
    </p>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-foreground">
        {value || "—"}
      </dd>
    </div>
  );
}
