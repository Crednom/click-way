// Tela inicial do módulo Passageiro (seção 2.2 do spec: busca, categorias,
// traçado de rota no mapa).
//
// REVISÃO 1 (feedback do usuário): mapa sempre visível (painéis flutuantes
// por cima, estilo Google Maps) + rota calculada com encaixe na aresta mais
// próxima (não no nó). Ver features/routing/calculateRoute.ts.
//
// REVISÃO 2 (feedback do usuário): dois pedidos atendidos aqui.
// 1. Os locais (POIs) agora aparecem SEMPRE no mapa (antes só apareciam
//    depois de escolher um destino pela busca) — igual ao Google Maps
//    mostrando os pontos de interesse no mapa por padrão.
// 2. Tocar diretamente no ícone de um local no mapa já define ele como
//    destino e traça a rota — não precisa passar pela busca.
// Ao entrar em modo "rota" (destino escolhido), os outros POIs somem e só
// origem+destino ficam visíveis, pra não poluir a rota traçada (mesmo
// princípio de anti-poluição já aplicado nos mapas do admin).
//
// REVISÃO 3 (Fase 9 — QR Code): o botão de QR Code (antes só visual) agora
// abre a câmera de verdade (`QrScanner.tsx`). Ao reconhecer um QR Code do
// Click Way, resolve pra um ponto no mapa e preenche `originPoint`
// automaticamente — mesmo mecanismo que já existia pro toque manual no mapa,
// só que automático. O toque manual continua funcionando como alternativa
// (ex: passageiro sem como escanear), como planejado desde a Fase 7. Também
// nesta revisão: tocar no mapa pra indicar "estou aqui" e usar o QR Code
// agora funcionam a qualquer momento (antes só era possível depois de
// escolher um destino) — assim como no fluxo real, o passageiro pode saber
// onde está antes mesmo de decidir pra onde ir.
//
// DECISÃO que continua valendo: categorias de busca = categorias reais dos
// POIs (`getCategories()`), não a taxonomia fixa do documento original. Ver
// PROGRESS.md.

import { useEffect, useMemo, useState } from 'react';
import { FaEllipsis, FaQrcode } from 'react-icons/fa6';
import { toast } from 'react-toastify';
import AppHeader from '../../shared/components/AppHeader';
import MapView, { type MapViewLine, type MapViewMarker } from '../map/MapView';
import SearchBar from './SearchBar';
import SearchResultsList from './SearchResultsList';
import CategoryFilterModal from './CategoryFilterModal';
import QrScanner from '../qrcode/QrScanner';
import TripInfoSheet from './TripInfoSheet';
import TripSelectorModal from './TripSelectorModal';
import {
  getMap,
  getPois,
  getCategories,
  getTrips,
  getActiveTripId,
  setActiveTripId,
  getNotifications,
  markNotificationsRead,
  onExternalStorageChange,
} from '../../shared/lib/storage';
import { calculateRoute, type RouteFailureReason, type RouteResult } from '../routing/calculateRoute';
import { renderPoiIconHtml } from '../../shared/lib/poiIconHtml';
import { Z_INDEX } from '../../shared/lib/zIndex';
import type { Category, MapImage, NotificationSeverity, Point, Poi, Trip } from '../../shared/types';

/** Quantos chips de categoria mostrar direto na tela antes de precisar abrir "Ver todas" (pedido do usuário: não deixar a fileira poluída). */
const MAX_INLINE_CATEGORIES = 4;

const ROUTE_FAILURE_MESSAGES: Record<RouteFailureReason, string> = {
  'sem-caminhos': 'Ainda não há nenhum caminho configurado neste mapa.',
  'muito-longe': 'Este ponto está muito longe de qualquer caminho configurado no mapa.',
  'sem-rota': 'Não foi possível calcular uma rota até este local (o mapa pode ter um trecho desconectado).',
};

// Mapeia a severidade da notificação (seção 2.1 do spec) pro `type` do
// react-toastify, que já vem com uma cor pronta pra cada um (azul/laranja/
// vermelho) — dá praticamente de graça a mesma linguagem visual que os
// tokens --color-severity-* (Fase 2) já usam no resto do app.
const SEVERITY_TOAST_TYPE: Record<NotificationSeverity, 'info' | 'warning' | 'error'> = {
  informacao: 'info',
  atencao: 'warning',
  urgente: 'error',
};

function HomeScreen() {
  const [map, setMap] = useState<MapImage | null>(null);
  const [pois, setPois] = useState<Poi[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [destination, setDestination] = useState<Poi | null>(null);
  const [originPoint, setOriginPoint] = useState<Point | null>(null);

  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [calculatingRoute, setCalculatingRoute] = useState(false);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [tripInfoPlatform, setTripInfoPlatform] = useState<Poi | null>(null);
  const [activeTripId, setActiveTripIdState] = useState<string | null>(null);
  const [tripSelectorOpen, setTripSelectorOpen] = useState(false);
  // Quando o destino foi definido "seguindo" a viagem ativa (botão "Ir para
  // minha plataforma", ou "Traçar rota" na ficha de uma viagem que é a
  // ativa), guarda o id da viagem sendo seguida — usado pra recalcular a
  // rota sozinho se o admin trocar a plataforma dessa viagem depois (ver
  // efeito mais abaixo). `null` = destino atual não está "seguindo" nada.
  const [followingTripId, setFollowingTripId] = useState<string | null>(null);

  // Confere se há notificação nova relevante (sem viagem específica = geral
  // pra qualquer passageiro, ou com tripId igual à viagem ativa) e mostra
  // como toast, colorido pela severidade (seção 2.1/11 do spec). Marca como
  // vista logo em seguida, pra não mostrar de novo na próxima checagem.
  function checkAndShowNotifications() {
    const currentActiveTripId = getActiveTripId();
    const relevant = getNotifications().filter(
      (notification) =>
        !notification.read &&
        (notification.tripId === undefined || notification.tripId === currentActiveTripId),
    );
    relevant.forEach((notification) => {
      toast(notification.message, { type: SEVERITY_TOAST_TYPE[notification.severity], theme: 'colored' });
    });
    // Marca todas de uma vez (uma escrita só) em vez de uma a uma — evita
    // disparar vários eventos de storage em sequência, que podiam fazer
    // outra aba processar isso de forma intercalada.
    markNotificationsRead(relevant.map((notification) => notification.id));
  }

  useEffect(() => {
    getMap()
      .then(setMap)
      .finally(() => setLoading(false));
    setPois(getPois());
    setCategories(getCategories());
    setTrips(getTrips());
    setActiveTripIdState(getActiveTripId());
    checkAndShowNotifications();
  }, []);

  // Se o admin editar uma viagem (ex: trocar a plataforma) numa outra aba do
  // mesmo navegador, reflete aqui automaticamente — sem isso, o passageiro
  // ficaria vendo dados desatualizados até recarregar a página manualmente
  // (requisito: "buscar sempre os dados mais recentes"). Reaproveita o
  // listener criado lá na Fase 1, pensado exatamente pra esse cenário.
  // Também é aqui que notificações simuladas pelo admin chegam até o
  // passageiro (Fase 11) — o evento nativo `storage` dispara só nas OUTRAS
  // abas, nunca na aba que fez a mudança, que é exatamente o que queremos:
  // o admin não recebe a própria notificação.
  useEffect(() => {
    return onExternalStorageChange(() => {
      setTrips(getTrips());
      setActiveTripIdState(getActiveTripId());
      checkAndShowNotifications();
    });
  }, []);

  // Recalcula a rota (assíncrono: calculateRoute lê a escala do mapa) sempre
  // que destino ou localização atual mudam.
  useEffect(() => {
    if (!destination || !originPoint) {
      setRouteResult(null);
      setRouteError(null);
      return;
    }

    let cancelled = false;
    setCalculatingRoute(true);

    calculateRoute(originPoint, destination.position)
      .then((outcome) => {
        if (cancelled) return;
        if (!outcome.ok) {
          setRouteResult(null);
          setRouteError(ROUTE_FAILURE_MESSAGES[outcome.reason]);
          return;
        }
        setRouteError(null);
        setRouteResult(outcome.result);
      })
      .finally(() => {
        if (!cancelled) setCalculatingRoute(false);
      });

    return () => {
      cancelled = true;
    };
  }, [destination, originPoint]);

  function getCategoryMeta(categoryId: string): Category {
    return (
      categories.find((cat) => cat.id === categoryId) ?? {
        id: categoryId,
        label: categoryId,
        color: 'var(--color-muted)',
        isCustom: true,
      }
    );
  }

  const usedCategories = useMemo(() => {
    const usedIds = new Set(pois.map((poi) => poi.category));
    return categories.filter((cat) => usedIds.has(cat.id));
  }, [pois, categories]);

  // Fileira de chips limitada (pedido do usuário: não poluir a tela quando
  // há muitas categorias) — o resto fica atrás do botão "Ver todas". Se a
  // categoria ativa não estiver entre as primeiras, ela é trazida pra
  // fileira mesmo assim, pra sempre dar pra ver/desmarcar o filtro ativo sem
  // precisar abrir o modal de novo.
  const visibleCategories = useMemo(() => {
    const base = usedCategories.slice(0, MAX_INLINE_CATEGORIES);
    if (selectedCategoryId && !base.some((cat) => cat.id === selectedCategoryId)) {
      const selected = usedCategories.find((cat) => cat.id === selectedCategoryId);
      if (selected) return [selected, ...base.slice(0, MAX_INLINE_CATEGORIES - 1)];
    }
    return base;
  }, [usedCategories, selectedCategoryId]);

  const hasMoreCategories = usedCategories.length > MAX_INLINE_CATEGORIES;

  const filteredPois = useMemo(() => {
    return pois.filter((poi) => {
      if (selectedCategoryId && poi.category !== selectedCategoryId) return false;
      if (!query.trim()) return true;
      const q = query.trim().toLowerCase();
      const categoryLabel = (categories.find((cat) => cat.id === poi.category)?.label ?? poi.category).toLowerCase();
      return poi.name.toLowerCase().includes(q) || categoryLabel.includes(q);
    });
  }, [pois, query, selectedCategoryId, categories]);

  const isSearching = query.trim() !== '' || selectedCategoryId !== null;

  // Viagem ativa (adicionado depois da Fase 10). Guarda só o id — os dados
  // da viagem (e da plataforma) são sempre buscados frescos de `trips`/
  // `pois`, então uma edição do admin aparece aqui sem esforço extra.
  const activeTrip = trips.find((trip) => trip.id === activeTripId) ?? null;
  const activePlatformPoi = activeTrip ? pois.find((poi) => poi.id === activeTrip.platformId) ?? null : null;
  const tripInfoTrip = tripInfoPlatform
    ? trips.find((item) => item.platformId === tripInfoPlatform.id) ?? null
    : null;

  function handleSelectActiveTrip(tripId: string) {
    setActiveTripId(tripId);
    setActiveTripIdState(tripId);
    setTripSelectorOpen(false);
  }

  function handleClearActiveTrip() {
    setActiveTripId(null);
    setActiveTripIdState(null);
  }

  function handleGoToMyPlatform() {
    if (activePlatformPoi && activeTripId) {
      selectDestination(activePlatformPoi, { followTripId: activeTripId });
    }
  }

  function selectDestination(poi: Poi, options?: { followTripId?: string }) {
    setDestination(poi);
    setQuery('');
    setSelectedCategoryId(null);
    setFollowingTripId(options?.followTripId ?? null);
  }

  // Se a plataforma da viagem sendo seguida mudar (admin editou a viagem —
  // trocou a plataforma), atualiza o destino sozinho pra apontar pra
  // plataforma nova, recalculando a rota automaticamente (o efeito de
  // cálculo de rota já reage a mudanças em `destination`). Requisito:
  // "recálculo de rota em troca de plataforma".
  useEffect(() => {
    if (!followingTripId || followingTripId !== activeTripId) return;
    if (!activePlatformPoi || !destination) return;
    if (destination.id !== activePlatformPoi.id) {
      setDestination(activePlatformPoi);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlatformPoi, followingTripId, activeTripId]);

  // Ponto de entrada único: se for uma plataforma com viagem cadastrada,
  // mostra a ficha de informações (seção 2.2 do spec) antes de traçar rota;
  // caso contrário, define como destino direto. Usado tanto pelo clique no
  // mapa quanto pela seleção na busca, pra ter o mesmo comportamento nos
  // dois caminhos.
  function handlePoiSelected(poi: Poi) {
    if (poi.category === 'plataforma') {
      const trip = trips.find((item) => item.platformId === poi.id);
      if (trip) {
        setTripInfoPlatform(poi);
        return;
      }
    }
    selectDestination(poi);
  }

  function handleTraceRouteFromTripInfo() {
    if (tripInfoPlatform) {
      const followTripId = tripInfoTrip && tripInfoTrip.id === activeTripId ? activeTripId : undefined;
      selectDestination(tripInfoPlatform, { followTripId });
    }
    setTripInfoPlatform(null);
  }

  function handleBackToSearch() {
    setDestination(null);
    setRouteResult(null);
    setRouteError(null);
    setFollowingTripId(null);
  }

  function handleMapClick(point: Point) {
    setOriginPoint(point);
  }

  function handleLocationFound(point: Point) {
    setOriginPoint(point);
    setScannerOpen(false);
  }

  // Tocar direto num ícone de local no mapa: se ainda não tem destino, esse
  // toque passa pelo mesmo fluxo da busca (handlePoiSelected) — plataforma
  // com viagem mostra a ficha, os demais viram destino direto (igual ao
  // Google Maps), sem passar pela busca. Se já tem destino em rota, os
  // outros locais nem aparecem (ver browseMarkers/routeMarkers abaixo),
  // então esse handler só é relevante no modo "busca".
  function handleMarkerClick(markerId: string) {
    if (destination) return;
    const poi = pois.find((item) => item.id === markerId);
    if (poi) handlePoiSelected(poi);
  }

  // Modo "busca" (sem destino ainda): mostra os POIs no mapa — filtrados pela
  // categoria selecionada, se houver (pedido do usuário: o filtro de
  // categoria deve afetar o mapa, não só a lista de resultados). Modo
  // "rota" (destino escolhido): só origem + destino, pra não poluir a rota
  // traçada com os outros pontos.
  const browseMarkers: MapViewMarker[] = useMemo(() => {
    const visiblePois = selectedCategoryId ? pois.filter((poi) => poi.category === selectedCategoryId) : pois;
    const markers: MapViewMarker[] = visiblePois.map((poi) => ({
      id: poi.id,
      position: poi.position,
      color: getCategoryMeta(poi.category).color,
      label: poi.name,
      iconHtml: renderPoiIconHtml(poi),
      highlighted: activePlatformPoi ? poi.id === activePlatformPoi.id : false,
    }));
    if (originPoint) {
      markers.push({ id: 'origin', position: originPoint, color: 'var(--color-passenger)', label: 'Você está aqui' });
    }
    return markers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pois, categories, selectedCategoryId, originPoint, activePlatformPoi]);

  const routeMarkers: MapViewMarker[] = [];
  if (originPoint) {
    routeMarkers.push({
      id: 'origin',
      position: originPoint,
      color: 'var(--color-passenger)',
      label: 'Você está aqui',
    });
  }
  if (destination) {
    routeMarkers.push({
      id: destination.id,
      position: destination.position,
      color: getCategoryMeta(destination.category).color,
      label: destination.name,
      iconHtml: renderPoiIconHtml(destination),
      highlighted: activePlatformPoi ? destination.id === activePlatformPoi.id : false,
    });
  }

  const displayedMarkers = destination ? routeMarkers : browseMarkers;

  // `routeResult.points` é o caminho inteiro em sequência — vira uma linha
  // por par de pontos consecutivos (é assim que o MapView desenha).
  const routeLines: MapViewLine[] = [];
  if (routeResult) {
    for (let i = 0; i < routeResult.points.length - 1; i += 1) {
      routeLines.push({
        id: `route-${i}`,
        from: routeResult.points[i],
        to: routeResult.points[i + 1],
        color: 'var(--color-passenger)',
      });
    }
  }

  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppHeader title="Passageiro" accentColor="var(--color-passenger)" />

      {loading && <p style={{ color: 'var(--color-muted)', textAlign: 'center', padding: '24px' }}>Carregando...</p>}

      {!loading && !map && (
        <p style={{ color: 'var(--color-muted)', textAlign: 'center', padding: '24px' }}>
          O mapa da rodoviária ainda não foi configurado.
        </p>
      )}

      {!loading && map && (
        <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
          <MapView
            imageDataUrl={map.imageDataUrl}
            width={map.width}
            height={map.height}
            markers={displayedMarkers}
            lines={routeLines}
            onMapClick={handleMapClick}
            onMarkerClick={handleMarkerClick}
            heightPx="100%"
          />

          {/* Painel de busca — flutua por cima do mapa, estilo Google Maps */}
          {!destination && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                zIndex: Z_INDEX.overlay,
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <SearchBar value={query} onChange={setQuery} onQrClick={() => setScannerOpen(true)} />

              {usedCategories.length > 0 && (
                <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
                  {visibleCategories.map((cat) => {
                    const selected = cat.id === selectedCategoryId;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(selected ? null : cat.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '8px 14px',
                          borderRadius: '999px',
                          border: selected ? `2px solid ${cat.color}` : '1px solid var(--color-border)',
                          background: selected ? `${cat.color}1a` : 'var(--color-surface)',
                          color: selected ? cat.color : 'var(--color-text)',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{ width: '8px', height: '8px', borderRadius: '50%', background: cat.color }}
                        />
                        {cat.label}
                      </button>
                    );
                  })}

                  {hasMoreCategories && (
                    <button
                      type="button"
                      onClick={() => setCategoryModalOpen(true)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        borderRadius: '999px',
                        border: '1px solid var(--color-border)',
                        background: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
                      }}
                    >
                      <FaEllipsis />
                      Ver todas
                    </button>
                  )}
                </div>
              )}

              {isSearching ? (
                <div
                  style={{
                    background: 'var(--color-surface)',
                    borderRadius: '14px',
                    padding: '8px',
                    maxHeight: '50vh',
                    overflowY: 'auto',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                  }}
                >
                  <SearchResultsList pois={filteredPois} categories={categories} onSelect={handlePoiSelected} />
                </div>
              ) : (
                <div
                  style={{
                    background: 'var(--color-surface)',
                    borderRadius: '14px',
                    padding: '12px 14px',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  {activeTrip && activePlatformPoi ? (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <strong style={{ fontSize: '0.85rem' }}>
                            ★ {activeTrip.company} — {activePlatformPoi.name}
                          </strong>
                          <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>
                            {activeTrip.destination} · {activeTrip.time}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTripSelectorOpen(true)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--color-passenger)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Trocar
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={handleGoToMyPlatform}
                        style={{
                          background: 'var(--color-passenger)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '10px',
                          fontWeight: 600,
                          fontSize: '0.85rem',
                        }}
                      >
                        Ir para minha plataforma
                      </button>
                    </>
                  ) : (
                    <>
                      <span style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>
                        {activeTripId
                          ? 'Sua viagem selecionada não está mais disponível.'
                          : 'Nenhuma viagem selecionada ainda.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTripSelectorOpen(true)}
                        style={{
                          background: 'transparent',
                          border: '1px solid var(--color-border)',
                          borderRadius: '8px',
                          padding: '8px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          color: 'var(--color-text)',
                        }}
                      >
                        Selecionar viagem
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Instrução de localização — flutua sobre o mapa quando falta indicar "estou aqui" */}
          {destination && !originPoint && (
            <div
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                right: '12px',
                zIndex: Z_INDEX.overlay,
                background: 'var(--color-passenger)',
                color: '#fff',
                borderRadius: '12px',
                padding: '12px 16px',
                fontSize: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
              }}
            >
              <span>Toque no mapa para indicar onde você está agora.</span>
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                aria-label="Escanear QR Code"
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  width: '36px',
                  height: '36px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  fontSize: '1rem',
                }}
              >
                <FaQrcode />
              </button>
            </div>
          )}

          {/* Card de rota — flutua na base do mapa, estilo Google Maps */}
          {destination && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: Z_INDEX.overlay,
                padding: '12px',
              }}
            >
              <div
                style={{
                  background: 'var(--color-surface)',
                  borderRadius: '16px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <strong style={{ fontSize: '0.95rem' }}>{destination.name}</strong>
                  <button
                    type="button"
                    onClick={handleBackToSearch}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--color-passenger)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Nova busca
                  </button>
                </div>

                {calculatingRoute && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>Calculando rota...</span>
                )}
                {routeError && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--color-severity-urgente)' }}>{routeError}</span>
                )}
                {routeResult && !calculatingRoute && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>
                    Distância aproximada: {Math.round(routeResult.totalDistance)} m
                  </span>
                )}

                {originPoint && (
                  <button
                    type="button"
                    onClick={() => setOriginPoint(null)}
                    style={{
                      alignSelf: 'flex-start',
                      background: 'transparent',
                      border: '1px solid var(--color-border)',
                      borderRadius: '8px',
                      padding: '6px 12px',
                      fontSize: '0.8rem',
                      color: 'var(--color-muted)',
                    }}
                  >
                    Trocar localização
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {categoryModalOpen && (
        <CategoryFilterModal
          categories={usedCategories}
          selectedCategoryId={selectedCategoryId}
          onSelect={setSelectedCategoryId}
          onClose={() => setCategoryModalOpen(false)}
        />
      )}

      {scannerOpen && (
        <QrScanner onLocationFound={handleLocationFound} onClose={() => setScannerOpen(false)} />
      )}

      {tripInfoPlatform && tripInfoTrip && (
        <TripInfoSheet
          platform={tripInfoPlatform}
          trip={tripInfoTrip}
          isActive={tripInfoTrip.id === activeTripId}
          onTraceRoute={handleTraceRouteFromTripInfo}
          onSetActive={() => handleSelectActiveTrip(tripInfoTrip.id)}
          onClose={() => setTripInfoPlatform(null)}
        />
      )}
      {tripSelectorOpen && (
        <TripSelectorModal
          trips={trips}
          platformPois={pois.filter((poi) => poi.category === 'plataforma')}
          activeTripId={activeTripId}
          onSelect={handleSelectActiveTrip}
          onClear={() => {
            handleClearActiveTrip();
            setTripSelectorOpen(false);
          }}
          onClose={() => setTripSelectorOpen(false)}
        />
      )}
    </div>
  );
}

export default HomeScreen;
