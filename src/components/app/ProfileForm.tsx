import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BATCHES, isValidWhatsapp, normalizeWhatsapp } from "@/lib/campus";

export interface ProfileValues {
  full_name: string;
  batch: string;
  whatsapp: string;
}

export function ProfileForm({
  initial,
  submitLabel,
  pending,
  onSubmit,
}: {
  initial: ProfileValues;
  submitLabel: string;
  pending: boolean;
  onSubmit: (v: ProfileValues) => void;
}) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileValues, string>>>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (v.full_name.trim().length < 2) errs.full_name = "Enter your full name";
    if (!v.batch) errs.batch = "Pick your batch";
    if (!isValidWhatsapp(v.whatsapp)) errs.whatsapp = "Enter a valid 10-digit Indian mobile number";
    setErrors(errs);
    if (Object.keys(errs).length === 0) onSubmit({ ...v, full_name: v.full_name.trim() });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="pf-name">Full name</Label>
        <Input
          id="pf-name"
          value={v.full_name}
          maxLength={80}
          onChange={(e) => setV({ ...v, full_name: e.target.value })}
        />
        {errors.full_name && <p className="text-xs text-destructive">{errors.full_name}</p>}
      </div>
      <div className="space-y-1.5">
        <Label>Academic batch</Label>
        <Select value={v.batch} onValueChange={(batch) => setV({ ...v, batch })}>
          <SelectTrigger aria-label="Academic batch">
            <SelectValue placeholder="Select your batch" />
          </SelectTrigger>
          <SelectContent>
            {BATCHES.map((b) => (
              <SelectItem key={b} value={b}>
                {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.batch && <p className="text-xs text-destructive">{errors.batch}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pf-wa">WhatsApp number</Label>
        <div className="flex">
          <span className="inline-flex items-center rounded-l-md border border-r-0 bg-muted px-3 text-sm text-muted-foreground">
            +91
          </span>
          <Input
            id="pf-wa"
            inputMode="numeric"
            placeholder="98765 43210"
            className="rounded-l-none"
            value={v.whatsapp}
            onChange={(e) => setV({ ...v, whatsapp: normalizeWhatsapp(e.target.value) })}
          />
        </div>
        {errors.whatsapp ? (
          <p className="text-xs text-destructive">{errors.whatsapp}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Buyers contact you here. It's pre-filled on every listing.
          </p>
        )}
      </div>
      <Button type="submit" variant="teal" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {submitLabel}
      </Button>
    </form>
  );
}
