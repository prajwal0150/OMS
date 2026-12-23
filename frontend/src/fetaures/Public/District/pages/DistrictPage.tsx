import { FlowPage, PublicPageHeader, PublicState } from '../../Layouts/components/publicSections';
import { usePublicDetail, usePublicList } from '../../hooks/usePublicData';
import { fetchDistrictPublic, fetchUnitsPublic } from '../../services/publicService';

/** The district's own record: where it is, its units, and its contact details when stored. */
export function DistrictPage() {
  const { data: district, loading, error, reload } = usePublicDetail(fetchDistrictPublic);
  const units = usePublicList(fetchUnitsPublic, { limit: 20, sort: 'name', order: 'asc' });
  const unitCount = units.pagination?.pagination?.total ?? units.items.length;
  const contact = district?.contact;

  return (
    <FlowPage>
      <PublicPageHeader
        title={`${district?.name ?? 'Sunsari'} District`}
        description={district?.description ?? 'The Sunsari District chapter of Heavenly Path, in Koshi Province, Nepal.'}
      />

      <PublicState loading={loading && !district} error={error} isEmpty={false} onRetry={reload}>
        <section className="flow__block" aria-label="District facts">
          <dl className="flow__facts">
            <div>
              <dt>Province</dt>
              <dd>{district?.province ?? 'Koshi Province'}</dd>
            </div>
            <div>
              <dt>Country</dt>
              <dd>{district?.country ?? 'Nepal'}</dd>
            </div>
            {district?.code && (
              <div>
                <dt>District code</dt>
                <dd>{district.code}</dd>
              </div>
            )}
            <div>
              <dt>Units</dt>
              <dd>{unitCount > 0 ? unitCount : 'Itahari, Dharan, Barahachhetra and Saune'}</dd>
            </div>
          </dl>
        </section>

        {(contact?.phone || contact?.email || contact?.address) && (
          <section className="flow__block" aria-labelledby="district-contact-h">
            <h2 id="district-contact-h">Contact the district office</h2>
            <dl className="flow__facts" style={{ marginTop: 'var(--s-6)' }}>
              {contact?.address && (
                <div>
                  <dt>Address</dt>
                  <dd>{contact.address}</dd>
                </div>
              )}
              {contact?.phone && (
                <div>
                  <dt>Phone</dt>
                  <dd>
                    <a className="link" href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>
                      {contact.phone}
                    </a>
                  </dd>
                </div>
              )}
              {contact?.email && (
                <div>
                  <dt>Email</dt>
                  <dd>
                    <a className="link" href={`mailto:${contact.email}`}>
                      Email the district office
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        )}
      </PublicState>
    </FlowPage>
  );
}

export default DistrictPage;
