import { useState } from 'react';
import { format } from 'date-fns';
import { humanize } from '../../../../types';
import {
  FlowPage,
  PublicPageHeader,
  PublicPagination,
  PublicState,
  PublicToolbar,
} from '../../Layouts/components/publicSections';
import { usePublicList } from '../../hooks/usePublicData';
import { fetchAnnouncementsPublic } from '../../services/publicService';

/** Public notices, newest first, as ruled rows: the date, the notice, who it is for. */
export function AnnouncementsPage() {
  const [page, setPage] = useState(1);
  const list = usePublicList(fetchAnnouncementsPublic, { page, limit: 12 });

  return (
    <FlowPage>
      <PublicPageHeader
        title="Notices from the district"
        description="Public notices from the Sunsari district office, its units and communities, newest first."
      />

      <PublicToolbar search={list.search} onSearchChange={list.setSearch} searchPlaceholder="Search notices" />

      <PublicState
        loading={list.loading}
        error={list.error}
        isEmpty={list.items.length === 0}
        onRetry={list.refresh}
        emptyTitle="There are no public notices right now"
        emptyDescription="Notices appear here as soon as the district publishes them."
      >
        <ul className="rows">
          {list.items.map((notice) => (
            <li key={notice._id} style={{ gridTemplateColumns: '12ch minmax(0, 1fr)' }}>
              <span className="rows__meta">{format(new Date(notice.publishDate), 'd MMMM yyyy')}</span>
              <div className="stack-2" style={{ gridColumn: 2 }}>
                <h2 className="t-card">{notice.title}</h2>
                <p className="measure" style={{ whiteSpace: 'pre-line' }}>
                  {notice.content}
                </p>
                <p className="t-small muted">
                  For: {humanize(notice.targetType).toLowerCase()}
                  {notice.expiryDate ? ` · until ${format(new Date(notice.expiryDate), 'd MMMM yyyy')}` : ''}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </PublicState>

      <PublicPagination meta={list.pagination} onPageChange={setPage} itemLabel="notices" />
    </FlowPage>
  );
}

export default AnnouncementsPage;
