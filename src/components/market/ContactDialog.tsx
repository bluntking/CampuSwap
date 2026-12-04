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
import { cn } from "@/lib/utils";
import {
  INQUIRY_TEMPLATES,
  buildWhatsappLink,
  formatPhone,
  isoHelpMessage,
  listingMessage,
  type InquiryTemplate,
} from "@/lib/campus";
import { logInquiry, type IsoRequest, type Listing } from "@/lib/data";

type Props = {
  uid: string;
  senderName: string;
  trigger: ReactNode;
} & ({ listing: Listing; iso?: never } | { iso: IsoRequest; listing?: never });

export function ContactDialog({ uid, senderName, trigger, listing, iso }: Props) {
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

  const phone = listing ? listing.whatsapp : iso!.whatsapp;
  const ownerName = listing ? listing.seller_name : iso!.requester_name;
  const target = listing ? { listingId: listing.id } : { isoId: iso!.id };

  useEffect(() => {
    if (!open) return;
    if (listing) setMessage(listingMessage(template, listing, senderName));
    else setMessage(isoHelpMessage(iso!, senderName));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, template]);

  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(`+91${phone}`);
      toast.success("Number copied", { description: formatPhone(phone) });
    } catch {
      toast.message(formatPhone(phone));
    }
    logInquiry(uid, target, "copy_phone");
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
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <MessageCircle className="size-5 text-whatsapp" />
            {listing ? "Chat on WhatsApp" : "Help out on WhatsApp"}
          </DialogTitle>
          <DialogDescription>
            Message {ownerName} directly. Payments and hand-over happen between you two on campus.
          </DialogDescription>
        </DialogHeader>

        {listing && (
          <div className="space-y-2">
            <Label>Pick a message</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {templates.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTemplate(t.value)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors",
                    template === t.value
                      ? "border-teal bg-teal-soft text-foreground"
                      : "bg-card text-muted-foreground hover:bg-accent",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="wa-msg">Message preview</Label>
          <Textarea
            id="wa-msg"
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, 600))}
            rows={4}
            className="rounded-xl"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="whatsapp" size="lg" className="flex-1">
            <a
              href={buildWhatsappLink(phone, message)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                logInquiry(uid, target, listing ? template : "help_out");
                setOpen(false);
              }}
            >
              <MessageCircle /> Open WhatsApp
            </a>
          </Button>
          <Button variant="outline" size="lg" onClick={copyPhone}>
            <Copy /> Copy number
          </Button>
        </div>
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Phone className="size-3" /> {formatPhone(phone)}
        </p>
      </DialogContent>
    </Dialog>
  );
}
