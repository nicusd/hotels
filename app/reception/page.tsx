"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Filter,
  Plus,
  RefreshCw,
  Settings,
  Wrench,
  X,
} from "lucide-react";

type RequestStatus = "nuova" | "in_lavorazione" | "completata";

interface AssistanceRequest {
  id: string;
  hotelSlug: string;
  room: string;
  category: string;
  details?: string;
  status: RequestStatus;
  createdAt: string;
}

interface HotelConfig {
  name: string;
  slug: string;
  floors: number;
  roomsPerFloor: number;
  startNumber: number;
}

const DEFAULT_CONFIG: HotelConfig = {
  name: "Hotel Campione (Demo)",
  slug: "hotel-campione",
  floors: 4,
  roomsPerFloor: 8,
  startNumber: 1,
};

const CATEGORIES = [
  "Cuscino aggiuntivo",
  "Asciugamani",
  "Pulizia camera",
  "Manutenzione",
  "Aria condizionata",
  "Altra richiesta",
];

const INITIAL_DEMO_REQUESTS: AssistanceRequest[] = [
  {
    id: "req-101",
    hotelSlug: "hotel-campione",
    room: "102",
    category: "Asciugamani",
    details: "Servono 2 teli doccia extra.",
    status: "nuova",
    createdAt: "2026-12-28T18:00:00.000Z",
  },
  {
    id: "req-102",
    hotelSlug: "hotel-campione",
    room: "205",
    category: "Manutenzione",
    details: "Lampadina del comodino sinistro fulminata.",
    status: "in_lavorazione",
    createdAt: "2026-12-28T17:42:00.000Z",
  },
  {
    id: "req-103",
    hotelSlug: "hotel-campione",
    room: "301",
    category: "Cuscino aggiuntivo",
    status: "completata",
    createdAt: "2026-12-28T16:50:00.000Z",
  },
];

function generateRooms(cfg: HotelConfig): string[] {
  const list: string[] = [];
  const baseStart = Math.max(1, Number(cfg.startNumber) || 1);
  for (let f = 1; f <= cfg.floors; f++) {
    for (let r = 0; r < cfg.roomsPerFloor; r++) {
      const num = baseStart + r;
      list.push(String(f * 100 + num));
    }
  }
  return list;
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Rome",
    });
  } catch {
    return "";
  }
}

export default function ReceptionDashboard() {
  const [hydrated, setHydrated] = useState(false);
  const [config, setConfig] = useState<HotelConfig>(DEFAULT_CONFIG);
  const [requests, setRequests] = useState<AssistanceRequest[]>(INITIAL_DEMO_REQUESTS);
  const [statusFilter, setStatusFilter] = useState<RequestStatus | "tutte">("tutte");
  const [roomFilter, setRoomFilter] = useState<string>("");
  const [showConfig, setShowConfig] = useState(false);

  const [simRoom, setSimRoom] = useState("101");
  const [simCategory, setSimCategory] = useState(CATEGORIES[0]);
  const [simDetails, setSimDetails] = useState("");
  const [showSimModal, setShowSimModal] = useState(false);

  useEffect(() => {
    try {
      const savedCfg = localStorage.getItem("reception_demo_config");
      const savedReq = localStorage.getItem("reception_demo_requests");
      if (savedCfg) setConfig(JSON.parse(savedCfg));
      if (savedReq) setRequests(JSON.parse(savedReq));
    } catch {}
    finally { setHydrated(true); }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem("reception_demo_config", JSON.stringify(config)); } catch {}
  }, [config, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem("reception_demo_requests", JSON.stringify(requests)); } catch {}
  }, [requests, hydrated]);

  const rooms = useMemo(() => generateRooms(config), [config]);

  useEffect(() => {
    if (rooms.length > 0 && !rooms.includes(simRoom)) {
      setSimRoom(rooms[0]);
    }
  }, [rooms, simRoom]);

  const counts = useMemo(() => ({
    nuova: requests.filter((r) => r.status === "nuova").length,
    in_lavorazione: requests.filter((r) => r.status === "in_lavorazione").length,
    completata: requests.filter((r) => r.status === "completata").length,
  }), [requests]);

  const activeByRoom = useMemo(() => {
    const map: Record<string, RequestStatus> = {};
    for (const req of requests) {
      if (req.status === "completata") continue;
      if (req.status === "nuova") map[req.room] = "nuova";
      else if (map[req.room] !== "nuova") map[req.room] = "in_lavorazione";
    }
    return map;
  }, [requests]);

  const filteredRequests = useMemo(() => requests.filter((r) => {
    if (statusFilter !== "tutte" && r.status !== statusFilter) return false;
    if (roomFilter && r.room !== roomFilter) return false;
    return true;
  }), [requests, statusFilter, roomFilter]);

  function updateStatus(id: string, next: RequestStatus) {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: next } : r)));
  }

  function addSimulatedRequest(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const newReq: AssistanceRequest = {
      id: `req-${Date.now()}`,
      hotelSlug: config.slug,
      room: simRoom || rooms[0] || "101",
      category: simCategory,
      details: simDetails.trim() || undefined,
      status: "nuova",
      createdAt: new Date().toISOString(),
    };
    setRequests((prev) => [newReq, ...prev]);
    setSimDetails("");
    setShowSimModal(false);
  }

  function addRandomRequest() {
    const randomRoom = rooms[Math.floor(Math.random() * rooms.length)] || "101";
    const randomCat = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
    const newReq: AssistanceRequest = {
      id: `req-${Date.now()}`,
      hotelSlug: config.slug,
      room: randomRoom,
      category: randomCat,
      details: randomCat === "Altra richiesta" ? "Richiesta simulata dalla demo PC." : undefined,
      status: "nuova",
      createdAt: new Date().toISOString(),
    };
    setRequests((prev) => [newReq, ...prev]);
  }

  function resetDemo() {
    setRequests(INITIAL_DEMO_REQUESTS);
    setConfig(DEFAULT_CONFIG);
    setRoomFilter("");
    setStatusFilter("tutte");
    try {
      localStorage.removeItem("reception_demo_config");
      localStorage.removeItem("reception_demo_requests");
    } catch {}
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Building2 size={20} />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">{config.name} — Reception</h1>
              <p className="text-xs text-slate-500">
                Slug: <span className="font-mono">{config.slug}</span> · {rooms.length} camere ({config.floors} piani × {config.roomsPerFloor})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={addRandomRequest} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600">
              <Bell size={15} /> Simula arrivo casuale
            </button>
            <button onClick={() => setShowSimModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800">
              <Plus size={15} /> Nuova simulazione
            </button>
            <button onClick={() => setShowConfig((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
              <Settings size={15} /> Configura camere
            </button>
            <button onClick={resetDemo} title="Ripristina dati demo" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-600 hover:bg-slate-100">
              <RefreshCw size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {showConfig && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Configurazione modello hotel</h2>
              <button onClick={() => setShowConfig(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Nome hotel</span>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={config.name} onChange={(e) => setConfig({ ...config, name: e.target.value })} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Slug URL (?hotel=...)</span>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" value={config.slug} onChange={(e) => setConfig({ ...config, slug: e.target.value })} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Numero piani</span>
                <input type="number" min={1} max={20} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={config.floors} onChange={(e) => setConfig({ ...config, floors: Math.max(1, Number(e.target.value) || 1) })} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Camere per piano</span>
                <input type="number" min={1} max={50} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={config.roomsPerFloor} onChange={(e) => setConfig({ ...config, roomsPerFloor: Math.max(1, Number(e.target.value) || 1) })} />
              </label>
            </div>
          </section>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <button onClick={() => setStatusFilter("nuova")} className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${statusFilter === "nuova" ? "border-rose-400 bg-rose-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
            <div><p className="text-xs font-medium uppercase tracking-wide text-rose-700">Nuove</p><p className="mt-1 text-3xl font-bold text-slate-900">{counts.nuova}</p></div>
            <Bell className="text-rose-500" size={26} />
          </button>
          <button onClick={() => setStatusFilter("in_lavorazione")} className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${statusFilter === "in_lavorazione" ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
            <div><p className="text-xs font-medium uppercase tracking-wide text-amber-700">In lavorazione</p><p className="mt-1 text-3xl font-bold text-slate-900">{counts.in_lavorazione}</p></div>
            <Wrench className="text-amber-500" size={26} />
          </button>
          <button onClick={() => setStatusFilter("completata")} className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${statusFilter === "completata" ? "border-emerald-400 bg-emerald-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
            <div><p className="text-xs font-medium uppercase tracking-wide text-emerald-700">Completate</p><p className="mt-1 text-3xl font-bold text-slate-900">{counts.completata}</p></div>
            <CheckCircle2 className="text-emerald-500" size={26} />
          </button>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Mappa camere</h2>
              {roomFilter && (
                <button onClick={() => setRoomFilter("")} className="text-xs font-medium text-teal-700 hover:underline">
                  Mostra tutte ({rooms.length})
                </button>
              )}
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Clicca una camera per filtrare. Rosso = nuova, giallo = in lavorazione, bianco = libera.
            </p>
            <div className="space-y-4">
              {Array.from({ length: config.floors }, (_, i) => i + 1).map((floor) => {
                const floorRooms = rooms.filter((r) => Math.floor(Number(r) / 100) === floor);
                return (
                  <div key={floor}>
                    <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Piano {floor}
                    </div>
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                      {floorRooms.map((room) => {
                        const state = activeByRoom[room];
                        const isSelected = roomFilter === room;
                        let cls = "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100";
                        if (state === "nuova") cls = "border-rose-400 bg-rose-100 text-rose-900 font-semibold";
                        else if (state === "in_lavorazione") cls = "border-amber-400 bg-amber-100 text-amber-900 font-semibold";
                        return (
                          <button
                            key={room}
                            onClick={() => setRoomFilter((prev) => (prev === room ? "" : room))}
                            className={`rounded-xl border px-2 py-2.5 text-center text-sm transition ${cls} ${isSelected ? "ring-2 ring-teal-600 ring-offset-1" : ""}`}
                          >
                            {room}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Richieste {roomFilter ? `— Camera ${roomFilter}` : "in arrivo"}</h2>
              <div className="flex items-center gap-2">
                <Filter size={14} className="text-slate-400" />
                <select className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as RequestStatus | "tutte")}>
                  <option value="tutte">Tutti gli stati</option>
                  <option value="nuova">Solo nuove</option>
                  <option value="in_lavorazione">In lavorazione</option>
                  <option value="completata">Completate</option>
                </select>
              </div>
            </div>

            {filteredRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
                Nessuna richiesta per questo filtro.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredRequests.map((req) => (
                  <article key={req.id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">Cam. {req.room}</span>
                        <span className="text-sm font-semibold text-slate-900">{req.category}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${req.status === "nuova" ? "bg-rose-100 text-rose-800" : req.status === "in_lavorazione" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                          {req.status === "nuova" ? "Nuova" : req.status === "in_lavorazione" ? "In lavorazione" : "Completata"}
                        </span>
                      </div>
                      {req.details && <p className="text-xs text-slate-600">{req.details}</p>}
                      <p suppressHydrationWarning className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock size={12} /> {formatTime(req.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {req.status === "nuova" && (
                        <button onClick={() => updateStatus(req.id, "in_lavorazione")} className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-600">
                          Prendi in carico
                        </button>
                      )}
                      {req.status !== "completata" && (
                        <button onClick={() => updateStatus(req.id, "completata")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">
                          Completata
                        </button>
                      )}
                      {req.status === "completata" && (
                        <button onClick={() => updateStatus(req.id, "nuova")} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
                          Riapri
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {showSimModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={addSimulatedRequest} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Simula richiesta ospite</h3>
              <button type="button" onClick={() => setShowSimModal(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Camera</span>
              <select className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={simRoom} onChange={(e) => setSimRoom(e.target.value)}>
                {rooms.map((r) => <option key={r} value={r}>Camera {r}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Categoria</span>
              <select className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={simCategory} onChange={(e) => setSimCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Note (facoltative)</span>
              <textarea rows={3} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Es. Serve assistenza verso le 18:00…" value={simDetails} onChange={(e) => setSimDetails(e.target.value)} />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowSimModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Annulla</button>
              <button type="submit" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800">Invia al pannello</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
