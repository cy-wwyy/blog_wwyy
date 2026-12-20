"use client";

import { useMemo, useState } from "react";

import type { FootprintPublic, JourneyDetailPublic } from "@/lib/public-api";
import { cn } from "@/lib/utils";

import { FOOTPRINT_ROUTE_COLORS, FootprintGlobe } from "./FootprintGlobe";
import { FootprintPointPhotos } from "./FootprintPointPhotos";

interface SelectedPoint {
  point: FootprintPublic;
  journey: JourneyDetailPublic | null;
}

export function FootprintExplorer({
  journeys,
  places,
  mode = "overview",
}: {
  journeys: JourneyDetailPublic[];
  places: FootprintPublic[];
  mode?: "overview" | "journey";
}) {
  const [selectedJourneyId, setSelectedJourneyId] = useState<string | null>(
    mode === "journey" ? (journeys[0]?.id ?? null) : null
  );
  const [selectedPoint, setSelectedPoint] = useState<SelectedPoint | null>(null);

  const visiblePlaces = useMemo(
    () => (selectedJourneyId ? [] : places),
    [places, selectedJourneyId]
  );
  const showSelector = mode === "overview" && journeys.length > 1;

  return (
    <section className="footprint-explorer">
      {showSelector ? (
        <div className="footprint-explorer__bar" role="group" aria-label="筛选行程">
          <button
            type="button"
            className={cn("footprint-chip", !selectedJourneyId && "is-active")}
            onClick={() => {
              setSelectedJourneyId(null);
              setSelectedPoint(null);
            }}
          >
            全部
          </button>
          {journeys.map((journey, index) => (
            <button
              key={journey.id}
              type="button"
              className={cn(
                "footprint-chip",
                selectedJourneyId === journey.id && "is-active"
              )}
              onClick={() => {
                setSelectedJourneyId(journey.id);
                setSelectedPoint(null);
              }}
            >
              <span
                className="footprint-chip__dot"
                style={{
                  backgroundColor:
                    FOOTPRINT_ROUTE_COLORS[index % FOOTPRINT_ROUTE_COLORS.length],
                }}
                aria-hidden="true"
              />
              {journey.title}
            </button>
          ))}
        </div>
      ) : null}

      <div className="footprint-explorer__map">
        <FootprintGlobe
          journeys={journeys}
          places={visiblePlaces}
          focusJourneyId={selectedJourneyId}
          onPointClick={(point, journey) => setSelectedPoint({ point, journey })}
        />
        <div className="footprint-explorer__hint">
          拖动旋转 · 点击点位 · 地图数据：天地图 · 审图号 GS（2024）0650号
        </div>
        {places.length > 0 && !selectedJourneyId ? (
          <div className="footprint-explorer__legend">
            <span>
              <i className="footprint-legend__place" aria-hidden="true" />
              去过的地方
            </span>
            {journeys.map((journey, index) => (
              <span key={journey.id}>
                <i
                  className="footprint-legend__line"
                  style={{
                    backgroundColor:
                      FOOTPRINT_ROUTE_COLORS[index % FOOTPRINT_ROUTE_COLORS.length],
                  }}
                  aria-hidden="true"
                />
                {journey.title}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {selectedPoint ? (
        <article className="footprint-point-panel">
          <div className="footprint-point-panel__head">
            <div>
              <p className="footprint-point-panel__eyebrow">
                {selectedPoint.journey
                  ? selectedPoint.journey.title
                  : "去过的地方"}{" "}
                · {selectedPoint.point.visited_on}
              </p>
              <h3 className="footprint-point-panel__title">
                {selectedPoint.point.title}
              </h3>
            </div>
            <button
              type="button"
              className="footprint-point-panel__close"
              aria-label="关闭点位详情"
              onClick={() => setSelectedPoint(null)}
            >
              ×
            </button>
          </div>
          {selectedPoint.point.note ? (
            <p className="footprint-point-panel__note">{selectedPoint.point.note}</p>
          ) : null}
          <FootprintPointPhotos
            key={selectedPoint.point.id}
            photos={selectedPoint.point.photos}
            title={selectedPoint.point.title}
          />
        </article>
      ) : null}
    </section>
  );
}
