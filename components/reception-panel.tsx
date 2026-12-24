'use client'

import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import QRCode from 'qrcode'
import { BedDouble, Check, ChevronRight, CircleAlert, ClipboardList, Hotel, LayoutDashboard, LogOut, MessageCircle, Save, Send, Settings2, ShieldCheck, Users, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Section = 'dashboard' | 'messages' | 'assistance' | 'rooms' | 'settings'
type StaffProfile = { hotelId: string; role: string; hotelName: string; city: string; slug: string }

const SETTINGS_FIELDS = [
  ['taxi_number', 'Numero taxi'], ['wifi_name', 'Nome rete Wi-Fi'],
  ['wifi_password', 'Password Wi-Fi'], ['breakfast_hours', 'Orari colazione'], ['meal_hours', 'Orari pranzo e cena'],
  ['checkin_hours', 'Orari check-in'], ['checkout_hours', 'Orari check-out'],
  ['welcome_title', 'Titolo di benvenuto'], ['welcome_subtitle', 'Sottotitolo di benvenuto'],
] as const

function getGenericMessage(error: any) {
  if (error?.status && error.status < 500) return 'Email o password non corretti, oppure account non abilitato alla reception.'
  return 'Si è verificato un errore imprevisto. Riprova più tardi.'
}

export function ReceptionPanel() {
  const supabase = useMemo(() => createClient(), [])
  const [user, setUser] = useState<any>(null)
  const [section, setSection] = useState<Section>('dashboard')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [activeConversation, setActiveConversation] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [roomNumber, setRoomNumber] = useState('')
  const [hotelQr, setHotelQr] = useState('')
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({})
  const [pageForm, setPageForm] = useState<Record<string, string>>({ inside: '', outside: '' })

  const { data: staff, mutate: refreshStaff, isLoading: staffLoading } = useSWR<StaffProfile | null>(user ? ['reception-staff', user.id] : null, async () => {
    const { data, error } = await supabase.from('hotel_staff').select('hotel_id,role,hotels(name,city,slug)').eq('user_id', user.id).maybeSingle()
    if (error) throw error
    const linkedHotel = data?.hotels
    const hotel = Array.isArray(linkedHotel) ? linkedHotel[0] : linkedHotel
    if (!data || !hotel) return null
    return { hotelId: data.hotel_id, role: data.role, hotelName: hotel.name, city: hotel.city, slug: hotel.slug }
  })
  const { data: rooms = [], mutate: refreshRooms } = useSWR(staff ? ['reception-rooms', staff.hotelId] : null, async () => {
    const { data, error } = await supabase.from('rooms').select('id,room_number,is_occupied,room_guests(active,guests(id,first_name,last_name))').eq('hotel_id', staff!.hotelId).order('room_number')
    if (error) throw error
    return data || []
  })
  const { data: requests = [], mutate: refreshRequests } = useSWR(staff ? ['reception-requests', staff.hotelId] : null, async () => {
    const { data, error } = await supabase.from('assistance_requests').select('id,room_id,guest_id,category,details,status,created_at,rooms(room_number),guests(first_name,last_name)').order('created_at', { ascending: false }).limit(200)
    if (error) throw error
    return data || []
  })
  const { data: conversations = [], mutate: refreshConversations } = useSWR(staff ? ['reception-conversations', staff.hotelId] : null, async () => {
    const { data, error } = await supabase.from('conversations').select('id,room_id,updated_at,rooms(room_number,room_guests(guests(id,user_id,first_name,last_name)))').order('updated_at', { ascending: false })
    if (error) throw error
    return data || []
  })
  const { data: unreadMessages = [], mutate: refreshUnread } = useSWR(staff && conversations.length ? ['reception-unread', staff.hotelId, conversations.length] : null, async () => {
    const ids = conversations.map((conversation: any) => conversation.id)
    const { data, error } = await supabase.from('messages').select('id,sender_id,read_at,conversation_id').in('conversation_id', ids).limit(500)
    if (error) throw error
    return (data || []).filter((message: any) => message.sender_id !== user?.id && !message.read_at)
  })
  const { data: hotelPages = [], mutate: refreshHotelPages } = useSWR(staff ? ['reception-pages', staff.hotelId] : null, async () => {
    const { data, error } = await supabase.from('hotel_pages').select('id,page_key,title,body,sort_order').eq('hotel_id', staff!.hotelId).order('sort_order')
    if (error) throw error
    return data || []
  })
  const { data: hotelSettings, mutate: refreshSettings } = useSWR<Record<string, string>>(staff ? ['reception-settings', staff.hotelId] : null, async () => {
    const { data, error } = await supabase.from('hotel_settings').select('taxi_number,wifi_name,wifi_password,breakfast_hours,meal_hours,checkin_hours,checkout_hours,welcome_title,welcome_subtitle').eq('hotel_id', staff!.hotelId).maybeSingle()
    if (error) throw error
    return data || {}
  })
  const { data: chatMessages = [], mutate: refreshChat } = useSWR(activeConversation ? ['reception-messages', activeConversation] : null, async () => {
    const { data, error } = await supabase.from('messages').select('id,sender_id,body,created_at,read_at').eq('conversation_id', activeConversation).order('created_at', { ascending: true }).limit(200)
    if (error) throw error
    return data || []
  })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => listener.subscription.unsubscribe()
  }, [supabase])
  useEffect(() => {
    if (!activeConversation) return
    const channel = supabase.channel(`reception-${activeConversation}`).on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConversation}` }, () => { void refreshChat(); void refreshConversations() }).subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [supabase, activeConversation, refreshChat, refreshConversations])
  useEffect(() => {
    if (!hotelSettings) return
    setSettingsForm(Object.fromEntries(SETTINGS_FIELDS.map(([key]) => [key, hotelSettings[key] ?? ''])))
  }, [hotelSettings])
  useEffect(() => {
    if (!hotelPages) return
    setPageForm({
      inside: hotelPages.find((page: any) => page.page_key === 'inside')?.body ?? '',
      outside: hotelPages.find((page: any) => page.page_key === 'outside')?.body ?? '',
    })
  }, [hotelPages])
  useEffect(() => {
    if (!staff) return
    const channel = supabase.channel(`reception-live-${staff.hotelId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => { void refreshUnread(); void refreshConversations(); if (activeConversation) void refreshChat() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assistance_requests' }, () => { void refreshRequests() })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [supabase, staff?.hotelId, refreshUnread, refreshConversations, refreshRequests, refreshChat, activeConversation])
  useEffect(() => {
    if (!staff) return
    let cancelled = false
    const hotelUrl = new URL('/', window.location.origin).toString()
    void QRCode.toDataURL(hotelUrl, { width: 320, margin: 2, color: { dark: '#0d355b', light: '#fffaf0' } })
      .then((image) => { if (!cancelled) setHotelQr(image) })
      .catch(() => {
        if (!cancelled) setNotice({ text: 'Non è stato possibile generare il QR dell’hotel.', error: true })
      })
    return () => { cancelled = true }
  }, [staff])

  const login = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setNotice(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setNotice({ text: getGenericMessage(error), error: true })
  }
  const logout = async () => { await supabase.auth.signOut(); setUser(null); setNotice(null) }
  const unreadCount = unreadMessages.length
  const occupiedCount = rooms.filter((room: any) => room.is_occupied).length
  const guestCount = rooms.reduce((sum: number, room: any) => sum + (room.room_guests?.length || 0), 0)

  const createRoom = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!staff || !roomNumber.trim()) return
    setBusy(true); setNotice(null)
    const number = roomNumber.trim()
    const { error } = await supabase.from('rooms').insert({ hotel_id: staff.hotelId, room_number: number, is_occupied: false })
    if (error) { setBusy(false); setNotice({ text: error.code === '23505' ? 'Esiste già una camera con questo numero.' : 'Non è stato possibile creare la camera. Verifica i permessi della reception.', error: true }); return }
    setRoomNumber(''); setBusy(false); await refreshRooms()
    setNotice({ text: `Camera ${number} creata.` })
  }
  const checkInRoom = async (roomId: string) => {
    setBusy(true)
    const { error } = await supabase.rpc('check_in_room', { target_room_id: roomId })
    setBusy(false)
    if (error) { setNotice({ text: 'Non è stato possibile attivare la camera.', error: true }); return }
    await refreshRooms()
    setNotice({ text: 'Check-in completato.' })
  }
  const checkoutRoom = async (roomId: string) => {
    setBusy(true)
    const { error } = await supabase.rpc('check_out_room', { target_room_id: roomId })
    setBusy(false)
    if (error) { setNotice({ text: 'Non è stato possibile chiudere il soggiorno della camera.', error: true }); return }
    await refreshRooms(); await refreshRequests(); await refreshConversations()
    setNotice({ text: 'Check-out completato.' })
  }
  const removeGuest = async (guestId: string, roomId: string) => {
    setBusy(true)
    const { error } = await supabase.rpc('remove_guest_from_room', { target_guest_id: guestId, target_room_id: roomId })
    setBusy(false)
    if (error) { setNotice({ text: 'Non è stato possibile rimuovere l’ospite.', error: true }); return }
    await refreshRooms(); await refreshRequests(); await refreshConversations()
    setNotice({ text: 'Ospite rimosso dalla camera.' })
  }
  const updateRequest = async (id: string, status: string) => {
    const { error } = await supabase.from('assistance_requests').update({ status }).eq('id', id)
    if (error) setNotice({ text: 'Non è stato possibile aggiornare la richiesta.', error: true })
    else await refreshRequests()
  }
  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!staff) return
    setBusy(true); setNotice(null)
    const { error } = await supabase.from('hotel_settings').update({ ...settingsForm, updated_at: new Date().toISOString() }).eq('hotel_id', staff.hotelId)
    setBusy(false)
    if (error) setNotice({ text: 'Impossibile salvare le impostazioni. Verifica che il tuo account abbia l’accesso amministrativo.', error: true })
    else { await refreshSettings(); setNotice({ text: 'Impostazioni aggiornate.' }) }
  }
  const savePage = async (pageKey: 'inside' | 'outside', title: string) => {
    if (!staff) return
    setBusy(true); setNotice(null)
    const sortOrder = pageKey === 'inside' ? 1 : 2
    const { error } = await supabase.from('hotel_pages').upsert({ hotel_id: staff.hotelId, page_key: pageKey, title, body: pageForm[pageKey].trim(), sort_order: sortOrder }, { onConflict: 'hotel_id,page_key' })
    setBusy(false)
    if (error) setNotice({ text: 'Non è stato possibile salvare il contenuto. Verifica i permessi della reception.', error: true })
    else { await refreshHotelPages(); setNotice({ text: 'Contenuto aggiornato.' }) }
  }
  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user || !activeConversation || !reply.trim()) return
    setBusy(true)
    const { error } = await supabase.from('messages').insert({ conversation_id: activeConversation, sender_id: user.id, body: reply.trim() })
    setBusy(false)
    if (error) { setNotice({ text: 'Il messaggio non è stato inviato.', error: true }); return }
    setReply(''); await refreshChat(); await refreshConversations()
  }
  const markRead = async (conversationId: string) => {
    setActiveConversation(conversationId)
    const { error } = await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('conversation_id', conversationId).is('read_at', null).neq('sender_id', user?.id)
    if (!error) { await refreshChat(); await refreshUnread() }
  }

  if (!user) return <main className="reception-login"><a href="/" className="mb-8 inline-flex items-center gap-3 text-foreground no-underline"><span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground"><Hotel /></span><span><strong className="block font-serif text-xl">Riviera Belvedere</strong><span className="mt-1 block text-xs text-muted-foreground">Area riservata al personale</span></span></a><section className="content-panel"><div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-muted text-primary"><ShieldCheck /></div><p className="hero-kicker text-primary">PANNELLO RECEPTION</p><h1 className="mt-2 font-serif text-3xl">Accesso staff</h1><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Accedi con il tuo account autorizzato della struttura.</p><form className="mt-5" onSubmit={login}><div className="form-field"><label className="form-label" htmlFor="staff-email">Email</label><input id="staff-email" type="email" autoComplete="username" required className="form-control" value={email} onChange={(event) => setEmail(event.target.value)} /></div><div className="form-field"><label className="form-label" htmlFor="staff-password">Password</label><input id="staff-password" type="password" autoComplete="current-password" required className="form-control" value={password} onChange={(event) => setPassword(event.target.value)} /></div><button className="action-button full mt-3" disabled={busy}>{busy ? 'Accesso…' : 'Accedi alla reception'}</button></form>{notice && <p className={`status-note mt-4 ${notice.error ? 'error' : 'success'}`} role="status">{notice.text}</p>}</section><p className="mt-5 text-center text-xs text-muted-foreground">Accesso riservato al personale autorizzato.</p></main>

  if (staffLoading) return <main className="reception-login"><div className="content-panel text-sm text-muted-foreground">Verifica dei permessi in corso…</div></main>
  if (!staff) return <main className="reception-login"><section className="content-panel"><div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-muted text-primary"><CircleAlert /></div><p className="hero-kicker text-primary">ACCESSO NON ABILITATO</p><h1 className="mt-2 font-serif text-3xl">Profilo reception non trovato</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">L’account ha effettuato l’accesso, ma non è associato al personale dell’hotel. Chiedi all’amministratore della struttura di abilitarlo.</p><button className="action-button secondary mt-5" onClick={() => void logout()}><LogOut size={16} /> Esci</button></section></main>

  const conversationTitle = (conversation: any) => {
    const roomRelation = conversation.rooms
    const room = Array.isArray(roomRelation) ? roomRelation[0] : roomRelation
    const memberRelation = room?.room_guests?.[0]?.guests
    const guest = Array.isArray(memberRelation) ? memberRelation[0] : memberRelation
    const guestName = [guest?.first_name, guest?.last_name].filter(Boolean).join(' ')
    return guestName ? `Camera ${room.room_number} · ${guestName}` : `Camera ${room?.room_number || '—'}`
  }
  const activeConversationRecord = conversations.find((conversation: any) => conversation.id === activeConversation)
  const activeRoomRelation = activeConversationRecord?.rooms
  const activeRoom = Array.isArray(activeRoomRelation) ? activeRoomRelation[0] : activeRoomRelation
  const activeGuests = (activeRoom?.room_guests || []).flatMap((link: any) => {
    const guest = Array.isArray(link.guests) ? link.guests[0] : link.guests
    return guest ? [guest] : []
  })
  const pageTitle: Record<Section, string> = { dashboard: 'Dashboard', messages: 'Messaggi', assistance: 'Richieste di assistenza', rooms: 'Camere e ospiti', settings: 'Impostazioni hotel' }

  return <div className="reception-shell">
    <aside className="reception-sidebar"><a href="/" className="flex items-center gap-3 text-inherit no-underline"><span className="grid size-11 place-items-center rounded-2xl bg-card/15"><Hotel /></span><span><strong className="block font-serif text-lg">Riviera Belvedere</strong><span className="text-[11px] text-primary-foreground/75">Ricevimento · {staff.city}</span></span></a><nav className="reception-nav" aria-label="Menu reception">
      <NavButton icon={<LayoutDashboard />} label="Dashboard" active={section === 'dashboard'} onClick={() => setSection('dashboard')} />
      <NavButton icon={<MessageCircle />} label="Messaggi" count={unreadCount} active={section === 'messages'} onClick={() => setSection('messages')} />
      <NavButton icon={<ClipboardList />} label="Assistenza" count={requests.filter((item: any) => item.status === 'Nuova').length} active={section === 'assistance'} onClick={() => setSection('assistance')} />
      <NavButton icon={<BedDouble />} label="Camere" active={section === 'rooms'} onClick={() => setSection('rooms')} />
      <NavButton icon={<Settings2 />} label="Hotel" active={section === 'settings'} onClick={() => setSection('settings')} />
    </nav><div className="mt-auto rounded-2xl bg-card/10 p-3 text-xs"><p className="font-semibold">{user.email}</p><p className="mt-1 text-primary-foreground/75">{staff.role === 'admin' ? 'Amministratore' : 'Reception'}</p><button className="mt-3 flex items-center gap-2 text-primary-foreground/90" onClick={() => void logout()}><LogOut size={15} /> Esci</button></div></aside>
    <main className="reception-main"><header className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><p className="hero-kicker text-primary">{staff.hotelName.toUpperCase()}</p><h1 className="mt-2 font-serif text-3xl">{pageTitle[section]}</h1></div><div className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs"><span className="size-2 rounded-full bg-secondary" /> Sistema collegato</div></header>
      {notice && <div className={`status-note mb-5 ${notice.error ? 'error' : 'success'}`} role="status">{notice.text}</div>}
      {section === 'dashboard' && <><div className="stat-grid"><StatCard label="Camere occupate" value={`${occupiedCount} / ${rooms.length}`} icon={<BedDouble />} /><StatCard label="Ospiti presenti" value={String(guestCount)} icon={<Users />} /><StatCard label="Richieste nuove" value={String(requests.filter((item: any) => item.status === 'Nuova').length)} icon={<ClipboardList />} /><StatCard label="Messaggi non letti" value={String(unreadCount)} icon={<MessageCircle />} /></div><div className="reception-grid"><section className="content-panel"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-serif text-xl">Ultime richieste</h2><p className="mt-1 text-xs text-muted-foreground">Assistenza ospiti</p></div><button onClick={() => setSection('assistance')} className="text-xs font-semibold text-primary">Vedi tutte <ChevronRight className="inline" size={15} /></button></div><RequestTable rows={requests.slice(0, 6)} onUpdate={updateRequest} /></section><section className="content-panel"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-serif text-xl">Conversazioni recenti</h2><p className="mt-1 text-xs text-muted-foreground">Chat delle camere</p></div><button onClick={() => setSection('messages')} className="text-xs font-semibold text-primary">Apri chat <ChevronRight className="inline" size={15} /></button></div><div className="flex flex-col gap-2">{conversations.slice(0, 6).map((conversation: any) => <button key={conversation.id} onClick={() => { setActiveConversation(conversation.id); setSection('messages') }} className="flex items-center justify-between rounded-xl bg-background p-3 text-left"><span><strong className="block text-sm">{conversationTitle(conversation)}</strong><span className="mt-1 block text-[10px] text-muted-foreground">Apri conversazione</span></span><ChevronRight size={16} /></button>)}{conversations.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nessuna conversazione attiva.</p>}</div></section></div></>}
      {section === 'messages' && <div className="reception-grid"><section className="content-panel"><div className="mb-4"><h2 className="font-serif text-xl">Conversazioni</h2><p className="mt-1 text-xs text-muted-foreground">Chat associate alle camere occupate.</p></div><div className="flex flex-col gap-2">{conversations.map((conversation: any) => { const unreadForRoom = unreadMessages.filter((item: any) => item.conversation_id === conversation.id).length; return <button key={conversation.id} onClick={() => void markRead(conversation.id)} className={`flex items-center justify-between gap-3 rounded-xl p-3 text-left ${activeConversation === conversation.id ? 'bg-muted' : 'bg-background'}`}><span className="min-w-0"><strong className="block truncate text-sm">{conversationTitle(conversation)}</strong><span className="mt-1 block text-[10px] text-muted-foreground">{unreadForRoom ? `${unreadForRoom} messaggi non letti` : 'Apri conversazione'}</span></span>{unreadForRoom > 0 && <span className="rounded-full bg-accent px-2 py-1 text-[10px] text-accent-foreground">{unreadForRoom}</span>}</button>})}{conversations.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nessuna conversazione ancora attiva.</p>}</div></section><section className="content-panel">{!activeConversation ? <div className="grid min-h-64 place-items-center text-center"><div><MessageCircle className="mx-auto mb-3 text-primary" size={28} /><p className="text-sm text-muted-foreground">Seleziona una conversazione per leggere e rispondere.</p></div></div> : <><div className="mb-4 flex items-center gap-3"><span className="quick-icon teal"><MessageCircle /></span><div><strong className="text-sm">{activeConversationRecord ? conversationTitle(activeConversationRecord) : 'Conversazione'}</strong><p className="mt-1 text-xs text-muted-foreground">Reception · risposta in tempo reale</p></div></div><div className="chat-box" aria-live="polite">{chatMessages.length === 0 ? <p className="m-auto text-center text-sm text-muted-foreground">La conversazione è vuota. Invia il primo messaggio.</p> : chatMessages.map((item: any) => { const mine = item.sender_id === user.id; const senderName = mine ? 'Reception' : activeGuests.find((guest: any) => guest.user_id === item.sender_id)?.first_name || 'Ospite'; return <div key={item.id} className={`chat-message ${mine ? 'mine' : ''}`}><p>{item.body}</p><small>{senderName} · {new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' }).format(new Date(item.created_at))}</small></div>})}</div><form className="mt-3 flex gap-2" onSubmit={sendReply}><label className="sr-only" htmlFor="reception-reply">Rispondi all’ospite</label><input id="reception-reply" className="form-control" maxLength={4000} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Scrivi una risposta…" /><button className="action-button shrink-0 px-4" disabled={!reply.trim() || busy} aria-label="Invia risposta"><Send size={16} /></button></form></>}</section></div>}
      {section === 'assistance' && <section className="content-panel"><div className="mb-4"><h2 className="font-serif text-xl">Tutte le richieste</h2><p className="mt-1 text-xs text-muted-foreground">Aggiorna lo stato per mantenere gli ospiti informati.</p></div><RequestTable rows={requests} onUpdate={updateRequest} /></section>}
      {section === 'rooms' && <div className="reception-grid"><section className="content-panel"><h2 className="font-serif text-xl">Camere e ospiti</h2><p className="mb-4 mt-1 text-xs text-muted-foreground">Stato occupazione e nominativi associati.</p><div className="table-wrap"><table className="data-table"><thead><tr><th>Camera</th><th>Ospiti</th><th>Stato</th><th>Azioni</th></tr></thead><tbody>{rooms.map((room: any) => { const guests = (room.room_guests || []).filter((link: any) => link.active).map((link: any) => link.guests).filter(Boolean); return <tr key={room.id}><td><strong>{room.room_number}</strong></td><td>{guests.length ? <div className="flex flex-col gap-2">{guests.map((guest: any) => { const name = [guest.first_name, guest.last_name].filter(Boolean).join(' '); return <div key={guest.id} className="flex items-center justify-between gap-2"><span>{name || 'Ospite'}</span><button className="text-[11px] font-semibold text-destructive" type="button" disabled={busy} onClick={() => void removeGuest(guest.id, room.id)}>Rimuovi</button></div> })}</div> : '—'}</td><td><span className="rounded-full bg-muted px-2.5 py-1 text-[11px]">{room.is_occupied ? 'Occupata' : 'Libera'}</span></td><td>{room.is_occupied ? <button className="action-button secondary py-2 text-[11px]" type="button" disabled={busy} onClick={() => void checkoutRoom(room.id)}>Check-out</button> : <button className="action-button secondary py-2 text-[11px]" type="button" disabled={busy} onClick={() => void checkInRoom(room.id)}>Check-in</button>}</td></tr>})}</tbody></table>{rooms.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Crea la prima camera per iniziare.</p>}</div></section><section className="content-panel"><h2 className="font-serif text-xl">Aggiungi una camera</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Crea una camera e attivala dalla reception quando arriva l’ospite.</p><form className="mt-4" onSubmit={createRoom}><div className="form-field"><label className="form-label" htmlFor="new-room">Numero camera</label><input id="new-room" className="form-control" required maxLength={20} value={roomNumber} onChange={(event) => setRoomNumber(event.target.value)} placeholder="es. 204" /></div><button className="action-button full mt-2" disabled={busy}><BedDouble size={16} /> Crea camera</button></form>{hotelQr && <div className="room-code mt-4"><p className="text-xs font-semibold">QR unico dell’hotel</p><img className="mx-auto mt-3 size-56 rounded-xl bg-white p-2" src={hotelQr} alt="QR unico dell’hotel" /><div className="mt-3 flex flex-wrap justify-center gap-2"><a className="action-button secondary inline-flex" href={hotelQr} download="qr-hotel-riviera-belvedere.png">Scarica QR</a><button className="action-button secondary" type="button" onClick={() => window.print()}>Stampa QR</button></div></div>}</section></div>}
      {section === 'settings' && <div className="flex flex-col gap-4"><section className="content-panel"><div className="mb-5"><h2 className="font-serif text-xl">Dettagli della struttura</h2><p className="mt-1 text-xs text-muted-foreground">Questi dati vengono mostrati nell’esperienza ospite.</p></div><form onSubmit={saveSettings}><div className="grid gap-x-4 md:grid-cols-2">{SETTINGS_FIELDS.map(([key, label]) => <div className="form-field" key={key}><label className="form-label" htmlFor={`setting-${key}`}>{label}</label><input id={`setting-${key}`} className="form-control" maxLength={1000} value={settingsForm[key] ?? ''} onChange={(event) => setSettingsForm((prev) => ({ ...prev, [key]: event.target.value }))} /></div>)}</div><button className="action-button mt-3" disabled={busy}><Save size={16} /> {busy ? 'Salvataggio…' : 'Salva modifiche'}</button></form></section><section className="content-panel"><div className="mb-4"><h2 className="font-serif text-xl">Contenuti delle pagine</h2><p className="mt-1 text-xs text-muted-foreground">Testi aggiuntivi visibili nelle sezioni dei servizi ospite.</p></div><div className="grid gap-4 md:grid-cols-2">{([{ key: 'inside', title: 'DENTRO L’ALBERGO' }, { key: 'outside', title: 'FUORI DALL’ALBERGO' }] as const).map(({ key, title }) => <div key={key}><label className="form-label" htmlFor={`page-${key}`}>{title}</label><textarea id={`page-${key}`} className="form-control min-h-28 resize-y" maxLength={5000} value={pageForm[key]} onChange={(event) => setPageForm((prev) => ({ ...prev, [key]: event.target.value }))} placeholder="Aggiungi informazioni per gli ospiti…" /><button className="action-button secondary mt-2" type="button" disabled={busy} onClick={() => void savePage(key, title)}>Salva contenuto</button></div>)}</div></section></div>}
      <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground"><a className="text-primary" href="/">Vai all’esperienza ospite</a><span>Hotel Riviera Belvedere · Rimini</span></footer>
    </main>
  </div>
}

function NavButton({ icon, label, count = 0, active, onClick }: { icon: React.ReactNode; label: string; count?: number; active: boolean; onClick: () => void }) {
  return <button className={active ? 'active' : ''} onClick={onClick}>{icon}<span>{label}</span>{count > 0 && <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[10px] text-accent-foreground">{count}</span>}</button>
}
function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return <div className="stat-card"><div className="flex items-center justify-between"><span>{label}</span><span className="text-primary">{icon}</span></div><strong>{value}</strong></div>
}
function RequestTable({ rows, onUpdate }: { rows: any[]; onUpdate: (id: string, status: string) => void }) {
  return <div className="table-wrap"><table className="data-table"><thead><tr><th>Richiesta</th><th>Camera</th><th>Ospite</th><th>Data</th><th>Stato</th></tr></thead><tbody>{rows.map((item: any) => <tr key={item.id}><td><strong>{item.category}</strong>{item.details && <span className="mt-1 block max-w-48 text-xs text-muted-foreground">{item.details}</span>}</td><td>{item.rooms?.room_number || '—'}</td><td>{item.guests ? [item.guests.first_name, item.guests.last_name].filter(Boolean).join(' ') : '—'}</td><td>{new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(item.created_at))}</td><td><select className="form-control min-w-36 py-2 text-xs" aria-label={`Stato richiesta ${item.category}`} value={item.status} onChange={(event) => onUpdate(item.id, event.target.value)}><option>Nuova</option><option>In lavorazione</option><option>Completata</option></select></td></tr>)}</tbody></table>{rows.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Non ci sono richieste da mostrare.</p>}</div>
}
