import styled from "@emotion/styled";
import { NavLink, Outlet } from "react-router-dom";
import { ROUTES } from "../../constant/routes";
import { media } from "../../styles/breakpoints";
import { color } from "../../styles/tokens";
import font from "../../styles/font";

const LINKS = [
  { name: "Overview", path: ROUTES.account, end: true },
  { name: "Orders", path: ROUTES.accountOrders, end: false },
  { name: "Saved", path: ROUTES.accountSaved, end: false },
  { name: "Your addresses", path: ROUTES.accountAddresses, end: false },
  { name: "Payment methods", path: ROUTES.accountPayments, end: false },
  { name: "Profile", path: ROUTES.accountProfile, end: false },
];

// The account area: a side nav on wide screens, a wrapping row of the same
// links above the page on phones. NavLink marks the open one aria-current.
const AccountLayout = () => (
  <Holder>
    <nav aria-label="Your account">
      <ul>
        {LINKS.map(({ name, path, end }) => (
          <li key={path}>
            <NavLink to={path} end={end}>
              {name}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
    <div className="page">
      <Outlet />
    </div>
  </Holder>
);

const Holder = styled.div`
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  align-items: start;
  gap: var(--space-xl);

  /* > nav: the pages inside have lists and links of their own */
  > nav ul {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
    border-left: 1px solid ${color.bg2};
  }

  > nav a {
    ${font.Regular}
    display: block;
    padding: var(--space-s) var(--space-m);
    margin-left: -1px;
    border-left: 3px solid transparent;
    color: ${color.fgMuted};
    text-decoration: none;

    &:hover {
      color: ${color.fg};
      background-color: ${color.bg1};
    }

    &[aria-current="page"] {
      ${font.Bold}
      color: ${color.fg};
      border-left-color: ${color.primary};
    }
  }

  .page {
    min-width: 0;
  }

  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-l);

    > nav ul {
      flex-direction: row;
      flex-wrap: wrap;
      gap: var(--space-s);
      border-left: none;
    }

    > nav a {
      margin-left: 0;
      padding: var(--space-xs) var(--space-s);
      font-size: 0.9rem;
      border: 1px solid ${color.bg2};

      &[aria-current="page"] {
        border-color: ${color.primary};
        background-color: ${color.primary};
        color: ${color.bg};
      }
    }
  }
`;

export default AccountLayout;
