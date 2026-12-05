import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Lock, Sparkles } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { categoriesQuery, errorMessage, isStaff, settingsQuery } from "@/lib/data";
import { URGENCIES, isValidWhatsapp, normalizeWhatsapp, type Urgency } from "@/lib/campus";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";

type IsoErrKey = "itemName" | "category" | "budget" | "whatsapp";

export function IsoFormDialog({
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
  const { data: categories = [] } = useQuery(categoriesQuery);
  const { data: settings, isLoading: settingsLoading } = useQuery(settingsQuery);
  const paused = settings?.posting_paused === "true" && !isStaff(me);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("this_week");
  const [budget, setBudget] = useState("");
  const [description, setDescription] = useState("");
  const [whatsapp, setWhatsapp] = useState(me.profile.whatsapp);
  const [errors, setErrors] = useState<Partial<Record<IsoErrKey, string>>>({});

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("iso_requests").insert({
        user_id: me.user.id,
        requester_name: me.profile.full_name,
        requester_batch: me.profile.batch,
        item_name: itemName.trim(),
        category_slug: category,
        urgency,
        max_budget: budget === "" ? null : Number(budget),
        description: description.trim(),
        whatsapp,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Request posted to the ISO Wishboard");
      qc.invalidateQueries({ queryKey: ["iso"] });
      setOpen(false);
      setItemName("");
      setCategory("");
      setBudget("");
      setDescription("");
      setUrgency("this_week");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Partial<Record<IsoErrKey, string>> = {};
    if (itemName.trim().length < 3)
      errs.itemName = "Tell us what you're looking for (3+ characters)";
    if (!category) errs.category = "Pick a category";
    const maxBudget = Number(budget);
    if (budget !== "" && (!Number.isFinite(maxBudget) || maxBudget < 0 || maxBudget > 1_000_000))
      errs.budget = "Enter a valid budget between ₹0 and ₹10,00,000";
    if (!isValidWhatsapp(whatsapp)) errs.whatsapp = "Enter a valid 10-digit Indian mobile number";
    setErrors(errs);
    if (Object.keys(errs).length === 0) create.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <Sparkles className="size-5 text-amber" /> Post an ISO request
          </DialogTitle>
          <DialogDescription>
            Tell campus what you need. Someone who has it will WhatsApp you.
          </DialogDescription>
        </DialogHeader>
        {settingsLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : paused ? (
          <div className="py-6 text-center">
            <Lock className="mx-auto size-8 text-amber" />
            <p className="mt-3 font-display text-xl">Posting is paused</p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              The Student Council has temporarily paused new posts. You can still browse and reply
              on WhatsApp.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="iso-item">What are you looking for?</Label>
              <Input
                id="iso-item"
                placeholder="e.g. Kotler Marketing Management 16th ed."
                value={itemName}
                maxLength={90}
                onChange={(e) => setItemName(e.target.value)}
              />
              {errors.itemName && <p className="text-xs text-destructive">{errors.itemName}</p>}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories
                      .filter((c) => c.is_active)
                      .map((c) => (
                        <SelectItem key={c.slug} value={c.slug}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {errors.category && <p className="text-xs text-destructive">{errors.category}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="iso-budget">Max budget (₹)</Label>
                <Input
                  id="iso-budget"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="Optional"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                />
                {errors.budget && <p className="text-xs text-destructive">{errors.budget}</p>}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>How soon?</Label>
              <div className="grid grid-cols-3 gap-2">
                {URGENCIES.map((u) => (
                  <button
                    key={u.value}
                    type="button"
                    onClick={() => setUrgency(u.value)}
                    className={cn(
                      "rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors",
                      urgency === u.value
                        ? u.value === "urgent_today"
                          ? "border-urgent bg-urgent-soft text-urgent"
                          : "border-amber bg-amber-soft text-amber-foreground"
                        : "bg-card text-muted-foreground hover:bg-accent",
                    )}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="iso-desc">Details</Label>
              <Textarea
                id="iso-desc"
                rows={3}
                maxLength={600}
                placeholder="Edition, size, colour, for how long…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="iso-wa">WhatsApp number</Label>
              <div className="flex">
                <span className="inline-flex items-center rounded-l-md border border-r-0 bg-muted px-3 text-sm text-muted-foreground">
                  +91
                </span>
                <Input
                  id="iso-wa"
                  inputMode="numeric"
                  className="rounded-l-none"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(normalizeWhatsapp(e.target.value))}
                />
              </div>
              {errors.whatsapp && <p className="text-xs text-destructive">{errors.whatsapp}</p>}
            </div>
            <p className="text-xs text-muted-foreground">
              Posting as{" "}
              <span className="font-semibold text-foreground">{me.profile.full_name}</span> ·{" "}
              {me.profile.batch}
            </p>
            <Button
              type="submit"
              variant="amber"
              size="lg"
              className="w-full"
              disabled={create.isPending}
            >
              {create.isPending && <Loader2 className="animate-spin" />} Post request
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
