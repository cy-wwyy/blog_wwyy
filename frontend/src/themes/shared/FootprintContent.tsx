/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import { formatDate } from "@/lib/format";
import type { JourneyDetailPublic, PublicFootprintsResponse } from "@/lib/public-api";

import { FootprintExplorer } from "./FootprintExplorer";
import { FootprintPointPhotos } from "./FootprintPointPhotos";

export function journeyDateRange(
  startedOn: string | null | undefined,
  endedOn: string | null | undefined
): string {
  const start = startedOn ? formatDate(startedOn) : "";
  const end = endedOn ? formatDate(endedOn) : "";
  if (start && end) return `${start} — ${end}`;
  if (start) return `${start} 出发`;
  if (end) return `截至 ${end}`;
  return "日期未定";
}

export function FootprintOverviewContent({
  data,
}: {
  data: PublicFootprintsResponse;
}) {
  const empty = data.journeys.length === 0 && data.places.length === 0;
  if (empty) {
    return <div className="footprint-empty">还没有足迹记录。</div>;
  }

  return (
    <div className="footprint-content">
      <FootprintExplorer journeys={data.journeys} places={data.places} />

      {data.journeys.length > 0 ? (
        <section className="footprint-section">
          <div className="footprint-section__head">
            <h2 className="footprint-section__title">行程</h2>
            <span className="footprint-section__count">{data.journeys.length} 段</span>
          </div>
          <div className="footprint-journey-grid">
            {data.journeys.map((journey) => (
              <Link
                key={journey.id}
                href={`/footprints/${journey.slug}`}
                className="footprint-journey-card"
              >
                <span className="footprint-journey-card__cover">
                  {journey.cover_url ? (
                    <img src={journey.cover_url} alt={journey.title} loading="lazy" />
                  ) : (
                    <span className="footprint-journey-card__fallback">
                      {journey.title.slice(0, 1)}
                    </span>
                  )}
                  <span className="footprint-journey-card__count">
                    {journey.point_count} 个点位
                  </span>
                </span>
                <span className="footprint-journey-card__body">
                  <span className="footprint-journey-card__title">{journey.title}</span>
                  {journey.description ? (
                    <span className="footprint-journey-card__desc">
                      {journey.description}
                    </span>
                  ) : null}
                  <span className="footprint-journey-card__date">
                    {journeyDateRange(journey.started_on, journey.ended_on)}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {data.places.length > 0 ? (
        <section className="footprint-section">
          <div className="footprint-section__head">
            <h2 className="footprint-section__title">去过的地方</h2>
            <span className="footprint-section__count">{data.places.length} 处</span>
          </div>
          <p className="footprint-section__desc">
            不属于任何行程的独立足迹，只在地球上标记，不参与连线。
          </p>
          <div className="footprint-place-grid">
            {data.places.map((place) => (
              <article key={place.id} className="footprint-place-card">
                <div className="footprint-place-card__head">
                  <h3 className="footprint-place-card__title">{place.title}</h3>
                  <span className="footprint-place-card__date">
                    {formatDate(place.visited_on)}
                  </span>
                </div>
                {place.note ? (
                  <p className="footprint-place-card__note">{place.note}</p>
                ) : null}
                <FootprintPointPhotos photos={place.photos} title={place.title} />
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function FootprintJourneyContent({ data }: { data: JourneyDetailPublic }) {
  return (
    <div className="footprint-content">
      <FootprintExplorer journeys={[data]} places={[]} mode="journey" />

      <section className="footprint-section">
        <div className="footprint-section__head">
          <h2 className="footprint-section__title">点位</h2>
          <span className="footprint-section__count">{data.point_count} 个</span>
        </div>
        {data.points.length === 0 ? (
          <div className="footprint-empty">这个行程还没有添加点位。</div>
        ) : (
          <ol className="footprint-timeline">
            {data.points.map((point, index) => (
              <li key={point.id} className="footprint-timeline__item">
                <span className="footprint-timeline__marker" aria-hidden="true">
                  {index + 1}
                </span>
                <article className="footprint-timeline__card">
                  <div className="footprint-timeline__head">
                    <h3 className="footprint-timeline__title">{point.title}</h3>
                    <time className="footprint-timeline__date">
                      {formatDate(point.visited_on)}
                    </time>
                  </div>
                  {point.note ? (
                    <p className="footprint-timeline__note">{point.note}</p>
                  ) : null}
                  <FootprintPointPhotos photos={point.photos} title={point.title} />
                </article>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="footprint-back">
        <Link href="/footprints">← 全部足迹</Link>
      </div>
    </div>
  );
}
