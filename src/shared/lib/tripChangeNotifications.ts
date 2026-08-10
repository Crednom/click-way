// Notificações automáticas de mudança de viagem (pedido do usuário, em cima
// da Fase 11: além da simulação manual, o sistema deve avisar sozinho
// sempre que o admin editar destino, horário, plataforma ou status de uma
// viagem — com uma frase específica dizendo o que mudou, não uma mensagem
// genérica). Comparação campo a campo entre a viagem antes e depois da
// edição; cada campo alterado vira (no máximo) uma notificação.
//
// Lógica pura, sem tela — chamada por TripManager.tsx (Fase 10) logo depois
// de salvar a edição.

import { generateId } from './id';
import { NOTIFICATION_TYPE_META } from './notificationTypes';
import type { TripFormValues } from '../../features/admin/TripFormModal';
import type { AppNotification, NotificationType, Poi, Trip } from '../types';

/** Status que geram notificação automática, e o tipo de notificação correspondente. `no_horario` fica de fora de propósito — não existe um tipo de notificação pra "voltou ao normal", e não pareceu valer a pena criar um só pra isso. */
const STATUS_NOTIFICATION_TYPE: Partial<Record<Trip['status'], NotificationType>> = {
  atrasado: 'atraso',
  cancelado: 'cancelamento',
  embarque_iniciado: 'embarque_iniciado',
  embarque_encerrado: 'embarque_encerrado',
};

function baseNotification(
  tripId: string,
  type: NotificationType,
  message: string,
  now: number,
): AppNotification {
  const meta = NOTIFICATION_TYPE_META[type];
  return {
    id: generateId(),
    type,
    severity: meta.defaultSeverity,
    message,
    tripId,
    createdAt: now,
    read: false,
  };
}

/**
 * Compara a viagem antes (`oldTrip`) e depois (`newValues`) da edição e
 * retorna uma notificação pra cada campo relevante que mudou. Pode retornar
 * mais de uma (ex: admin troca horário E plataforma na mesma edição) ou
 * nenhuma (nada relevante mudou).
 */
export function buildTripChangeNotifications(
  oldTrip: Trip,
  newValues: TripFormValues,
  platformPois: Poi[],
): AppNotification[] {
  const now = Date.now();
  const notifications: AppNotification[] = [];

  if (oldTrip.time !== newValues.time) {
    notifications.push(
      baseNotification(
        oldTrip.id,
        'horario_alterado',
        `O horário da sua viagem foi alterado para ${newValues.time}.`,
        now,
      ),
    );
  }

  if (oldTrip.destination !== newValues.destination) {
    notifications.push(
      baseNotification(
        oldTrip.id,
        'destino_alterado',
        `O destino da sua viagem foi alterado para ${newValues.destination}.`,
        now,
      ),
    );
  }

  if (oldTrip.platformId !== newValues.platformId) {
    const platformName = platformPois.find((poi) => poi.id === newValues.platformId)?.name ?? 'uma nova plataforma';
    notifications.push(
      baseNotification(
        oldTrip.id,
        'troca_plataforma',
        `A plataforma da sua viagem foi alterada para ${platformName}.`,
        now,
      ),
    );
  }

  if (oldTrip.status !== newValues.status) {
    const type = STATUS_NOTIFICATION_TYPE[newValues.status];
    if (type) {
      notifications.push(baseNotification(oldTrip.id, type, NOTIFICATION_TYPE_META[type].defaultMessage, now));
    }
  }

  return notifications;
}
