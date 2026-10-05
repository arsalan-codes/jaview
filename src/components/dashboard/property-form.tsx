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
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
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
 * ۵ امکانات و تصاویر → ۶ بازبینی و ثبت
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
  { title: "موقعیت", description: "استان، شهر و آدرس" },
  { title: "مشخصات", description: "متراژ و اتاق‌ها" },
  { title: "قیمت", description: "قیمت یا اجاره" },
  { title: "امکانات و تصاویر", description: "ویژگی‌ها و گالری" },
  { title: "بازبینی", description: "بررسی نهایی و ثبت" },
];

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

  const province = regions.find((p) => p.id === watchedProvince);
  const city = province?.cities.find((c) => c.id === watchedCity);
  const district = city?.districts.find((d) => d.id === watchedDistrict);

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

  const stepSchemas = [
    baseInfoSchema,
    locationSchema,
    detailsSchema,
    pricingSchema,
    amenitiesSchema,
    propertyImagesSchema,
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

    const payload = {
      ...values,
      images,
      submitAs: "PENDING" as const,
    };

    setPending(true);
    try {
      const url = isEdit ? `/api/properties/${propertySlug}` : "/api/properties";
      const method = isEdit ? "PATCH" : "POST";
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
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-6"
      noValidate
    >
      {/* Progress (spec §15) */}
      <ol className="flex items-center gap-1" aria-label="مراحل ثبت آگهی">
        {STEPS.map((stepItem, index) => (
          <li key={stepItem.title} className="flex flex-1 items-center gap-1">
            <button
              type="button"
              onClick={() => index < step && setStep(index)}
              disabled={index > step}
              className="flex w-full flex-col items-center gap-1"
              aria-current={index === step ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                  index < step
                    ? "border-success bg-success text-white"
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
              <Label>نوع معامله *</Label>
              <Controller
                control={form.control}
                name="transactionType"
                render={({ field }) => (
                  <Select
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
              <Label>نوع ملک *</Label>
              <Controller
                control={form.control}
                name="propertyType"
                render={({ field }) => (
                  <Select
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
              <Label>استان *</Label>
              <Controller
                control={form.control}
                name="provinceId"
                render={({ field }) => (
                  <Select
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
              <Label>شهر *</Label>
              <Controller
                control={form.control}
                name="cityId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("districtId", undefined);
                      form.setValue("neighborhoodId", undefined);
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
              <Label>منطقه / بخش</Label>
              <Controller
                control={form.control}
                name="districtId"
                render={({ field }) => (
                  <Select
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
              <Label>محله</Label>
              <Controller
                control={form.control}
                name="neighborhoodId"
                render={({ field }) => (
                  <Select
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="latitude">عرض جغرافیایی (اختیاری)</Label>
              <Input
                id="latitude"
                type="number"
                step="any"
                dir="ltr"
                {...form.register("latitude", { valueAsNumber: true })}
                placeholder="35.6892"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="longitude">طول جغرافیایی (اختیاری)</Label>
              <Input
                id="longitude"
                type="number"
                step="any"
                dir="ltr"
                {...form.register("longitude", { valueAsNumber: true })}
                placeholder="51.3890"
              />
            </div>
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <MapPin className="size-3.5" aria-hidden="true" />
            با وارد کردن مختصات، ملک شما روی نقشه نمایش داده می‌شود.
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
              <Input
                id="area"
                type="number"
                min={1}
                {...form.register("area", { valueAsNumber: true })}
                placeholder="مثلاً ۸۵"
              />
              <FieldError form={form} name="area" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="yearBuilt">سال ساخت</Label>
              <Input
                id="yearBuilt"
                type="number"
                min={1300}
                max={1500}
                {...form.register("yearBuilt", { valueAsNumber: true })}
                placeholder="مثلاً ۱۳۹۸"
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
              <Input
                id="price"
                type="number"
                min={0}
                dir="ltr"
                {...form.register("price", { valueAsNumber: true })}
                placeholder="مثلاً ۴۵۰۰۰۰۰۰۰۰"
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
                <Input
                  id="deposit"
                  type="number"
                  min={0}
                  dir="ltr"
                  {...form.register("deposit", { valueAsNumber: true })}
                />
                <FieldError form={form} name="deposit" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rent">اجاره ماهانه (تومان)</Label>
                <Input
                  id="rent"
                  type="number"
                  min={0}
                  dir="ltr"
                  {...form.register("rent", { valueAsNumber: true })}
                />
                <FieldError form={form} name="rent" />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="deposit">مبلغ رهن (تومان) *</Label>
              <Input
                id="deposit"
                type="number"
                min={0}
                dir="ltr"
                {...form.register("deposit", { valueAsNumber: true })}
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
              placeholder="جستجو در امکانات..."
              className="mb-3"
              aria-label="جستجو در امکانات"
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
                        size="iconSm"
                        onClick={() => moveImage(index, -1)}
                        disabled={index === 0}
                        aria-label="انتقال به چپ"
                      >
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="iconSm"
                        onClick={() => moveImage(index, 1)}
                        disabled={index === images.length - 1}
                        aria-label="انتقال به راست"
                      >
                        <ArrowLeft className="size-3.5" aria-hidden="true" />
                      </Button>
                      {!image.isPrimary ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="iconSm"
                          onClick={() => setPrimary(index)}
                          aria-label="تنظیم به‌عنوان تصویر اصلی"
                        >
                          <Star className="size-3.5" aria-hidden="true" />
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="iconSm"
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
      {/* Step 6 — review                                                   */}
      {/* ----------------------------------------------------------------- */}
      {step === 5 ? (
        <div className="space-y-4 rounded-card border border-border-soft bg-surface p-5 shadow-card">
          <h3 className="text-sm font-bold text-foreground">
            بازبینی اطلاعات آگهی
          </h3>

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
                آگهی تاییدی، تا بررسی تیم ما، منتشر نمی‌شود.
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
          <Button type="submit" disabled={pending}>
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
  return <p className="text-xs text-danger">{message}</p>;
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
