import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { humanize, refName } from '../../../../types';
import { resolveAssetUrl } from '../../../../services/api/httpClient';
import { FlowPage, PublicState, VideoEmbed } from '../../Layouts/components/publicSections';
import { usePublicDetail, usePublicList } from '../../hooks/usePublicData';
import { fetchContentBySlug, fetchContentPublic } from '../../services/publicService';

/** One published post: its kind and date, the title, the body, its photographs and videos. */
export function ContentDetailsPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { data: content, loading, error, reload } = usePublicDetail(() => fetchContentBySlug(slug), [slug]);
  const related = usePublicList(fetchContentPublic, { limit: 4 });

  if (loading || error || !content) {
    return (
      <FlowPage narrow>
        <p className="flow__back">
          <Link className="link" to="/activities">
            All news and activities
          </Link>
        </p>
        <PublicState
          loading={loading}
          error={error ?? (content ? null : 'This post is not published, or the link is wrong.')}
          isEmpty={false}
          onRetry={reload}
        >
          {null}
        </PublicState>
      </FlowPage>
    );
  }

  const publisher = refName(content.publishedBy) ?? refName(content.author);
  const where = [refName(content.unit), refName(content.community)].filter(Boolean).join(', ') || refName(content.district);
  const others = related.items.filter((item) => item._id !== content._id).slice(0, 3);

  return (
    <FlowPage narrow>
      <p className="flow__back">
        <Link className="link" to="/activities">
          All news and activities
        </Link>
      </p>

      <header className="flow__head">
        <p className="t-label">
          {humanize(content.contentType)}
          {content.publishedAt ? ` · ${format(new Date(content.publishedAt), 'd MMMM yyyy')}` : ''}
        </p>
        <h1>{content.title}</h1>
        {(publisher || where) && (
          <p className="t-small muted">
            {[publisher && `Published by ${publisher}`, where].filter(Boolean).join(' · ')}
          </p>
        )}
      </header>

      {content.coverImage && (
        <img className="flow__cover" src={resolveAssetUrl(content.coverImage)} alt={content.title} />
      )}

      {/* The server sanitizes this HTML before saving it. */}
      <div className="flow__body" dangerouslySetInnerHTML={{ __html: content.content }} />

      {content.gallery && content.gallery.length > 0 && (
        <section className="flow__block" aria-labelledby="post-photos">
          <h2 id="post-photos">Photographs from {content.title}</h2>
          <div className="wall">
            {content.gallery.map((image, index) => (
              <a key={`${image.url}-${index}`} href={resolveAssetUrl(image.url)} target="_blank" rel="noreferrer">
                <img
                  src={resolveAssetUrl(image.url)}
                  alt={image.alt ?? image.caption ?? `Photograph ${index + 1} from ${content.title}`}
                  loading="lazy"
                />
              </a>
            ))}
          </div>
        </section>
      )}

      {content.videos && content.videos.length > 0 && (
        <section className="flow__block stack-6" aria-labelledby="post-videos">
          <h2 id="post-videos">Videos from {content.title}</h2>
          {content.videos.map((video) => (
            <VideoEmbed key={video.videoUrl} url={video.videoUrl} caption={video.caption ?? content.title} />
          ))}
        </section>
      )}

      {others.length > 0 && (
        <section className="flow__block" aria-labelledby="post-more">
          <h2 id="post-more">More news and activities</h2>
          <ul className="rows">
            {others.map((item) => (
              <li key={item._id}>
                <Link className="rows__name" to={`/content/${item.slug}`}>
                  {item.title}
                </Link>
                <span className="rows__value rows__meta">{humanize(item.contentType)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </FlowPage>
  );
}

export default ContentDetailsPage;
