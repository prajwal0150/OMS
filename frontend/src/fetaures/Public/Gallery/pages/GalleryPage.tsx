import { Link } from 'react-router-dom';
import { FlowPage, PublicPageHeader, PublicState } from '../../Layouts/components/publicSections';
import { usePublicDetail } from '../../hooks/usePublicData';
import { fetchGalleryPublic } from '../../services/publicService';
import { resolveAssetUrl } from '../../../../services/api/httpClient';

/** Every photograph from published posts, as one wall; each opens the post it belongs to. */
export function GalleryPage() {
  const { data: images, loading, error, reload } = usePublicDetail(() => fetchGalleryPublic(72));

  return (
    <FlowPage>
      <PublicPageHeader
        title="Photographs from Sunsari District"
        description="Photographs from events, meetings and community programmes, taken from the district's published posts."
      />

      <PublicState
        loading={loading}
        error={error}
        isEmpty={!images || images.length === 0}
        onRetry={reload}
        emptyTitle="No photographs are published yet"
        emptyDescription="Photographs attached to published posts appear here."
      >
        <div className="wall flow__block">
          {(images ?? []).map((image, index) => {
            const alt = image.alt ?? image.caption ?? (image.title ? `From ${image.title}` : `Photograph ${index + 1}`);
            const img = <img src={resolveAssetUrl(image.url)} alt={alt} loading="lazy" />;
            return image.slug ? (
              <Link key={`${image.url}-${index}`} to={`/content/${image.slug}`}>
                {img}
              </Link>
            ) : (
              <a key={`${image.url}-${index}`} href={resolveAssetUrl(image.url)} target="_blank" rel="noreferrer">
                {img}
              </a>
            );
          })}
        </div>
      </PublicState>
    </FlowPage>
  );
}

export default GalleryPage;
