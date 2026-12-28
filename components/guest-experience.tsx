"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import QRCode from "qrcode";
import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CarTaxiFront,
  Check,
  CircleHelp,
  Clock3,
  Coffee,
  Download,
  Headphones,
  Hotel,
  House,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  Search,
  Send,
  Smartphone,
  Sun,
  TreePalm,
  Trash2,
  Utensils,
  Waves,
  Wifi,
  X,
  ExternalLink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MobileShell } from "@/components/mobile-shell";
import { linkGuestOnServer } from "@/lib/guest-link";
import { getActiveHotelSlug } from "@/lib/hotel-slug";

type View =
  "home" | "inside" | "outside" | "info" | "assistance" | "messages" | "qrs";
type AppStage = "loading" | "identity" | "install" | "app";
type GuestIdentity = { name: string; roomNumber: string };
type GuestContext = GuestIdentity & {
  id: string;
  userId: string;
  roomId: string;
  hotelId: string;
  hotelName: string;
  city: string;
  hotelSlug: string;
};
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};
type ChatRecipient = "reception" | "room" | "authorized";
type DemoMessage = {
  id: string;
  recipientType: ChatRecipient;
  recipientRoom?: string;
  senderName: string;
  body: string;
  createdAt: string;
};
type RoomConsent = { fromRoom: string; toRoom: string };

const HOTEL_SLUG = getActiveHotelSlug();
const PROFILE_KEY = `${HOTEL_SLUG}-guest-profile`;
const INSTALL_CHOICE_KEY = `${HOTEL_SLUG}-install-choice`;
const GUEST_REGISTRY_KEY = `${HOTEL_SLUG}-guest-registry`;
const DEMO_MESSAGES_KEY = `${HOTEL_SLUG}-demo-messages`;
const ROOM_CONSENTS_KEY = `${HOTEL_SLUG}-room-consents`;
const fallbackSettings = {
  taxi_number: "",
  wifi_name: "RivieraBelvedere_Guest",
  wifi_password: "Hotel2026!Mare",
  breakfast_hours: "07:30 - 10:00",
  meal_hours: "Pranzo 12:30 - 14:00 | Cena 19:30 - 21:30",
  checkin_hours: "14:00 - 22:00",
  checkout_hours: "Entro le 10:00",
  welcome_title: "Benvenuti all'Hotel Riviera Belvedere",
  welcome_subtitle: "Siamo felici di averti con noi. Buona permanenza!",
};
const assistanceOptions = [
  "Cuscino aggiuntivo",
  "Asciugamani",
  "Pulizia camera",
  "Manutenzione",
  "Aria condizionata",
  "Altra richiesta",
];
const fmtTime = (date: string) =>
  new Intl.DateTimeFormat("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
const fmtDate = (date: string) =>
  new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
const one = (value: any) => (Array.isArray(value) ? value[0] : value);

function readLocal<T>(key: string, fallback: T): T {
  try {
    const value = window.localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeLocal<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function registerLocalGuest(identity: GuestIdentity) {
  const registry = readLocal<GuestIdentity[]>(GUEST_REGISTRY_KEY, []);
  const exists = registry.some(
    (item) =>
      item.name === identity.name && item.roomNumber === identity.roomNumber,
  );
  if (!exists) writeLocal(GUEST_REGISTRY_KEY, [...registry, identity]);
}

function hasMutualConsent(
  consents: RoomConsent[],
  roomA: string,
  roomB: string,
) {
  return (
    consents.some((item) => item.fromRoom === roomA && item.toRoom === roomB) &&
    consents.some((item) => item.fromRoom === roomB && item.toRoom === roomA)
  );
}

function createLocalGuest(identity: GuestIdentity): GuestContext {
  return {
    id: "",
    userId: "",
    name: identity.name,
    roomNumber: identity.roomNumber,
    roomId: "",
    hotelId: "",
    hotelName: "Hotel Riviera Belvedere",
    city: "Rimini",
    hotelSlug: HOTEL_SLUG,
  };
}

function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <div
      className={`brand-mark shrink-0 ${small ? "brand-mark-small" : ""}`}
      aria-hidden="true"
    >
      <TreePalm
        className="brand-palm"
        size={small ? 31 : 42}
        strokeWidth={1.6}
      />
      <Waves className="brand-waves" size={small ? 28 : 37} strokeWidth={2} />
    </div>
  );
}

function Header({
  guest,
  hotelName,
  city,
}: {
  guest: GuestContext;
  hotelName?: string;
  city?: string;
}) {
  return (
    <header className="hotel-header">
      <div className="hotel-header-inner flex w-full items-center justify-center">
        <div className="inline-flex min-w-0 items-center gap-3">
          <img
            className="block shrink-0 object-cover scale-[1.08] bg-transparent border-0 shadow-none p-0 rounded-full overflow-hidden mix-blend-multiply"
            style={{
              width: "clamp(42px, calc((100vw - 390px) * 999), 54px)",
              height: "clamp(42px, calc((100vw - 390px) * 999), 54px)",
            }}
            src="/hotel-app-icon.png"
            alt=""
            aria-hidden="true"
          />
          <div className="flex min-w-0 flex-col items-start">
            <p className="font-serif text-[17px] font-semibold leading-tight text-primary sm:text-xl">
              {hotelName || guest.hotelName}
            </p>
            <p className="flex shrink-0 items-center gap-1 text-[13px] font-medium leading-tight text-primary">
              <MapPin size={14} fill="currentColor" />
              {city || guest.city}
            </p>
          </div>
        </div>
      </div>
      <div className="camera-strip">
        <span className="text-base font-semibold">
          Camera {guest.roomNumber}
        </span>
        <span aria-hidden="true">Â·</span>
        <span className="text-base font-semibold">{guest.name}</span>
      </div>
    </header>
  );
}

function BottomNav({
  view,
  onNavigate,
  unread,
}: {
  view: View;
  onNavigate: (view: View) => void;
  unread: number;
}) {
  return (
    <nav
      className="hotel-bottom shrink-0 w-[calc(100%-32px)] mx-4 mb-3 sm:mb-4 sticky bottom-0 rounded-2xl overflow-hidden bg-[#fdf6e7] border border-[#e5c98b]"
      aria-label="Navigazione principale"
    >
      <div className="hotel-bottom-inner">
        <button
          className={`bottom-link w-full min-w-0 px-1 text-center ${view === "home" ? "active" : ""}`}
          onClick={() => onNavigate("home")}
        >
          <House />
          <span className="text-[10px] leading-tight text-center">HOME</span>
        </button>
        <button
          className={`bottom-link w-full min-w-0 px-1 text-center ${view === "qrs" ? "active" : ""}`}
          onClick={() => onNavigate("qrs")}
        >
          <QrCode />
          <span className="text-[10px] leading-tight text-center">
            I MIEI QR
          </span>
        </button>
        <button
          className={`bottom-link w-full min-w-0 px-1 text-center ${view === "messages" ? "active" : ""}`}
          onClick={() => onNavigate("messages")}
        >
          <span className="relative">
            <Mail />
            {unread > 0 && (
              <span className="absolute -right-2 -top-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] leading-4 text-accent-foreground">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </span>
          <span className="text-[10px] leading-tight text-center">
            MESSAGGI
          </span>
        </button>
      </div>
    </nav>
  );
}

function PageHeading({
  eyebrow,
  title,
  subtitle,
  onBack,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  onBack: () => void;
}) {
  return (
    <div className="page-heading">
      <button
        className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground"
        onClick={onBack}
      >
        <ArrowLeft size={15} /> Torna alla home
      </button>
      <p className="hero-kicker text-primary">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </div>
  );
}

export function GuestExperience() {
  const supabase = useMemo(() => createClient(), []);
  const [appStage, setAppStage] = useState<AppStage>("loading");
  const [guest, setGuest] = useState<GuestContext | null>(null);
  const sessionUser = { id: "" };
  const [draftName, setDraftName] = useState("");
  const [draftRoomNumber, setDraftRoomNumber] = useState("");
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installHelp, setInstallHelp] = useState(false);
  const [installNotice, setInstallNotice] = useState("");
  const [view, setView] = useState<View>("home");
  const [notice, setNotice] = useState<{
    text: string;
    kind: "error" | "success" | "info";
  } | null>(null);
  const [busy] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState("");
  const [requestDetails, setRequestDetails] = useState("");
  const [messageText, setMessageText] = useState("");
  const [qrSearch, setQrSearch] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanError, setScanError] = useState("");
  const [reopeningQr, setReopeningQr] = useState<string | null>(null);
  const scannerRef = useRef<any>(null);
  const [demoMessages, setDemoMessages] = useState<DemoMessage[]>([]);
  const [roomConsents, setRoomConsents] = useState<RoomConsent[]>([]);
  const [guestRegistry, setGuestRegistry] = useState<GuestIdentity[]>([]);
  const [chatRecipient, setChatRecipient] =
    useState<ChatRecipient>("reception");
  const [authorizedRoom, setAuthorizedRoom] = useState("");
  const [consentRoomDraft, setConsentRoomDraft] = useState("");
  useEffect(() => {
    const target = `#${view}`;
    if (window.location.hash !== target) window.location.hash = target;

    const onHash = () => {
      if (scannerOpen) return (setScannerOpen(false), setScanError(""));
      const v = window.location.hash.slice(1);
      setView(
        ([
          "home",
          "qrs",
          "messages",
          "inside",
          "outside",
          "info",
          "assistance",
        ].includes(v)
          ? v
          : "home") as any,
      );
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [view, scannerOpen, setView]);

  const guestId = guest?.id;
  const roomId = guest?.roomId;

  const { data: privateSettings } = useSWR(
    roomId ? ["guest-settings", guest?.hotelId] : null,
    async () => {
      const { data, error } = await supabase
        .from("hotel_settings")
        .select(
          "taxi_number,wifi_name,wifi_password,breakfast_hours,meal_hours,checkin_hours,checkout_hours,welcome_title,welcome_subtitle",
        )
        .eq("hotel_id", guest!.hotelId)
        .maybeSingle();
      if (error) throw error;
      return data || {};
    },
  );
  const actualSettings = { ...fallbackSettings, ...privateSettings };
  const { data: conversation } = useSWR(
    roomId ? ["room-conversation", roomId] : null,
    async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("id")
        .eq("room_id", roomId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  );
  const { data: roomGuests = [] } = useSWR(
    roomId ? ["room-guests", roomId] : null,
    async () => {
      const { data, error } = await supabase
        .from("room_guests")
        .select("guests(user_id,first_name,last_name)")
        .eq("room_id", roomId)
        .eq("active", true);
      if (error) throw error;
      return data || [];
    },
  );
  const roomMembers = roomGuests
    .map((link: any) => one(link.guests))
    .filter(Boolean);
  void roomMembers;
  const { data: messages = [], mutate: refreshMessages } = useSWR(
    conversation?.id ? ["room-messages", conversation.id] : null,
    async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id,sender_id,body,created_at,read_at")
        .eq("conversation_id", conversation!.id)
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data || [];
    },
  );
  const { data: qrScans = [], mutate: refreshQr } = useSWR(
    guestId ? ["guest-qr-scans", guestId] : null,
    async () => {
      const { data, error } = await supabase
        .from("qr_scans")
        .select("id,title,description,content,image_url,created_at")
        .eq("guest_id", guestId)
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      return data || [];
    },
  );
  const { data: requests = [], mutate: refreshRequests } = useSWR(
    roomId ? ["guest-requests", roomId] : null,
    async () => {
      const { data, error } = await supabase
        .from("assistance_requests")
        .select("id,category,details,status,created_at")
        .eq("room_id", roomId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
  );
  const { data: hotelPages = [] } = useSWR(
    guest?.hotelId ? ["guest-pages", guest.hotelId] : null,
    async () => {
      const { data, error } = await supabase
        .from("hotel_pages")
        .select("page_key,title,body,sort_order")
        .eq("hotel_id", guest!.hotelId)
        .order("sort_order");
      if (error) throw error;
      return data || [];
    },
  );
  const notify = useCallback(
    (text: string, kind: "error" | "success" | "info" = "info") =>
      setNotice({ text, kind }),
    [],
  );
  const unread = messages.filter(
    (item: any) => item.sender_id !== sessionUser?.id && !item.read_at,
  ).length;

  const saveQr = useCallback(
    async (content: string) => {
      if (!guest) {
        notify("Accedi alla camera per aprire l'archivio ospite.", "error");
        return;
      }
      const trimmed = content.trim().slice(0, 4000);
      let title = "Codice QR";
      let description = "Contenuto del codice scansionato";
      try {
        const url = new URL(trimmed);
        if (url.protocol === "https:" || url.protocol === "http:") {
          title = url.hostname.replace(/^www\\./, "");
          description = `Pagina web Â· ${url.pathname === "/" ? "pagina principale" : url.pathname}`;
        }
      } catch {
        if (/^WIFI:/i.test(trimmed)) {
          title = "Rete Wi-Fi";
          description = "Credenziali di rete trovate nel QR";
        }
      }
      const image = await QRCode.toDataURL(trimmed, {
        width: 220,
        margin: 1,
        color: { dark: "#0d355b", light: "#fffaf0" },
      });
      const { error } = await supabase
        .from("qr_scans")
        .insert({
          guest_id: guest.id,
          title,
          description,
          content: trimmed,
          image_url: image,
        });
      if (error)
        notify(
          "QR letto, ma non Ã¨ stato possibile salvarlo nell'archivio.",
          "error",
        );
      else {
        void refreshQr();
        notify("QR salvato nel tuo archivio personale.", "success");
        setView("qrs");
      }
    },
    [guest, supabase, refreshQr, notify],
  );

  useEffect(() => {
    const stored = readLocal<GuestIdentity | null>(PROFILE_KEY, null);
    setDemoMessages(readLocal<DemoMessage[]>(DEMO_MESSAGES_KEY, []));
    setRoomConsents(readLocal<RoomConsent[]>(ROOM_CONSENTS_KEY, []));
    setGuestRegistry(readLocal<GuestIdentity[]>(GUEST_REGISTRY_KEY, []));
    if (stored) {
      registerLocalGuest(stored);
      setGuest(createLocalGuest(stored));
      setDraftName(stored.name);
      setDraftRoomNumber(stored.roomNumber);
      setAppStage("app");
    } else {
      setAppStage("identity");
    }
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      window.localStorage.setItem(INSTALL_CHOICE_KEY, "installed");
      setInstallPrompt(null);
      setAppStage("app");
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (!conversation?.id) return;
    const channel = supabase
      .channel(`guest-messages-${conversation.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversation.id}`,
        },
        () => {
          void refreshMessages();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, conversation?.id, refreshMessages]);

  useEffect(() => {
    if (!roomId) return;
    const channel = supabase
      .channel(`guest-requests-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "assistance_requests",
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          void refreshRequests();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, roomId, refreshRequests]);

  useEffect(() => {
    if (!scannerOpen || !document.getElementById("qr-reader")) return;
    let cancelled = false;
    import("html5-qrcode").then(async ({ Html5Qrcode }) => {
      if (cancelled) return;
      const scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;
      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 230, height: 230 } },
          async (decodedText) => {
            await scanner.stop();
            await scanner.clear();
            scannerRef.current = null;
            setScannerOpen(false);
            await saveQr(decodedText);
          },
          () => {},
        );
      } catch {
        setScanError(
          "Non Ã¨ stato possibile avviare la fotocamera. Controlla i permessi del browser oppure prova un altro dispositivo.",
        );
      }
    });
    return () => {
      cancelled = true;
      if (scannerRef.current?.isScanning)
        void scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
    };
  }, [scannerOpen, saveQr]);

  const handleJoinRoom = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = draftName
      .trim()
      .replace(/\s+/g, " ")
      .split(" ")
      .map(
        (word) =>
          `${word.charAt(0).toLocaleUpperCase("it-IT")}${word.slice(1).toLocaleLowerCase("it-IT")}`,
      )
      .join(" ");
    const roomNumber = draftRoomNumber.trim().replace(/\s+/g, " ");
    if (!name || !roomNumber) return;

    const identity = { name, roomNumber };
    writeLocal(PROFILE_KEY, identity);
    registerLocalGuest(identity);
    setGuestRegistry(readLocal<GuestIdentity[]>(GUEST_REGISTRY_KEY, []));
    setGuest(createLocalGuest(identity));
    setNotice(null);
    setAppStage("install");

    const linked = await linkGuestOnServer({
      hotelSlug: HOTEL_SLUG,
      roomNumber,
      guestName: name,
    });

    if (linked) {
      setGuest((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          id: linked.guestId,
          userId: prev.userId ?? "",
          roomId: linked.roomId,
          hotelId: linked.hotelId,
          hotelName: linked.hotelName || prev.hotelName || "",
          city: linked.city || prev.city || "",
          hotelSlug: prev.hotelSlug || HOTEL_SLUG,
          roomNumber,
          name,
        };
      });
    }
  };
  const continueWithoutInstall = () => {
    window.localStorage.setItem(INSTALL_CHOICE_KEY, "declined");
    setAppStage("app");
  };

  const installApp = async () => {
    if (!installPrompt) {
      setInstallHelp(true);
      setInstallNotice(
        'Nel browser di iPhone o iPad, apri Condividi e scegli "Aggiungi alla schermata Home". Su Android, apri il menu del browser e scegli "Installa app".',
      );
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (choice.outcome === "accepted") {
      window.localStorage.setItem(INSTALL_CHOICE_KEY, "installed");
      setAppStage("app");
    } else
      setInstallNotice(
        `L'icona non Ã¨ stata aggiunta. Puoi installarla piÃ¹ tardi o scegliere 'No, continua'.`,
      );
  };
  const onNavigate = (next: View) => {
    setNotice(null);
    setView(next);
  };
  const callTaxi = () => {
    if (!actualSettings.taxi_number) {
      notify(
        "Il numero taxi non Ã¨ ancora disponibile. Chiedi alla reception.",
        "info",
      );
      return;
    }
    window.location.href = `tel:${actualSettings.taxi_number.replace(/[^+\d]/g, "")}`;
  };
  const sendDemoMessage = (event: React.FormEvent) => {
    event.preventDefault();
    if (!guest || !messageText.trim()) return;
    if (
      chatRecipient === "authorized" &&
      !hasMutualConsent(roomConsents, guest.roomNumber, authorizedRoom)
    )
      return;
    const recipientRoom =
      chatRecipient === "authorized"
        ? authorizedRoom
        : chatRecipient === "room"
          ? guest.roomNumber
          : undefined;
    const nextMessage: DemoMessage = {
      id: crypto.randomUUID(),
      recipientType: chatRecipient,
      recipientRoom,
      senderName: guest.name,
      body: messageText.trim(),
      createdAt: new Date().toISOString(),
    };
    const nextMessages = [...demoMessages, nextMessage];
    setDemoMessages(nextMessages);
    writeLocal(DEMO_MESSAGES_KEY, nextMessages);
    setMessageText("");
  };
  const registerMutualConsent = () => {
    if (!guest) return;
    const targetRoom = consentRoomDraft.trim().replace(/\s+/g, " ");
    if (!targetRoom || targetRoom === guest.roomNumber) return;
    const nextConsents = [
      ...roomConsents.filter(
        (item) =>
          !(item.fromRoom === guest.roomNumber && item.toRoom === targetRoom),
      ),
      ...roomConsents.filter(
        (item) =>
          !(item.fromRoom === targetRoom && item.toRoom === guest.roomNumber),
      ),
      { fromRoom: guest.roomNumber, toRoom: targetRoom },
      { fromRoom: targetRoom, toRoom: guest.roomNumber },
    ];
    setRoomConsents(nextConsents);
    writeLocal(ROOM_CONSENTS_KEY, nextConsents);
    setAuthorizedRoom(targetRoom);
    setConsentRoomDraft("");
  };
  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!guest || !selectedRequest) return;
    const { error } = await supabase
      .from("assistance_requests")
      .insert({
        room_id: guest.roomId,
        guest_id: guest.id,
        category: selectedRequest,
        details: requestDetails.trim(),
      });
    if (error) {
      notify(
        "La richiesta non Ã¨ stata inviata. Riprova oppure contatta la reception.",
        "error",
      );
      return;
    }
    setSelectedRequest("");
    setRequestDetails("");
    void refreshRequests();
    notify("Richiesta inviata alla reception.", "success");
  };
  const deleteQr = async (id: string) => {
    const { error } = await supabase.from("qr_scans").delete().eq("id", id);
    if (error) notify("Non Ã¨ stato possibile eliminare il QR.", "error");
    else {
      void refreshQr();
      notify("QR eliminato.", "success");
    }
  };
  const openQrContent = (content: string) => {
    try {
      const parsed = new URL(content);
      if (["https:", "http:", "mailto:", "tel:"].includes(parsed.protocol)) {
        window.open(parsed.toString(), "_blank", "noopener,noreferrer");
        return;
      }
    } catch {}
    setReopeningQr(content);
  };
  const filteredQrs = qrScans.filter((item: any) =>
    `${item.title} ${item.description} ${item.content}`
      .toLowerCase()
      .includes(qrSearch.toLowerCase()),
  );
  const currentRoomNumber = guest?.roomNumber ?? "";
  const roommates = guestRegistry.filter(
    (item) =>
      item.roomNumber === currentRoomNumber && item.name !== guest?.name,
  );
  const authorizedRooms = Array.from(
    new Set(
      roomConsents
        .filter((item) => item.fromRoom === currentRoomNumber)
        .map((item) => item.toRoom)
        .filter((room) =>
          hasMutualConsent(roomConsents, currentRoomNumber, room),
        ),
    ),
  );
  const consentIsActive =
    chatRecipient === "authorized" &&
    Boolean(authorizedRoom) &&
    hasMutualConsent(roomConsents, currentRoomNumber, authorizedRoom);
  const visibleDemoMessages = demoMessages.filter((item) => {
    if (item.recipientType !== chatRecipient) return false;
    if (chatRecipient === "room")
      return item.recipientRoom === currentRoomNumber;
    if (chatRecipient === "authorized")
      return item.recipientRoom === authorizedRoom;
    return true;
  });

  if (appStage === "loading")
    return (
      <MobileShell onboarding>
        <main className="onboarding-screen" aria-busy="true">
          <BrandMark />
          <p className="text-sm text-muted-foreground">
            Apertura della guida ospiteâ€¦
          </p>
        </main>
      </MobileShell>
    );
  if (appStage === "identity")
    return (
      <MobileShell onboarding>
        <main className="onboarding-screen">
          <section className="onboarding-card">
            <BrandMark />
            <p className="hero-kicker justify-center text-primary">
              HOTEL RIVIERA BELVEDERE Â· RIMINI
            </p>
            <h1 className="onboarding-title">Benvenuto</h1>
            <p className="onboarding-copy">
              Inserisci il tuo nome e il numero della camera per avviare la app
            </p>
            <form onSubmit={handleJoinRoom}>
              <div className="form-field">
                <label htmlFor="guest-name" className="form-label">
                  Nome
                </label>
                <input
                  id="guest-name"
                  className="form-control"
                  autoComplete="given-name"
                  maxLength={80}
                  required
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  placeholder="Come ti chiami?"
                />
              </div>
              <div className="form-field">
                <label htmlFor="guest-room" className="form-label">
                  Numero camera
                </label>
                <input
                  id="guest-room"
                  className="form-control"
                  inputMode="text"
                  autoComplete="off"
                  maxLength={20}
                  required
                  value={draftRoomNumber}
                  onChange={(event) => setDraftRoomNumber(event.target.value)}
                  placeholder="Il numero della tua camera"
                />
              </div>
              {notice && (
                <p className={`status-note mt-4 ${notice.kind}`} role="alert">
                  {notice.text}
                </p>
              )}
              <button
                className="action-button full mt-5"
                type="submit"
                disabled={!draftName.trim() || !draftRoomNumber.trim()}
              >
                Continua <ArrowRight size={17} />
              </button>
            </form>
            <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
              Il tuo profilo ospite Ã¨ collegato alla camera, senza email o
              password.
            </p>
          </section>
        </main>
      </MobileShell>
    );
  if (appStage === "install")
    return (
      <MobileShell onboarding>
        <main className="onboarding-screen">
          <section className="onboarding-card">
            <BrandMark />
            <p className="hero-kicker justify-center text-primary">
              UN PICCOLO PASSO IN PIÃ™
            </p>
            <span className="install-illustration">
              <Smartphone size={42} strokeWidth={1.4} />
              <Download size={20} />
            </span>
            <h1 className="onboarding-title">
              Aggiungi l'app alla schermata Home
            </h1>
            <p className="onboarding-copy">
              Apri i servizi dell'hotel con un tocco, senza cercare di nuovo il
              sito.
            </p>
            {installNotice && (
              <p className="status-note mt-4" role="status">
                {installNotice}
              </p>
            )}
            <div className="mt-6 flex flex-col gap-3">
              <button
                className="action-button full"
                onClick={() => void installApp()}
              >
                <Download size={17} /> Installa
              </button>
              <button
                className="action-button secondary full"
                onClick={continueWithoutInstall}
              >
                No, continua
              </button>
            </div>
            {installHelp && (
              <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
                Dopo aver aggiunto l'icona, torna qui e scegli "No, continua"
                per aprire la Home.
              </p>
            )}
          </section>
        </main>
      </MobileShell>
    );
  if (!guest) return null;

  if (view === "messages")
    return (
      <MobileShell
        footer={
          <BottomNav view={view} onNavigate={onNavigate} unread={unread} />
        }
      >
        <Header guest={guest} />
        <main className="hotel-shell w-full max-w-[430px] mx-auto px-4 pb-20">
          <div className="hotel-content">
            <PageHeading
              eyebrow="LA RECEPTION, CON TE"
              title="Chat"
              subtitle="Messaggi locali per reception, compagni di camera e camere autorizzate."
              onBack={() => setView("home")}
            />
            <div
              className="chat-recipient-tabs"
              role="tablist"
              aria-label="Destinatario chat"
            >
              <button
                type="button"
                className={chatRecipient === "reception" ? "active" : ""}
                onClick={() => setChatRecipient("reception")}
              >
                Reception
              </button>
              <button
                type="button"
                className={chatRecipient === "room" ? "active" : ""}
                onClick={() => setChatRecipient("room")}
              >
                My Room
              </button>
              <button
                type="button"
                className={chatRecipient === "authorized" ? "active" : ""}
                onClick={() => setChatRecipient("authorized")}
              >
                Altre camere
              </button>
            </div>
            {chatRecipient === "room" && (
              <div className="content-panel mb-4">
                <strong className="text-sm">
                  Compagni in camera {guest.roomNumber}
                </strong>
                {roommates.length > 0 ? (
                  <div className="mt-3 flex flex-col gap-2">
                    {roommates.map((roommate) => (
                      <span
                        key={`${roommate.name}-${roommate.roomNumber}`}
                        className="roommate-chip"
                      >
                        {roommate.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Nessun altro ospite registrato in questa camera.
                  </p>
                )}
              </div>
            )}
            {chatRecipient === "authorized" && (
              <div className="content-panel mb-4">
                <strong className="text-sm">Camere autorizzate</strong>
                {authorizedRooms.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {authorizedRooms.map((room) => (
                      <button
                        key={room}
                        type="button"
                        className={`roommate-chip ${authorizedRoom === room ? "active" : ""}`}
                        onClick={() => setAuthorizedRoom(room)}
                      >
                        Camera {room}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Consenso reciproco richiesto prima di messaggiare un'altra
                    camera.
                  </p>
                )}
                <form
                  className="mt-3 flex gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    registerMutualConsent();
                  }}
                >
                  <label htmlFor="consent-room" className="sr-only">
                    Numero camera
                  </label>
                  <input
                    id="consent-room"
                    className="form-control"
                    maxLength={20}
                    value={consentRoomDraft}
                    onChange={(event) =>
                      setConsentRoomDraft(event.target.value)
                    }
                    placeholder="Numero camera"
                  />
                  <button
                    className="action-button shrink-0 px-3"
                    type="submit"
                    disabled={
                      !consentRoomDraft.trim() ||
                      consentRoomDraft.trim() === guest.roomNumber
                    }
                  >
                    Consenso demo
                  </button>
                </form>
                <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                  Il consenso demo registra entrambe le direzioni in
                  localStorage.
                </p>
              </div>
            )}
            <section className="chat-thread" aria-live="polite">
              {visibleDemoMessages.length === 0 ? (
                <p className="m-auto max-w-[260px] text-center text-sm leading-relaxed text-muted-foreground">
                  Nessun messaggio. Inizia la conversazione.
                </p>
              ) : (
                visibleDemoMessages.map((item) => (
                  <div key={item.id} className="chat-message mine">
                    <p>{item.body}</p>
                    <small>
                      {item.senderName} Â· {fmtTime(item.createdAt)}
                    </small>
                  </div>
                ))
              )}
            </section>
            <form className="chat-composer" onSubmit={sendDemoMessage}>
              <label htmlFor="demo-chat-message" className="sr-only">
                Scrivi un messaggio
              </label>
              <input
                id="demo-chat-message"
                className="form-control"
                maxLength={4000}
                value={messageText}
                onChange={(event) => setMessageText(event.target.value)}
                placeholder={
                  chatRecipient === "authorized" && !consentIsActive
                    ? "Consenso reciproco richiesto"
                    : "Scrivi un messaggioâ€¦"
                }
                disabled={chatRecipient === "authorized" && !consentIsActive}
              />
              <button
                className="action-button shrink-0 px-4"
                disabled={
                  !messageText.trim() ||
                  (chatRecipient === "authorized" && !consentIsActive)
                }
                aria-label="Invia messaggio"
              >
                <Send size={17} />
              </button>
            </form>
          </div>
        </main>
      </MobileShell>
    );

  return (
    <MobileShell
      home={view === "home"}
      footer={<BottomNav view={view} onNavigate={onNavigate} unread={unread} />}
    >
      <Header guest={guest} />
      <main
        className={`hotel-shell w-full max-w-[430px] mx-auto px-4 ${view === "home" ? "home-view flex-none overflow-hidden px-4 pb-2" : "pb-20"}`}
      >
        <div className="hotel-content h-full flex flex-col justify-between">
          {view === "home" && (
            <>
              <section className="home-hero">
                <div className="hero-copy">
                  <h1 className="text-[28px] sm:text-[30px] leading-tight mt-1">
                    Benvenuti all&apos;Hotel Riviera Belvedere
                  </h1>
                  <div className="sun-divider" aria-hidden="true">
                    <span />
                    <Sun size={34} strokeWidth={1.7} />
                    <span />
                  </div>
                  <p>
                    {guest.name}, siamo felici di averti con noi. Buona
                    permanenza!
                  </p>
                </div>
              </section>
              <div className="home-section-label">
                <span className="h-px w-full bg-gradient-to-r from-transparent via-[#c8a96e]/45 to-transparent" />
                <p className="animate-discover-sync service-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#c8a96e]/50 bg-gradient-to-r from-[#174a5b]/10 via-[#c8a96e]/15 to-[#174a5b]/10 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-[#174a5b] shadow-md sm:text-sm">
                  <span
                    className="relative flex h-2 w-2 mr-1"
                    aria-hidden="true"
                  >
                    <span className="absolute inline-flex h-full w-full rounded-full bg-[#c8a96e] opacity-75 animate-ping" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#c8a96e]" />
                  </span>
                  <span className="bg-gradient-to-r from-[#174a5b] via-[#c8a96e] to-[#174a5b] bg-[length:200%_auto] bg-clip-text text-transparent animate-[shimmer_3s_infinite_linear]">
                    SCOPRI I SERVIZI
                  </span>
                </p>
                <span className="h-px w-full bg-gradient-to-r from-transparent via-[#c8a96e]/45 to-transparent" />
              </div>
              <div
                className="service-pointer-line flex items-center justify-center gap-12 mt-1 mb-0.5"
                aria-hidden="true"
              >
                <div className="discover-arrow-sync flex items-center justify-center text-[#174a5b]">
                  <ArrowDownLeft className="h-4 w-4 stroke-[2.5] drop-shadow-[0_1px_2px_rgba(23,74,91,0.25)]" />
                </div>
                <div className="discover-arrow-sync flex items-center justify-center text-[#c8a96e]">
                  <ArrowDownRight className="h-4 w-4 stroke-[2.5] drop-shadow-[0_1px_2px_rgba(200,169,110,0.35)]" />
                </div>
              </div>
              <section
                className="destination-grid service-card-grid grid grid-cols-2 gap-1.5 w-full min-w-0 items-stretch my-2 px-0"
                aria-label="Esplora i servizi"
              >
                <button
                  className="destination-card home-destination-card inside relative grid grid-cols-[auto_1px_minmax(0,1fr)_auto] items-center gap-1 pl-1.5 pr-2.5 h-[68px] rounded-2xl overflow-hidden w-full min-w-0 shadow-md active:scale-[0.98] transition-transform bg-gradient-to-br from-[#0c3c52] via-[#135c73] to-[#2b8a9e]"
                  onClick={() => setView("inside")}
                >
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-[#c8a96e]/25 to-transparent" />
                  <Hotel
                    className="w-6 h-6 text-white shrink-0"
                    strokeWidth={1.7}
                  />
                  <span className="w-px h-9 bg-white/35" />
                  <span
                    className="min-w-0 overflow-hidden flex flex-col justify-center text-left text-white font-extrabold uppercase leading-[1.02] tracking-tighter whitespace-nowrap"
                    style={{ fontSize: "clamp(11px, 3.2vw, 13px)" }}
                  >
                    <span>DENTRO</span>
                    <span>L'ALBERGO</span>
                  </span>
                  <span className="w-5 h-5 rounded-full border border-white/80 flex items-center justify-center shrink-0">
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </button>
                <button
                  className="destination-card home-destination-card outside relative grid grid-cols-[auto_1px_minmax(0,1fr)_auto] items-center gap-1 pl-1.5 pr-2.5 h-[68px] rounded-2xl overflow-hidden w-full min-w-0 shadow-md active:scale-[0.98] transition-transform bg-gradient-to-br from-[#0d4d3a] via-[#186b51] to-[#5a8f63]"
                  onClick={() => setView("outside")}
                >
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-[#c8a96e]/25 to-transparent" />
                  <TreePalm
                    className="w-6 h-6 text-white shrink-0"
                    strokeWidth={1.7}
                  />
                  <span className="w-px h-9 bg-white/35" />
                  <span
                    className="min-w-0 overflow-hidden flex flex-col justify-center text-left text-white font-extrabold uppercase leading-[1.02] tracking-tighter whitespace-nowrap"
                    style={{ fontSize: "clamp(11px, 3.2vw, 13px)" }}
                  >
                    <span>FUORI</span>
                    <span>DALL'ALBERGO</span>
                  </span>
                  <span className="w-5 h-5 rounded-full border border-white/80 flex items-center justify-center shrink-0">
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </button>
              </section>
              <div className="home-section-label">
                <span className="h-px w-full bg-gradient-to-r from-transparent via-[#c8a96e]/45 to-transparent" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#174a5b]/70">
                  ACCESSI RAPIDI
                </p>
                <span className="h-px w-full bg-gradient-to-r from-transparent via-[#c8a96e]/45 to-transparent" />
              </div>
              <section
                className="quick-grid grid grid-cols-5 gap-1.5 w-full mb-2"
                aria-label="Accessi rapidi"
              >
                <button
                  className="quick-card min-w-0 px-0.5 py-2"
                  onClick={() => onNavigate("messages")}
                >
                  <span className="quick-icon green">
                    <MessageCircle size={27} />
                  </span>
                  <strong className="text-[9px] leading-tight text-center whitespace-nowrap">
                    CHAT
                  </strong>
                </button>
                <a className="quick-card min-w-0 px-0.5 py-2" href="tel:112">
                  <span className="quick-icon red">
                    <Phone size={23} />
                  </span>
                  <strong className="text-[9px] leading-tight text-center whitespace-nowrap">
                    112
                  </strong>
                </a>
                <button
                  className="quick-card min-w-0 px-0.5 py-2"
                  onClick={callTaxi}
                >
                  <span className="quick-icon">
                    <CarTaxiFront size={38} strokeWidth={2} />
                  </span>
                  <strong className="text-[9px] leading-tight text-center whitespace-nowrap">
                    TAXI
                  </strong>
                </button>
                <button
                  className="quick-card min-w-0 px-0.5 py-2"
                  onClick={() => onNavigate("info")}
                >
                  <span className="quick-icon gold">
                    <Info size={24} />
                  </span>
                  <strong className="text-[9px] leading-tight text-center whitespace-nowrap">
                    INFO UTILI
                  </strong>
                </button>
                <button
                  className="quick-card min-w-0 px-0.5 py-2"
                  onClick={() => onNavigate("assistance")}
                >
                  <span className="quick-icon teal">
                    <Headphones size={24} />
                  </span>
                  <strong className="text-[9px] leading-tight text-center whitespace-nowrap">
                    ASSISTENZA
                  </strong>
                </button>
              </section>
            </>
          )}
          {view === "inside" && (
            <>
              <PageHeading
                eyebrow="DENTRO L'ALBERGO"
                title="Tutto a portata di mano"
                subtitle="Le informazioni essenziali per vivere al meglio il tuo soggiorno."
                onBack={() => setView("home")}
              />
              {hotelPages.find((page: any) => page.page_key === "inside")
                ?.body && (
                <div className="content-panel mb-4 text-sm leading-relaxed">
                  {
                    hotelPages.find((page: any) => page.page_key === "inside")
                      ?.body
                  }
                </div>
              )}
              <div className="service-grid">
                <div className="service-tile cursor-default">
                  <span className="quick-icon">
                    <Wifi />
                  </span>
                  <strong>Wi-Fi</strong>
                  <span>
                    Nome rete:{" "}
                    {actualSettings.wifi_name || "RivieraBelvedere_Guest"}
                    <br />
                    Pass: {actualSettings.wifi_password || "Hotel2026!Mare"}
                  </span>
                </div>

                <div className="service-tile cursor-default">
                  <span className="quick-icon gold">
                    <Coffee />
                  </span>
                  <strong>Colazione</strong>
                  <span>
                    Colazione:{" "}
                    {actualSettings.breakfast_hours || "07:30 - 10:00"}
                    <br />
                    Sala colazioni, piano terra
                  </span>
                </div>

                <div className="service-tile cursor-default">
                  <span className="quick-icon gold">
                    <Utensils />
                  </span>
                  <strong>Pranzo e cena</strong>
                  <span>
                    {actualSettings.meal_hours &&
                    actualSettings.meal_hours.includes("|") ? (
                      <>
                        {actualSettings.meal_hours
                          .split("|")[0]
                          .trim()
                          .replace("Pranzo ", "Pranzo: ")}
                        <br />
                        {actualSettings.meal_hours
                          .split("|")[1]
                          .trim()
                          .replace("Cena ", "Cena: ")}
                      </>
                    ) : (
                      <>
                        Pranzo: 12:30 - 14:00
                        <br />
                        Cena: 19:30 - 21:30
                      </>
                    )}
                  </span>
                </div>

                <button
                  className="service-tile"
                  onClick={() => setView("assistance")}
                >
                  <span className="quick-icon teal">
                    <Headphones />
                  </span>
                  <strong>Assistenza</strong>
                  <span>Collega la camera e invia una richiesta.</span>
                </button>

                <button
                  className="service-tile"
                  onClick={() => onNavigate("messages")}
                >
                  <span className="quick-icon green">
                    <MessageCircle />
                  </span>
                  <strong>Reception</strong>
                  <span>Apri la chat con la reception.</span>
                </button>

                <div className="service-tile cursor-default">
                  <span className="quick-icon">
                    <CalendarClock />
                  </span>
                  <strong>Check-in e check-out</strong>
                  <span>
                    Check-in: {actualSettings.checkin_hours || "14:00 - 22:00"}
                    <br />
                    Check-out:{" "}
                    {actualSettings.checkout_hours || "Entro le 10:00"}
                  </span>
                </div>
              </div>{" "}
            </>
          )}{" "}
          {view === "outside" && (
            <>
              <PageHeading
                eyebrow="FUORI DALL'ALBERGO"
                title="Rimini ti aspetta"
                subtitle="Per muoverti e orientarti durante la tua vacanza."
                onBack={() => setView("home")}
              />
              {hotelPages.find((page: any) => page.page_key === "outside")
                ?.body && (
                <div className="content-panel mb-4 text-sm leading-relaxed">
                  {
                    hotelPages.find((page: any) => page.page_key === "outside")
                      ?.body
                  }
                </div>
              )}
              <div className="service-grid">
                <button className="service-tile" onClick={callTaxi}>
                  <span className="quick-icon">
                    <CarTaxiFront />
                  </span>
                  <strong>Chiama un taxi</strong>
                  <span>
                    {actualSettings.taxi_number ||
                      "Il numero si puÃ² richiedere alla reception."}
                  </span>
                </button>
                <a className="service-tile" href="tel:112">
                  <span className="quick-icon red">
                    <Phone />
                  </span>
                  <strong>Emergenze Â· 112</strong>
                  <span>Numero unico europeo per le emergenze.</span>
                </a>
                <button
                  className="service-tile"
                  onClick={() => onNavigate("messages")}
                >
                  <span className="quick-icon teal">
                    <CircleHelp />
                  </span>
                  <strong>Chiedi un consiglio</strong>
                  <span>La reception Ã¨ a disposizione per aiutarti.</span>
                </button>
              </div>
            </>
          )}
          {view === "info" && (
            <>
              <PageHeading
                eyebrow="INFORMAZIONI"
                title="Info utili"
                subtitle="Le informazioni del tuo soggiorno, sempre con te."
                onBack={() => setView("home")}
              />
              <div className="content-panel info-list">
                <InfoRow
                  icon={<Wifi size={20} />}
                  title="Wi-Fi"
                  value={
                    actualSettings.wifi_name
                      ? `${actualSettings.wifi_name}${actualSettings.wifi_password ? ` Â· Password: ${actualSettings.wifi_password}` : ""}`
                      : "Informazione non ancora configurata"
                  }
                />
                <InfoRow
                  icon={<Coffee size={20} />}
                  title="Colazione"
                  value={
                    actualSettings.breakfast_hours ||
                    "Informazione non ancora configurata"
                  }
                />
                <InfoRow
                  icon={<Utensils size={20} />}
                  title="Pranzo e cena"
                  value={
                    actualSettings.meal_hours ||
                    "Informazione non ancora configurata"
                  }
                />
                <InfoRow
                  icon={<CalendarClock size={20} />}
                  title="Check-in"
                  value={
                    actualSettings.checkin_hours ||
                    "Informazione non ancora configurata"
                  }
                />
                <InfoRow
                  icon={<Clock3 size={20} />}
                  title="Check-out"
                  value={
                    actualSettings.checkout_hours ||
                    "Informazione non ancora configurata"
                  }
                />
                <InfoRow
                  icon={<Phone size={20} />}
                  title="Reception"
                  value="Scrivi un messaggio alla reception dall'app."
                />
              </div>
            </>
          )}
          {view === "assistance" && (
            <>
              <PageHeading
                eyebrow="SIAMO QUI PER TE"
                title="Richiedi assistenza"
                subtitle={`La tua richiesta verrÃ  associata alla camera ${guest.roomNumber}.`}
                onBack={() => setView("home")}
              />
              {!guest.id ? (
                <div className="content-panel status-note">
                  Collega la camera per inviare una richiesta.
                </div>
              ) : (
                <form className="content-panel" onSubmit={submitRequest}>
                  <h2 className="font-serif text-2xl">Di cosa hai bisogno?</h2>
                  <div className="choice-list">
                    {assistanceOptions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        className={`choice-button ${selectedRequest === item ? "selected" : ""}`}
                        onClick={() => setSelectedRequest(item)}
                      >
                        {selectedRequest === item ? (
                          <Check size={17} />
                        ) : (
                          <Plus size={17} />
                        )}
                        {item}
                      </button>
                    ))}
                  </div>
                  {selectedRequest === "Altra richiesta" && (
                    <div className="form-field">
                      <label className="form-label" htmlFor="request-details">
                        Descrivi la tua richiesta
                      </label>
                      <textarea
                        id="request-details"
                        className="form-control min-h-24 resize-y"
                        maxLength={2000}
                        value={requestDetails}
                        onChange={(event) =>
                          setRequestDetails(event.target.value)
                        }
                        placeholder="Scrivi quiâ€¦"
                        required
                      />
                    </div>
                  )}
                  <button
                    disabled={!selectedRequest || busy}
                    className="action-button full mt-4"
                    type="submit"
                  >
                    <Send size={16} />
                    {busy ? "Invio in corsoâ€¦" : "Invia richiesta"}
                  </button>
                  {requests.length > 0 && (
                    <div className="mt-7">
                      <h3 className="mb-3 font-serif text-xl">
                        Le tue richieste
                      </h3>
                      <div className="flex flex-col gap-2">
                        {requests.map((item: any) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3"
                          >
                            <div>
                              <strong className="text-sm">
                                {item.category}
                              </strong>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {fmtDate(item.created_at)}
                              </p>
                            </div>
                            <span className="rounded-full bg-muted px-3 py-1 text-xs">
                              {item.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </form>
              )}
            </>
          )}
          {view === "qrs" && (
            <>
              <PageHeading
                eyebrow="IL TUO ARCHIVIO PERSONALE"
                title="I miei QR"
                subtitle="Scansiona un codice e ritrovalo qui, anche dopo il tuo soggiorno."
                onBack={() => setView("home")}
              />
              <div className="mb-4 flex flex-col gap-3 sm:flex-row">
                <label className="relative flex-1">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    size={17}
                  />
                  <input
                    className="form-control pl-10"
                    aria-label="Cerca un QR"
                    value={qrSearch}
                    onChange={(event) => setQrSearch(event.target.value)}
                    placeholder="Cerca nel tuo archivio"
                  />
                </label>
                <button
                  className="action-button turquoise"
                  onClick={() => {
                    setScanError("");
                    setScannerOpen(true);
                  }}
                >
                  <QrCode size={18} /> Scansiona un QR
                </button>
              </div>
              {scannerOpen && (
                <div className="content-panel mb-4">
                  <div className="mb-3 flex items-center justify-between">
                    <strong className="text-sm">Inquadra il codice QR</strong>
                    <button
                      aria-label="Chiudi scanner"
                      onClick={() => {
                        setScannerOpen(false);
                        setScanError("");
                      }}
                      className="icon-button size-9"
                    >
                      <X size={17} />
                    </button>
                  </div>
                  <div id="qr-reader" className="qr-scanner" />
                  {scanError && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      {scanError}
                    </p>
                  )}
                  <p className="mt-3 text-xs text-muted-foreground">
                    I dati letti verranno salvati nell'archivio associato al tuo
                    profilo.
                  </p>
                </div>
              )}
              {filteredQrs.length === 0 ? (
                <div className="content-panel py-12 text-center">
                  <span className="quick-icon mx-auto mb-4">
                    <QrCode size={22} />
                  </span>
                  <h2 className="font-serif text-2xl">
                    {qrSearch ? "Nessun risultato" : "Il tuo archivio Ã¨ vuoto"}
                  </h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                    {qrSearch
                      ? "Prova un'altra parola chiave."
                      : "Quando scansioni un QR, lo ritroverai qui con il titolo, la destinazione e la data."}
                  </p>
                </div>
              ) : (
                <div className="qr-results">
                  {filteredQrs.map((item: any) => (
                    <article key={item.id} className="qr-item">
                      <img
                        className="qr-thumb"
                        src={item.image_url}
                        alt={`Codice QR: ${item.title}`}
                      />
                      <div className="min-w-0">
                        <strong className="block truncate text-sm">
                          {item.title}
                        </strong>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {item.description}
                        </span>
                        <span className="mt-1 block text-[10px] text-muted-foreground">
                          {fmtDate(item.created_at)}
                        </span>
                        <button
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary"
                          onClick={() => openQrContent(item.content)}
                        >
                          Riapri contenuto <ExternalLink size={12} />
                        </button>
                      </div>
                      <button
                        className="icon-button size-9"
                        aria-label={`Elimina ${item.title}`}
                        onClick={() => void deleteQr(item.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
          {notice && (
            <div
              className={`status-note mx-auto mt-5 max-w-2xl ${notice.kind}`}
              role="status"
            >
              {notice.text}
            </div>
          )}
        </div>
      </main>
      {reopeningQr && (
        <div
          className="dialog-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setReopeningQr(null);
          }}
        >
          <section
            className="surface-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-content-title"
          >
            <div className="dialog-top">
              <div>
                <p className="hero-kicker text-primary">CONTENUTO QR</p>
                <h2 id="qr-content-title">Codice scansionato</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setReopeningQr(null)}
                aria-label="Chiudi"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-4 rounded-xl bg-card p-4 text-sm leading-relaxed">
              {reopeningQr}
            </p>
          </section>
        </div>
      )}
    </MobileShell>
  );
}

function InfoRow({
  icon,
  title,
  value,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
}) {
  return (
    <div className="info-row">
      <span className="info-row-icon">{icon}</span>
      <div>
        <strong>{title}</strong>
        <span>{value}</span>
      </div>
    </div>
  );
}
