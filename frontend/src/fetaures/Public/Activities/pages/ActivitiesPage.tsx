import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { CONTENT_TYPE, humanize, refName } from '../../../../types';
import { resolveAssetUrl } from '../../../../services/api/httpClient';
import {
  FlowPage,
  PublicFilterSelect,
  PublicPageHeader,
  PublicPagination,
  PublicState,
  PublicToolbar,
} from '../../Layouts/components/publicSections';
import { usePublicList } from '../../hooks/usePublicData';
import { fetchContentPublic } from '../../services/publicService';

/** The kinds of post a visitor can narrow the list to. */
const TYPE_OPTIONS = [
  CONTENT_TYPE.NEWS,
  CONTENT_TYPE.ACTIVITY,
  CONTENT_TYPE.EVENT_STORY,
  CONTENT_TYPE.COMMUNITY_STORY,
  CONTENT_TYPE.MEETING_REPORT,
  CONTENT_TYPE.TRAINING,
  CONTENT_TYPE.AWARENESS,
  CONTENT_TYPE.ACHIEVEMENT,
].map((value) => ({ value, label: humanize(value) }));

/**
 * News and activities: every post the district publishes, newest first, as
 * linked cards (the cover photograph when a post has one). The homepage's
 * "See all activities" and older `/activities?search=` links land here.
 */
export function ActivitiesPage() {
  const [params] = useSearchParams();
  const urlSearch = params.get('search') ?? '';
  const [page, setPage] = useState(1);
  const posts = usePublicList(fetchContentPublic, { page, limit: 9 });

  useEffect(() => {
    posts.setSearch(urlSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlSearch]);

  return (
    <FlowPage>
      <PublicPageHeader
        title="News and activities"
        description="Posts from the district office, the units and the communities: activities, meeting reports, trainings and stories."
      />

      <PublicToolbar search={posts.search} onSearchChange={posts.setSearch} searchPlaceholder="Search posts">
        <PublicFilterSelect
          label="Kind of post"
          allLabel="All kinds"
          value={posts.filters.contentType ?? ''}
          options={TYPE_OPTIONS}
          onChange={(value) => posts.setFilter('contentType', value)}
        />
      </PublicToolbar>

      <PublicState
        loading={posts.loading}
        error={posts.error}
        isEmpty={posts.items.length === 0}
        onRetry={posts.refresh}
        emptyTitle="No posts match"
        emptyDescription="Clear the search or choose another kind of post."
      >
        <div className="grid" style={{ rowGap: 'var(--s-8)' }}>
          {posts.items.map((item) => (
            <Link key={item._id} className="post-card span-4" to={`/content/${item.slug}`}>
              {item.coverImage && (
                <span className="post-card__media">
                  <img src={resolveAssetUrl(item.coverImage)} alt="" loading="lazy" />
                </span>
              )}
              <span className="t-label">{humanize(item.contentType)}</span>
              <span className="post-card__title">{item.title}</span>
              {item.summary && <span className="muted">{item.summary}</span>}
              <span className="t-small muted">
                {refName(item.unit) ?? refName(item.district) ?? 'Sunsari District'}
                {item.publishedAt ? ` · ${format(new Date(item.publishedAt), 'd MMMM yyyy')}` : ''}
              </span>
            </Link>
          ))}
        </div>
      </PublicState>

      <PublicPagination meta={posts.pagination} onPageChange={setPage} itemLabel="posts" />
    </FlowPage>
  );
}

export default ActivitiesPage;
