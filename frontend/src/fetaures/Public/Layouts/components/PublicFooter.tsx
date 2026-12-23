import { Link, useLocation } from "react-router-dom";
import { usePublicDetail } from "../../hooks/usePublicData";
import { fetchOrganizationPublic } from "../../services/publicService";
import { InstallAppButton } from "../../../../components/pwa";
import { OrganizationLogo } from "./OrganizationLogo";
import { Arrow, MAIN_ACTION, ORG_NAME } from "../kit/parts";

const SOCIAL_LABELS = {
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
  twitter: "X",
  linkedin: "LinkedIn",
} as const;

/**
 * footer.closing (one screen): row 1 the dealt close (close-type), row 2 the
 * dealt footer (footer-dark). Contact details appear only when the
 * organization record holds them; nothing is filled in. The contact page is
 * itself the close, so there the footer drops row 1.
 */
export function PublicFooter() {
  const { data: organization } = usePublicDetail(fetchOrganizationPublic);
  const onContactPage = useLocation().pathname === MAIN_ACTION.to;
  const socials = Object.entries(organization?.socialLinks ?? {}).filter(
    (entry): entry is [keyof typeof SOCIAL_LABELS, string] =>
      Boolean(entry[1]) && entry[0] in SOCIAL_LABELS,
  );

  return (
    <footer
      className={`footer footer--dark ground-inverse${onContactPage ? "" : " closing"}`}
      id="contact"
      aria-labelledby={onContactPage ? undefined : "close-h"}
    >
      <div className="wrap">
        {!onContactPage && (
          <div className="closing__cta close--type">
            <div className="section-head">
              <h2 id="close-h">Write to the Sunsari district office</h2>
              <p>
                Messages from this website go to the district administrators.
              </p>
            </div>
            <Link className="btn btn--primary btn--xl" to={MAIN_ACTION.to}>
              {MAIN_ACTION.label}
              <Arrow />
            </Link>
          </div>
        )}

        <div className="closing__links">
          <div className="grid">
            <div className="span-4 stack-4">
              <Link className="nav__logo footer__mark" to="/">
                <OrganizationLogo className="h-10 w-10" />
                {ORG_NAME}
              </Link>
              <p className="footer__lede">
                Units in Itahari, Dharan, Barahachhetra and Saune, with parents,
                women and youth communities across Sunsari District, Koshi
                Province.
              </p>
            </div>
            <div className="span-2 footer__col">
              <h3>About</h3>
              <ul>
                <li>
                  <Link to="/about">About us</Link>
                </li>
                <li>
                  <Link to="/district">District</Link>
                </li>
                <li>
                  <Link to="/structure">Structure</Link>
                </li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Updates</h3>
              <ul>
                <li>
                  <Link to="/activities">Activities</Link>
                </li>
                <li>
                  <Link to="/announcements">Notices</Link>
                </li>
                <li>
                  <Link to="/gallery">Gallery</Link>
                </li>
                <li>
                  <Link to="/videos">Videos</Link>
                </li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Members</h3>
              <ul>
                <li>
                  <Link to="/login">Sign in</Link>
                </li>
                <li>
                  <Link to="/portal">Member portal</Link>
                </li>
              </ul>
              <div className="mt-3 install-row">
                <InstallAppButton variant="ghost" label="Install the app" />
              </div>
            </div>
            <div className="span-2 footer__col">
              <h3>Contact</h3>
              <ul>
                <li>
                  <Link to={MAIN_ACTION.to}>{MAIN_ACTION.label}</Link>
                </li>
                {organization?.email && (
                  <li>
                    <a href={`mailto:${organization.email}`}>Email us</a>
                  </li>
                )}
                {organization?.phone && (
                  <li>
                    <a
                      href={`tel:${organization.phone.replace(/[^\d+]/g, "")}`}
                    >
                      Call the office
                    </a>
                  </li>
                )}
                {socials.map(([key, url]) => (
                  <li key={key}>
                    <a href={url} rel="noopener noreferrer">
                      {SOCIAL_LABELS[key]}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="footer__legal">
            <span>
              &copy; {new Date().getFullYear()} HEAVENLY PATH SUNSARI DISTRICT
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default PublicFooter;
