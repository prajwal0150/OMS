import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { humanize } from '../../../../types';
import {
  FlowPage,
  PublicPageHeader,
  PublicPagination,
  PublicSectionHeading,
  PublicState,
  PublicToolbar,
} from '../../Layouts/components/publicSections';
import { usePublicList } from '../../hooks/usePublicData';
import { fetchCommunitiesPublic, fetchUnitsPublic } from '../../services/publicService';

/**
 * The organization's structure: the units, then the communities, as ruled
 * rows. One search box drives both lists; `/structure?search=` deep links too.
 */
export function StructurePage() {
  const [params] = useSearchParams();
  const urlSearch = params.get('search') ?? '';
  const [unitsPage, setUnitsPage] = useState(1);
  const [communitiesPage, setCommunitiesPage] = useState(1);
  const units = usePublicList(fetchUnitsPublic, { page: unitsPage, limit: 12 });
  const communities = usePublicList(fetchCommunitiesPublic, { page: communitiesPage, limit: 12 });

  useEffect(() => {
    units.setSearch(urlSearch);
    communities.setSearch(urlSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlSearch]);

  const search = (value: string) => {
    units.setSearch(value);
    communities.setSearch(value);
    setUnitsPage(1);
    setCommunitiesPage(1);
  };

  return (
    <FlowPage>
      <PublicPageHeader
        title="Units and communities in Sunsari District"
        description="Four units run the organization's work in Itahari, Dharan, Barahachhetra and Saune. Parents, women and youth meet in communities across them."
      />

      <PublicToolbar search={units.search} onSearchChange={search} searchPlaceholder="Search units and communities" />

      <section className="flow__block" aria-labelledby="units-h">
        <PublicSectionHeading title="Units" total={units.pagination?.pagination?.total} />
        <PublicState
          loading={units.loading}
          error={units.error}
          isEmpty={units.items.length === 0}
          onRetry={units.refresh}
          emptyTitle="No unit matches the search"
        >
          <ul className="rows">
            {units.items.map((unit) => (
              <li key={unit._id}>
                <div className="stack-2">
                  <h3 className="t-card" id={unit._id === units.items[0]?._id ? 'units-h-first' : undefined}>
                    {unit.name}
                  </h3>
                  {unit.description && <p className="measure muted">{unit.description}</p>}
                </div>
                <span className="rows__value rows__meta">{unit.location ?? unit.code}</span>
              </li>
            ))}
          </ul>
        </PublicState>
        <PublicPagination meta={units.pagination} onPageChange={setUnitsPage} itemLabel="units" />
      </section>

      <section className="flow__block" aria-label="Communities">
        <PublicSectionHeading title="Communities" total={communities.pagination?.pagination?.total} />
        <PublicState
          loading={communities.loading}
          error={communities.error}
          isEmpty={communities.items.length === 0}
          onRetry={communities.refresh}
          emptyTitle="No community matches the search"
        >
          <ul className="rows">
            {communities.items.map((community) => (
              <li key={community._id}>
                <div className="stack-2">
                  <h3 className="t-card">{community.name}</h3>
                  {community.description && <p className="measure muted">{community.description}</p>}
                </div>
                <span className="rows__value rows__meta">
                  {humanize(community.targetGroup)}
                  {community.ageGroup ? ` · ${community.ageGroup}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </PublicState>
        <PublicPagination meta={communities.pagination} onPageChange={setCommunitiesPage} itemLabel="communities" />
      </section>
    </FlowPage>
  );
}

export default StructurePage;
