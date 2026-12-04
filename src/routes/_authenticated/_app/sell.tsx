import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Camera, Gift, Loader2, Repeat, Tag, X, Lock, PackagePlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import {
  categoriesQuery,
  errorMessage,
  listingQuery,
  settingsQuery,
  isStaff,
  type Listing,
} from "@/lib/data";
import {
  CONDITIONS,
  DEAL_TYPES,
  isValidWhatsapp,
  normalizeWhatsapp,
  resolvePrice,
  type Condition,
  type DealType,
} from "@/lib/campus";
import { MAX_PHOTOS, removeListingPhotos, uploadListingPhoto, useSignedImages } from "@/lib/images";
import { useMe } from "@/lib/use-me";
import { PageHeader } from "@/components/app/PageHeader";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/sell")({
  validateSearch: z.object({ edit: z.string().uuid().optional() }),
  loaderDeps: ({ search }) => ({ edit: search.edit }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(settingsQuery),
      ...(deps.edit && z.uuid().safeParse(deps.edit).success
        ? [context.queryClient.ensureQueryData(listingQuery(deps.edit))]
        : []),
    ]),
  head: () => ({
    meta: [
      { title: "Post an item — CampuSwap" },
      {
        name: "description",
        content: "Sell, rent or give away an item to Great Lakes students in under a minute.",
      },
      { property: "og:title", content: "Post an item — CampuSwap" },
      { property: "og:description", content: "List it in 60 seconds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SellPage,
});

const DEAL_ICON = { sell: Tag, rent: Repeat, freebie: Gift } as const;

type SellErrKey = "title" | "category" | "price" | "mrp" | "whatsapp";

type Photo = { key: string; path?: string; file?: File; preview?: string };

function SellPage() {
  const { edit } = Route.useSearch();
  const me = useMe();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: settings, isLoading: settingsLoading } = useQuery(settingsQuery);
  const { data: existing, isLoading } = useQuery({ ...listingQuery(edit ?? ""), enabled: !!edit });

  if ((edit && isLoading) || (!edit && settingsLoading)) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (edit && (!existing || existing.user_id !== me.user.id)) {
    return (
      <div className="py-20 text-center">
        <p className="font-semibold">You can only edit your own listings.</p>
        <Button asChild variant="link">
          <Link to="/my-listings">Go to My Listings</Link>
        </Button>
      </div>
    );
  }
  const paused = settings?.posting_paused === "true" && !isStaff(me) && !edit;
  if (paused) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <Lock className="mx-auto size-10 text-amber" />
        <h1 className="mt-4 font-display text-3xl font-normal tracking-normal">
          Posting is paused
        </h1>
        <p className="mt-2 text-muted-foreground">
          The Student Council has temporarily paused new posts. You can still browse and contact
          sellers.
        </p>
      </div>
    );
  }
  return (
    <ListingForm
      key={existing?.id ?? "new"}
      existing={existing ?? null}
      categories={categories.filter((c) => c.is_active || c.slug === existing?.category_slug)}
    />
  );
}

function ListingForm({
  existing,
  categories,
}: {
  existing: Listing | null;
  categories: { slug: string; name: string; icon: string }[];
}) {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(existing?.title ?? "");
  const [category, setCategory] = useState(existing?.category_slug ?? "");
  const [deal, setDeal] = useState<DealType>(existing?.deal_type ?? "sell");
  const [price, setPrice] = useState(existing ? String(Number(existing.price)) : "");
  const [mrp, setMrp] = useState(existing?.mrp != null ? String(Number(existing.mrp)) : "");
  const [condition, setCondition] = useState<Condition>(existing?.condition ?? "gently_used");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [whatsapp, setWhatsapp] = useState(existing?.whatsapp ?? me.profile.whatsapp);
  const [photos, setPhotos] = useState<Photo[]>(() =>
    (existing?.images ?? []).map((p) => ({ key: p, path: p })),
  );
  const [errors, setErrors] = useState<Partial<Record<SellErrKey, string>>>({});
  const signed = useSignedImages(existing?.images ?? []);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (deal === "freebie") setPrice("0");
  }, [deal]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function addFiles(files: FileList | null) {
    if (!files) return;
    const room = MAX_PHOTOS - photos.length;
    const picked = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, room);
    if (files.length > room) toast.message(`Up to ${MAX_PHOTOS} photos per listing`);
    setPhotos((prev) => [
      ...prev,
      ...picked.map((f) => {
        const preview = URL.createObjectURL(f);
        objectUrlsRef.current.add(preview);
        return {
          key: crypto.randomUUID(),
          file: f,
          preview,
        };
      }),
    ]);
  }

  const save = useMutation({
    mutationFn: async () => {
      const uploaded: string[] = [];
      try {
        for (const p of photos) {
          if (p.path) uploaded.push(p.path);
          else if (p.file) uploaded.push(await uploadListingPhoto(me.user.id, p.file));
        }
      } catch (e) {
        await removeListingPhotos(uploaded.filter((u) => !existing?.images.includes(u))).catch(
          (err) => console.warn("Failed to clean up uploaded photos:", err),
        );
        throw e;
      }
      const payload = {
        title: title.trim(),
        category_slug: category,
        deal_type: deal,
        price: resolvePrice(deal, Number(price || 0)),
        mrp: mrp === "" ? null : Number(mrp),
        condition,
        description: description.trim(),
        whatsapp,
        images: uploaded,
      };
      if (existing) {
        const { error } = await supabase.from("listings").update(payload).eq("id", existing.id);
        if (error) throw new Error(error.message);
        const dropped = existing.images.filter((p) => !uploaded.includes(p));
        await removeListingPhotos(dropped);
        return existing.id;
      }
      const { data, error } = await supabase
        .from("listings")
        .insert({
          ...payload,
          user_id: me.user.id,
          seller_name: me.profile.full_name,
          seller_batch: me.profile.batch,
        })
        .select("id")
        .single();
      if (error) {
        await removeListingPhotos(uploaded).catch((err) =>
          console.warn("Failed to clean up uploaded photos:", err),
        );
        throw new Error(error.message);
      }
      return data.id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["listings"] });
      toast.success(existing ? "Listing updated" : "Your item is live on the marketplace!");
      navigate({ to: "/listing/$id", params: { id } });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Partial<Record<SellErrKey, string>> = {};
    if (title.trim().length < 3) errs.title = "Give it a title (3+ characters)";
    if (!category) errs.category = "Pick a category";
    const p = Number(price);
    if (deal !== "freebie" && (price === "" || !Number.isFinite(p) || p < 0 || p > 1_000_000))
      errs.price = "Enter a valid price between ₹0 and ₹10,00,000";
    const m = Number(mrp);
    if (mrp !== "" && (!Number.isFinite(m) || m < 0 || m > 1_000_000))
      errs.mrp = "Enter a valid MRP between ₹0 and ₹10,00,000";
    if (!isValidWhatsapp(whatsapp)) errs.whatsapp = "Enter a valid 10-digit Indian mobile number";
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    save.mutate();
  }

  const seg =
    "flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-xs font-semibold transition-transform active:scale-[0.98]";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={existing ? "Edit Listing" : "New Listing"}
        title={existing ? "Edit listing" : "Post an item"}
        subtitle={
          existing
            ? "Update the details below."
            : "Takes under a minute. Your name and batch are added automatically."
        }
      />
      <form onSubmit={submit} className="mx-auto max-w-2xl space-y-6">
        <section className="space-y-3 rounded-xl border border-border bg-card p-5">
          <Label>
            Photos{" "}
            <span className="font-mono text-xs font-normal text-muted-foreground">
              (optional, up to {MAX_PHOTOS})
            </span>
          </Label>
          <div className="grid grid-cols-4 gap-2">
            {photos.map((p) => {
              const src = p.preview ?? (p.path ? signed[p.path] : undefined);
              return (
                <div
                  key={p.key}
                  className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
                >
                  {src && <img src={src} alt="" className="size-full object-cover" />}
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() => {
                      if (p.preview) {
                        URL.revokeObjectURL(p.preview);
                        objectUrlsRef.current.delete(p.preview);
                      }
                      setPhotos((prev) => prev.filter((x) => x.key !== p.key));
                    }}
                    className="absolute right-1 top-1 rounded-full bg-foreground/80 p-1 text-background transition-transform active:scale-90"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              );
            })}
            {photos.length < MAX_PHOTOS && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-muted-foreground transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary active:scale-[0.98]"
              >
                <Camera className="size-6" />
                <span className="font-mono text-[11px] font-medium">Add photo</span>
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </section>

        <section className="space-y-5 rounded-xl border border-border bg-card p-5">
          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              placeholder="e.g. Philips electric kettle 1.5L"
              value={title}
              maxLength={90}
              onChange={(e) => setTitle(e.target.value)}
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
          </div>

          <div className="space-y-2">
            <Label>Category</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {categories.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setCategory(c.slug)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-transform active:scale-[0.98]",
                    category === c.slug
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted/60",
                  )}
                >
                  <CategoryIcon name={c.icon} className="size-4 shrink-0" /> {c.name}
                </button>
              ))}
            </div>
            {errors.category && <p className="text-xs text-destructive">{errors.category}</p>}
          </div>

          <div className="space-y-2">
            <Label>Deal type</Label>
            <div className="grid grid-cols-3 gap-2">
              {DEAL_TYPES.map((d) => {
                const Icon = DEAL_ICON[d.value];
                const on = deal === d.value;
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setDeal(d.value)}
                    className={cn(
                      seg,
                      on
                        ? d.value === "freebie"
                          ? "border-freebie bg-freebie-soft text-freebie"
                          : d.value === "rent"
                            ? "border-rent bg-rent-soft text-rent"
                            : "border-primary bg-primary/10 text-foreground"
                        : "border-border text-muted-foreground hover:bg-muted/60",
                    )}
                  >
                    <Icon className="size-5" />
                    <span>{d.label}</span>
                    <span className="text-[10px] font-medium opacity-70">{d.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="price">{deal === "rent" ? "Rental price (₹)" : "Price (₹)"}</Label>
              <div className="relative">
                <Input
                  id="price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  className="font-mono tabular-nums"
                  value={price}
                  disabled={deal === "freebie"}
                  onChange={(e) => setPrice(e.target.value)}
                />
                {deal === "freebie" && (
                  <Lock className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                )}
              </div>
              {deal === "freebie" ? (
                <p className="text-xs text-freebie">Freebies are locked at ₹0</p>
              ) : deal === "rent" ? (
                <p className="text-xs text-muted-foreground">
                  Mention the rental period in the description
                </p>
              ) : null}
              {errors.price && <p className="text-xs text-destructive">{errors.price}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mrp">Original MRP (₹)</Label>
              <Input
                id="mrp"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Optional"
                className="font-mono tabular-nums"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
              />
              {errors.mrp && <p className="text-xs text-destructive">{errors.mrp}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Condition</Label>
            <div className="grid grid-cols-3 gap-2">
              {CONDITIONS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCondition(c.value)}
                  className={cn(
                    "rounded-lg border px-2 py-2.5 text-xs font-semibold transition-transform active:scale-[0.98]",
                    condition === c.value
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted/60",
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="desc">Description</Label>
            <Textarea
              id="desc"
              rows={4}
              maxLength={1000}
              placeholder="Age, any wear, what's included, pickup block…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <p className="text-right font-mono text-[11px] tabular-nums text-muted-foreground">
              {description.length}/1000
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wa">WhatsApp number</Label>
            <div className="flex">
              <span className="inline-flex items-center rounded-l-md border border-r-0 border-border bg-muted px-3 font-mono text-sm text-muted-foreground">
                +91
              </span>
              <Input
                id="wa"
                inputMode="numeric"
                className="rounded-l-none font-mono tabular-nums"
                value={whatsapp}
                onChange={(e) => setWhatsapp(normalizeWhatsapp(e.target.value))}
              />
            </div>
            {errors.whatsapp && <p className="text-xs text-destructive">{errors.whatsapp}</p>}
          </div>
        </section>

        <div className="sticky bottom-20 z-10 md:bottom-4">
          <Button
            type="submit"
            variant="default"
            size="xl"
            className="w-full"
            disabled={save.isPending}
          >
            {save.isPending && <Loader2 className="animate-spin" />}
            {existing ? "Save changes" : "Publish listing"}
          </Button>
        </div>
      </form>
    </div>
  );
}
