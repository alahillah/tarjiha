import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

export type EventRsvpStatus = Database['public']['Enums']['event_rsvp_status'];
export type EventListItem =
  Database['public']['Functions']['list_mosque_events']['Returns'][number];

export type I18nText = { en?: string; ar?: string; ur?: string };

export async function listMosqueEvents(
  mosqueId: string,
  includePast = false,
): Promise<EventListItem[]> {
  const { data, error } = await supabase.rpc('list_mosque_events', {
    p_mosque: mosqueId,
    p_include_past: includePast,
  });
  if (error) throw error;
  return data ?? [];
}

export async function createEvent(input: {
  mosqueId: string;
  title: I18nText;
  description?: I18nText;
  startAt: string;
  endAt?: string | null;
  location?: string | null;
  coverUrl?: string | null;
  rsvpRequired?: boolean;
  capacity?: number | null;
}) {
  const { data, error } = await supabase.rpc('create_event', {
    p_mosque: input.mosqueId,
    p_title: input.title,
    p_description: input.description ?? {},
    p_start_at: input.startAt,
    p_end_at: input.endAt ?? null,
    p_location: input.location ?? '',
    p_cover_url: input.coverUrl ?? '',
    p_rsvp_required: Boolean(input.rsvpRequired),
    p_capacity: input.capacity ?? null,
  } as never);
  if (error) throw error;
  return data;
}

export async function updateEvent(input: {
  eventId: string;
  title?: I18nText;
  description?: I18nText;
  startAt?: string;
  endAt?: string | null;
  location?: string | null;
  coverUrl?: string | null;
  rsvpRequired?: boolean;
  capacity?: number | null;
}) {
  const { error } = await supabase.rpc('update_event', {
    p_event: input.eventId,
    p_title: input.title ?? null,
    p_description: input.description ?? null,
    p_start_at: input.startAt ?? null,
    p_end_at: input.endAt ?? null,
    p_location: input.location ?? '',
    p_cover_url: input.coverUrl ?? '',
    p_rsvp_required: input.rsvpRequired ?? null,
    p_capacity: input.capacity ?? null,
  } as never);
  if (error) throw error;
}

export async function deleteEvent(eventId: string) {
  const { error } = await supabase.rpc('delete_event', { p_event: eventId });
  if (error) throw error;
}

export async function rsvpEvent(eventId: string, status: EventRsvpStatus) {
  const { error } = await supabase.rpc('rsvp_event', {
    p_event: eventId,
    p_status: status,
  });
  if (error) throw error;
}

export function subscribeToEvents(mosqueId: string, onChange: () => void) {
  const channel = supabase
    // Use a unique channel name per subscription instance so a remount/re-subscribe
    // (e.g. returning to Home after creating a mosque) never calls .on() on an
    // already-subscribed channel — Supabase throws "cannot add postgres_changes
    // callbacks ... after subscribe()" there, which is an unhandled JS exception
    // that hard-crashes the app under the New Architecture. Mirrors subscribeToAnnouncements.
    .channel(`events:${mosqueId}:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'events',
        filter: `mosque_id=eq.${mosqueId}`,
      },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
