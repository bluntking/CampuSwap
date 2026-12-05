import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Lock, MapPin, Search, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { errorMessage, isStaff, lostFoundFrom, settingsQuery } from "@/lib/data";
import { isValidWhatsapp, normalizeWhatsapp, type LostFoundKind } from "@/lib/campus";
import { MAX_PHOTOS, removeListingPhotos, uploadListingPhoto, useSignedImages } from "@/lib/images";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";

type ErrKey = "title" | "whatsapp";

export function LostFoundFormDialog({
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const me = useMe();
  const qc = useQueryClient();
  const { data: settings, isLoading: settingsLoading } = useQuery(settingsQuery);
  const paused = settings?.posting_paused === "true" && !isStaff(me);

  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;

  const [kind, setKind] = useState<LostFoundKind>("lost");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [happenedAt, setHappenedAt] = useState("");
  const [description, setDescription] = useState("");
  const [whatsapp, setWhatsapp] = useState(me.profile.whatsapp);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<ErrKey, string>>>({});

  const signed = useSignedImages(images);

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await lostFoundFrom().insert({
        user_id: me.user.id,
        kind,
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        happened_at: happenedAt || null,
        whatsapp,
        images,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success(
        kind === "lost" ? "Posted to Lost & Found (visible for 7 days)" : "Found item posted",
      );
      qc.invalidateQueries({ queryKey: ["lost-found"] });
      setOpen(false);
      setKind("lost");
      setTitle("");
      setLocation("");
      setHappenedAt("");
      setDescription("");
      setImages([]);
      setErrors({});
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  async function onPickFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_PHOTOS - images.length;
    if (room <= 0) {
      toast.error(`You can attach up to ${MAX_PHOTOS} photos`);
      return;
    }
    setUploading(true);
    try {
      const picked = Array.from(files).slice(0, room);
      const uploaded = await Promise.all(picked.map((f) => uploadListingPhoto(me.user.id, f)));
      setImages((prev) => [...prev, ...uploaded]);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function onRemovePhoto(path: string) {
    setImages((prev) => prev.filter((p) => p !== path));
    try {
      await removeListingPhotos([path]);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Partial<Record<ErrKey, string>> = {};
    if (title.trim().length < 3) errs.title = "Describe the item in at least 3 characters";
    if (!isValidWhatsapp(whatsapp)) errs.whatsapp = "Enter a valid 10-digit Indian mobile number";
    setErrors(errs);
    if (Object.keys(errs).length === 0) create.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-xl border bg-card p-6 text-card-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-2xl font-normal tracking-normal">
            <Search className="size-5 text-primary" />
            Post Lost or Found
          </DialogTitle>
          <DialogDescription>
            Posts stay on the board for 7 days. You can mark resolved or repost anytime from My
            Listings.
          </DialogDescription>
        </DialogHeader>

        {settingsLoading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : paused ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300">
            <Lock className="mt-0.5 size-4 shrink-0" />
            <span>Posting is temporarily paused by Student Council.</span>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: "lost", label: "I lost this" },
                    { value: "found", label: "I found this" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={kind === opt.value}
                    onClick={() => setKind(opt.value)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                      kind === opt.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lf-title">Item *</Label>
              <Input
                id="lf-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Black AirPods case, Hostel keys, Blue flask"
                maxLength={90}
              />
              {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lf-where">Where</Label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="lf-where"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Library, Mess, Hostel..."
                    maxLength={120}
                    className="pl-8"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lf-date">Date (optional)</Label>
                <Input
                  id="lf-date"
                  type="date"
                  value={happenedAt}
                  onChange={(e) => setHappenedAt(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lf-desc">Details (optional)</Label>
              <Textarea
                id="lf-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value.slice(0, 1000))}
                placeholder="Any helpful details, colour, or where you left it"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Photos (optional, up to {MAX_PHOTOS})</Label>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {images.length}/{MAX_PHOTOS}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {images.map((path) => (
                  <div
                    key={path}
                    className="relative size-16 overflow-hidden rounded-lg border border-border bg-muted"
                  >
                    {signed[path] ? (
                      <img src={signed[path]} alt="" className="size-full object-cover" />
                    ) : (
                      <div className="size-full animate-pulse bg-muted" />
                    )}
                    <button
                      type="button"
                      onClick={() => void onRemovePhoto(path)}
                      aria-label="Remove photo"
                      className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
                {images.length < MAX_PHOTOS && (
                  <label className="flex size-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-muted/40 text-[10px] font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
                    {uploading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <>
                        <ImagePlus className="size-4" />
                        <span>Add</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => {
                        void onPickFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lf-wa">Your WhatsApp *</Label>
              <Input
                id="lf-wa"
                value={whatsapp}
                onChange={(e) => setWhatsapp(normalizeWhatsapp(e.target.value))}
                placeholder="10-digit mobile number"
                inputMode="numeric"
              />
              {errors.whatsapp && <p className="text-xs text-destructive">{errors.whatsapp}</p>}
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={create.isPending || uploading}
            >
              {create.isPending && <Loader2 className="animate-spin" />}
              Post to Lost & Found
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
