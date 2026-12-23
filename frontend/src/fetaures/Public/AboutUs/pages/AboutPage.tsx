import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { FlowPage, PublicPageHeader } from '../../Layouts/components/publicSections';
import { usePublicDetail, usePublicList } from '../../hooks/usePublicData';
import { fetchCommunitiesPublic, fetchOrganizationPublic, fetchUnitsPublic } from '../../services/publicService';

/**
 * About the organization: its own description from the CMS, then how it is
 * organized, from the brief and the live lists. Nothing here is invented.
 */
export function AboutPage() {
  const { data: organization } = usePublicDetail(fetchOrganizationPublic);
  const units = usePublicList(fetchUnitsPublic, { limit: 12, sort: 'name', order: 'asc' });
  const communities = usePublicList(fetchCommunitiesPublic, { limit: 12, sort: 'name', order: 'asc' });

  return (
    <FlowPage>
      <PublicPageHeader
        title="About Heavenly Path in Sunsari District"
        description={
          organization?.description ??
          'A community organization in Sunsari District, Koshi Province, with four units and three communities.'
        }
      />

      <section className="flow__block grid" aria-labelledby="org-h">
        <div className="span-6 stack-4">
          <h2 id="org-h">How the organization works</h2>
          <p className="measure">
            The Sunsari District Committee leads the organization. Four units, in Itahari, Dharan, Barahachhetra and
            Saune, each run their own committee, events and member records, and the parents, women and youth
            communities bring members together across the units.
          </p>
          {organization?.establishedDate && (
            <p className="muted">Established {format(new Date(organization.establishedDate), 'MMMM yyyy')}</p>
          )}
          <p>
            <Link className="link" to="/structure">
              See every unit and community
            </Link>
          </p>
        </div>
        <div className="span-6 start-7">
          <h3 className="t-label">Committees</h3>
          <ul className="rows">
            <li>
              <span className="rows__name">Sunsari District Committee</span>
              <span className="rows__value rows__meta">District</span>
            </li>
            <li>
              <span className="rows__name">Unit committees</span>
              <span className="rows__value rows__meta">{units.items.length || 4} units</span>
            </li>
            <li>
              <span className="rows__name">Community committees</span>
              <span className="rows__value rows__meta">{communities.items.length || 3} communities</span>
            </li>
          </ul>
        </div>
      </section>

      <section className="flow__block grid" aria-label="Units and communities">
        <div className="span-6">
          <h2>Units</h2>
          <ul className="rows" style={{ marginTop: 'var(--s-5)' }}>
            {units.items.map((unit) => (
              <li key={unit._id}>
                <span className="rows__name">{unit.name}</span>
                <span className="rows__value rows__meta">{unit.location ?? unit.code}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="span-6 start-7">
          <h2>Communities</h2>
          <ul className="rows" style={{ marginTop: 'var(--s-5)' }}>
            {communities.items.map((community) => (
              <li key={community._id}>
                <span className="rows__name">{community.name}</span>
                <span className="rows__value rows__meta">{community.code}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </FlowPage>
  );
}

export default AboutPage;
