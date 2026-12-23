import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { resolveAssetUrl } from '../../../../services/api/httpClient';
import {
  FlowPage,
  PublicPageHeader,
  PublicPagination,
  PublicState,
  VideoEmbed,
} from '../../Layouts/components/publicSections';
import { usePublicList } from '../../hooks/usePublicData';
import { fetchVideosPublic } from '../../services/publicService';

/**
 * Every video attached to published public posts, newest first. A video loads
 * its player only when played, in place, and links to the post it belongs to.
 */
export function VideosPage() {
  const [page, setPage] = useState(1);
  const list = usePublicList(fetchVideosPublic, { page, limit: 12 });
  const [playing, setPlaying] = useState<string | null>(null);

  return (
    <FlowPage>
      <PublicPageHeader
        title="Videos from Sunsari District"
        description="Videos the district, its units and communities have published with their news and activities."
      />

      <PublicState
        loading={list.loading}
        error={list.error}
        isEmpty={list.items.length === 0}
        onRetry={list.refresh}
        emptyTitle="No videos are published yet"
        emptyDescription="Videos published with news and activities appear here."
      >
        <div className="grid flow__block" style={{ rowGap: 'var(--s-8)' }}>
          {list.items.map((video) => {
            const name = video.caption ?? video.title;
            return (
              <article key={video._id} className="post-card span-4">
                {playing === video._id ? (
                  <VideoEmbed url={video.videoUrl} caption={name} />
                ) : (
                  <button
                    type="button"
                    className="post-card__media post-card__play"
                    onClick={() => setPlaying(video._id)}
                    aria-label={`Play ${name}`}
                  >
                    {video.thumbnail ? (
                      <img src={resolveAssetUrl(video.thumbnail)} alt="" loading="lazy" />
                    ) : (
                      <span className="post-card__still" aria-hidden="true">
                        {video.title}
                      </span>
                    )}
                    <span className="post-card__play-mark" aria-hidden="true" />
                  </button>
                )}
                <h2 className="post-card__title">{name}</h2>
                <p className="t-small muted">
                  <Link className="link" to={`/content/${video.slug}`}>
                    {video.title}
                  </Link>
                  {video.publishedAt ? ` · ${format(new Date(video.publishedAt), 'd MMMM yyyy')}` : ''}
                </p>
              </article>
            );
          })}
        </div>
      </PublicState>

      <PublicPagination meta={list.pagination} onPageChange={setPage} itemLabel="videos" />
    </FlowPage>
  );
}

export default VideosPage;
