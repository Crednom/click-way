// Metadados de tipo de notificação (seção 2.1 do spec). Mensagem e
// severidade aqui são só sugestões pré-preenchidas no formulário do admin —
// ele pode editar antes de simular.

import type { NotificationSeverity, NotificationType } from '../types';

export interface NotificationTypeMeta {
  label: string;
  defaultMessage: string;
  defaultSeverity: NotificationSeverity;
}

export const NOTIFICATION_TYPE_META: Record<NotificationType, NotificationTypeMeta> = {
  atraso: {
    label: 'Atraso',
    defaultMessage: 'Sua viagem está atrasada.',
    defaultSeverity: 'atencao',
  },
  cancelamento: {
    label: 'Cancelamento',
    defaultMessage: 'Sua viagem foi cancelada.',
    defaultSeverity: 'urgente',
  },
  embarque_iniciado: {
    label: 'Embarque iniciado',
    defaultMessage: 'O embarque da sua viagem foi iniciado.',
    defaultSeverity: 'informacao',
  },
  embarque_encerrado: {
    label: 'Embarque encerrado',
    defaultMessage: 'O embarque da sua viagem foi encerrado.',
    defaultSeverity: 'atencao',
  },
  troca_plataforma: {
    label: 'Troca de plataforma',
    defaultMessage: 'A plataforma da sua viagem foi alterada.',
    defaultSeverity: 'atencao',
  },
  horario_alterado: {
    label: 'Horário alterado',
    defaultMessage: 'O horário da sua viagem foi alterado.',
    defaultSeverity: 'atencao',
  },
  destino_alterado: {
    label: 'Destino alterado',
    defaultMessage: 'O destino da sua viagem foi alterado.',
    defaultSeverity: 'urgente',
  },
};

export const NOTIFICATION_TYPES: NotificationType[] = Object.keys(
  NOTIFICATION_TYPE_META,
) as NotificationType[];

export const NOTIFICATION_SEVERITIES: NotificationSeverity[] = ['informacao', 'atencao', 'urgente'];

export const NOTIFICATION_SEVERITY_LABEL: Record<NotificationSeverity, string> = {
  informacao: 'Informação',
  atencao: 'Atenção',
  urgente: 'Urgente',
};
