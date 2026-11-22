import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Play } from 'lucide-react';
import { Modal } from '../../../../components/ui';
import { resolveAssetUrl } from '../../../../services/api/httpClient';
import { Stagger, StaggerItem } from '../../Layouts/components/PublicMotion';
import {
  PublicPageHeader,
  PublicPagination,
  PublicState,
  VideoEmbed,
} from '../../Layouts/components/publicSections';
import { usePublicList } from '../../hooks/usePublicData';
import { fetchVideosPublic, type PublicVideo } from '../../services/publicService';

/**
 * Video stories: every video attached to published public content, newest
 * first. Playback opens in the shared accessible dialog (focus-trapped,
 * Escape closes), and each video links back to the story it belongs to.
 */
export function VideosPage() {
  const [page, setPage] = useState(1);
  const list = usePublicList(fetchVideosPublic, { page, limit: 12 });
  const [active, setActive] = useState<PublicVideo | null>(null);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PublicPageHeader
        eyebrow="Watch"
        title="Video stories"
        description="Moments from the district, our units and communities, as they shared them."
      />

      <PublicState
        loading={list.loading}
        error={list.error}
        isEmpty={list.items.length === 0}
        onRetry={list.refresh}
        emptyTitle="No videos yet"
        emptyDescription="Videos published with news and activities will appear here."
        skeletonCount={6}
      >
        <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" stagger={0.08}>
          {list.items.map((video) => (
            <StaggerItem key={video._id}>
              <article className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setActive(video)}
                  aria-label={`Play ${video.caption ?? video.title}`}
                  className="group relative block w-full focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {video.thumbnail ? (
                    <img
                      src={resolveAssetUrl(video.thumbnail)}
                      alt=""
                      loading="lazy"
                      className="aspect-video w-full object-cover"
                    />
                  ) : (
                    <span className="flex aspect-video w-full items-center justify-center bg-gradient-to-br from-secondary via-slate-800 to-primary" />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-primary shadow-md transition-transform group-hover:scale-110 motion-reduce:transition-none">
                      <Play className="h-5 w-5 fill-current" />
                    </span>
                  </span>
                </button>
                <div className="p-3">
                  <p className="line-clamp-2 text-sm font-semibold text-secondary">{video.caption ?? video.title}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <Link to={`/content/${video.slug}`} className="truncate text-primary hover:underline">
                      {video.title}
                    </Link>
                    {video.publishedAt && <span>{format(new Date(video.publishedAt), 'MMM d, yyyy')}</span>}
                  </p>
                </div>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </PublicState>

      <PublicPagination meta={list.pagination} onPageChange={setPage} itemLabel="videos" />

      <Modal
        open={active !== null}
        onClose={() => setActive(null)}
        title={active?.caption ?? active?.title ?? 'Video'}
        size="lg"
      >
        {active && <VideoEmbed url={active.videoUrl} caption={active.caption} />}
      </Modal>
    </div>
  );
}

export default VideosPage;
