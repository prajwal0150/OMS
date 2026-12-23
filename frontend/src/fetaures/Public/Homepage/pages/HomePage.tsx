import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import lovism from '../../../../assets/lovism.png';
import { usePublicDetail, usePublicList } from '../../hooks/usePublicData';
import {
  fetchAnnouncementsPublic,
  fetchCommunitiesPublic,
  fetchContentPublic,
  fetchEventsPublic,
  fetchOrganizationPublic,
  fetchUnitsPublic,
} from '../../services/publicService';
import { resolveAssetUrl } from '../../../../services/api/httpClient';
import { humanize, refId, type Announcement, type Community, type ContentRecord, type EventRecord, type Unit } from '../../../../types';
import { Arrow, HeadRow, MAIN_ACTION, Section, useHeroEntrance } from '../../Layouts/kit/parts';
import { loadKitModule, mountMoment } from '../../Layouts/kit/useTasteKit';

/*
  Plan (tasteskill 2.5.1)
  1  kind: service (a community organization people join and visit) · page type service · site-kind other
  2  deal: hero split · brand palette from the brief (#F8FAFC / #0F172A / #2563EB: the colours the brief
     fixes and the admin console already uses) · Red Hat Display / Red Hat Text · nav-centre · footer-dark ·
     close-type · rhythm space · buttons block · mark: the client's emblem · moment word-highlight · no
     effect, CSS ground or scene (kind other) · photographs: only those published through the CMS
  hero        split: the organization, the district, the units; the LOVISM emblem; the next event live  1 screen
  statement   word-highlight on the organization's own description (moment: the mission read word by word)  1
  units       the units as ruled rows beside one still diagram card (district → units → communities)  1
  latest      what is new: the newest posts as cards, then the next events and the latest notices as two
              dated lists (merged: each alone was under a screen); 2 screens (.g2) when a post has its photograph
  closing     close-type and footer-dark  1
  Motion: hero entrance (the name first, then what to do) · the statement lights up as it is read ·
  hover on every link, button and card (the kit's layer).
*/


/** Midnight at the start of today, so "upcoming" includes today's events. */
const startOfToday = (): number => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

/** The organization's own words for the statement: whole sentences, 12 to 40 words. */
function statementFrom(description?: string): string | null {
  if (!description) return null;
  const sentences = description.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+/g) ?? [description.trim()];
  let text = '';
  for (const sentence of sentences) {
    const next = `${text} ${sentence}`.trim();
    if (next.split(' ').length > 40) break;
    text = next;
  }
  const words = text.split(' ').length;
  return words >= 12 ? text : null;
}

function useStillDiagram(spec: unknown, enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !enabled) return;
    node.setAttribute('data-diagram', JSON.stringify(spec));
    node.replaceChildren();
    loadKitModule<{ default: { auto: (root: Element) => unknown } }>('/ts/diagrams/diagram.js')
      .then((module) => module.default.auto(node.parentElement ?? node))
      .catch(() => undefined);
  }, [spec, enabled]);
  return ref;
}

export function HomePage() {
  const organization = usePublicDetail(fetchOrganizationPublic);
  const units = usePublicList<Unit>(fetchUnitsPublic, { limit: 12 });
  const communities = usePublicList<Community>(fetchCommunitiesPublic, { limit: 24 });
  const events = usePublicList<EventRecord>(fetchEventsPublic, { limit: 40 });
  const content = usePublicList<ContentRecord>(fetchContentPublic, { limit: 3 });
  const notices = usePublicList<Announcement>(fetchAnnouncementsPublic, { limit: 4 });

  useHeroEntrance(true);

  const upcoming = useMemo(() => {
    const today = startOfToday();
    return events.items
      .filter((event) => new Date(event.startDate).getTime() >= today && event.status !== 'CANCELLED')
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
      .slice(0, 4);
  }, [events.items]);
  const next = upcoming[0];

  const statement = statementFrom(organization.data?.description);
  const statementRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = statementRef.current;
    if (!node || !statement) return undefined;
    let destroy: () => void = () => undefined;
    void mountMoment('word-highlight', node).then((stop) => {
      destroy = stop;
    });
    return () => destroy();
  }, [statement]);

  const tree = useMemo(
    () => ({
      layout: 'tree',
      ground: 'none',
      motion: { pulse: 'none' },
      alt: `Sunsari District branches into ${units.items.length} units and their communities.`,
      root: {
        label: 'Sunsari District',
        children: units.items.map((unit) => ({
          label: unit.name,
          children: communities.items
            .filter((community) => refId(community.unit) === unit._id)
            .slice(0, 3)
            .map((community) => ({ label: community.name })),
        })),
      },
    }),
    [units.items, communities.items],
  );
  const diagramRef = useStillDiagram(tree, units.items.length > 0);

  const posts = content.items.slice(0, 3);
  const hasPhotos = posts.some((item) => Boolean(item.coverImage));

  return (
    <>
      {/* HERO: split (dealt) */}
      <section className="hero hero--split" data-enter aria-labelledby="hero-h">
        <div className="wrap">
          <div className="hero-text grid hero__grid">
            <div className="hero__text span-5">
              <h1 id="hero-h">Heavenly Path in Sunsari District</h1>
              <p className="hero__lead">
                A community organization with four units, in Itahari, Dharan, Barahachhetra and Saune, and parents,
                women and youth communities. Find the district&apos;s events, notices and news here.
              </p>
              <div className="btn-row">
                <Link className="btn btn--primary" to={MAIN_ACTION.to}>
                  {MAIN_ACTION.label}
                  <Arrow />
                </Link>
                <a className="btn btn--secondary" href="#latest">
                  See upcoming events
                </a>
              </div>
            </div>
            <div className="hero__media hero__media--logo span-6 start-7">
              <img src={lovism} alt="The Lovism emblem: a red spiral above a dove and a globe" fetchPriority="high" />
              {next && (
                <div className="ly-float">
                  <div className="ly-float__row">
                    <span className="ly-live">{format(new Date(next.startDate), 'EEEE d MMMM')}</span>
                    {next.startTime && <span>{next.startTime}</span>}
                  </div>
                  <div className="ly-float__title">
                    <Link to={`/events/${next._id}`}>{next.title}</Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* STATEMENT: the dealt moment on the organization's own description (kit markup) */}
      {statement && (
        <section
          ref={statementRef}
          id="mission"
          className="section statement"
          style={{ '--h': 1 } as React.CSSProperties}
          aria-label="About the organization"
          data-moment="word-highlight"
        >
          <div className="wrap">
            <p className="t-label">About the organization</p>
            <p className="mo-wh__text">{statement}</p>
          </div>
        </section>
      )}

      {/* UNITS: ruled rows beside the one still diagram */}
      <Section id="units">
        <HeadRow
          id="units"
          title="Units across Sunsari District"
          line="Each unit runs its own committees, events and member records."
          link={{ to: '/structure', label: 'See the full structure' }}
        />
        <div className="grid units__grid" style={{ marginTop: 'var(--s-7)' }}>
          <div className="span-5">
            {units.error ? (
              <p className="flow__empty">The units could not be loaded. Reload the page to try again.</p>
            ) : (
              <ul className="rows">
                {units.items.map((unit) => {
                  const count = communities.items.filter((community) => refId(community.unit) === unit._id).length;
                  return (
                    <li key={unit._id}>
                      <span className="rows__name">{unit.name}</span>
                      <span className="rows__value rows__meta">
                        {count > 0 ? `${count} ${count === 1 ? 'community' : 'communities'}` : unit.location ?? ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="span-6 start-7 dg-card">
            <div className="dg" ref={diagramRef} role="img" aria-label={tree.alt} />
          </div>
        </div>
      </Section>

      {/* LATEST: the newest posts, then the next events and the latest notices (one idea: what is new).
          Two screens (.g2) when a post brings its photograph, else one. */}
      <section
        id="latest"
        className={`section${hasPhotos ? ' g2' : ''}`}
        style={{ '--h': hasPhotos ? 2 : 1 } as React.CSSProperties}
        aria-labelledby="latest-h"
      >
        <div className="wrap">
          <div className="group">
            <HeadRow id="latest" title="Latest from the district" link={{ to: '/activities', label: 'See all activities' }} />
            {content.items.length === 0 ? (
              <p className="flow__empty">
                {content.error ? 'The latest posts could not be loaded. Reload the page to try again.' : content.loading ? 'Loading the latest posts.' : 'Posts appear here as soon as they are published.'}
              </p>
            ) : (
              <div className="grid" style={{ marginTop: 'var(--s-7)' }}>
                {posts.map((item) => (
                  // One full row: 1 card spans the wrap, 2 take six columns, 3 take four.
                  <Link key={item._id} className={`post-card span-${12 / posts.length}`} to={`/content/${item.slug}`}>
                    {item.coverImage && (
                      <span className="post-card__media">
                        <img src={resolveAssetUrl(item.coverImage)} alt="" loading="lazy" />
                      </span>
                    )}
                    <span className="t-label">{humanize(item.contentType)}</span>
                    <span className="post-card__title">{item.title}</span>
                    {item.publishedAt && (
                      <span className="t-small muted">{format(new Date(item.publishedAt), 'd MMMM yyyy')}</span>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="group">
            <div className="grid" style={{ marginTop: hasPhotos ? 0 : 'var(--s-8)' }}>
              <div className="span-6">
                <h3 className="t-label">Upcoming events</h3>
                {upcoming.length === 0 ? (
                  <p className="flow__empty">
                    {events.error ? 'The calendar could not be loaded. Reload the page to try again.' : events.loading ? 'Loading the calendar.' : 'No events are scheduled at the moment.'}
                  </p>
                ) : (
                  <ul className="rows rows--dated">
                    {upcoming.map((event) => (
                      <li key={event._id}>
                        <span className="rows__meta">{format(new Date(event.startDate), 'd MMM')}</span>
                        <Link className="rows__name" to={`/events/${event._id}`}>
                          {event.title}
                        </Link>
                        <span className="rows__value rows__meta">{event.location ?? humanize(event.level)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="span-6 start-7">
                <h3 className="t-label">Notices</h3>
                {notices.items.length === 0 ? (
                  <p className="flow__empty">{notices.error ? 'The notices could not be loaded.' : notices.loading ? 'Loading notices.' : 'There are no public notices right now.'}</p>
                ) : (
                  <ul className="rows rows--dated">
                    {notices.items.map((notice) => (
                      <li key={notice._id}>
                        <span className="rows__meta">
                          {notice.publishDate || notice.createdAt ? format(new Date((notice.publishDate ?? notice.createdAt) as string), 'd MMM') : ''}
                        </span>
                        <Link className="rows__name" to="/announcements">
                          {notice.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default HomePage;
