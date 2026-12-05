import { useEffect, useState, type ReactNode } from "react";
import { Copy, MessageCircle, Phone } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  INQUIRY_TEMPLATES,
  buildWhatsappLink,
  formatPhone,
  isoHelpMessage,
  listingMessage,
  lostFoundContactMessage,
  type InquiryTemplate,
} from "@/lib/campus";
import { logInquiry, type IsoRequest, type Listing, type LostFoundPost } from "@/lib/data";

type Props = {
  uid: string;
  senderName: string;
  trigger: ReactNode;
} & (
  | { listing: Listing; iso?: never; lostFound?: never }
  | { iso: IsoRequest; listing?: never; lostFound?: never }
  | { lostFound: LostFoundPost; listing?: never; iso?: never }
);

export function ContactDialog({ uid, senderName, trigger, listing, iso, lostFound }: Props) {
  const [open, setOpen] = useState(false);
  const templates = listing
    ? INQUIRY_TEMPLATES.filter((t) =>
        listing.deal_type === "freebie" ? t.value !== "negotiate" : t.value !== "claim_freebie",
      )
    : [];
  const defaultTemplate: InquiryTemplate =
    listing?.deal_type === "freebie" ? "claim_freebie" : "availability";
  const [template, setTemplate] = useState<InquiryTemplate>(defaultTemplate);
  const [message, setMessage] = useState("");

  const phone = listing ? listing.whatsapp : iso ? iso.whatsapp : lostFound!.whatsapp;
  const ownerName = listing
    ? listing.seller_name
    : iso
      ? iso.requester_name
      : lostFound!.poster_name;
  const target = listing ? { listingId: listing.id } : iso ? { isoId: iso.id } : null;

  useEffect(() => {
    if (!open) return;
    if (listing) setMessage(listingMessage(template, listing, senderName));
    else if (iso) setMessage(isoHelpMessage(iso, senderName));
    else if (lostFound) setMessage(lostFoundContactMessage(lostFound, senderName));
  }, [open, template, listing, iso, lostFound, senderName]);

  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(`+91${phone}`);
      toast.success("Number copied", { description: formatPhone(phone) });
    } catch {
      toast.message(formatPhone(phone));
    }
    if (target) logInquiry(uid, target, "copy_phone");
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setTemplate(defaultTemplate);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-md rounded-xl border bg-card p-6 text-card-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-2xl font-normal tracking-normal">
            <MessageCircle className="size-5 text-whatsapp" />
            {listing ? "Chat on WhatsApp" : iso ? "Help out on WhatsApp" : "Message on WhatsApp"}
          </DialogTitle>
          <DialogDescription>
            {lostFound
              ? `Message ${ownerName} directly to coordinate returning or claiming this item on campus.`
              : `Message ${ownerName} directly. Payments and hand-over happen between you two on campus.`}
          </DialogDescription>
        </DialogHeader>

        {listing && (
          <div className="space-y-2">
            <Label className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Pick a message
            </Label>
            <div className="flex flex-wrap gap-2">
              {templates.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={template === t.value}
                  onClick={() => setTemplate(t.value)}
                  className="hw-toggle"
                >
                  <span className="hw-led" aria-hidden="true" />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label
            htmlFor="wa-msg"
            className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground"
          >
            Message preview
          </Label>
          <Textarea
            id="wa-msg"
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, 600))}
            rows={4}
            className="rounded-[7px] bg-background font-mono text-xs leading-relaxed"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="whatsapp" size="default" className="flex-1 rounded-[7px]">
            <a
              href={buildWhatsappLink(phone, message)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (target) logInquiry(uid, target, listing ? template : "help_out");
                setOpen(false);
              }}
            >
              <MessageCircle /> Open WhatsApp
            </a>
          </Button>
          <Button variant="outline" size="default" onClick={copyPhone} className="rounded-[7px]">
            <Copy /> Copy number
          </Button>
        </div>
        <p className="flex items-center justify-center gap-1.5 font-mono text-xs text-muted-foreground tabular-nums">
          <Phone className="size-3" /> {formatPhone(phone)}
        </p>
      </DialogContent>
    </Dialog>
  );
}
