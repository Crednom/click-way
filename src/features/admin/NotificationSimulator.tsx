// Tela de admin "Notificações" (seção 2.1 do spec: "criar notificações
// personalizadas de atraso, cancelamento, embarque iniciado, embarque
// encerrado, troca de plataforma... conseguir simular essas notificações").
//
// "Simular" aqui = salvar a notificação (fica disponível pro passageiro ver
// — seção 4 do spec original: o passageiro escuta mudanças no localStorage
// de outra aba do mesmo navegador, mecanismo que já existe desde a Fase 1).
// Não muda dados da viagem em si (ex: trocar a plataforma de verdade se faz
// em Viagens, Fase 10) — esta tela só avisa o passageiro sobre algo que já
// aconteceu ou está acontecendo.

import { useEffect, useState } from 'react';
import AppHeader from '../../shared/components/AppHeader';
import { getTrips, getNotifications, saveNotification } from '../../shared/lib/storage';
import { generateId } from '../../shared/lib/id';
import {
  NOTIFICATION_TYPE_META,
  NOTIFICATION_TYPES,
  NOTIFICATION_SEVERITIES,
  NOTIFICATION_SEVERITY_LABEL,
} from '../../shared/lib/notificationTypes';
import type { AppNotification, NotificationSeverity, NotificationType, Trip } from '../../shared/types';

const SEVERITY_COLOR: Record<NotificationSeverity, string> = {
  informacao: 'var(--color-severity-informacao)',
  atencao: 'var(--color-severity-atencao)',
  urgente: 'var(--color-severity-urgente)',
};

function NotificationSimulator() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [history, setHistory] = useState<AppNotification[]>([]);

  const [tripId, setTripId] = useState<string>('');
  const [type, setType] = useState<NotificationType>('atraso');
  const [severity, setSeverity] = useState<NotificationSeverity>(NOTIFICATION_TYPE_META.atraso.defaultSeverity);
  const [message, setMessage] = useState(NOTIFICATION_TYPE_META.atraso.defaultMessage);

  useEffect(() => {
    setTrips(getTrips());
    setHistory([...getNotifications()].reverse());
  }, []);

  function handleTypeChange(nextType: NotificationType) {
    setType(nextType);
    const meta = NOTIFICATION_TYPE_META[nextType];
    setSeverity(meta.defaultSeverity);
    setMessage(meta.defaultMessage);
  }

  function handleSimulate(event: React.FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;

    const notification: AppNotification = {
      id: generateId(),
      type,
      severity,
      message: message.trim(),
      tripId: tripId || undefined,
      createdAt: Date.now(),
      read: false,
    };
    saveNotification(notification);
    setHistory((current) => [notification, ...current]);
  }

  function tripLabel(trip: Trip): string {
    return `${trip.company} — ${trip.destination} (${trip.time})`;
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppHeader title="Notificações" accentColor="var(--color-admin)" />
      <main
        style={{
          flex: 1,
          padding: '16px',
          maxWidth: '640px',
          margin: '0 auto',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        <p style={{ color: 'var(--color-muted)', fontSize: '0.85rem', margin: 0 }}>
          "Simular" salva a notificação — ela aparece como toast pro passageiro (numa aba/dispositivo
          diferente) quase em tempo real, se a viagem escolhida for a viagem ativa dele, ou pra
          qualquer passageiro se você deixar "Geral" sem viagem específica.
        </p>

        <form
          onSubmit={handleSimulate}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            border: '1px solid var(--color-border)',
            borderRadius: '12px',
            padding: '16px',
            background: 'var(--color-surface)',
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem' }}>
            Viagem (opcional — deixe em branco para notificação geral)
            <select
              value={tripId}
              onChange={(event) => setTripId(event.target.value)}
              style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--color-border)', fontSize: '0.9rem', background: 'var(--color-surface)' }}
            >
              <option value="">Geral (todos os passageiros)</option>
              {trips.map((trip) => (
                <option key={trip.id} value={trip.id}>
                  {tripLabel(trip)}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem' }}>
            Tipo
            <select
              value={type}
              onChange={(event) => handleTypeChange(event.target.value as NotificationType)}
              style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--color-border)', fontSize: '0.9rem', background: 'var(--color-surface)' }}
            >
              {NOTIFICATION_TYPES.map((value) => (
                <option key={value} value={value}>
                  {NOTIFICATION_TYPE_META[value].label}
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '0.9rem' }}>Severidade</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              {NOTIFICATION_SEVERITIES.map((value) => {
                const selected = value === severity;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setSeverity(value)}
                    style={{
                      flex: 1,
                      padding: '8px',
                      borderRadius: '8px',
                      border: selected ? `2px solid ${SEVERITY_COLOR[value]}` : '1px solid var(--color-border)',
                      background: selected ? `${SEVERITY_COLOR[value]}1a` : 'var(--color-surface)',
                      color: selected ? SEVERITY_COLOR[value] : 'var(--color-text)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    {NOTIFICATION_SEVERITY_LABEL[value]}
                  </button>
                );
              })}
            </div>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem' }}>
            Mensagem
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={2}
              style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--color-border)', fontSize: '0.9rem', fontFamily: 'inherit', resize: 'vertical' }}
            />
          </label>

          <button
            type="submit"
            disabled={!message.trim()}
            style={{
              background: 'var(--color-admin)',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '12px',
              fontWeight: 600,
              opacity: message.trim() ? 1 : 0.5,
            }}
          >
            Simular notificação
          </button>
        </form>

        <div>
          <h2 style={{ fontSize: '0.95rem', margin: '0 0 10px' }}>Histórico</h2>
          {history.length === 0 && (
            <p style={{ color: 'var(--color-muted)', fontSize: '0.85rem' }}>Nenhuma notificação simulada ainda.</p>
          )}
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {history.map((notification) => {
              const trip = trips.find((item) => item.id === notification.tripId);
              return (
                <li
                  key={notification.id}
                  style={{
                    border: '1px solid var(--color-border)',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <strong style={{ fontSize: '0.85rem' }}>{NOTIFICATION_TYPE_META[notification.type].label}</strong>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        color: SEVERITY_COLOR[notification.severity],
                        background: `${SEVERITY_COLOR[notification.severity]}1a`,
                        padding: '2px 10px',
                        borderRadius: '999px',
                      }}
                    >
                      {NOTIFICATION_SEVERITY_LABEL[notification.severity]}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.85rem' }}>{notification.message}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>
                    {trip ? tripLabel(trip) : 'Geral'} · {notification.read ? 'vista' : 'não vista ainda'}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </main>
    </div>
  );
}

export default NotificationSimulator;
